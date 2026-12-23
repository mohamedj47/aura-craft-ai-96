import { createServerFn } from "@tanstack/react-start";

declare const __CLOUDFLARE_BUILD__: boolean;

export interface StartBackupVideoInput {
  image: string;
  prompt: string;
  duration?: number;
  aspectRatio?: "16:9" | "9:16" | "1:1";
  speechText?: string;
  voice?: string;
  voiceStyle?: string;
  dialectMode?: string;
  cameraMotion?: string;
  motionLevel?: string;
  style?: string;
  qualityMode?: string;
  hfToken?: string;
}

export interface StartBackupVideoResult {
  ok: boolean;
  id?: string;
  error?: string;
  isQuota?: boolean;
  isZeroGpuUnavailable?: boolean;
  fallbackAvailable?: boolean;
  requestedDuration?: number;
  requestedGpuSeconds?: number;
  availableGpuSeconds?: number;
  fallbackDuration?: number;
  fallbackGpuSeconds?: number;
}

export interface CheckBackupVideoResult {
  status: "pending" | "processing" | "completed" | "failed";
  progress?: number;
  videoUrl?: string;
  hasAudio?: boolean;
  error?: string;
  isQuota?: boolean;
  isZeroGpuUnavailable?: boolean;
}

export const startBackupVideo = createServerFn({ method: "POST" })
  .validator((data: StartBackupVideoInput) => data)
  .handler(async ({ data }): Promise<StartBackupVideoResult> => {
    // Cloudflare proxies /_serverFn to Vercel; never bundle Node media code here.
    if (__CLOUDFLARE_BUILD__) {
      return {
        ok: false,
        error: "Backup video generation must be executed by the configured backend.",
      };
    }

    try {
      const { startVideoGeneration } = await import("@/server/video-service");
      const rawImage = (data.image || "").trim();

      if (!rawImage) {
        return {
          ok: false,
          error: "يرجى اختيار صورة أولاً قبل بدء توليد الفيديو.",
        };
      }

      if (rawImage.startsWith("blob:")) {
        return {
          ok: false,
          error:
            "تعذر قراءة رابط الصورة المؤقت (blob). يرجى إعادة اختيار الصورة والمحاولة مرة أخرى.",
        };
      }

      let cleanBase64 = rawImage;
      let imageUrl: string | undefined;
      let mimeType = "image/png";

      if (
        rawImage.startsWith("http://") ||
        rawImage.startsWith("https://") ||
        (rawImage.startsWith("/") && !rawImage.startsWith("/9j/"))
      ) {
        imageUrl = rawImage;
        cleanBase64 = "";
      } else if (rawImage.startsWith("data:")) {
        const parts = rawImage.split(",");
        const header = parts[0];
        cleanBase64 = parts[1] || "";
        const m = header?.match(/data:(.*?);/);
        if (m && m[1]) mimeType = m[1];
      }

      const cleanPrompt = (data.prompt || "").trim();
      const startRes = await startVideoGeneration({
        imageBase64: cleanBase64,
        imageUrl,
        mimeType,
        prompt:
          cleanPrompt ||
          "Subtle natural blinking, gentle breathing, and lifelike portrait expression",
        userPrompt: cleanPrompt || undefined,
        speechText: data.speechText,
        voice: data.voice,
        voiceStyle: data.voiceStyle,
        dialectMode: data.dialectMode,
        durationSeconds: data.duration || 5,
        aspectRatio: data.aspectRatio || "1:1",
        cameraMotion: data.cameraMotion,
        motionLevel: data.motionLevel,
        style: data.style,
        qualityMode: data.qualityMode,
        hfToken: data.hfToken,
      });

      if (!startRes.ok || !startRes.operationName) {
        return {
          ok: false,
          error: startRes.message || startRes.error || "Failed to start video generation",
          isQuota: startRes.isQuota,
          isZeroGpuUnavailable: startRes.isZeroGpuUnavailable,
          fallbackAvailable: startRes.fallbackAvailable,
          requestedDuration: startRes.requestedDuration,
          requestedGpuSeconds: startRes.requestedGpuSeconds,
          availableGpuSeconds: startRes.availableGpuSeconds,
          fallbackDuration: startRes.fallbackDuration,
          fallbackGpuSeconds: startRes.fallbackGpuSeconds,
        };
      }

      return {
        ok: true,
        id: startRes.operationName,
      };
    } catch (err) {
      return {
        ok: false,
        error: (err as Error)?.message || String(err),
      };
    }
  });

export const checkBackupVideo = createServerFn({ method: "POST" })
  .validator((data: { id: string }) => data)
  .handler(async ({ data }): Promise<CheckBackupVideoResult> => {
    // Cloudflare proxies /_serverFn to Vercel; never bundle Node media code here.
    if (__CLOUDFLARE_BUILD__) {
      return {
        status: "failed",
        error: "Backup video status must be checked by the configured backend.",
      };
    }

    try {
      const { checkVideoStatus } = await import("@/server/video-service");
      const status = await checkVideoStatus(data.id);

      if (status.error) {
        return {
          status: "failed",
          error: status.error,
          isQuota: Boolean(status.isQuota),
          isZeroGpuUnavailable: Boolean(status.isZeroGpuUnavailable),
        };
      }

      if (status.done && status.videoUri) {
        return {
          status: "completed",
          progress: 100,
          hasAudio: Boolean(status.hasAudio),
          videoUrl: status.videoUri,
        };
      }

      return {
        status: "processing",
        progress: typeof status.progress === "number" ? status.progress : undefined,
      };
    } catch (err) {
      return {
        status: "failed",
        error: (err as Error)?.message || String(err),
      };
    }
  });
