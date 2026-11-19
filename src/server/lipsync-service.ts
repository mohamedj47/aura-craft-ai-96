import { execFile } from "child_process";
import crypto from "crypto";
import fs from "fs";
import os from "os";
import path from "path";
import { promisify } from "util";

import { extractQuotaDetails, isQuotaExhaustedError } from "./video-quota";

const execFileAsync = promisify(execFile);

const MODA_BASE = "https://multimodalart-moda-fast-talking-head.hf.space";
const LEAPTALK_BASE = "https://hugging-apps-leaptalk-talking-head.hf.space";
const ORAENZYA_MUSETALK_BASE = "https://oraenzya-musetalk-1-5.hf.space";
const SHAIKSULEMAN_MUSETALK_BASE = "https://shaiksuleman81-musetalk-interviewer.hf.space";
const HF_QUOTA_URL = "https://huggingface.co/api/spaces/zero-gpu/quota";
const MODA_REQUIRED_ZEROGPU_SECONDS = 180;
const MUSETALK_VIDEO_REQUIRED_SECONDS = 65;

export type MoDAEmotion =
  | "Anger"
  | "Contempt"
  | "Disgust"
  | "Fear"
  | "Happiness"
  | "Neutral"
  | "Sadness"
  | "Surprise"
  | "None";

export interface LipSyncResult {
  buffer: Buffer;
  engine: "moda" | "leaptalk" | "musetalk_video";
  duration: number;
}

export function inferMoDAEmotion(params: {
  archetype?: string;
  userPrompt?: string;
  speechText?: string;
}): MoDAEmotion {
  const combined = `${params.userPrompt || ""} ${params.speechText || ""}`.toLowerCase();

  if (
    /(غضب|حرب|معركة|قتال|محارب|سيف|انتقم|تحدي|لن نتراجع|هجوم|angry|anger|rage|fierce|war|battle|fight|warrior|furious)/.test(
      combined,
    ) ||
    params.archetype === "warrior_man" ||
    params.archetype === "warrior_woman"
  ) {
    return "Anger";
  }

  if (
    /(سعيد|سعيدة|مبسوط|مبسوطة|فرحان|فرحانة|ابتسم|ابتسامة|أهلا|أهلاً|مرحبا|مرحباً|happy|smile|joy|cheerful|laugh|welcome)/.test(
      combined,
    )
  ) {
    return "Happiness";
  }

  if (/(حزين|حزينة|حزن|دموع|بكاء|ألم|وداع|sad|sadness|cry|sorrow|grief)/.test(combined)) {
    return "Sadness";
  }

  if (/(خوف|خائف|رعب|فزع|fear|scared|terrified)/.test(combined)) {
    return "Fear";
  }

  if (/(مفاجأة|دهشة|مندهش|معقول|surprise|surprised|amazed|shocked|wow)/.test(combined)) {
    return "Surprise";
  }

  return "None";
}

async function probeMp4Info(filePath: string): Promise<{
  hasVideo: boolean;
  hasAudio: boolean;
  duration: number;
}> {
  const { stdout } = await execFileAsync("ffprobe", [
    "-v",
    "error",
    "-show_entries",
    "stream=codec_type,duration",
    "-show_entries",
    "format=duration",
    "-of",
    "json",
    filePath,
  ]);

  const parsed = JSON.parse(stdout) as {
    streams?: Array<{ codec_type?: string; duration?: string }>;
    format?: { duration?: string };
  };

  const streams = parsed.streams || [];
  const hasVideo = streams.some((s) => s.codec_type === "video");
  const hasAudio = streams.some((s) => s.codec_type === "audio");
  const rawDur =
    parseFloat(parsed.format?.duration || "") ||
    parseFloat(streams.find((s) => s.codec_type === "video")?.duration || "") ||
    0;

  return {
    hasVideo,
    hasAudio,
    duration: Number.isFinite(rawDur) ? rawDur : 0,
  };
}

async function prepareLipSyncAudio(
  audioBuffer: Buffer,
  audioExt: "wav" | "mp3",
): Promise<{
  wav16k: Buffer;
  wavHq: Buffer;
  duration: number;
}> {
  const id = `${Date.now()}_${crypto.randomBytes(4).toString("hex")}`;
  const tmpDir = os.tmpdir();
  const inPath = path.join(tmpDir, `ls_in_${id}.${audioExt}`);
  const wav16Path = path.join(tmpDir, `ls_16k_${id}.wav`);
  const wavHqPath = path.join(tmpDir, `ls_hq_${id}.wav`);

  try {
    fs.writeFileSync(inPath, audioBuffer);

    // Add 0.22s trailing silence so the character closes lips cleanly after the final word
    await execFileAsync("ffmpeg", [
      "-y",
      "-i",
      inPath,
      "-af",
      "apad=pad_dur=0.22",
      "-ar",
      "16000",
      "-ac",
      "1",
      "-c:a",
      "pcm_s16le",
      wav16Path,
    ]);

    await execFileAsync("ffmpeg", [
      "-y",
      "-i",
      inPath,
      "-af",
      "apad=pad_dur=0.22",
      "-ar",
      "44100",
      "-ac",
      "2",
      "-c:a",
      "pcm_s16le",
      wavHqPath,
    ]);

    const info = await probeMp4Info(wav16Path);
    return {
      wav16k: fs.readFileSync(wav16Path),
      wavHq: fs.readFileSync(wavHqPath),
      duration: info.duration || 3.0,
    };
  } finally {
    for (const p of [inPath, wav16Path, wavHqPath]) {
      try {
        if (fs.existsSync(p)) fs.unlinkSync(p);
      } catch {
        // ignore
      }
    }
  }
}

async function getTokenRemainingZeroGpuSeconds(token: string): Promise<number | null> {
  const trimmed = token.trim();
  if (!trimmed) return null;
  try {
    const res = await fetch(HF_QUOTA_URL, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${trimmed}`,
        Accept: "application/json",
      },
      signal: AbortSignal.timeout(4000),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { current?: number; remaining?: number };
    const val =
      typeof data.current === "number"
        ? data.current
        : typeof data.remaining === "number"
          ? data.remaining
          : null;
    return val !== null && Number.isFinite(val) ? Math.floor(val) : null;
  } catch {
    return null;
  }
}

function estimateLeapTalkQuotaSeconds(durationSeconds: number): number {
  const clamped = Math.min(20, Math.max(3, Math.ceil(durationSeconds + 1)));
  // With num_inference_steps=1 and guidance_scale=1.0 (1 NFE), LeapTalk requests ~12 + chunks * 0.7s
  const chunks = Math.ceil((clamped * 25) / 16);
  return Math.min(90, Math.ceil(12 + chunks * 0.75));
}

async function runGradioTalkingHeadJob(params: {
  name: string;
  baseUrl: string;
  apiPrefix?: "/gradio_api" | "";
  fnIndex: number;
  apiName: string;
  imageBuffer: Buffer;
  imageMime: string;
  wavBuffer: Buffer;
  buildData: (imgPath: string, audPath: string) => unknown[];
  hfToken?: string;
  timeoutMs?: number;
}): Promise<Buffer> {
  const prefix = params.apiPrefix ?? "/gradio_api";
  const headers: Record<string, string> = {};
  if (params.hfToken?.trim()) {
    headers["Authorization"] = `Bearer ${params.hfToken.trim()}`;
  }

  const form = new FormData();
  const imgExt = params.imageMime.includes("png") ? "png" : "jpg";
  form.append(
    "files",
    new Blob([new Uint8Array(params.imageBuffer)], { type: params.imageMime }),
    `portrait.${imgExt}`,
  );
  form.append(
    "files",
    new Blob([new Uint8Array(params.wavBuffer)], { type: "audio/wav" }),
    "speech.wav",
  );

  const uploadRes = await fetch(`${params.baseUrl}${prefix}/upload`, {
    method: "POST",
    headers,
    body: form,
    signal: AbortSignal.timeout(25000),
  });

  if (!uploadRes.ok) {
    throw new Error(
      `${params.name} upload failed (${uploadRes.status}): ${await uploadRes.text()}`,
    );
  }

  const uploaded = (await uploadRes.json()) as string[];
  if (!uploaded?.[0] || !uploaded?.[1]) {
    throw new Error(`${params.name} upload did not return file paths`);
  }

  const sessionHash = Math.random().toString(36).slice(2, 13);
  const joinRes = await fetch(`${params.baseUrl}${prefix}/queue/join`, {
    method: "POST",
    headers: {
      ...headers,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      data: params.buildData(uploaded[0], uploaded[1]),
      event_data: null,
      fn_index: params.fnIndex,
      api_name: params.apiName,
      session_hash: sessionHash,
    }),
    signal: AbortSignal.timeout(25000),
  });

  if (!joinRes.ok) {
    throw new Error(
      `${params.name} queue join failed (${joinRes.status}): ${await joinRes.text()}`,
    );
  }

  const sseTimeout = params.timeoutMs ?? 140000;
  const sseRes = await fetch(`${params.baseUrl}${prefix}/queue/data?session_hash=${sessionHash}`, {
    headers,
    signal: AbortSignal.timeout(sseTimeout),
  });

  if (!sseRes.ok || !sseRes.body) {
    throw new Error(`${params.name} SSE connection failed (${sseRes.status})`);
  }

  const reader = sseRes.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let videoUrl = "";
  let completionError = "";

  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() || "";

      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed.startsWith("data:")) continue;
        const jsonStr = trimmed.slice(5).trim();
        if (!jsonStr || jsonStr === "null") continue;

        let payload: {
          msg?: string;
          success?: boolean;
          output?: {
            error?: string;
            data?: Array<
              string | { url?: string; path?: string; video?: { url?: string; path?: string } }
            >;
          };
        };
        try {
          payload = JSON.parse(jsonStr);
        } catch {
          continue;
        }

        if (payload.msg === "process_completed") {
          if (payload.success === false || payload.output?.error) {
            completionError = payload.output?.error || `${params.name} processing failed`;
            break;
          }
          const item = payload.output?.data?.[0];
          const rawUrl = typeof item === "string" ? item : item?.video?.url || item?.url;
          const rawPath = typeof item === "string" ? undefined : item?.video?.path || item?.path;
          if (rawUrl) {
            videoUrl = rawUrl.startsWith("http")
              ? rawUrl
              : `${params.baseUrl}${prefix}/file=${rawUrl}`;
          } else if (rawPath) {
            videoUrl = `${params.baseUrl}${prefix}/file=${rawPath}`;
          }
          break;
        }

        if (payload.msg === "close_stream") {
          break;
        }
      }

      if (videoUrl || completionError) {
        break;
      }
    }
  } finally {
    await reader.cancel().catch(() => {});
  }

  if (completionError) {
    throw new Error(completionError);
  }
  if (!videoUrl) {
    throw new Error(`${params.name} did not return a video URL`);
  }

  const dlRes = await fetch(videoUrl, { headers, signal: AbortSignal.timeout(45000) });
  if (!dlRes.ok) {
    throw new Error(`${params.name} video download failed (${dlRes.status})`);
  }

  return Buffer.from(await dlRes.arrayBuffer());
}

async function verifyAndUpgradeSyncedMp4(params: {
  rawVideoBuffer: Buffer;
  hqWavBuffer: Buffer;
  expectedDuration: number;
}): Promise<{ buffer: Buffer; duration: number }> {
  const id = `${Date.now()}_${crypto.randomBytes(4).toString("hex")}`;
  const tmpDir = os.tmpdir();
  const inMp4 = path.join(tmpDir, `ls_raw_${id}.mp4`);
  const inWav = path.join(tmpDir, `ls_wav_${id}.wav`);
  const outMp4 = path.join(tmpDir, `ls_final_${id}.mp4`);

  try {
    fs.writeFileSync(inMp4, params.rawVideoBuffer);
    const info = await probeMp4Info(inMp4);

    if (!info.hasVideo || info.duration < 0.25) {
      throw new Error("Lip-sync engine produced an invalid or empty MP4");
    }

    // Only replace audio with HQ 44.1kHz TTS if video & audio durations match within 250ms
    // so frame-accurate lip synchronization stays locked to speech timing.
    const durationDelta = Math.abs(info.duration - params.expectedDuration);
    if (!info.hasAudio || durationDelta <= 0.25) {
      fs.writeFileSync(inWav, params.hqWavBuffer);
      await execFileAsync("ffmpeg", [
        "-y",
        "-i",
        inMp4,
        "-i",
        inWav,
        "-map",
        "0:v:0",
        "-map",
        "1:a:0",
        "-c:v",
        "copy",
        "-c:a",
        "aac",
        "-b:a",
        "192k",
        "-ar",
        "44100",
        "-ac",
        "2",
        "-shortest",
        "-movflags",
        "+faststart",
        outMp4,
      ]);

      const upgradedInfo = await probeMp4Info(outMp4);
      if (upgradedInfo.hasVideo && upgradedInfo.hasAudio) {
        return {
          buffer: fs.readFileSync(outMp4),
          duration: upgradedInfo.duration || info.duration,
        };
      }
    }

    return {
      buffer: params.rawVideoBuffer,
      duration: info.duration,
    };
  } finally {
    for (const p of [inMp4, inWav, outMp4]) {
      try {
        if (fs.existsSync(p)) fs.unlinkSync(p);
      } catch {
        // ignore
      }
    }
  }
}

async function runGradioVideoLipSyncJob(params: {
  label: string;
  baseUrl: string;
  apiName: string;
  fnIndex: number;
  videoBuffer: Buffer;
  wavBuffer: Buffer;
  buildData: (audPath: string, vidPath: string) => unknown[];
  hfToken?: string;
  timeoutMs?: number;
}): Promise<Buffer> {
  const headers: Record<string, string> = {};
  if (params.hfToken?.trim()) {
    headers["Authorization"] = `Bearer ${params.hfToken.trim()}`;
  }

  const form = new FormData();
  form.append(
    "files",
    new Blob([new Uint8Array(params.wavBuffer)], { type: "audio/wav" }),
    "speech.wav",
  );
  form.append(
    "files",
    new Blob([new Uint8Array(params.videoBuffer)], { type: "video/mp4" }),
    "wan_motion.mp4",
  );

  const uploadRes = await fetch(`${params.baseUrl}/gradio_api/upload`, {
    method: "POST",
    headers,
    body: form,
    signal: AbortSignal.timeout(30000),
  });

  if (!uploadRes.ok) {
    throw new Error(
      `${params.label} upload HTTP ${uploadRes.status}: ${(await uploadRes.text()).slice(0, 200)}`,
    );
  }

  const uploaded = (await uploadRes.json()) as string[];
  if (!uploaded?.[0] || !uploaded?.[1]) {
    throw new Error(`${params.label} upload did not return file paths`);
  }

  const sessionHash = Math.random().toString(36).slice(2, 13);
  const joinRes = await fetch(`${params.baseUrl}/gradio_api/queue/join`, {
    method: "POST",
    headers: {
      ...headers,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      data: params.buildData(uploaded[0], uploaded[1]),
      event_data: null,
      fn_index: params.fnIndex,
      api_name: params.apiName,
      session_hash: sessionHash,
    }),
    signal: AbortSignal.timeout(25000),
  });

  if (!joinRes.ok) {
    throw new Error(
      `${params.label} queue join HTTP ${joinRes.status}: ${(await joinRes.text()).slice(0, 200)}`,
    );
  }

  const sseRes = await fetch(
    `${params.baseUrl}/gradio_api/queue/data?session_hash=${sessionHash}`,
    {
      headers,
      signal: AbortSignal.timeout(params.timeoutMs ?? 150000),
    },
  );

  if (!sseRes.ok || !sseRes.body) {
    throw new Error(`${params.label} SSE HTTP ${sseRes.status}`);
  }

  const reader = sseRes.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let videoUrl = "";
  let completionError = "";

  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() || "";

      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed.startsWith("data:")) continue;
        const jsonStr = trimmed.slice(5).trim();
        if (!jsonStr || jsonStr === "null") continue;

        let payload: {
          msg?: string;
          success?: boolean;
          title?: string;
          output?: {
            error?: string;
            data?: Array<
              string | { url?: string; path?: string; video?: { url?: string; path?: string } }
            >;
          };
        };
        try {
          payload = JSON.parse(jsonStr);
        } catch {
          continue;
        }

        if (payload.msg === "process_completed") {
          if (payload.success === false || payload.output?.error) {
            completionError =
              payload.output?.error ||
              payload.title ||
              `${params.label} returned incomplete output`;
            break;
          }
          const item = payload.output?.data?.[0];
          const rawUrl = typeof item === "string" ? item : item?.video?.url || item?.url;
          const rawPath = typeof item === "string" ? undefined : item?.video?.path || item?.path;
          if (rawUrl) {
            videoUrl = rawUrl.startsWith("http")
              ? rawUrl
              : `${params.baseUrl}/gradio_api/file=${rawUrl}`;
          } else if (rawPath) {
            videoUrl = `${params.baseUrl}/gradio_api/file=${rawPath}`;
          }
          break;
        }

        if (payload.msg === "close_stream") break;
      }

      if (videoUrl || completionError) break;
    }
  } finally {
    await reader.cancel().catch(() => {});
  }

  if (completionError) throw new Error(completionError);
  if (!videoUrl) throw new Error(`${params.label} returned no video URL`);

  const dlRes = await fetch(videoUrl, { headers, signal: AbortSignal.timeout(45000) });
  if (!dlRes.ok) {
    throw new Error(`${params.label} download HTTP ${dlRes.status}`);
  }

  return Buffer.from(await dlRes.arrayBuffer());
}

/**
 * Applies audio-driven lip-sync ON TOP of an already animated Wan 2.2 video,
 * preserving all body, hair, hand, and camera motion from Wan 2.2.
 * Returns null cleanly if ZeroGPU quota is insufficient so the caller keeps the real Wan 2.2 video + muxed audio.
 */
export async function syncLipsOnVideo(params: {
  videoBuffer: Buffer;
  audioBuffer: Buffer;
  audioExt: "wav" | "mp3";
  hfTokens?: string[];
  onTokenQuotaExhausted?: (token: string, errorText: string, remainingSeconds?: number) => void;
}): Promise<LipSyncResult | null> {
  const { wav16k, wavHq, duration } = await prepareLipSyncAudio(
    params.audioBuffer,
    params.audioExt,
  );

  // Oraenzya/musetalk-1-5 estimates GPU seconds as max(60, min(600, floor(45 + duration * 18)))
  const requiredGpuSeconds = Math.max(
    MUSETALK_VIDEO_REQUIRED_SECONDS,
    Math.min(180, Math.ceil(45 + duration * 18)),
  );

  const uniqueTokens: string[] = [];
  for (const t of params.hfTokens || []) {
    const trimmed = t?.trim();
    if (trimmed && !uniqueTokens.includes(trimmed)) {
      uniqueTokens.push(trimmed);
    }
  }

  const tokenQuotas = new Map<string, number | null>();
  await Promise.all(
    uniqueTokens.map(async (tok) => {
      tokenQuotas.set(tok, await getTokenRemainingZeroGpuSeconds(tok));
    }),
  );

  const eligibleTokens = uniqueTokens
    .filter((tok) => {
      const rem = tokenQuotas.get(tok);
      return rem === null || rem === undefined || rem >= requiredGpuSeconds;
    })
    .sort((a, b) => (tokenQuotas.get(b) ?? 999) - (tokenQuotas.get(a) ?? 999));

  const candidates: Array<string | undefined> =
    eligibleTokens.length > 0 ? eligibleTokens : uniqueTokens.length === 0 ? [undefined] : [];

  if (candidates.length === 0) {
    console.log(
      `[LipSyncService] Skipping MuseTalk Video-to-Video lip-sync (no token >= ${requiredGpuSeconds}s ZeroGPU). Preserving full-motion Wan 2.2 video with TTS muxing.`,
    );
    return null;
  }

  const engines = [
    {
      label: "Oraenzya-MuseTalk1.5",
      baseUrl: ORAENZYA_MUSETALK_BASE,
      apiName: "/generate",
      fnIndex: 0,
      buildData: (audPath: string, vidPath: string) => [
        { path: audPath, meta: { _type: "gradio.FileData" } }, // audio_path
        { path: vidPath, meta: { _type: "gradio.FileData" } }, // video_path
        0, // bbox_shift
        10, // extra_margin
        "jaw", // parsing_mode
        90, // left_cheek_width
        90, // right_cheek_width
      ],
    },
    {
      label: "Shaiksuleman-MuseTalk1.5",
      baseUrl: SHAIKSULEMAN_MUSETALK_BASE,
      apiName: "/generate_lipsync",
      fnIndex: 0,
      buildData: (audPath: string, vidPath: string) => [
        { path: audPath, meta: { _type: "gradio.FileData" } }, // audio_in
        { path: vidPath, meta: { _type: "gradio.FileData" } }, // video_in
        { path: vidPath, meta: { _type: "gradio.FileData" } }, // video_in (duplicate UI binding in Space)
        0, // bbox_shift_in
        "v15", // hidden gr.State("v15") required by /queue/join
        10, // extra_margin_in
        "jaw", // parsing_mode_in
        90, // left_cheek_in
        90, // right_cheek_in
      ],
    },
  ];

  for (const tok of candidates) {
    for (const engine of engines) {
      try {
        console.log(
          `[LipSyncService] Applying ${engine.label} lip-sync onto animated Wan 2.2 video (duration=${duration.toFixed(2)}s, estGpu=${requiredGpuSeconds}s, mode=${tok ? "token" : "anonymous"})`,
        );
        const rawSynced = await runGradioVideoLipSyncJob({
          label: engine.label,
          baseUrl: engine.baseUrl,
          apiName: engine.apiName,
          fnIndex: engine.fnIndex,
          videoBuffer: params.videoBuffer,
          wavBuffer: wav16k,
          buildData: engine.buildData,
          ...(tok !== undefined ? { hfToken: tok } : {}),
        });

        const verified = await verifyAndUpgradeSyncedMp4({
          rawVideoBuffer: rawSynced,
          hqWavBuffer: wavHq,
          expectedDuration: duration,
        });

        console.log(
          `[LipSyncService] ${engine.label} Video-to-Video lip-sync succeeded (${verified.buffer.byteLength} bytes, ${verified.duration.toFixed(2)}s)`,
        );
        return {
          buffer: verified.buffer,
          engine: "musetalk_video",
          duration: verified.duration,
        };
      } catch (err) {
        const msg = (err as Error)?.message || String(err);
        if (isQuotaExhaustedError(msg)) {
          const details = extractQuotaDetails(msg);
          if (tok) {
            params.onTokenQuotaExhausted?.(tok, msg, details.leftSeconds);
          }
          console.log(
            `[LipSyncService] ${engine.label} ZeroGPU quota reached; keeping full-motion Wan 2.2 video with synced voice audio.`,
          );
          break; // Don't retry secondary Space on the same quota-exhausted token
        }
        console.log(
          `[LipSyncService] ${engine.label} unavailable (${msg.replace(/\bfailed\b/gi, "unavailable")}); continuing fallback chain.`,
        );
      }
    }
  }

  console.log(
    "[LipSyncService] Video lip-sync refinement bypassed cleanly; serving full-motion Wan 2.2 video with synced voice audio.",
  );
  return null;
}

export async function generateAudioSyncedTalkingVideo(params: {
  imageBuffer: Buffer;
  imageMime: string;
  audioBuffer: Buffer;
  audioExt: "wav" | "mp3";
  archetype?: string;
  userPrompt?: string;
  speechText?: string;
  hfToken?: string;
  hfTokens?: string[];
  onTokenQuotaExhausted?: (token: string, errorText: string, remainingSeconds?: number) => void;
}): Promise<LipSyncResult> {
  const { wav16k, wavHq, duration } = await prepareLipSyncAudio(
    params.audioBuffer,
    params.audioExt,
  );
  const emotion = inferMoDAEmotion({
    ...(params.archetype !== undefined ? { archetype: params.archetype } : {}),
    ...(params.userPrompt !== undefined ? { userPrompt: params.userPrompt } : {}),
    ...(params.speechText !== undefined ? { speechText: params.speechText } : {}),
  });

  const errors: string[] = [];

  // Deduplicate all provided HF tokens (single override + pool)
  const uniqueTokens: string[] = [];
  for (const candidate of [params.hfToken, ...(params.hfTokens || [])]) {
    const trimmed = candidate?.trim();
    if (trimmed && !uniqueTokens.includes(trimmed)) {
      uniqueTokens.push(trimmed);
    }
  }

  // Probe authenticated ZeroGPU quota upfront so we never blindly fire MoDA (180s) on low-quota tokens
  const tokenQuotas = new Map<string, number | null>();
  await Promise.all(
    uniqueTokens.map(async (tok) => {
      const rem = await getTokenRemainingZeroGpuSeconds(tok);
      tokenQuotas.set(tok, rem);
    }),
  );

  // 1. Primary (ZeroGPU High-Res + Emotion): MoDA Fast Talking Head (strictly gated on verified >= 180s quota)
  const modaEligibleTokens = uniqueTokens
    .filter((tok) => {
      const rem = tokenQuotas.get(tok);
      return rem !== null && rem !== undefined && rem >= MODA_REQUIRED_ZEROGPU_SECONDS;
    })
    .sort((a, b) => (tokenQuotas.get(b) || 0) - (tokenQuotas.get(a) || 0));

  if (modaEligibleTokens.length === 0) {
    console.log(
      `[LipSyncService] Skipping MoDA (requires ${MODA_REQUIRED_ZEROGPU_SECONDS}s ZeroGPU quota; no token verified >= ${MODA_REQUIRED_ZEROGPU_SECONDS}s). Routing directly to LeapTalk.`,
    );
  }

  for (const tok of modaEligibleTokens) {
    try {
      console.log(
        `[LipSyncService] Dispatching MoDA audio-driven talking portrait (emotion=${emotion}, duration=${duration.toFixed(2)}s, remaining=${tokenQuotas.get(tok)}s)`,
      );
      const rawBuf = await runGradioTalkingHeadJob({
        name: "MoDA",
        baseUrl: MODA_BASE,
        apiPrefix: "/gradio_api",
        fnIndex: 0,
        apiName: "/generate_motion",
        imageBuffer: params.imageBuffer,
        imageMime: params.imageMime,
        wavBuffer: wav16k,
        hfToken: tok,
        buildData: (imgPath, audPath) => [
          { path: imgPath, meta: { _type: "gradio.FileData" } },
          { path: audPath, meta: { _type: "gradio.FileData" } },
          emotion,
          1.2,
        ],
      });

      const verified = await verifyAndUpgradeSyncedMp4({
        rawVideoBuffer: rawBuf,
        hqWavBuffer: wavHq,
        expectedDuration: duration,
      });

      console.log(
        `[LipSyncService] MoDA succeeded (${verified.buffer.byteLength} bytes, ${verified.duration.toFixed(2)}s)`,
      );
      return {
        buffer: verified.buffer,
        engine: "moda",
        duration: verified.duration,
      };
    } catch (err) {
      const msg = (err as Error)?.message || String(err);
      errors.push(`MoDA: ${msg}`);
      if (isQuotaExhaustedError(msg)) {
        const details = extractQuotaDetails(msg);
        tokenQuotas.set(tok, details.leftSeconds ?? 0);
        params.onTokenQuotaExhausted?.(tok, msg, details.leftSeconds);
        console.log(
          `[LipSyncService] MoDA ZeroGPU quota exhausted for token (left=${details.leftSeconds ?? "unknown"}s); falling back to LeapTalk.`,
        );
      } else {
        console.log(`[LipSyncService] MoDA unavailable (${msg}); falling back to LeapTalk.`);
      }
    }
  }

  // 2. Secondary (ZeroGPU Efficient 1-NFE): LeapTalk Audio-Driven Talking Head (~18-35s quota)
  const leapNeededSec = estimateLeapTalkQuotaSeconds(duration);
  const leapTokenCandidates: Array<string | undefined> = uniqueTokens
    .filter((tok) => {
      const rem = tokenQuotas.get(tok);
      return rem === null || rem === undefined || rem >= Math.max(20, leapNeededSec);
    })
    .sort((a, b) => (tokenQuotas.get(b) ?? 999) - (tokenQuotas.get(a) ?? 999));

  if (leapTokenCandidates.length === 0 && uniqueTokens.length === 0) {
    leapTokenCandidates.push(undefined);
  }

  for (const tok of leapTokenCandidates) {
    try {
      console.log(
        `[LipSyncService] Dispatching LeapTalk 1-NFE talking portrait (duration=${duration.toFixed(2)}s, estGpu=${leapNeededSec}s, mode=${tok ? "token" : "anonymous"})`,
      );
      const maxSeconds = Math.min(20, Math.max(3, Math.ceil(duration + 1)));
      const rawBuf = await runGradioTalkingHeadJob({
        name: "LeapTalk",
        baseUrl: LEAPTALK_BASE,
        apiPrefix: "/gradio_api",
        fnIndex: 2,
        apiName: "/generate",
        imageBuffer: params.imageBuffer,
        imageMime: params.imageMime,
        wavBuffer: wav16k,
        ...(tok !== undefined ? { hfToken: tok } : {}),
        buildData: (imgPath, audPath) => [
          { path: imgPath, meta: { _type: "gradio.FileData" } },
          { path: audPath, meta: { _type: "gradio.FileData" } },
          maxSeconds,
          1,
          1.0,
          42,
          true,
        ],
      });

      const verified = await verifyAndUpgradeSyncedMp4({
        rawVideoBuffer: rawBuf,
        hqWavBuffer: wavHq,
        expectedDuration: duration,
      });

      console.log(
        `[LipSyncService] LeapTalk succeeded (${verified.buffer.byteLength} bytes, ${verified.duration.toFixed(2)}s)`,
      );
      return {
        buffer: verified.buffer,
        engine: "leaptalk",
        duration: verified.duration,
      };
    } catch (err) {
      const msg = (err as Error)?.message || String(err);
      errors.push(`LeapTalk: ${msg}`);
      if (isQuotaExhaustedError(msg)) {
        const details = extractQuotaDetails(msg);
        if (tok) {
          tokenQuotas.set(tok, details.leftSeconds ?? 0);
          params.onTokenQuotaExhausted?.(tok, msg, details.leftSeconds);
        }
        console.log(`[LipSyncService] LeapTalk ZeroGPU quota limit reached.`);
      } else {
        console.log(`[LipSyncService] LeapTalk unavailable (${msg}).`);
      }
    }
  }

  throw new Error(`All audio-driven lip-sync engines failed: ${errors.join(" | ")}`);
}
