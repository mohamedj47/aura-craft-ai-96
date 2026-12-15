import { ThinkingLevel, Type } from "@google/genai";
import {
  createGeminiClient,
  filterAvailableGeminiModels,
  formatGeminiCompactNote,
  isGeminiQuotaError,
  markGeminiModelFailure,
} from "./gemini-client";
import { evaluateLocalContentPolicy } from "./image-diagnostics";

export interface VisualTokenCompileRequest {
  description: string;
  realismIntensity?: number;
  aspectRatio?: string;
  focusMode?: "portraiture" | "architectural" | "editorial" | "studio";
  negativeConstraints?: string;
}

export interface VisualTokenBreakdown {
  subject: string;
  lighting: string;
  optics: string;
  microTexture: string;
  colorScience: string;
}

export interface VisualTokenCompileResponse {
  ok: boolean;
  compiledPrompt?: string;
  negativeTokens?: string;
  breakdown?: VisualTokenBreakdown;
  modelUsed?: string;
  error?: string;
  errorCategory?: "validation" | "safety_block" | "missing_key" | "quota" | "upstream";
}

const SYNTHESIS_MODELS = ["gemini-4-hydrogen", "gemini-3.5-flash-lite"] as const;

const SYSTEM_INSTRUCTION = `You are a Senior Visual Synthesis Architect specializing in photographic prompt engineering and optical lighting composition.
Translate any raw user scene description (in English or Arabic) into crisp, high-fidelity English image-generation tokens while preserving 100% of the user's requested subject, wardrobe, pose, setting, count, and exclusions.

Rules:
1. Never alter or replace the core subject or explicit user details.
2. Specify concrete optical, lighting, and material tokens (e.g. focal length, aperture, directional key/rim lighting, natural skin pore micro-texture, fabric weave, tonal grading).
3. Respect any negative constraints strictly.
4. Keep output concise, structured, and immediately ready for Flux or diffusion rendering.`;

export async function compileVisualSynthesisTokens(
  req: VisualTokenCompileRequest,
): Promise<{ status: number; body: VisualTokenCompileResponse }> {
  const description = (req.description || "").trim();
  if (!description) {
    return {
      status: 400,
      body: {
        ok: false,
        errorCategory: "validation",
        error: "Please enter a visual scene description to compile.",
      },
    };
  }

  const policy = evaluateLocalContentPolicy(description);
  if (!policy.allowed) {
    return {
      status: 422,
      body: {
        ok: false,
        errorCategory: "safety_block",
        error: policy.reason || "Description violates content guidelines.",
      },
    };
  }

  const ai = createGeminiClient(18000);
  if (!ai) {
    return {
      status: 503,
      body: {
        ok: false,
        errorCategory: "missing_key",
        error:
          "Gemini API key is not configured on the server. Add GEMINI_API_KEY in Settings > Secrets.",
      },
    };
  }

  const realism = Math.max(0, Math.min(100, Math.round(req.realismIntensity ?? 90)));
  const focus = req.focusMode || "portraiture";
  const ratio = req.aspectRatio || "4:5";
  const userNegative = (req.negativeConstraints || "").trim();

  const userMessage = [
    `Visual Description: "${description}"`,
    `Focus Preset: ${focus}`,
    `Aspect Ratio: ${ratio}`,
    `Photographic Fidelity Target: ${realism}%`,
    userNegative ? `Explicit Negative Exclusions: ${userNegative}` : "",
  ]
    .filter(Boolean)
    .join("\n");

  const candidates = filterAvailableGeminiModels(SYNTHESIS_MODELS);
  const modelsToTry = candidates.length > 0 ? candidates : [...SYNTHESIS_MODELS];
  let lastError: unknown = null;

  for (const model of modelsToTry) {
    try {
      const response = await ai.models.generateContent({
        model,
        contents: userMessage,
        config: {
          systemInstruction: SYSTEM_INSTRUCTION,
          responseMimeType: "application/json",
          ...(model === "gemini-4-hydrogen"
            ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
            : {}),
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              compiledPrompt: {
                type: Type.STRING,
                description: "Complete unified English prompt ready for image synthesis.",
              },
              negativeTokens: {
                type: Type.STRING,
                description: "Comma-separated negative exclusions to avoid artifacts.",
              },
              subject: {
                type: Type.STRING,
                description: "Subject posture, wardrobe, and focal identity tokens.",
              },
              lighting: {
                type: Type.STRING,
                description: "Directional light, shadow contrast, and atmospheric tokens.",
              },
              optics: {
                type: Type.STRING,
                description: "Lens focal length, aperture, and depth-of-field tokens.",
              },
              microTexture: {
                type: Type.STRING,
                description: "Surface granularity, skin pores, and material weave tokens.",
              },
              colorScience: {
                type: Type.STRING,
                description: "Tonal balance, contrast curve, and color grading tokens.",
              },
            },
            required: [
              "compiledPrompt",
              "negativeTokens",
              "subject",
              "lighting",
              "optics",
              "microTexture",
              "colorScience",
            ],
          },
        },
      });

      const raw = (response.text ?? "").trim();
      if (!raw) continue;

      const parsed = JSON.parse(raw) as {
        compiledPrompt?: string;
        negativeTokens?: string;
        subject?: string;
        lighting?: string;
        optics?: string;
        microTexture?: string;
        colorScience?: string;
      };

      if (parsed.compiledPrompt?.trim()) {
        return {
          status: 200,
          body: {
            ok: true,
            compiledPrompt: parsed.compiledPrompt.trim(),
            negativeTokens: (parsed.negativeTokens || userNegative || "").trim(),
            breakdown: {
              subject: (parsed.subject || "").trim(),
              lighting: (parsed.lighting || "").trim(),
              optics: (parsed.optics || "").trim(),
              microTexture: (parsed.microTexture || "").trim(),
              colorScience: (parsed.colorScience || "").trim(),
            },
            modelUsed: model,
          },
        };
      }
    } catch (err: unknown) {
      lastError = err;
      markGeminiModelFailure(model, err);
    }
  }

  const isQuota = isGeminiQuotaError(lastError);
  return {
    status: isQuota ? 429 : 502,
    body: {
      ok: false,
      errorCategory: isQuota ? "quota" : "upstream",
      error: `Gemini token compilation unavailable (${formatGeminiCompactNote(lastError)}).`,
    },
  };
}
