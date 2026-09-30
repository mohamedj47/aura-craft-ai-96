/**
 * Wan 2.2 14B Image-to-Video Engine Service
 *
 * Model: Wan-AI/Wan2.2-I2V-A14B-Diffusers with Lightning LoRA (distilled for 4-step fast inference)
 * Host: Public ZeroGPU Gradio Space (Open Source, Free, No API Key required)
 * Output: Authentic 720p/480p MP4 Video with true character and subject kinematics
 */

import fs from "fs";
import path from "path";
import { isQuotaExhaustedError, logVideoEvent } from "./video-quota";

export interface WanVideoParams {
  imageBase64: string;
  mimeType?: string | undefined;
  prompt: string;
  userPrompt?: string | undefined;
  durationSeconds?: number | undefined;
  aspectRatio?: string | undefined;
  cameraMotion?: string | undefined;
  motionLevel?: string | undefined;
  style?: string | undefined;
  hfToken?: string | undefined;
}

export interface WanVideoJob {
  id: string;
  status: "pending" | "running" | "done" | "failed";
  progress: number;
  videoUrl: string | null;
  videoBuffer: Buffer | null;
  error: string | null;
  createdAt: number;
  prompt: string;
  provider?: "primary";
  params?: WanVideoParams;
  isQuota?: boolean;
  errorCode?: string;
}

export const CACHE_DIR = "/tmp/wan_cache";
try {
  if (!fs.existsSync(CACHE_DIR)) {
    fs.mkdirSync(CACHE_DIR, { recursive: true });
  }
} catch {
  // ignore
}

declare global {
  var __wanVideoJobs: Map<string, WanVideoJob> | undefined;
}

export const activeJobs: Map<string, WanVideoJob> =
  globalThis.__wanVideoJobs || (globalThis.__wanVideoJobs = new Map<string, WanVideoJob>());

// Clean up stale jobs older than 60 minutes
setInterval(
  () => {
    const now = Date.now();
    for (const [id, job] of activeJobs.entries()) {
      if (now - job.createdAt > 60 * 60 * 1000) {
        activeJobs.delete(id);
      }
    }
  },
  5 * 60 * 1000,
);

const GRADIO_BASE = "https://upsampler-wan-2-2-14b-image-to-video.hf.space";

const QUOTA_MESSAGE =
  "تم استنفاد حصة Hugging Face ZeroGPU المجانية على جميع المفاتيح حالياً. يرجى المحاولة بعد تجدد الحصة.";

export interface WanStartResult {
  ok: boolean;
  operationName?: string;
  error?: string;
  message?: string;
  isQuota?: boolean;
}

/**
 * Public entry point: tries every configured Hugging Face token in rotation.
 * A token whose free ZeroGPU quota is exhausted is benched and the next key is
 * used immediately, so video generation does not stop.
 */
export async function startWanVideo(params: WanVideoParams): Promise<WanStartResult> {
  const candidates = params.hfToken
    ? [{ name: "params.hfToken", token: params.hfToken }]
    : getRotatedHfTokens();

  if (candidates.length === 0) {
    return attemptStartWanVideo(params, undefined, "none", []);
  }

  const tried: string[] = [];
  let last: WanStartResult = {
    ok: false,
    error: "QUOTA_EXHAUSTED",
    message: QUOTA_MESSAGE,
    isQuota: true,
  };

  for (const candidate of candidates) {
    tried.push(candidate.token);
    const res = await attemptStartWanVideo(params, candidate.token, candidate.name, [...tried]);
    if (res.ok) return res;
    last = res;
    if (res.isQuota) {
      markHfTokenExhausted(candidate.token);
      console.log(
        `[WanVideoService] ${candidate.name} quota exhausted — switching to the next key (${hfTokenPoolSummary()})`,
      );
      continue;
    }
    // Non-quota failure: the space itself misbehaved, another key won't help.
    return res;
  }

  return { ...last, message: last.isQuota ? QUOTA_MESSAGE : last.message };
}

async function attemptStartWanVideo(
  params: WanVideoParams,
  hfToken: string | undefined,
  tokenSource: string,
  triedTokens: string[],
  reuseOperationName?: string,
): Promise<WanStartResult> {
  try {
    let cleanBase64 = params.imageBase64;
    if (cleanBase64.includes("base64,")) {
      cleanBase64 = cleanBase64.split("base64,")[1] || cleanBase64;
    }
    const mime = params.mimeType || "image/jpeg";
    const imageBuffer = Buffer.from(cleanBase64, "base64");

    console.log(`[WanVideoService] Hugging Face token source: ${tokenSource}`);


    // 1. Upload reference image to Gradio file staging endpoint
    const form = new FormData();
    const ext = mime.includes("png") ? "png" : "jpg";
    form.append("files", new Blob([imageBuffer], { type: mime }), `reference_input.${ext}`);

    console.log("[WanVideoService] Uploading reference image to Wan 2.2 space...");
    const uploadHeaders: Record<string, string> = {};
    if (hfToken) {
      uploadHeaders["Authorization"] = `Bearer ${hfToken}`;
    }
    const uploadRes = await fetch(`${GRADIO_BASE}/gradio_api/upload`, {
      method: "POST",
      headers: uploadHeaders,
      body: form,
    });

    if (!uploadRes.ok) {
      const errText = await uploadRes.text();
      const isQuota = isQuotaExhaustedError(errText, uploadRes.status);
      if (isQuota) {
        console.log(`[WanVideoService] Wan ZeroGPU upload quota status: ${errText}`);
        logVideoEvent("PRIMARY_QUOTA_EXHAUSTED");
        return {
          ok: false,
          error: "QUOTA_EXHAUSTED",
          message:
            "تم استنفاد حصة Hugging Face ZeroGPU المجانية حالياً. يرجى المحاولة بعد تجدد الحصة.",
          isQuota: true,
        };
      }
      throw new Error(
        `Failed to upload reference image to Wan 2.2: ${uploadRes.status} ${errText}`,
      );
    }

    const uploadData = (await uploadRes.json()) as string[];
    const uploadedPath = uploadData?.[0];
    if (!uploadedPath) {
      throw new Error("Wan 2.2 upload did not return a valid server file path");
    }

    // 2. Format final prompt ensuring user prompt is foremost
    const userPrompt = (params.userPrompt || "").trim();
    let promptToSend = params.prompt.trim();
    if (userPrompt && !promptToSend.includes(userPrompt)) {
      promptToSend = `User Instruction: "${userPrompt}"\n\n${promptToSend}`;
    }

    console.log(`[WanVideoService] USER PROMPT: ${userPrompt || "(None)"}`);
    console.log(`[WanVideoService] FINAL VIDEO PROMPT: ${promptToSend}`);

    // 3. Prepare parameters for distilled Lightning LoRA Wan 2.2
    // Exact schema verified from /gradio_api/info for endpoint /generate_video
    const steps = 6;
    const duration = Math.min(5.0, Math.max(1.0, params.durationSeconds || 3.5));
    const negativePrompt =
      "色调艳丽, 过曝, 静态, 细节模糊不清, 字幕, 风格, 作品, 画作, 画面, 静止, 整体发灰, 最差质量, 低质量, JPEG压缩残留, 丑陋的, 残缺的, 多余的手指, 画得不好的手部, 画得不好的脸部, 畸形的, 毁容的, 形态畸形的肢体, 手指融合, 静止不动的画面, 杂乱的背景, 三条腿, 背景人很多, 倒着走";

    const sessionHash = Math.random().toString(36).substring(2, 13);
    const postPayload = {
      data: [
        { path: uploadedPath, meta: { _type: "gradio.FileData" } }, // [0] input_image
        promptToSend, // [1] prompt
        steps, // [2] steps (1-12, default 6)
        negativePrompt, // [3] negative_prompt
        duration, // [4] duration_seconds (0.5-5.0, default 3.5)
        1.0, // [5] guidance_scale (0.0-10.0, default 1.0)
        1.0, // [6] guidance_scale_2 (0.0-10.0, default 1.0)
        Math.floor(Math.random() * 1000000), // [7] seed (0-2147483647, default 42)
        true, // [8] randomize_seed (default true)
        null, // [9] end_image (optional first-last-frame mode, default null)
      ],
      event_data: null,
      fn_index: 0,
      api_name: "/generate_video",
      session_hash: sessionHash,
      trigger_id: null,
    };

    const reqHeaders: Record<string, string> = { "Content-Type": "application/json" };
    if (hfToken) {
      reqHeaders["Authorization"] = `Bearer ${hfToken}`;
    }

    console.log(`[WanVideoService] Submitting job to Wan 2.2 queue (session: ${sessionHash})...`);
    const joinRes = await fetch(`${GRADIO_BASE}/gradio_api/queue/join`, {
      method: "POST",
      headers: reqHeaders,
      body: JSON.stringify(postPayload),
    });

    if (!joinRes.ok) {
      const errText = await joinRes.text();
      const isQuota = isQuotaExhaustedError(errText, joinRes.status);
      if (isQuota) {
        console.log(`[WanVideoService] Wan ZeroGPU queue join quota status: ${errText}`);
        logVideoEvent("PRIMARY_QUOTA_EXHAUSTED");
        return {
          ok: false,
          error: "QUOTA_EXHAUSTED",
          message:
            "تم استنفاد حصة Hugging Face ZeroGPU المجانية حالياً. يرجى المحاولة بعد تجدد الحصة.",
          isQuota: true,
        };
      }
      throw new Error(`Wan 2.2 submission failed: ${joinRes.status} ${errText}`);
    }

    const { event_id } = (await joinRes.json()) as { event_id?: string };
    const operationName = reuseOperationName || `wan_${event_id || sessionHash}`;

    const job: WanVideoJob =
      activeJobs.get(operationName) ||
      ({
        id: operationName,
        status: "running",
        progress: 10,
        videoUrl: null,
        videoBuffer: null,
        error: null,
        createdAt: Date.now(),
        prompt: promptToSend,
        provider: "primary",
        params,
      } as WanVideoJob);
    job.status = "running";
    job.error = null;
    activeJobs.set(operationName, job);

    // 4. Start background SSE listener on queue/data
    monitorWanQueueStream(sessionHash, operationName, reqHeaders, {
      params,
      token: hfToken,
      triedTokens,
    }).catch((err) => {
      console.warn(`[WanVideoService] Stream monitor uncaught error for ${operationName}:`, err);
      if (job.status !== "done") {
        job.status = "failed";
        job.error = (err as Error)?.message || String(err);
      }
    });


    return {
      ok: true,
      operationName,
    };
  } catch (err) {
    const errorMsg = (err as Error)?.message || String(err);
    const isQuota = isQuotaExhaustedError(err);
    if (isQuota) {
      console.log(`[WanVideoService] ZeroGPU quota info: ${errorMsg}`);
      logVideoEvent("PRIMARY_QUOTA_EXHAUSTED");
      return {
        ok: false,
        error: "QUOTA_EXHAUSTED",
        message:
          "تم استنفاد حصة Hugging Face ZeroGPU المجانية حالياً. يرجى المحاولة بعد تجدد الحصة.",
        isQuota: true,
      };
    }
    console.error("[WanVideoService] Failed to start Wan video generation raw:", errorMsg);
    return {
      ok: false,
      error: "wan_generation_failed",
      message: `تعذر بدء توليد الفيديو بواسطة Wan 2.2: ${errorMsg}`,
      isQuota: false,
    };
  }
}

interface FailoverContext {
  params: WanVideoParams;
  token: string | undefined;
  triedTokens: string[];
}

/**
 * Quota ran out mid-stream: bench this key and resubmit the same job on the
 * next available key, keeping the same job id so the UI never notices.
 */
async function failoverOnQuota(
  job: WanVideoJob,
  operationName: string,
  ctx: FailoverContext,
): Promise<boolean> {
  markHfTokenExhausted(ctx.token);
  const next = getRotatedHfTokens(ctx.triedTokens)[0];
  if (!next) return false;

  console.log(
    `[WanVideoService] Mid-stream quota hit — retrying ${operationName} with ${next.name} (${hfTokenPoolSummary()})`,
  );
  const res = await attemptStartWanVideo(
    ctx.params,
    next.token,
    next.name,
    [...ctx.triedTokens, next.token],
    operationName,
  );
  if (res.ok) return true;
  if (res.isQuota) {
    markHfTokenExhausted(next.token);
    return failoverOnQuota(job, operationName, {
      ...ctx,
      token: next.token,
      triedTokens: [...ctx.triedTokens, next.token],
    });
  }
  return false;
}

async function markQuotaFailure(
  job: WanVideoJob,
  operationName: string,
  ctx: FailoverContext,
): Promise<void> {
  logVideoEvent("PRIMARY_QUOTA_EXHAUSTED");
  if (await failoverOnQuota(job, operationName, ctx)) return;
  job.status = "failed";
  job.isQuota = true;
  job.errorCode = "QUOTA_EXHAUSTED";
  job.error = QUOTA_MESSAGE;
}

async function monitorWanQueueStream(
  sessionHash: string,
  operationName: string,
  headers: Record<string, string>,
  ctx: FailoverContext,
) {
  const job = activeJobs.get(operationName);
  if (!job) return;

  const sseUrl = `${GRADIO_BASE}/gradio_api/queue/data?session_hash=${sessionHash}`;
  console.log(`[WanVideoService] Connecting to Queue SSE stream for ${operationName}...`);

  const response = await fetch(sseUrl, { headers });
  if (!response.ok || !response.body) {
    const isQuota = isQuotaExhaustedError(null, response.status);
    if (isQuota) {
      await markQuotaFailure(job, operationName, ctx);
      return;
    }
    throw new Error(`Failed to connect to Wan 2.2 SSE stream: ${response.status}`);
  }


  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() || "";

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed || !trimmed.startsWith("data:")) continue;

      const jsonStr = trimmed.replace(/^data:\s*/, "");
      if (jsonStr === "null") continue;

      try {
        const payload = JSON.parse(jsonStr);
        const msg = payload.msg;

        if (msg === "estimation") {
          job.progress = Math.min(job.progress + 5, 30);
        } else if (msg === "process_starts") {
          job.progress = 40;
        } else if (msg === "progress") {
          job.progress = Math.min(50 + Math.floor((payload.progress || 0) * 40), 90);
        } else if (msg === "process_completed") {
          if (!payload.success || payload.output?.error) {
            const errStr = payload.output?.error || payload.title || "Unknown error";
            const isQuota = isQuotaExhaustedError(errStr);
            if (isQuota) {
              console.log(`[WanVideoService] ZeroGPU quota info: ${errStr}`);
              logVideoEvent("PRIMARY_QUOTA_EXHAUSTED");
              job.status = "failed";
              job.isQuota = true;
              job.errorCode = "QUOTA_EXHAUSTED";
              job.error =
                "تم استنفاد حصة Hugging Face ZeroGPU المجانية حالياً. يرجى المحاولة بعد تجدد الحصة.";
              return;
            }

            console.warn(`[WanVideoService] Wan job failed with raw message:`, errStr);
            job.status = "failed";
            job.error = `فشل معالجة الفيديو في نموذج Wan 2.2: ${errStr}`;
            return;
          }

          const outData = payload.output?.data;
          const firstItem = Array.isArray(outData) ? outData[0] : null;
          const videoUrlCandidate =
            firstItem?.url ||
            (firstItem?.path ? `${GRADIO_BASE}/gradio_api/file=${firstItem.path}` : null) ||
            (typeof firstItem === "string" ? firstItem : null);

          if (videoUrlCandidate) {
            const remoteVideoUrl = videoUrlCandidate.startsWith("http")
              ? videoUrlCandidate
              : `${GRADIO_BASE}${videoUrlCandidate.startsWith("/") ? "" : "/"}${videoUrlCandidate}`;

            console.log(
              `[WanVideoService] Job ${operationName} successfully completed! Fetching video from:`,
              remoteVideoUrl,
            );

            const videoFetch = await fetch(remoteVideoUrl, { headers });
            if (videoFetch.ok) {
              const arrayBuf = await videoFetch.arrayBuffer();
              job.videoBuffer = Buffer.from(arrayBuf);
              job.videoUrl = remoteVideoUrl;
              job.status = "done";
              job.progress = 100;

              try {
                fs.writeFileSync(path.join(CACHE_DIR, `${operationName}.mp4`), job.videoBuffer);
              } catch (fsErr) {
                console.warn("[WanVideoService] Could not write to disk cache:", fsErr);
              }

              console.log(
                `[WanVideoService] Cached MP4 for ${operationName} (${job.videoBuffer.byteLength} bytes)`,
              );

              // Primary completed successfully
              logVideoEvent("PRIMARY_COMPLETED");
              return;
            } else {
              throw new Error(`Failed to download completed MP4 video: ${videoFetch.status}`);
            }
          } else {
            throw new Error("Wan 2.2 completed but did not return a valid video URL");
          }
        } else if (msg === "close_stream") {
          break;
        }
      } catch (e) {
        if (job.status !== "done") {
          const isQuota = isQuotaExhaustedError(e);
          if (isQuota) {
            console.log(`[WanVideoService] ZeroGPU quota info: ${String(e)}`);
            logVideoEvent("PRIMARY_QUOTA_EXHAUSTED");
            job.status = "failed";
            job.isQuota = true;
            job.errorCode = "QUOTA_EXHAUSTED";
            job.error =
              "تم استنفاد حصة Hugging Face ZeroGPU المجانية حالياً. يرجى المحاولة بعد تجدد الحصة.";
            return;
          }
          console.warn("[WanVideoService] Error in queue event handler raw:", e);
          job.status = "failed";
          job.error = (e as Error)?.message || String(e);
        }
        throw e;
      }
    }
  }

  if (job.status !== "done" && !job.error) {
    throw new Error("Wan 2.2 queue stream ended before video completion");
  }
}

export function getWanJob(operationName: string): WanVideoJob | null {
  return activeJobs.get(operationName) || null;
}

export function getWanVideoBuffer(operationName: string): Buffer | null {
  const job = activeJobs.get(operationName);
  if (job?.videoBuffer) return job.videoBuffer;

  const diskPath = path.join(CACHE_DIR, `${operationName}.mp4`);
  try {
    if (fs.existsSync(diskPath)) {
      return fs.readFileSync(diskPath);
    }
  } catch {
    // ignore
  }

  return null;
}
