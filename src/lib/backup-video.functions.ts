import { createServerFn } from "@tanstack/react-start";

export interface StartBackupVideoInput {
  image: string;
  prompt: string;
  duration?: number;
  aspectRatio?: "16:9" | "9:16" | "1:1";
  speechText?: string;
  voice?: "male" | "female";
}

export interface StartBackupVideoResult {
  ok: boolean;
  id?: string;
  error?: string;
}

export interface CheckBackupVideoResult {
  status: "pending" | "processing" | "completed" | "failed";
  videoUrl?: string;
  error?: string;
}

export const startBackupVideo = createServerFn({ method: "POST" })
  .validator((data: StartBackupVideoInput) => data)
  .handler(async ({ data }): Promise<StartBackupVideoResult> => {
    try {
      const { startVideoGeneration } = await import("@/server/video-service");
      let cleanBase64 = data.image;
      let mimeType = "image/png";
      if (cleanBase64.startsWith("data:")) {
        const parts = cleanBase64.split(",");
        const header = parts[0];
        cleanBase64 = parts[1] || "";
        const m = header?.match(/data:(.*?);/);
        if (m && m[1]) mimeType = m[1];
      }

      const promptWithSpeech = data.speechText
        ? `${data.prompt || "Talking character portrait animation"}. Spoken dialogue in natural voice: "${data.speechText}". Lip-sync aligned speaking animation.`
        : data.prompt || "Cinematic character portrait animation";

      const startRes = await startVideoGeneration({
        imageBase64: cleanBase64,
        mimeType,
        prompt: promptWithSpeech,
        durationSeconds: data.duration || 5,
        aspectRatio: data.aspectRatio || "1:1",
      });

      if (!startRes.ok || !startRes.operationName) {
        return {
          ok: false,
          error: startRes.message || startRes.error || "Failed to start video generation",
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
    try {
      const { checkVideoStatus, getWanVideoBuffer } = await import("@/server/video-service");
      const status = await checkVideoStatus(data.id);

      if (status.error) {
        return {
          status: "failed",
          error: status.error,
        };
      }

      if (status.done && status.videoUri) {
        const buf = getWanVideoBuffer(data.id);
        if (buf) {
          return {
            status: "completed",
            videoUrl: `data:video/mp4;base64,${buf.toString("base64")}`,
          };
        }
        return {
          status: "completed",
          videoUrl: status.videoUri,
        };
      }

      return {
        status: "processing",
      };
    } catch (err) {
      return {
        status: "failed",
        error: (err as Error)?.message || String(err),
      };
    }
  });
