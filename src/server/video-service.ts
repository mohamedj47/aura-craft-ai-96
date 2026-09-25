import { GoogleGenAI } from "@google/genai";
import { startWanVideo, getWanJob, getWanVideoBuffer } from "./wan-video-service";
import { isQuotaExhaustedError, logVideoEvent } from "./video-quota";

let aiInstance: GoogleGenAI | null = null;

function getGoogleGenAI(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;
  if (!apiKey) {
    return null;
  }
  if (!aiInstance) {
    aiInstance = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { "User-Agent": "aistudio-build" } },
    });
  }
  return aiInstance;
}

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
  imageBase64: string,
  mimeType?: string,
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

  const ai = getGoogleGenAI();
  if (!ai) {
    return fallbackAnalysis;
  }

  let cleanBase64 = imageBase64;
  if (cleanBase64.includes("base64,")) {
    cleanBase64 = cleanBase64.split("base64,")[1] || cleanBase64;
  }
  const mime = mimeType || "image/jpeg";

  try {
    const imagePart = {
      inlineData: {
        mimeType: mime,
        data: cleanBase64,
      },
    };
    const promptPart = {
      text: `Analyze this image in detail for cinematic video animation. Determine:
1. Is there a person or human subject? (hasPerson)
2. Is there more than one person? (hasMultiplePeople)
3. What is the subject's primary pose? Choose exactly one: "standing", "sitting", "walking", "looking_at_camera", "close_up_portrait", "full_body", or "general_subject".
4. Is the subject looking directly towards the camera? (isLookingAtCamera)
5. Is the face clearly visible with distinct features? (hasClearFace)
6. Is it a full body or wide shot? (isFullBody)
7. A short phrase identifying the main subject (mainSubjectDescription).
8. A short phrase describing the environment and elements that can naturally move, such as ocean waves, breeze, foliage, clouds, or ambient light (environmentDescription).
9. A short phrase describing clothing and hair dynamics (hairClothingDescription).
10. A 1-2 sentence recommendation for natural human character motion (suggestedMotion).

Return strictly valid JSON with keys: hasPerson, hasMultiplePeople, pose, isLookingAtCamera, hasClearFace, isFullBody, mainSubjectDescription, environmentDescription, hairClothingDescription, suggestedMotion.`,
    };

    let response;
    try {
      response = await ai.models.generateContent({
        model: "gemini-3.1-flash-lite",
        contents: { parts: [imagePart, promptPart] },
        config: {
          responseMimeType: "application/json",
        },
      });
    } catch {
      try {
        response = await ai.models.generateContent({
          model: "gemini-flash-latest",
          contents: { parts: [imagePart, promptPart] },
          config: {
            responseMimeType: "application/json",
          },
        });
      } catch {
        response = await ai.models.generateContent({
          model: "gemini-3.8-flash",
          contents: { parts: [imagePart, promptPart] },
          config: {
            responseMimeType: "application/json",
          },
        });
      }
    }

    const text = response.text?.trim() || "{}";
    const parsed = JSON.parse(text);

    return {
      hasPerson: parsed.hasPerson ?? true,
      hasMultiplePeople: Boolean(parsed.hasMultiplePeople),
      pose: parsed.pose || "standing",
      isLookingAtCamera: Boolean(parsed.isLookingAtCamera),
      hasClearFace: parsed.hasClearFace ?? true,
      isFullBody: Boolean(parsed.isFullBody),
      mainSubjectDescription: parsed.mainSubjectDescription || "Main subject",
      environmentDescription:
        parsed.environmentDescription ||
        "Atmospheric surrounding environment with ambient air currents",
      hairClothingDescription:
        parsed.hairClothingDescription || "Realistic movement of hair strands and clothing fabrics",
      suggestedMotion:
        parsed.suggestedMotion ||
        "Natural breathing rhythm, gentle body weight shift, realistic blinking, and small expressive head movements.",
    };
  } catch {
    return fallbackAnalysis;
  }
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
    userPrompt: userPromptText,
    durationSeconds: req.durationSeconds,
    aspectRatio: req.aspectRatio,
    cameraMotion: req.cameraMotion,
    motionLevel: req.motionLevel,
    style: req.style,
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

    // 2. Fallback to Google Veo polling if legacy operation name
    const ai = getGoogleGenAI();
    if (!ai) {
      return {
        ok: false,
        error: "polling_unavailable",
        message: "Gemini client is not configured",
      };
    }
    const opQuery = { name: operationName } as unknown as Parameters<
      typeof ai.operations.getVideosOperation
    >[0]["operation"];

    const updated = await ai.operations.getVideosOperation({
      operation: opQuery,
    });

    const done = Boolean(updated.done);
    const error = updated.error ? String(updated.error.message || updated.error) : null;
    const videoUri = updated.response?.generatedVideos?.[0]?.video?.uri || null;

    return {
      ok: true,
      done,
      error,
      videoUri,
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
      if (match) jobId = match[1];
    } else if (videoUri.includes("uri=")) {
      const match = videoUri.match(/uri=([^&]+)/);
      if (match) {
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
      const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;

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
