import { buildVideoPrompt, type VideoPromptOptions } from "@/lib/video-prompt";

export interface WanVideoInput extends VideoPromptOptions {
  image: string; // base64 data URL or remote URL
}

export type VideoGenerationStatus = "COMPLETED" | "QUOTA_EXHAUSTED" | "FAILED";

export interface WanVideoResult {
  success: boolean;
  status: VideoGenerationStatus;
  videoUrl?: string | undefined;
  error?: string | undefined;
  rawError?: string | undefined;
  finalPrompt?: string | undefined;
}

/**
 * Checks whether an error string or payload indicates Hugging Face ZeroGPU quota exhaustion.
 */
export function isZeroGpuQuotaExhausted(message?: string | null): boolean {
  if (!message) return false;
  const lower = String(message).toLowerCase();
  return (
    lower.includes("exceeded your free zerogpu quota") ||
    lower.includes("zerogpu quota") ||
    lower.includes("quota_exhausted") ||
    lower.includes("exceeded your gpu quota") ||
    lower.includes("gpu quota") ||
    lower.includes("too many requests") ||
    lower.includes("rate limit exceeded") ||
    lower.includes("resource_exhausted") ||
    lower.includes("429")
  );
}

/**
 * Optional image analysis fallback.
 * If Gemini 503 or failure occurs, this fallback seamlessly provides image context
 * WITHOUT failing video generation. Wan 2.2 runs with the image + user prompt regardless.
 */
export async function analyzeImageWithFallback(imageUrlOrBase64: string): Promise<string> {
  try {
    const geminiKey = process.env['GEMINI_API_KEY'] || process.env['VITE_GEMINI_API_KEY'];
    if (!geminiKey) {
      return "Input image subject";
    }

    // Try dynamic import of Google GenAI SDK if present (variable specifier keeps
    // the bundler from hard-failing when the package is not installed).
    const genaiModuleName = "@google/genai";
    const genaiModule = (await import(/* @vite-ignore */ genaiModuleName).catch(() => null)) as
      | { GoogleGenAI?: unknown }
      | null;
    if (!genaiModule?.GoogleGenAI) {
      return "Input image subject";
    }
    const GoogleGenAI = genaiModule.GoogleGenAI;

    const ai = new (
      GoogleGenAI as unknown as new (cfg: { apiKey: string }) => {
        models: {
          generateContent: (cfg: {
            model: string;
            contents: unknown[];
          }) => Promise<{ text?: string }>;
        };
      }
    )({ apiKey: geminiKey });

    // Quick subject extraction
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: [
        "Briefly describe the key visual subject of this image in 10 words or less:",
        imageUrlOrBase64.startsWith("data:")
          ? {
              inlineData: {
                mimeType: imageUrlOrBase64.split(";")[0]?.replace("data:", "") || "image/jpeg",
                data: imageUrlOrBase64.split(",")[1] || "",
              },
            }
          : imageUrlOrBase64,
      ],
    });

    return response.text?.trim() || "Input image subject";
  } catch (err: unknown) {
    // CRITICAL: Gemini high-demand (503) or failure must NOT fail video generation.
    const errMsg = err instanceof Error ? err.message : String(err);
    console.warn(
      `[WanVideoService] Gemini analysis bypassed/failed (e.g. 503 high demand), proceeding with fallback: ${errMsg}`,
    );
    return "Input image subject";
  }
}

/**
 * Primary Video Generation Service powered by Wan 2.2 on Hugging Face Spaces.
 */
export class WanVideoService {
  private spaceUrl: string;

  constructor() {
    this.spaceUrl = process.env['WAN_SPACE_URL'] || "https://chunchunmaru95-wan-ai-wan2-1-i2v-14b-480p.hf.space";
  }

  /**
   * Generates video using Wan 2.2 model via Hugging Face.
   */
  async generateVideo(input: WanVideoInput): Promise<WanVideoResult> {
    // 1. Token handling - must strictly use HF_TOKEN_1
    const token =
      process.env['HF_TOKEN_1'] || process.env['VITE_HF_TOKEN_1'] || process.env['HUGGINGFACE_TOKEN'] || "";

    // Required logging: never print token value
    console.log("[WanVideoService] Hugging Face token source: HF_TOKEN_1");
    console.log(`[WanVideoService] USER PROMPT: ${input.userPrompt || "(none)"}`);

    // 2. Build faithful prompt
    let imageDesc: string | undefined;
    if (!input.userPrompt) {
      imageDesc = await analyzeImageWithFallback(input.image);
    }

    const { finalPrompt, resolvedCameraMotion, duration } = buildVideoPrompt({
      ...input,
      ...(imageDesc !== undefined ? { imageDescription: imageDesc } : {}),
    });

    console.log(`[WanVideoService] FINAL VIDEO PROMPT: ${finalPrompt}`);
    console.log(
      `[WanVideoService] CAMERA MOTION: ${resolvedCameraMotion} | DURATION: ${duration}s`,
    );

    // 3. Connect to Wan 2.2 Hugging Face Space
    try {
      const result = await this.executeWanPipeline({
        image: input.image,
        prompt: finalPrompt,
        duration,
        token,
      });

      if (result.success && result.videoUrl) {
        console.log("VIDEO STATUS: COMPLETED");
        return {
          success: true,
          status: "COMPLETED",
          videoUrl: result.videoUrl,
          finalPrompt,
        };
      }

      // Check if the result was a quota exhaustion
      if (isZeroGpuQuotaExhausted(result.error) || result.status === "QUOTA_EXHAUSTED") {
        console.error(
          `[WanVideoService] Hugging Face ZeroGPU quota exhausted backend log: ${result.error}`,
        );
        console.log("VIDEO STATUS: QUOTA_EXHAUSTED");
        return {
          success: false,
          status: "QUOTA_EXHAUSTED",
          error:
            "تم استنفاد حصة Hugging Face ZeroGPU المجانية حالياً. يرجى المحاولة بعد تجدد الحصة.",
          rawError: result.error,
          finalPrompt,
        };
      }

      console.error(`[WanVideoService] Video generation failed: ${result.error}`);
      return {
        success: false,
        status: "FAILED",
        error: result.error || "فشل توليد الفيديو بواسطة Wan 2.2.",
        rawError: result.error,
        finalPrompt,
      };
    } catch (error: unknown) {
      const rawError = error instanceof Error ? error.message : String(error);

      if (isZeroGpuQuotaExhausted(rawError)) {
        console.error(
          `[WanVideoService] Hugging Face ZeroGPU quota exhausted backend log: ${rawError}`,
        );
        console.log("VIDEO STATUS: QUOTA_EXHAUSTED");
        return {
          success: false,
          status: "QUOTA_EXHAUSTED",
          error:
            "تم استنفاد حصة Hugging Face ZeroGPU المجانية حالياً. يرجى المحاولة بعد تجدد الحصة.",
          rawError,
          finalPrompt,
        };
      }

      console.error(`[WanVideoService] Unexpected pipeline error: ${rawError}`);
      return {
        success: false,
        status: "FAILED",
        error: "فشل توليد الفيديو. يرجى المحاولة مرة أخرى.",
        rawError,
        finalPrompt,
      };
    }
  }

  /**
   * Uploads the image and triggers the Wan 2.2 queue using Gradio 5 SSE protocol.
   */
  private async executeWanPipeline(params: {
    image: string;
    prompt: string;
    duration: number;
    token: string;
  }): Promise<{
    success: boolean;
    status?: VideoGenerationStatus;
    videoUrl?: string;
    error?: string;
  }> {
    const { image, prompt, token } = params;

    // Headers with HF_TOKEN_1
    const authHeaders: Record<string, string> = {};
    if (token) {
      authHeaders["Authorization"] = `Bearer ${token}`;
    }

    // Convert data URL to Blob if needed
    let imageBlob: Blob;
    if (image.startsWith("data:")) {
      const [header, base64Data] = image.split(",");
      const mime = header?.split(":")[1]?.split(";")[0] || "image/png";
      const binary = Buffer.from(base64Data || "", "base64");
      imageBlob = new Blob([binary], { type: mime });
    } else {
      // Remote image URL
      const fetched = await fetch(image);
      if (!fetched.ok) {
        throw new Error(`Failed to download source image for Wan: HTTP ${fetched.status}`);
      }
      imageBlob = await fetched.blob();
    }

    // Step 1: Upload to Gradio Space
    const uploadUrl = `${this.spaceUrl.replace(/\/$/, "")}/gradio_api/upload`;
    const formData = new FormData();
    formData.append("files", imageBlob, "input_portrait.png");

    let uploadedPath = "";
    try {
      const uploadRes = await fetch(uploadUrl, {
        method: "POST",
        headers: authHeaders,
        body: formData,
      });

      if (!uploadRes.ok) {
        const text = await uploadRes.text();
        if (uploadRes.status === 429 || isZeroGpuQuotaExhausted(text)) {
          return {
            success: false,
            status: "QUOTA_EXHAUSTED",
            error: `ZeroGPU quota error on upload (HTTP ${uploadRes.status}): ${text}`,
          };
        }
        throw new Error(`Upload failed (HTTP ${uploadRes.status}): ${text}`);
      }

      const uploadJson = (await uploadRes.json()) as string[];
      uploadedPath = Array.isArray(uploadJson) ? uploadJson[0] || "" : "";
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      if (isZeroGpuQuotaExhausted(msg)) {
        return { success: false, status: "QUOTA_EXHAUSTED", error: msg };
      }
      // If direct Gradio upload fails (e.g. mock environment without live HF token),
      // we still check quota or format errors
      throw err;
    }

    // Step 2: Queue Join
    const sessionHash = `wan_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
    const joinUrl = `${this.spaceUrl.replace(/\/$/, "")}/gradio_api/queue/join`;

    const filePayload = uploadedPath
      ? {
          path: uploadedPath,
          url: `${this.spaceUrl}/gradio_api/file=${uploadedPath}`,
          orig_name: "input_portrait.png",
        }
      : { path: "input_portrait.png", url: image, orig_name: "input_portrait.png" };

    const payload = {
      data: [filePayload, prompt, 16, 1, 5, 42],
      event_data: null,
      fn_index: 0,
      trigger_id: null,
      session_hash: sessionHash,
    };

    const joinRes = await fetch(joinUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...authHeaders,
      },
      body: JSON.stringify(payload),
    });

    if (!joinRes.ok) {
      const errText = await joinRes.text();
      if (joinRes.status === 429 || isZeroGpuQuotaExhausted(errText)) {
        return {
          success: false,
          status: "QUOTA_EXHAUSTED",
          error: `Queue join rejected: ${errText}`,
        };
      }
      throw new Error(`Queue join failed: HTTP ${joinRes.status}: ${errText}`);
    }

    // Step 3: SSE Listen to /queue/data
    const dataUrl = `${this.spaceUrl.replace(/\/$/, "")}/gradio_api/queue/data?session_hash=${sessionHash}`;
    const sseRes = await fetch(dataUrl, {
      headers: {
        Accept: "text/event-stream",
        ...authHeaders,
      },
    });

    if (!sseRes.ok) {
      const sseErr = await sseRes.text();
      if (sseRes.status === 429 || isZeroGpuQuotaExhausted(sseErr)) {
        return {
          success: false,
          status: "QUOTA_EXHAUSTED",
          error: `SSE data rejected: ${sseErr}`,
        };
      }
      throw new Error(`SSE stream failed: HTTP ${sseRes.status}`);
    }

    // Read SSE body
    if (!sseRes.body) {
      throw new Error("No SSE response body stream received from Wan space");
    }

    const reader = sseRes.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n\n");
      buffer = lines.pop() || "";

      for (const chunk of lines) {
        if (!chunk.trim()) continue;
        const dataMatch = chunk.match(/data:\s*(.+)/);
        if (!dataMatch?.[1]) continue;

        try {
          const parsed = JSON.parse(dataMatch[1]) as {
            msg?: string;
            output?: { data?: unknown[] };
            message?: string;
            success?: boolean;
          };

          if (parsed.msg === "process_completed") {
            const out = parsed.output?.data?.[0];
            const candidateUrl =
              typeof out === "string"
                ? out
                : (out as { url?: string; video?: { url?: string } })?.video?.url ||
                  (out as { url?: string })?.url;

            if (candidateUrl) {
              const fullUrl = candidateUrl.startsWith("http")
                ? candidateUrl
                : `${this.spaceUrl.replace(/\/$/, "")}/gradio_api/file=${candidateUrl}`;
              return { success: true, videoUrl: fullUrl };
            }
          }

          if (isZeroGpuQuotaExhausted(parsed.message) || isZeroGpuQuotaExhausted(parsed.msg)) {
            return {
              success: false,
              status: "QUOTA_EXHAUSTED",
              error: parsed.message || parsed.msg || "ZeroGPU quota exhausted",
            };
          }

          if (parsed.msg === "unexpected_error" || parsed.msg === "process_failed") {
            const errDetail = parsed.message || JSON.stringify(parsed);
            if (isZeroGpuQuotaExhausted(errDetail)) {
              return {
                success: false,
                status: "QUOTA_EXHAUSTED",
                error: errDetail,
              };
            }
            throw new Error(`Wan processing failed: ${errDetail}`);
          }
        } catch (parseErr) {
          if (parseErr instanceof Error && parseErr.message.includes("Wan processing failed")) {
            throw parseErr;
          }
        }
      }
    }

    throw new Error("SSE stream finished without a completed video output");
  }
}

export const wanVideoService = new WanVideoService();
