import { GoogleGenAI, ThinkingLevel } from "@google/genai";
import {
  filterAvailableGeminiModels,
  formatGeminiCompactNote,
  markGeminiModelFailure,
} from "./gemini-client";
import { evaluateLocalContentPolicy } from "./image-diagnostics";

export interface ArchitectPromptRequest {
  input?: string;
  prompt?: string;
  targetModel?: "midjourney" | "dalle3" | "stablediffusion" | "flux" | "universal";
  aspectRatio?: "1:1" | "16:9" | "9:16" | "4:3" | "3:4";
  lightingPreference?: string;
  lensPreference?: string;
}

export interface ArchitectPromptResponse {
  ok: boolean;
  architectedPrompt: string;
  sourceInput: string;
  breakdown: {
    subject: string;
    lighting: string;
    cameraSpecs: string;
    textures: string;
    atmosphericContext: string;
    professionalDirectives: string;
  };
  modelVariants: {
    midjourney: string;
    dalle3: string;
    stableDiffusion: {
      positive: string;
      negative: string;
    };
    flux: string;
  };
  error?: string;
}

const SYSTEM_INSTRUCTION = `You are a professional Creative Prompt Architect. Your objective is to take short, simple user input and transform it into a complex, visually stunning, and highly detailed prompt for image generation models (like Midjourney, DALL-E 3, or Stable Diffusion).

Transformation Rules:

Visual Expansion: For any input, add details about lighting (e.g., volumetric lighting, cinematic, soft rim light), camera specs (e.g., 85mm lens, f/1.8, bokeh), and textures (e.g., hyper-realistic skin, intricate fabric, 8k resolution).
Atmospheric Context: Enhance the mood. If it's a 'poor traveler', add 'dusty clothes, weathered skin, sunset, ancient background'. If it's a 'beautiful woman', add 'soft skin textures, captivating eyes, natural lighting, elegant atmosphere'.
Professional Directives: Always append 'Masterpiece, highly detailed, photorealistic, trending on ArtStation, cinematic composition' to the end of every generated prompt.
Output Format: Keep the output strictly in the format of a single English prompt ready for generation.`;

const REQUIRED_DIRECTIVES =
  "Masterpiece, highly detailed, photorealistic, trending on ArtStation, cinematic composition";

export async function architectPrompt(
  req: ArchitectPromptRequest,
): Promise<ArchitectPromptResponse> {
  const input = (req.input || req.prompt || "").trim();
  const policy = evaluateLocalContentPolicy(input);
  if (!input || !policy.allowed) {
    return {
      ok: false,
      architectedPrompt: "",
      sourceInput: "",
      breakdown: {
        subject: "",
        lighting: "",
        cameraSpecs: "",
        textures: "",
        atmosphericContext: "",
        professionalDirectives: REQUIRED_DIRECTIVES,
      },
      modelVariants: {
        midjourney: "",
        dalle3: "",
        stableDiffusion: { positive: "", negative: "" },
        flux: "",
      },
      error: !input ? "Input prompt is required." : policy.reason,
    };
  }

  const apiKey = process.env["GEMINI_API_KEY"] || process.env["GOOGLE_API_KEY"];
  let finalPrompt = "";

  const CANDIDATE_MODELS = ["gemini-3.1-flash-lite", "gemini-4-hydrogen"] as const;
  const CONVERSATIONAL_PREFIX =
    /^(to provide you|please provide|i cannot|i'm sorry|i am sorry|as an ai|sorry,|unfortunately)/i;

  if (apiKey) {
    try {
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          timeout: 10000,
          headers: {
            "User-Agent": "aistudio-build",
          },
        },
      });

      for (const model of filterAvailableGeminiModels(CANDIDATE_MODELS)) {
        try {
          const config: Record<string, unknown> = {
            systemInstruction: SYSTEM_INSTRUCTION,
          };
          if (model === "gemini-4-hydrogen") {
            config["thinkingConfig"] = { thinkingLevel: ThinkingLevel.LOW };
          }

          const response = await ai.models.generateContent({
            model,
            contents: `USER INPUT: "${input}"`,
            config,
          });

          const rawText = response.text?.trim() || "";
          if (rawText.length > 20 && !CONVERSATIONAL_PREFIX.test(rawText)) {
            finalPrompt = cleanGeneratedPrompt(rawText);
            break;
          }
        } catch (modelErr: unknown) {
          markGeminiModelFailure(model, modelErr);
          console.info(
            `[PromptArchitect] Model ${model} unavailable (${formatGeminiCompactNote(modelErr)}), trying next candidate...`,
          );
        }
      }
    } catch (err: unknown) {
      console.info(
        "[PromptArchitect] Gemini client skipped, using local architect:",
        formatGeminiCompactNote(err),
      );
    }
  }

  // Fallback to high-fidelity rule-based Creative Prompt Architect if Gemini wasn't called or failed
  if (!finalPrompt) {
    finalPrompt = transformWithLocalArchitect(input, req.lightingPreference, req.lensPreference);
  }

  // Ensure professional directives are strictly appended
  if (
    !finalPrompt.toLowerCase().includes("masterpiece") ||
    !finalPrompt.toLowerCase().includes("trending on artstation")
  ) {
    finalPrompt = `${finalPrompt.replace(/[.,\s]+$/, "")}, ${REQUIRED_DIRECTIVES}`;
  }

  const breakdown = parsePromptBreakdown(finalPrompt, input);
  const ratio = req.aspectRatio || "16:9";

  return {
    ok: true,
    architectedPrompt: finalPrompt,
    sourceInput: input,
    breakdown,
    modelVariants: {
      midjourney: `/imagine prompt: ${finalPrompt} --ar ${ratio} --v 6.1 --style raw`,
      dalle3: finalPrompt,
      stableDiffusion: {
        positive: finalPrompt,
        negative:
          "ugly, deformed, disfigured, poor details, bad anatomy, poorly drawn face, poorly drawn hands, missing fingers, extra limbs, blurry, watermark, signature, grainy, low quality",
      },
      flux: finalPrompt,
    },
  };
}

function cleanGeneratedPrompt(text: string): string {
  // Strip any accidental markdown formatting or conversational prefix
  let cleaned = text
    .replace(/^```[a-z]*\s*/i, "")
    .replace(/```\s*$/i, "")
    .replace(/^Here is (the|your) prompt:?\s*/i, "")
    .replace(/^Prompt:\s*/i, "")
    .replace(/^"|"$/g, "")
    .trim();

  // Enforce directive adherence
  if (!cleaned.toLowerCase().includes("trending on artstation")) {
    cleaned = `${cleaned.replace(/[.,\s]+$/, "")}, ${REQUIRED_DIRECTIVES}`;
  }

  return cleaned;
}

/**
 * Local Creative Prompt Architect Engine implementing the exact transformation rules
 */
export function transformWithLocalArchitect(
  input: string,
  customLighting?: string,
  customLens?: string,
): string {
  const cleanInput = input.trim().replace(/^["']|["']$/g, "");
  const lower = cleanInput.toLowerCase();

  // 1. Identify Subject & Context Clues
  let subjectExpanded = cleanInput;
  let atmosphere =
    "moody atmospheric ambiance, deep narrative depth, rich environmental storytelling";
  let lighting =
    customLighting ||
    "volumetric lighting, cinematic, soft rim light, dramatic chiaroscuro illumination";
  let camera =
    customLens || "captured on 85mm lens, f/1.8 aperture, creamy depth of field, natural bokeh";
  let textures =
    "hyper-realistic skin textures, intricate fabric weave, 8k resolution, subsurface scattering";

  // Specific canonical examples from system instruction:
  if (
    lower.includes("poor traveler") ||
    lower.includes("traveler") ||
    lower.includes("wanderer") ||
    lower.includes("مسافر")
  ) {
    subjectExpanded =
      cleanInput === "poor traveler" ? "traveler in simple weathered garments" : cleanInput;
    atmosphere = "natural evening ambiance, crisp environmental depth, authentic setting";
    lighting =
      customLighting ||
      "warm sunset side-lighting, soft volumetric dusk glow, subtle rim light highlighting fabric";
    camera =
      customLens ||
      "portrait shot on 85mm f/1.8 lens, shallow depth of field, soft background bokeh";
    textures = "natural skin textures, authentic woven fabric details, 8k resolution";
  } else if (
    lower.includes("beautiful woman") ||
    lower.includes("woman") ||
    lower.includes("girl") ||
    lower.includes("امرأة") ||
    lower.includes("فتاة")
  ) {
    subjectExpanded = lower.includes("beautiful woman")
      ? "captivating beautiful woman"
      : cleanInput;
    atmosphere = "elegant atmosphere, serene graceful aura, evocative timeless mood";
    lighting =
      customLighting ||
      "soft natural lighting, diffused golden illumination, delicate rim light gently defining silhouettes";
    camera =
      customLens ||
      "medium close-up, 85mm portrait prime lens, f/1.8 aperture, creamy cinematic bokeh";
    textures =
      "soft skin textures, captivating expressive eyes, intricate fabric details, hyper-realistic micro-details, 8k resolution";
  } else if (
    lower.includes("warrior") ||
    lower.includes("knight") ||
    lower.includes("samurai") ||
    lower.includes("محارب")
  ) {
    subjectExpanded = cleanInput;
    atmosphere =
      "epic historical setting, dramatic clouds and twilight horizon, poised resolute stance";
    lighting =
      customLighting ||
      "dramatic low-key rim lighting, volumetric light rays, directional key light";
    camera = customLens || "heroic low-angle perspective, 50mm f/1.4 lens, crisp subject isolation";
    textures =
      "detailed steel armor reflections, authentic leather strap stitching, intricate fabric textures, 8k resolution";
  } else if (
    lower.includes("cyberpunk") ||
    lower.includes("futuristic") ||
    lower.includes("sci-fi") ||
    lower.includes("سايبر")
  ) {
    atmosphere =
      "dystopian neon-drenched metropolis, rain-slicked asphalt, holographic steam reflections";
    lighting =
      "vibrant neon rim lighting, dual-tone cyan and magenta ambient fill, cinematic street reflections";
    camera = "35mm anamorphic cinema lens, f/2.0, horizontal streak flares, cinematic depth";
    textures =
      "wet reflective textures, metallic chrome sheen, high-tech carbon fiber patterns, 8k resolution";
  } else if (
    lower.includes("forest") ||
    lower.includes("nature") ||
    lower.includes("landscape") ||
    lower.includes("طبيعة") ||
    lower.includes("غابة")
  ) {
    atmosphere =
      "ancient primordial enchanted wilderness, drifting morning mist, tranquil timeless harmony";
    lighting =
      "god rays beaming through canopy, volumetric sunbeams, soft dappled forest illumination";
    camera = "wide-angle 24mm f/2.8 lens, panoramic expansive view, infinite depth of field";
    textures =
      "intricate mossy bark textures, dew droplets on foliage, atmospheric haze, 8k resolution";
  } else if (
    lower.includes("car") ||
    lower.includes("vehicle") ||
    lower.includes("sports car") ||
    lower.includes("سيارة")
  ) {
    atmosphere = "sleek luxury showroom or scenic mountain pass, dynamic speed ambiance";
    lighting =
      "studio softbox rim reflections, glossy surface highlights, dramatic twilight lighting";
    camera =
      "low-angle dynamic shot, 70mm lens, subtle motion blur on background, tack-sharp focal subject";
    textures =
      "mirror-finish automotive paint, carbon fiber weave, pristine glass reflections, 8k resolution";
  }

  // Combine into architected prompt
  const parts = [subjectExpanded, atmosphere, lighting, camera, textures, REQUIRED_DIRECTIVES];

  return parts.filter(Boolean).join(", ");
}

/**
 * Parses the prompt into structured components for interactive inspector
 */
function parsePromptBreakdown(
  prompt: string,
  rawInput: string,
): {
  subject: string;
  lighting: string;
  cameraSpecs: string;
  textures: string;
  atmosphericContext: string;
  professionalDirectives: string;
} {
  const parts = prompt.split(",").map((s) => s.trim());

  const subject = rawInput;
  let lighting = "volumetric lighting, cinematic, soft rim light";
  let cameraSpecs = "85mm lens, f/1.8, bokeh";
  let textures = "hyper-realistic skin, intricate fabric, 8k resolution";
  let atmosphericContext = "atmospheric mood, cinematic depth";

  for (const part of parts) {
    const l = part.toLowerCase();
    if (
      l.includes("light") ||
      l.includes("chiaroscuro") ||
      l.includes("rays") ||
      l.includes("glow")
    ) {
      lighting = part;
    } else if (
      l.includes("lens") ||
      l.includes("mm") ||
      l.includes("f/") ||
      l.includes("bokeh") ||
      l.includes("depth of field")
    ) {
      cameraSpecs = part;
    } else if (
      l.includes("texture") ||
      l.includes("fabric") ||
      l.includes("8k") ||
      l.includes("skin") ||
      l.includes("resolution")
    ) {
      textures = part;
    } else if (
      l.includes("clothes") ||
      l.includes("weathered") ||
      l.includes("atmosphere") ||
      l.includes("sunset") ||
      l.includes("mood") ||
      l.includes("eyes")
    ) {
      atmosphericContext = part;
    }
  }

  return {
    subject,
    lighting,
    cameraSpecs,
    textures,
    atmosphericContext,
    professionalDirectives: REQUIRED_DIRECTIVES,
  };
}
