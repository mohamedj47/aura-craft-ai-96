import { startWanVideo, getWanJob, getWanVideoBuffer } from "./wan-video-service";
import { isQuotaExhaustedError, logVideoEvent } from "./video-quota";
import {
  type CameraMotion,
  type MotionLevel,
  type CinematicStyle,
  buildVideoPrompt,
  inferAnalysisFromContext,
} from "@/lib/video-prompt";

export interface StartVideoRequest {
  imageBase64: string;
  mimeType?: string;
  prompt: string;
  durationSeconds?: number;
  aspectRatio?: "16:9" | "9:16" | "1:1";
  resolution?: "720p" | "1080p";
  analysis?: ImageAnalysisResult;
  userPrompt?: string;
  cameraMotion?: string;
  motionLevel?: string;
  style?: string;
}

export interface ImageAnalysisResult {
  hasPerson: boolean;
  hasMultiplePeople: boolean;
  pose:
    | "standing"
    | "sitting"
    | "walking"
    | "looking_at_camera"
    | "close_up_portrait"
    | "full_body"
    | "general_subject";
  isLookingAtCamera: boolean;
  hasClearFace: boolean;
  isFullBody: boolean;
  mainSubjectDescription: string;
  environmentDescription: string;
  hairClothingDescription: string;
  suggestedMotion: string;
}

export async function analyzeImageForVideo(
  _imageBase64: string,
  _mimeType?: string,
): Promise<ImageAnalysisResult> {
  const fallbackAnalysis: ImageAnalysisResult = {
    hasPerson: true,
    hasMultiplePeople: false,
    pose: "standing",
    isLookingAtCamera: true,
    hasClearFace: true,
    isFullBody: false,
    mainSubjectDescription: "Main character",
    environmentDescription:
      "Surrounding ambient environment with subtle breeze and atmospheric lighting",
    hairClothingDescription: "Natural breeze in hair strands and subtle cloth fold movement",
    suggestedMotion:
      "Subtle natural breathing, realistic blinking, slight head movement, and gentle posture adjustment.",
  };

  return fallbackAnalysis;
}

export interface GenerateVideoParams {
  image: string;
  userPrompt?: string;
  uiDuration?: 5 | 10;
  uiCameraMotion?: string;
  uiMotionLevel?: string;
  uiStyle?: string;
  uiAspectRatio?: "16:9" | "9:16" | "1:1";
}

export interface GenerateVideoResult {
  success: boolean;
  videoUrl?: string;
  finalPrompt?: string;
  error?: string;
  isQuota?: boolean;
}

/**
 * Direct Image-to-Video generation using Wan 2.2
 */
export async function generateVideo(params: GenerateVideoParams): Promise<GenerateVideoResult> {
  let cleanBase64 = params.image;
  let mime = "image/jpeg";

  if (cleanBase64.startsWith("data:")) {
    const commaIdx = cleanBase64.indexOf(",");
    if (commaIdx !== -1) {
      const header = cleanBase64.substring(0, commaIdx);
      mime = header.split(":")[1]?.split(";")[0] || "image/jpeg";
      cleanBase64 = cleanBase64.substring(commaIdx + 1);
    }
  }

  const analysis = inferAnalysisFromContext(params.userPrompt);
  const prompt = buildVideoPrompt(
    {
      duration: (params.uiDuration === 10 ? "8" : "5") as "5" | "8",
      cameraMotion: (params.uiCameraMotion as CameraMotion) || "none",
      motionLevel: (params.uiMotionLevel as MotionLevel) || "medium",
      style: (params.uiStyle as CinematicStyle) || "cinematic_realistic",
      aspectRatio: (params.uiAspectRatio as "16:9" | "9:16" | "1:1") || "1:1",
      isAuto: false,
      userPrompt: params.userPrompt,
    },
    analysis,
  );

  const startRes = await startWanVideo({
    imageBase64: cleanBase64,
    mimeType: mime,
    prompt,
    userPrompt: params.userPrompt,
    durationSeconds: params.uiDuration || 5,
    aspectRatio: params.uiAspectRatio,
    cameraMotion: params.uiCameraMotion,
    motionLevel: params.uiMotionLevel,
    style: params.uiStyle,
  });

  if (!startRes.ok || !startRes.operationName) {
    return {
      success: false,
      error: startRes.message || startRes.error || "Failed to start Wan 2.2 video generation",
      isQuota: startRes.isQuota ?? false,
      finalPrompt: prompt,
    };
  }

  const opName = startRes.operationName;
  const maxWaitMs = 120_000;
  const pollIntervalMs = 3000;
  const startTime = Date.now();

  while (Date.now() - startTime < maxWaitMs) {
    await new Promise((resolve) => setTimeout(resolve, pollIntervalMs));
    const job = getWanJob(opName);
    if (!job) {
      return { success: false, error: "Video job lost", finalPrompt: prompt };
    }
    if (job.status === "done" && job.videoUrl) {
      return { success: true, videoUrl: job.videoUrl, finalPrompt: prompt };
    }
    if (job.status === "failed") {
      return {
        success: false,
        error: job.error || "Wan 2.2 generation failed",
        isQuota: job.isQuota || job.errorCode === "QUOTA_EXHAUSTED",
        finalPrompt: prompt,
      };
    }
  }

  return { success: false, error: "Generation timed out", finalPrompt: prompt };
}

export async function startVideoGeneration(req: StartVideoRequest) {
  // Clean base64 string
  let cleanBase64 = req.imageBase64;
  if (cleanBase64.includes("base64,")) {
    cleanBase64 = cleanBase64.split("base64,")[1] || cleanBase64;
  }

  const mime = req.mimeType || "image/jpeg";
  const userPromptText = req.userPrompt?.trim();

  console.log(
    `\n========================================\n` +
      `USER PROMPT:\n${userPromptText || "(None)"}\n\n` +
      `FINAL VIDEO PROMPT:\n${req.prompt}\n\n` +
      `PRIMARY ENGINE: Hugging Face / Wan 2.2 I2V\n` +
      `========================================\n`,
  );

  const videoParams = {
    imageBase64: cleanBase64,
    mimeType: mime,
    prompt: req.prompt,
    ...(userPromptText ? { userPrompt: userPromptText } : {}),
    ...(req.durationSeconds ? { durationSeconds: req.durationSeconds } : {}),
    ...(req.aspectRatio ? { aspectRatio: req.aspectRatio } : {}),
    ...(req.cameraMotion ? { cameraMotion: req.cameraMotion } : {}),
    ...(req.motionLevel ? { motionLevel: req.motionLevel } : {}),
    ...(req.style ? { style: req.style } : {}),
  };

  try {
    // Primary Engine: Hugging Face / Wan 2.2 I2V (100% Free ZeroGPU)
    console.log("[VideoService] VIDEO PROVIDER: PRIMARY");
    logVideoEvent("PRIMARY_STARTED");
    const wanResult = await startWanVideo(videoParams);

    if (wanResult.ok && wanResult.operationName) {
      console.log(`[VideoService] Dispatched Wan 2.2 job: ${wanResult.operationName}`);
      return {
        ok: true,
        operationName: wanResult.operationName,
        engine: "wan2.2",
      };
    }

    const isQuota =
      wanResult.isQuota ||
      wanResult.error === "QUOTA_EXHAUSTED" ||
      isQuotaExhaustedError(wanResult.message, undefined, wanResult.error);

    if (isQuota) {
      logVideoEvent("PRIMARY_QUOTA_EXHAUSTED");
      return {
        ok: false,
        error: "QUOTA_EXHAUSTED",
        message:
          "تم استنفاد حصة Hugging Face ZeroGPU المجانية حالياً. يرجى المحاولة بعد تجدد الحصة.",
        isQuota: true,
      };
    }

    return {
      ok: false,
      error: wanResult.error || "wan_dispatch_failed",
      message:
        wanResult.message ||
        "تعذر بدء توليد الفيديو بواسطة محرك Wan 2.2. يرجى التحقق من اتصال الإنترنت والمحاولة مجدداً.",
    };
  } catch (err: unknown) {
    const errorMsg = (err as Error)?.message || String(err);
    console.warn("[VideoService] Video generation request error raw:", errorMsg);

    const isQuota = isQuotaExhaustedError(err);
    if (isQuota) {
      logVideoEvent("PRIMARY_QUOTA_EXHAUSTED");
      return {
        ok: false,
        error: "QUOTA_EXHAUSTED",
        message:
          "تم استنفاد حصة Hugging Face ZeroGPU المجانية حالياً. يرجى المحاولة بعد تجدد الحصة.",
        isQuota: true,
      };
    }

    return {
      ok: false,
      error: "generation_failed",
      message: `فشل طلب توليد الفيديو: ${errorMsg}`,
    };
  }
}

export async function checkVideoStatus(operationName: string) {
  try {
    // 1. Check if this is a Wan 2.2 job
    if (operationName.startsWith("wan_")) {
      const job = getWanJob(operationName);
      if (!job) {
        return {
          ok: false,
          error: "not_found",
          message: "لم يتم العثور على مهمة التوليد أو انتهت صلاحيتها",
        };
      }

      if (job.status === "done") {
        return {
          ok: true,
          done: true,
          videoUri: `/api/video/stream?uri=${encodeURIComponent(job.id)}`,
        };
      }

      if (job.status === "failed") {
        return {
          ok: true,
          done: false,
          error: job.error || "تعذر إكمال توليد الفيديو عبر محرك Wan 2.2",
          isQuota: job.isQuota || job.errorCode === "QUOTA_EXHAUSTED",
          errorCode: job.errorCode,
        };
      }

      return {
        ok: true,
        done: false,
        progress: job.progress,
      };
    }

    return {
      ok: false,
      error: "not_found",
      message: "لم يتم العثور على مهمة التوليد أو انتهت صلاحيتها",
    };
  } catch (err: unknown) {
    const errorMsg = (err as Error)?.message || String(err);
    console.warn("[VideoService] Video status polling note:", errorMsg);
    return {
      ok: false,
      error: "polling_failed",
      message: errorMsg,
    };
  }
}

export async function streamVideoFromUri(videoUri: string): Promise<Response> {
  try {
    // 1. Check if this is a Wan 2.2 job stream
    let jobId: string | null = null;
    if (videoUri.startsWith("wan_")) {
      jobId = videoUri;
    } else if (videoUri.includes("jobId=")) {
      const match = videoUri.match(/jobId=([^&]+)/);
      if (match?.[1]) jobId = match[1];
    } else if (videoUri.includes("uri=")) {
      const match = videoUri.match(/uri=([^&]+)/);
      if (match?.[1]) {
        const val = decodeURIComponent(match[1]);
        if (val.startsWith("wan_")) jobId = val;
      }
    }

    if (jobId) {
      const buffer = getWanVideoBuffer(jobId);
      if (buffer) {
        return new Response(new Uint8Array(buffer), {
          status: 200,
          headers: {
            "Content-Type": "video/mp4",
            "Content-Disposition": 'attachment; filename="wan2-cinematic-video.mp4"',
            "Content-Length": String(buffer.byteLength),
            "Cache-Control": "public, max-age=3600",
          },
        });
      }

      const job = getWanJob(jobId);
      if (job?.videoUrl) {
        const remoteRes = await fetch(job.videoUrl);
        if (remoteRes.ok) {
          const arrayBuf = await remoteRes.arrayBuffer();
          return new Response(new Uint8Array(arrayBuf), {
            status: 200,
            headers: {
              "Content-Type": "video/mp4",
              "Content-Disposition": 'attachment; filename="wan2-cinematic-video.mp4"',
              "Content-Length": String(arrayBuf.byteLength),
              "Cache-Control": "public, max-age=3600",
            },
          });
        }
      }

      return new Response("Wan 2.2 video file not ready or expired", { status: 404 });
    }

    // 2. Direct HTTP video URL (e.g. Hugging Face Space file)
    if (videoUri.startsWith("http://") || videoUri.startsWith("https://")) {
      const isGoogleUri = videoUri.includes("generativelanguage.googleapis.com");
      const apiKey = process.env["GEMINI_API_KEY"] || process.env["GOOGLE_API_KEY"];

      const fetchHeaders: Record<string, string> = {};
      let fetchUrl = videoUri;

      if (isGoogleUri && apiKey) {
        fetchHeaders["x-goog-api-key"] = apiKey;
        fetchUrl = videoUri.includes("key=")
          ? videoUri
          : `${videoUri}${videoUri.includes("?") ? "&" : "?"}key=${apiKey}`;
      }

      const videoRes = await fetch(fetchUrl, { headers: fetchHeaders });
      if (!videoRes.ok) {
        return new Response("Failed to fetch generated video", { status: videoRes.status });
      }

      const videoBlob = await videoRes.blob();
      return new Response(videoBlob, {
        status: 200,
        headers: {
          "Content-Type": "video/mp4",
          "Content-Disposition": 'attachment; filename="cinematic-video.mp4"',
          "Cache-Control": "public, max-age=3600",
        },
      });
    }

    return new Response("Invalid video URI", { status: 400 });
  } catch (err: unknown) {
    console.error("[VideoService] Video streaming error:", err);
    return new Response("Video stream download error", { status: 500 });
  }
}
