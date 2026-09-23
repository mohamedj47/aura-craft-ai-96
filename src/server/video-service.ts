import { wanVideoService, type WanVideoInput, type WanVideoResult } from "./wan-video-service";

export type GenerateVideoRequest = WanVideoInput;

export type GenerateVideoResponse = WanVideoResult;

/**
 * Main Video Service orchestrator.
 * Enforces:
 * 1. Wan 2.2 as the single authentic AI video provider (PRIMARY).
 * 2. ZERO Fake Video Fallbacks (no canvas, no CSS, no pan/zoom, no secondary fake renderer).
 * 3. Transparent Hugging Face ZeroGPU quota reporting.
 */
export async function generateVideo(request: GenerateVideoRequest): Promise<GenerateVideoResponse> {
  // Required log
  console.log("[VideoService] VIDEO PROVIDER: PRIMARY");

  // Call Wan 2.2 Primary Video Generator
  const result = await wanVideoService.generateVideo(request);

  // If Wan failed due to quota exhaustion or any other reason, DO NOT use any fake fallback!
  if (result.status === "QUOTA_EXHAUSTED") {
    // Already logged "VIDEO STATUS: QUOTA_EXHAUSTED" in wanVideoService
    return {
      success: false,
      status: "QUOTA_EXHAUSTED",
      error: "تم استنفاد حصة Hugging Face ZeroGPU المجانية حالياً. يرجى المحاولة بعد تجدد الحصة.",
      rawError: result.rawError,
      finalPrompt: result.finalPrompt,
    };
  }

  if (!result.success) {
    // Provider failure or authentication failure: NO fake video fallback
    return {
      success: false,
      status: result.status || "FAILED",
      error: result.error || "فشل توليد الفيديو بواسطة Wan 2.2.",
      rawError: result.rawError,
      finalPrompt: result.finalPrompt,
    };
  }

  return result;
}

export const videoService = {
  generateVideo,
};
