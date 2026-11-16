/**
 * Wan 2.2 14B Image-to-Video Engine Service
 *
 * Model: Wan-AI/Wan2.2-I2V-A14B-Diffusers with Lightning LoRA (distilled for 4-step fast inference)
 * Host: Public ZeroGPU Gradio Space (Open Source, Free, No API Key required)
 * Output: Authentic 720p/480p MP4 Video with true character and subject kinematics
 *
 * Token Pool + Rotation + ZeroGPU Quota Detection
 * - Configure credentials server-side only.
 * - HF_TOKEN_1, HF_TOKEN_2, ..., HF_TOKEN_100 and HF_TOKEN fallback.
 * - Non-leaking token diagnostics, cooldowns, and automatic credential rotation.
 */

import fs from "fs";
import path from "path";
import {
  isQuotaExhaustedError,
  isZeroGpuUnavailableError,
  logVideoEvent,
  extractQuotaDetails,
} from "./video-quota";
import { synthesizeSpeechAudio, muxAudioIntoMp4, type SynthesizeSpeechResult } from "./tts-service";
import { syncLipsOnVideo } from "./lipsync-service";

// Dynamic import helper for sharp to prevent server boot failure on serverless platforms
async function loadSharpModule() {
  try {
    const mod = await import("sharp");
    return (mod as unknown as { default?: unknown }).default || mod;
  } catch (err) {
    console.warn(
      "[WanVideoService] Dynamic import of sharp failed:",
      (err as Error)?.message || err,
    );
    return null;
  }
}

export interface WanVideoParams {
  imageBase64?: string | undefined;
  imageUrl?: string | undefined;
  mimeType?: string | undefined;
  prompt: string;
  userPrompt?: string | undefined;
  durationSeconds?: number | undefined;
  duration?: number | undefined;
  aspectRatio?: string | undefined;
  cameraMotion?: string | undefined;
  motionLevel?: string | undefined;
  style?: string | undefined;
  seed?: number | undefined;
  negativePrompt?: string | undefined;
  speechText?: string | undefined;
  voice?: string | undefined;
  voiceStyle?: string | undefined;
  dialectMode?: string | undefined;
  hfToken?: string | undefined;
  _attemptCount?: number | undefined;
  [key: string]: unknown;
}

export interface SmartDurationFallbackResult {
  fallbackAvailable: boolean;
  requestedDuration: number;
  requestedGpuSeconds: number;
  availableGpuSeconds: number;
  bestAvailableGpuSeconds?: number;
  fallbackDuration?: number;
  fallbackGpuSeconds?: number;
  fallbackTokenSource?: string;
  reason: "REQUEST_EXCEEDS_AVAILABLE_QUOTA" | "NO_SUPPORTED_DURATION_AVAILABLE";
}

export interface WanVideoStartResult {
  ok: boolean;
  operationName?: string;
  error?: string;
  message?: string;
  isQuota?: boolean;
  isZeroGpuUnavailable?: boolean;
  fallbackAvailable?: boolean;
  requestedDuration?: number;
  requestedGpuSeconds?: number;
  availableGpuSeconds?: number;
  bestAvailableGpuSeconds?: number;
  fallbackDuration?: number;
  fallbackGpuSeconds?: number;
  fallbackTokenSource?: string;
  reason?: string;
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
  params?: Omit<WanVideoParams, "hfToken">;
  isQuota?: boolean;
  errorCode?: string;
  tokenSource?: string;
  hasAudio?: boolean;
  ttsProvider?: string;
  audioPromise?: Promise<SynthesizeSpeechResult | null>;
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

/**
 * Clean stale jobs older than 60 minutes.
 */
const cleanupTimer = setInterval(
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

cleanupTimer.unref?.();

const GRADIO_BASE = "https://upsampler-wan-2-2-14b-image-to-video.hf.space";
const HF_QUOTA_URL = "https://huggingface.co/api/spaces/zero-gpu/quota";

/* =========================================================
 * TOKEN POOL
 * ========================================================= */

interface TokenEntry {
  source: string;
  token: string;
  cooldownUntil: number;
  quotaFailures: number;
  requests: number;
  lastUsedAt: number;
  lastKnownRemaining?: number | null;
}

const TOKEN_COOLDOWN_MS = 5 * 60 * 1000;
const tokenPool: TokenEntry[] = [];
let tokenCursor = 0;
let tokenPoolSignature = "";

function maskToken(token: string): string {
  if (!token) return "none";
  if (token.length <= 8) return "***";
  return `${token.slice(0, 4)}...${token.slice(-4)}`;
}

/**
 * Discovers and refreshes the token pool from HF_TOKEN_1..100 and HF_TOKEN.
 * Handles deduplication and empty values safely.
 */
function refreshTokenPool(): void {
  const discovered: Array<{ source: string; token: string }> = [];
  const seenTokens = new Set<string>();

  for (let i = 1; i <= 100; i++) {
    const key = `HF_TOKEN_${i}`;
    const value = process.env[key]?.trim();
    if (value && !seenTokens.has(value)) {
      seenTokens.add(value);
      discovered.push({ source: key, token: value });
    }
  }

  const fallback = process.env["HF_TOKEN"]?.trim();
  if (fallback && !seenTokens.has(fallback)) {
    seenTokens.add(fallback);
    discovered.push({ source: "HF_TOKEN", token: fallback });
  }

  const signature = discovered.map((item) => `${item.source}:${maskToken(item.token)}`).join("|");
  if (signature === tokenPoolSignature) {
    return;
  }
  tokenPoolSignature = signature;

  const previous = new Map<string, TokenEntry>();
  for (const entry of tokenPool) {
    previous.set(entry.source, entry);
  }

  tokenPool.length = 0;
  for (const item of discovered) {
    const old = previous.get(item.source);
    tokenPool.push(
      old || {
        source: item.source,
        token: item.token,
        cooldownUntil: 0,
        quotaFailures: 0,
        requests: 0,
        lastUsedAt: 0,
      },
    );
  }

  if (tokenCursor >= tokenPool.length) {
    tokenCursor = 0;
  }

  console.log(
    `[WanTokenPool] Loaded ${tokenPool.length} server-side credential(s): ${
      tokenPool.length ? tokenPool.map((x) => x.source).join(", ") : "none"
    }`,
  );
}

/**
 * Reset helper for testing isolation.
 */
export function _resetTokenPoolForTesting(): void {
  tokenPool.length = 0;
  tokenCursor = 0;
  tokenPoolSignature = "";
  refreshTokenPool();
}

/**
 * Gets the next usable token with round-robin selection and cooldown awareness.
 */
function getNextToken(preferredToken?: string, requiredGpuSeconds?: number): TokenEntry | null {
  refreshTokenPool();

  if (preferredToken?.trim()) {
    const trimmed = preferredToken.trim();
    const matched = tokenPool.find((item) => item.token === trimmed);
    if (matched) {
      matched.requests++;
      matched.lastUsedAt = Date.now();
      return matched;
    }
    return {
      source: "params.hfToken",
      token: trimmed,
      cooldownUntil: 0,
      quotaFailures: 0,
      requests: 0,
      lastUsedAt: Date.now(),
    };
  }

  if (tokenPool.length === 0) {
    return null;
  }

  const now = Date.now();

  // First pass: try to find an available token that satisfies requiredGpuSeconds if known
  for (let attempt = 0; attempt < tokenPool.length; attempt++) {
    const index = (tokenCursor + attempt) % tokenPool.length;
    const entry = tokenPool[index];
    if (!entry || entry.cooldownUntil > now) {
      continue;
    }
    if (
      typeof requiredGpuSeconds === "number" &&
      typeof entry.lastKnownRemaining === "number" &&
      entry.lastKnownRemaining < requiredGpuSeconds
    ) {
      continue;
    }
    tokenCursor = (index + 1) % tokenPool.length;
    entry.requests++;
    entry.lastUsedAt = now;
    return entry;
  }

  // Second pass: return next available token not in cooldown
  for (let attempt = 0; attempt < tokenPool.length; attempt++) {
    const index = (tokenCursor + attempt) % tokenPool.length;
    const entry = tokenPool[index];
    if (!entry || entry.cooldownUntil > now) {
      continue;
    }
    tokenCursor = (index + 1) % tokenPool.length;
    entry.requests++;
    entry.lastUsedAt = now;
    return entry;
  }

  return null;
}

/**
 * Marks a token as quota-exhausted and puts it into temporary cooldown.
 * If remainingSeconds is provided and > 0, does not lock with time cooldown.
 */
function markTokenQuotaExhausted(
  entry: TokenEntry,
  errorText?: string,
  remainingSeconds?: number,
): void {
  if (entry.source === "params.hfToken") {
    return;
  }

  const existing = tokenPool.find((item) => item.source === entry.source);
  if (!existing) return;

  if (typeof remainingSeconds === "number") {
    existing.lastKnownRemaining = remainingSeconds;
    if (remainingSeconds <= 0) {
      existing.quotaFailures++;
      existing.cooldownUntil = Date.now() + TOKEN_COOLDOWN_MS;
    }
  } else {
    existing.quotaFailures++;
    existing.cooldownUntil = Date.now() + TOKEN_COOLDOWN_MS;
  }

  const details = extractQuotaDetails(errorText || "");
  console.log(`[WanTokenPool] Credential ${existing.source} noted for quota.`);
  if (details.leftSeconds !== undefined) {
    console.log(`[WanTokenPool] ${existing.source}: remainingSeconds=${details.leftSeconds}`);
  }
  if (details.resetIn) {
    console.log(`[WanTokenPool] ${existing.source}: reset=${details.resetIn}`);
  }
}

/**
 * Clears cooldown when a credential successfully completes an operation.
 */
function markTokenSuccess(entry: TokenEntry): void {
  if (entry.source === "params.hfToken") {
    return;
  }
  const existing = tokenPool.find((item) => item.source === entry.source);
  if (!existing) return;
  existing.cooldownUntil = 0;
}

function sanitizeParams(params: WanVideoParams): Omit<WanVideoParams, "hfToken"> {
  const { hfToken: _ignored, ...safeParams } = params;
  return safeParams;
}

export function getWanTokenPoolStatus() {
  refreshTokenPool();
  const now = Date.now();
  return tokenPool.map((entry) => ({
    source: entry.source,
    maskedToken: maskToken(entry.token),
    available: entry.cooldownUntil <= now,
    cooldownUntil: entry.cooldownUntil > now ? new Date(entry.cooldownUntil).toISOString() : null,
    quotaFailures: entry.quotaFailures,
    requests: entry.requests,
  }));
}

export function getWanVideoTokenSummary() {
  refreshTokenPool();
  return {
    count: tokenPool.length,
    tokens: getWanTokenPoolStatus(),
  };
}

/* =========================================================
 * ZERO GPU DIAGNOSTICS
 * ========================================================= */

export interface ZeroGpuDiagnostic {
  ok: boolean;
  provider: "Wan 2.2";
  space: string;
  tokenSource: string;
  tokenPresent: boolean;
  quotaStatus: "AVAILABLE" | "INSUFFICIENT" | "UNKNOWN" | "UNAVAILABLE";
  remainingSeconds: number | null;
  remaining: number | null;
  base: number | null;
  resetAt: string | null;
  resetsAt: string | null;
  overquotaUsed: number | null;
  estimatedSeconds?: number | null;
  tokenPoolSize: number;
  usableTokens: number;
  exhaustedTokens: number;
  cooldownTokens: number;
  checkedAt: string;
  httpStatus?: number;
  spaceAccessible?: boolean;
  error?: string;
}

export function calculateRequiredGpuSeconds(params: {
  durationSeconds?: number | undefined;
  duration?: number | undefined;
  aspectRatio?: string | undefined;
}): number {
  const dur = Math.min(5.0, Math.max(1.0, params.durationSeconds || params.duration || 3.5));
  if (dur >= 4.0) return 150;
  if (dur >= 2.5) return 85;
  return 51;
}

export async function evaluateSmartDurationFallback(
  params: WanVideoParams,
  mockPool?: Array<{ source: string; token: string; remainingSeconds: number }>,
): Promise<SmartDurationFallbackResult> {
  const requestedDuration = Math.min(
    5.0,
    Math.max(1.0, params.durationSeconds || params.duration || 5),
  );
  const requestedGpuSeconds = calculateRequiredGpuSeconds(params);

  let poolItems = mockPool;
  if (!poolItems) {
    refreshTokenPool();
    poolItems = [];
    for (const entry of tokenPool) {
      if (!entry.token) continue;
      const diag = await diagnoseZeroGpuQuota(entry.token);
      const rem = diag.remainingSeconds ?? entry.lastKnownRemaining ?? 0;
      entry.lastKnownRemaining = rem;
      // If token has positive quota, clear previous duration-oversize cooldown
      if (rem > 0 && entry.cooldownUntil > Date.now()) {
        entry.cooldownUntil = 0;
      }
      poolItems.push({
        source: entry.source,
        token: entry.token,
        remainingSeconds: rem,
      });
    }
  }

  const bestAvailable = poolItems.reduce((max, item) => Math.max(max, item.remainingSeconds), 0);

  // Discrete fallback durations supported by Wan 2.2 Space, strictly shorter than requested duration in descending order
  const candidateDurations = [3, 2].filter((d) => d < requestedDuration);

  for (const candDur of candidateDurations) {
    const candGpu = calculateRequiredGpuSeconds({
      durationSeconds: candDur,
      aspectRatio: params.aspectRatio,
    });
    const capable = poolItems
      .filter((item) => item.remainingSeconds >= candGpu)
      .sort((a, b) => b.remainingSeconds - a.remainingSeconds)[0];
    if (capable) {
      return {
        fallbackAvailable: true,
        requestedDuration,
        requestedGpuSeconds,
        availableGpuSeconds: capable.remainingSeconds,
        bestAvailableGpuSeconds: bestAvailable,
        fallbackDuration: candDur,
        fallbackGpuSeconds: candGpu,
        fallbackTokenSource: capable.source,
        reason: "REQUEST_EXCEEDS_AVAILABLE_QUOTA",
      };
    }
  }

  return {
    fallbackAvailable: false,
    requestedDuration,
    requestedGpuSeconds,
    bestAvailableGpuSeconds: bestAvailable,
    availableGpuSeconds: bestAvailable,
    reason: "NO_SUPPORTED_DURATION_AVAILABLE",
  };
}

export async function diagnoseZeroGpuQuota(
  tokenOverride?: string,
  requiredSeconds?: number,
): Promise<ZeroGpuDiagnostic> {
  const startedAt = new Date().toISOString();
  const tokenEntry = getNextToken(tokenOverride);
  const tokenSource = tokenEntry?.source || "none";
  const token = tokenEntry?.token || "";
  const tokenPresent = Boolean(token && token.trim().length > 0);

  console.log(`[WanPreflight] Starting ZeroGPU diagnostic using ${tokenSource}`);
  console.log(`[WanPreflight] Token present: ${tokenPresent}`);
  console.log(`[WanPreflight] Space: ${GRADIO_BASE}`);

  const poolStatus = getWanTokenPoolStatus();

  const diagnosticResult: ZeroGpuDiagnostic = {
    ok: true,
    provider: "Wan 2.2",
    space: GRADIO_BASE,
    tokenSource,
    tokenPresent,
    quotaStatus: "UNKNOWN",
    remainingSeconds: null,
    remaining: null,
    base: null,
    resetAt: null,
    resetsAt: null,
    overquotaUsed: null,
    tokenPoolSize: poolStatus.length,
    usableTokens: poolStatus.filter((t) => t.available).length,
    exhaustedTokens: poolStatus.filter((t) => t.quotaFailures > 0).length,
    cooldownTokens: poolStatus.filter((t) => !t.available).length,
    checkedAt: startedAt,
  };

  // 1. If token is present, query authenticated Hugging Face ZeroGPU Quota API
  if (tokenPresent) {
    try {
      const qController = new AbortController();
      const qTimeout = setTimeout(() => qController.abort(), 5000);
      const qRes = await fetch(HF_QUOTA_URL, {
        method: "GET",
        headers: {
          Authorization: `Bearer ${token.trim()}`,
          Accept: "application/json",
        },
        signal: qController.signal,
      }).finally(() => clearTimeout(qTimeout));

      if (qRes.ok) {
        const qData = (await qRes.json()) as {
          base?: number;
          current?: number;
          remaining?: number;
          resetsAt?: string;
          resets_at?: string;
          overquotaUsed?: number;
        };

        const current =
          typeof qData?.current === "number"
            ? qData.current
            : typeof qData?.remaining === "number"
              ? qData.remaining
              : null;

        diagnosticResult.base = typeof qData?.base === "number" ? qData.base : null;
        diagnosticResult.overquotaUsed =
          typeof qData?.overquotaUsed === "number" ? qData.overquotaUsed : null;
        const resetsAt = qData?.resetsAt || qData?.resets_at || null;
        diagnosticResult.resetsAt = resetsAt;
        diagnosticResult.resetAt = resetsAt;

        if (current !== null) {
          diagnosticResult.remainingSeconds = Math.round(current);
          diagnosticResult.remaining = diagnosticResult.remainingSeconds;
          const minRequired = typeof requiredSeconds === "number" ? requiredSeconds : 1;
          diagnosticResult.quotaStatus = current >= minRequired ? "AVAILABLE" : "INSUFFICIENT";
        }

        if (diagnosticResult.quotaStatus === "INSUFFICIENT" && tokenEntry) {
          markTokenQuotaExhausted(
            tokenEntry,
            `ZeroGPU remaining: ${current}s`,
            current ?? undefined,
          );
        }
      } else if (qRes.status === 401 || qRes.status === 403) {
        diagnosticResult.quotaStatus = "UNAVAILABLE";
        diagnosticResult.error = "Invalid or unauthorized Hugging Face token";
      }
    } catch {
      // Quota API unavailable or timed out; will probe space below
    }
  }

  // 2. Probe Space to verify runtime health
  try {
    const headers: Record<string, string> = {};
    if (tokenPresent) {
      headers["Authorization"] = `Bearer ${token.trim()}`;
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 5000);
    const probeRes = await fetch(`${GRADIO_BASE}/`, {
      method: "GET",
      headers,
      signal: controller.signal,
    }).finally(() => clearTimeout(timeoutId));

    diagnosticResult.httpStatus = probeRes.status;
    diagnosticResult.spaceAccessible = probeRes.ok;

    if (!probeRes.ok) {
      const respSnippet = (await probeRes.text().catch(() => "")).slice(0, 1000);
      if (isQuotaExhaustedError(respSnippet, probeRes.status)) {
        const details = extractQuotaDetails(respSnippet);
        diagnosticResult.quotaStatus = "INSUFFICIENT";
        diagnosticResult.remainingSeconds = details.leftSeconds ?? null;
        diagnosticResult.remaining = diagnosticResult.remainingSeconds;
        diagnosticResult.estimatedSeconds = details.requestedSeconds ?? null;
        diagnosticResult.resetAt = details.resetIn ?? null;
        diagnosticResult.resetsAt = details.resetIn ?? null;

        if (tokenEntry) {
          markTokenQuotaExhausted(tokenEntry, respSnippet);
        }
      } else if (isZeroGpuUnavailableError(respSnippet, probeRes.status)) {
        diagnosticResult.quotaStatus = "UNAVAILABLE";
      }
    } else if (diagnosticResult.quotaStatus === "UNKNOWN") {
      // Space is 200 OK, but quota could not be confirmed independently
      diagnosticResult.quotaStatus = "UNKNOWN";
    }
  } catch (err: unknown) {
    const errText = (err as Error)?.message || String(err);
    if (isZeroGpuUnavailableError(errText)) {
      diagnosticResult.quotaStatus = "UNAVAILABLE";
    } else if (diagnosticResult.quotaStatus === "UNKNOWN") {
      diagnosticResult.quotaStatus = "UNKNOWN";
    }
  }

  console.log(`[WanPreflight] Quota status: ${diagnosticResult.quotaStatus}`);
  console.log(
    `[WanPreflight] Remaining seconds: ${
      diagnosticResult.remainingSeconds !== null ? diagnosticResult.remainingSeconds : "unknown"
    }`,
  );
  console.log(
    `[WanPreflight] Reset time: ${
      diagnosticResult.resetAt !== null ? diagnosticResult.resetAt : "unknown"
    }`,
  );

  return diagnosticResult;
}

/* =========================================================
 * VIDEO GENERATION: IMAGE VALIDATION & NORMALIZATION
 * ========================================================= */

interface BinaryImageSignature {
  format:
    | "png"
    | "jpeg"
    | "webp"
    | "gif"
    | "bmp"
    | "tiff"
    | "ico"
    | "svg"
    | "heif"
    | "non_image_text"
    | "unknown";
  mime: string;
  ext: string;
}

function isUrlOrFilePath(value: string): boolean {
  if (value.startsWith("http://") || value.startsWith("https://")) {
    return true;
  }
  if (!value.startsWith("/")) {
    return false;
  }
  // JPEG base64 payloads always start with "/9j/"
  if (value.startsWith("/9j/")) {
    return false;
  }
  // Long base64 strings without path segments/extensions are binary data, not filesystem paths
  if (value.length > 512 && /^[A-Za-z0-9+/=\s_-]+$/.test(value.slice(0, 256))) {
    return false;
  }
  return true;
}

function decodeBase64Payload(raw: string): Buffer {
  let clean = raw.trim();

  // Handle non-base64 Data URLs (e.g. data:image/svg+xml;charset=utf-8,<svg...>)
  if (clean.startsWith("data:") && !clean.includes(";base64,")) {
    const commaIdx = clean.indexOf(",");
    if (commaIdx !== -1) {
      let body = clean.slice(commaIdx + 1);
      if (body.includes("%")) {
        try {
          body = decodeURIComponent(body);
        } catch {
          // ignore
        }
      }
      return Buffer.from(body, "utf8");
    }
  }

  // Strip Data URL scheme if present (e.g., data:image/png;base64,...)
  if (clean.includes("base64,")) {
    clean = clean.split("base64,").slice(1).join("base64,");
  }

  // Clean URI encoding artifacts
  if (clean.includes("%")) {
    try {
      clean = decodeURIComponent(clean);
    } catch {
      // ignore
    }
  }

  // Remove line breaks/tabs first, then repair accidental '+' -> ' ' conversion from transport
  clean = clean
    .trim()
    .replace(/[\r\n\t]/g, "")
    .replace(/ /g, "+");

  // Support URL-safe base64 variants
  if (clean.includes("-") || clean.includes("_")) {
    clean = clean.replace(/-/g, "+").replace(/_/g, "/");
  }

  // Restore missing base64 padding if needed
  const mod = clean.length % 4;
  if (mod > 0) {
    clean += "=".repeat(4 - mod);
  }

  let decoded = Buffer.from(clean, "base64");

  // Unwrap accidental double-encoded Data URL
  if (decoded.length > 20) {
    const prefix = decoded.slice(0, 32).toString("utf8").trimStart();
    if (prefix.startsWith("data:image/")) {
      const inner = decoded.toString("utf8").trim();
      decoded = decodeBase64Payload(inner);
    }
  }

  return decoded;
}

function detectBinarySignature(buf: Buffer): BinaryImageSignature {
  if (
    buf.length >= 8 &&
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return { format: "png", mime: "image/png", ext: "png" };
  }
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return { format: "jpeg", mime: "image/jpeg", ext: "jpg" };
  }
  if (
    buf.length >= 12 &&
    buf.toString("ascii", 0, 4) === "RIFF" &&
    buf.toString("ascii", 8, 12) === "WEBP"
  ) {
    return { format: "webp", mime: "image/webp", ext: "webp" };
  }
  if (
    buf.length >= 6 &&
    (buf.toString("ascii", 0, 6) === "GIF87a" || buf.toString("ascii", 0, 6) === "GIF89a")
  ) {
    return { format: "gif", mime: "image/gif", ext: "gif" };
  }
  if (buf.length >= 2 && buf[0] === 0x42 && buf[1] === 0x4d) {
    return { format: "bmp", mime: "image/bmp", ext: "bmp" };
  }
  if (
    buf.length >= 4 &&
    ((buf[0] === 0x49 && buf[1] === 0x49 && buf[2] === 0x2a && buf[3] === 0x00) ||
      (buf[0] === 0x4d && buf[1] === 0x4d && buf[2] === 0x00 && buf[3] === 0x2a))
  ) {
    return { format: "tiff", mime: "image/tiff", ext: "tiff" };
  }
  if (buf.length >= 6 && buf[0] === 0x00 && buf[1] === 0x00 && buf[2] === 0x01 && buf[3] === 0x00) {
    return { format: "ico", mime: "image/x-icon", ext: "ico" };
  }
  if (buf.length >= 12 && buf.toString("ascii", 4, 8) === "ftyp") {
    const brand = buf.toString("ascii", 8, 12).toLowerCase();
    if (["avif", "avis", "heic", "heix", "hevc", "hevx", "mif1", "msf1"].includes(brand)) {
      return {
        format: "heif",
        mime: brand.startsWith("avi") ? "image/avif" : "image/heic",
        ext: brand.startsWith("avi") ? "avif" : "heic",
      };
    }
  }

  // Check text/SVG/HTML/JSON payloads safely (strip optional UTF-8 BOM)
  const textSlice = buf
    .slice(0, 512)
    .toString("utf8")
    .replace(/^\uFEFF/, "")
    .trim()
    .toLowerCase();
  if (textSlice.includes("<svg")) {
    return { format: "svg", mime: "image/svg+xml", ext: "svg" };
  }
  if (
    textSlice.startsWith("<!doctype") ||
    textSlice.startsWith("<html") ||
    textSlice.startsWith("<?xml") ||
    textSlice.startsWith("{") ||
    textSlice.startsWith("[")
  ) {
    return { format: "non_image_text", mime: "text/plain", ext: "txt" };
  }

  // Detect plain text error responses (e.g. HTTP 403/404 text without HTML tags)
  const sampleLen = Math.min(buf.length, 256);
  let printableCount = 0;
  for (let i = 0; i < sampleLen; i++) {
    const b = buf[i]!;
    if ((b >= 0x20 && b <= 0x7e) || b === 0x09 || b === 0x0a || b === 0x0d) {
      printableCount++;
    }
  }
  if (sampleLen > 0 && printableCount / sampleLen > 0.92) {
    return { format: "non_image_text", mime: "text/plain", ext: "txt" };
  }

  return { format: "unknown", mime: "application/octet-stream", ext: "bin" };
}

function decodeBmpToRaw(
  buf: Buffer,
): { data: Buffer; width: number; height: number; channels: 3 | 4 } | null {
  try {
    if (buf.length < 54 || buf[0] !== 0x42 || buf[1] !== 0x4d) return null;
    const pixelOffset = buf.readUInt32LE(10);
    const dibSize = buf.readUInt32LE(14);
    if (dibSize < 40 || buf.length < 14 + dibSize) return null;

    const width = buf.readInt32LE(18);
    const rawHeight = buf.readInt32LE(22);
    const planes = buf.readUInt16LE(26);
    const bpp = buf.readUInt16LE(28);
    const compression = buf.readUInt32LE(30);

    if (planes !== 1 || width <= 0 || rawHeight === 0) return null;
    if (compression !== 0 && !(compression === 3 && bpp === 32)) return null;

    const height = Math.abs(rawHeight);
    const topDown = rawHeight < 0;
    if (width > 16384 || height > 16384) return null;

    if (bpp === 24 || bpp === 32) {
      const srcChannels = bpp === 32 ? 4 : 3;
      const outChannels: 3 | 4 = bpp === 32 ? 4 : 3;
      const rowStride = Math.floor((bpp * width + 31) / 32) * 4;
      if (pixelOffset + rowStride * height > buf.length) return null;

      const out = Buffer.alloc(width * height * outChannels);
      for (let y = 0; y < height; y++) {
        const srcRow = topDown ? y : height - 1 - y;
        const rowStart = pixelOffset + srcRow * rowStride;
        const dstRowStart = y * width * outChannels;
        for (let x = 0; x < width; x++) {
          const s = rowStart + x * srcChannels;
          const d = dstRowStart + x * outChannels;
          out[d] = buf[s + 2]!;
          out[d + 1] = buf[s + 1]!;
          out[d + 2] = buf[s]!;
          if (outChannels === 4) {
            out[d + 3] = buf[s + 3]!;
          }
        }
      }
      return { data: out, width, height, channels: outChannels };
    }

    if (bpp === 8) {
      const paletteOffset = 14 + dibSize;
      const colorsUsed = buf.readUInt32LE(46) || 256;
      if (paletteOffset + colorsUsed * 4 > pixelOffset) return null;
      const rowStride = Math.floor((8 * width + 31) / 32) * 4;
      if (pixelOffset + rowStride * height > buf.length) return null;

      const out = Buffer.alloc(width * height * 3);
      for (let y = 0; y < height; y++) {
        const srcRow = topDown ? y : height - 1 - y;
        const rowStart = pixelOffset + srcRow * rowStride;
        const dstRowStart = y * width * 3;
        for (let x = 0; x < width; x++) {
          const idx = buf[rowStart + x]! % colorsUsed;
          const p = paletteOffset + idx * 4;
          const d = dstRowStart + x * 3;
          out[d] = buf[p + 2]!;
          out[d + 1] = buf[p + 1]!;
          out[d + 2] = buf[p]!;
        }
      }
      return { data: out, width, height, channels: 3 };
    }

    return null;
  } catch {
    return null;
  }
}

function extractPngFromIco(buf: Buffer): Buffer | null {
  try {
    if (buf.length < 22 || buf[0] !== 0 || buf[1] !== 0 || buf[2] !== 1 || buf[3] !== 0) {
      return null;
    }
    const count = buf.readUInt16LE(4);
    let bestPng: Buffer | null = null;
    for (let i = 0; i < count; i++) {
      const entryOffset = 6 + i * 16;
      if (entryOffset + 16 > buf.length) break;
      const size = buf.readUInt32LE(entryOffset + 8);
      const offset = buf.readUInt32LE(entryOffset + 12);
      if (offset + size > buf.length || size < 8) continue;
      if (
        buf[offset] === 0x89 &&
        buf[offset + 1] === 0x50 &&
        buf[offset + 2] === 0x4e &&
        buf[offset + 3] === 0x47
      ) {
        if (!bestPng || size > bestPng.length) {
          bestPng = buf.subarray(offset, offset + size);
        }
      }
    }
    return bestPng;
  } catch {
    return null;
  }
}

async function resolveImageBytes(
  params: WanVideoParams,
): Promise<{ buffer: Buffer; mime: string; ext: string }> {
  let buf: Buffer | null = null;
  const rawBase64 = (params.imageBase64 || "").trim();
  const rawUrl = (params.imageUrl || "").trim();

  // 1. Detect if imageBase64 is actually an HTTP URL or local filesystem path
  let effectiveUrl = rawUrl;
  let effectiveBase64 = rawBase64;

  if (isUrlOrFilePath(effectiveBase64)) {
    if (!effectiveUrl) effectiveUrl = effectiveBase64;
    effectiveBase64 = "";
  }

  // 2. Extract binary buffer based on source
  if (effectiveUrl) {
    if (effectiveUrl.startsWith("data:")) {
      buf = decodeBase64Payload(effectiveUrl);
    } else if (effectiveUrl.startsWith("/")) {
      // Local workspace file path (support uploads cache, public/assets, assets, public, and absolute paths)
      const cleanPath = effectiveUrl.startsWith("/") ? effectiveUrl.slice(1) : effectiveUrl;
      const candidatePaths = [
        ...(effectiveUrl.startsWith("/api/upload/") || effectiveUrl.startsWith("/upload/")
          ? [path.join(CACHE_DIR, "uploads", path.basename(effectiveUrl))]
          : []),
        path.join(process.cwd(), "public", cleanPath),
        path.join(process.cwd(), cleanPath),
        path.join(process.cwd(), "public", effectiveUrl),
        path.join(process.cwd(), effectiveUrl),
        effectiveUrl,
      ];
      console.log(
        `[WanVideoService] Debug: effectiveUrl=${effectiveUrl}, cleanPath=${cleanPath}, cwd=${process.cwd()}, candidatePaths=${JSON.stringify(candidatePaths)}`,
      );

      for (const p of candidatePaths) {
        if (fs.existsSync(p) && fs.statSync(p).isFile()) {
          console.log(`[WanVideoService] Found path: ${p}`);
          try {
            const fileContent = fs.readFileSync(p);
            const contentStr = fileContent.toString("utf8").trim();
            if (
              contentStr.startsWith("data:image/") ||
              (/^[A-Za-z0-9+/=\s_-]+$/.test(contentStr) && contentStr.length > 100)
            ) {
              buf = decodeBase64Payload(contentStr);
            } else {
              buf = fileContent;
            }
            if (buf.length > 0) break;
          } catch {
            // continue
          }
        } else {
          console.log(`[WanVideoService] Path not found: ${p}`);
        }
      }

      if ((!buf || buf.length === 0) && effectiveBase64) {
        buf = decodeBase64Payload(effectiveBase64);
      }

      if (!buf || buf.length === 0) {
        throw new Error(`ملف الصورة المرجعية غير موجود على الخادم: ${effectiveUrl}`);
      }
    } else {
      // Remote HTTP / HTTPS URL
      try {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 20000);
        const resp = await fetch(effectiveUrl, {
          headers: { "User-Agent": "AuraCraft-Studio/1.0" },
          signal: controller.signal,
        }).finally(() => clearTimeout(timeout));

        if (!resp.ok) {
          throw new Error(`تعذر تنزيل الصورة المرجعية من الرابط (رمز الخطأ: ${resp.status})`);
        }
        const cType = resp.headers.get("content-type") || "";
        if (cType.includes("text/html") || cType.includes("application/json")) {
          throw new Error(
            "رابط الصورة المرجعية أعاد صفحة ويب أو نص (HTML/JSON) وليس ملف صورة صالح.",
          );
        }
        const arrayBuf = await resp.arrayBuffer();
        buf = Buffer.from(arrayBuf);
      } catch (fetchErr) {
        if (effectiveBase64) {
          buf = decodeBase64Payload(effectiveBase64);
        } else {
          throw fetchErr;
        }
      }
    }
  } else if (effectiveBase64) {
    buf = decodeBase64Payload(effectiveBase64);
  } else {
    throw new Error("لم يتم تمرير بيانات الصورة. يجب توفير إما imageBase64 أو imageUrl.");
  }

  // 3. Minimum buffer length check
  if (!buf || buf.length < 50) {
    throw new Error("ملف الصورة المرجعية غير صالح أو فارغ ولا يمكن معالجته.");
  }

  // 4. Magic Bytes signature validation
  const sig = detectBinarySignature(buf);
  if (sig.format === "non_image_text") {
    throw new Error(
      "الملف المقدم يحتوي على نصوص أو صفحة ويب (HTML/JSON) ولا يمثل ملف صورة ثنائي صالح.",
    );
  }

  // Safe non-sensitive diagnostic logging
  console.log(
    `[WanVideoService] IMAGE_PREFLIGHT: detectedFormat=${sig.format}, inputBytes=${buf.length}`,
  );

  // 5. Decode and normalize via sharp into guaranteed standard, uncorrupted RGB PNG
  try {
    const sharpFn = (await loadSharpModule()) as
      | ((
          input?: Buffer,
          options?: Record<string, unknown>,
        ) => {
          metadata: () => Promise<{ width?: number; height?: number }>;
          rotate: () => ReturnType<NonNullable<typeof sharpFn>>;
          flatten: (opts: { background: string }) => ReturnType<NonNullable<typeof sharpFn>>;
          png: (opts: { compressionLevel: number }) => { toBuffer: () => Promise<Buffer> };
        })
      | null;

    if (!sharpFn) {
      console.warn(
        "[WanVideoService] Sharp binary not available in current environment; proceeding with verified original buffer.",
      );
      return {
        buffer: buf,
        mime: sig.mime,
        ext: sig.ext,
      };
    }

    let sourceForSharp: Buffer = buf;
    let sharpInputOptions: Record<string, unknown> = { failOn: "none" };

    if (sig.format === "bmp") {
      const decodedBmp = decodeBmpToRaw(buf);
      if (decodedBmp) {
        sourceForSharp = decodedBmp.data;
        sharpInputOptions = {
          failOn: "none",
          raw: {
            width: decodedBmp.width,
            height: decodedBmp.height,
            channels: decodedBmp.channels,
          },
        };
      }
    } else if (sig.format === "ico") {
      const embeddedPng = extractPngFromIco(buf);
      if (embeddedPng) {
        sourceForSharp = embeddedPng;
      }
    }

    const sharpImg = sharpFn(sourceForSharp, sharpInputOptions);
    const meta = await sharpImg.metadata();
    const width =
      meta.width || ((sharpInputOptions.raw as { width?: number } | undefined)?.width ?? undefined);
    const height =
      meta.height ||
      ((sharpInputOptions.raw as { height?: number } | undefined)?.height ?? undefined);

    if (!width || !height || width < 16 || height < 16) {
      throw new Error("أبعاد ملف الصورة غير صالحة للعرض والمعالجة.");
    }

    // Convert to standard 3-channel RGB PNG without alpha channel
    let normalizedBuffer: Buffer;
    try {
      const pipeline = sharpInputOptions.raw
        ? sharpFn(sourceForSharp, sharpInputOptions)
        : sharpFn(sourceForSharp, sharpInputOptions).rotate();
      normalizedBuffer = await pipeline
        .flatten({ background: "#ffffff" }) // Strip alpha channel transparency to prevent Wan pipeline failure
        .png({ compressionLevel: 6 })
        .toBuffer();
    } catch {
      // Retry without EXIF auto-rotation if EXIF tag is malformed
      normalizedBuffer = await sharpFn(sourceForSharp, sharpInputOptions)
        .flatten({ background: "#ffffff" })
        .png({ compressionLevel: 6 })
        .toBuffer();
    }

    // Verify resulting PNG magic bytes
    if (
      normalizedBuffer.length < 100 ||
      normalizedBuffer[0] !== 0x89 ||
      normalizedBuffer[1] !== 0x50 ||
      normalizedBuffer[2] !== 0x4e ||
      normalizedBuffer[3] !== 0x47
    ) {
      throw new Error("فشلت عملية إنشاء ملف PNG المعياري للصورة المرجعية.");
    }

    console.log(
      `[WanVideoService] IMAGE_NORMALIZED: format=png, outputBytes=${normalizedBuffer.length}, dimensions=${width}x${height}`,
    );

    return {
      buffer: normalizedBuffer,
      mime: "image/png",
      ext: "png",
    };
  } catch (sharpErr) {
    const detail = (sharpErr as Error)?.message || String(sharpErr);
    console.error("[WanVideoService] Sharp image validation error:", detail);
    if (sig.format === "heif") {
      throw new Error(
        `صيغة الصورة (HEIC/HEIF) غير مدعومة مباشرة على الخادم (${detail}). يرجى تحويلها أو رفع صورة بصيغة PNG أو JPG أو WebP.`,
      );
    }
    throw new Error(
      `تعذر التعرف على ملف الصورة في نموذج Wan 2.2: الملف غير صالح أو تالف (${detail}). يرجى التأكد من رفع صورة صالحة (PNG أو JPG أو WebP).`,
    );
  }
}

export async function startWanVideo(params: WanVideoParams): Promise<WanVideoStartResult> {
  const attemptCount = ((params._attemptCount as number) || 0) + 1;
  try {
    const { buffer: imageBuffer, mime, ext } = await resolveImageBytes(params);
    const cleanSpeechText = (params.speechText || "").trim();

    const requiredSeconds = calculateRequiredGpuSeconds(params);
    const tokenEntry = getNextToken(params.hfToken, requiredSeconds);
    if (!tokenEntry) {
      const fallback = await evaluateSmartDurationFallback(params);
      if (fallback.fallbackAvailable) {
        return {
          ok: false,
          error: "QUOTA_EXHAUSTED",
          message: `حصة ZeroGPU الحالية (${fallback.availableGpuSeconds} ثانية) لا تكفي لتوليد فيديو مدته ${fallback.requestedDuration} ثوانٍ (يتطلب ${fallback.requestedGpuSeconds} ثانية). يمكنك توليد فيديو مدته ${fallback.fallbackDuration} ثوانٍ بدلاً من ذلك.`,
          isQuota: true,
          ...fallback,
        };
      }

      // 1. Truly no credentials configured
      if (tokenPool.length === 0) {
        return {
          ok: false,
          error: "NO_HF_CREDENTIAL",
          message: "لا توجد بيانات اعتماد Hugging Face مهيأة في بيئة السيرفر.",
          isQuota: false,
          ...fallback,
        };
      }

      // 2. Credentials exist but all are temporarily in cooldown
      const minCooldownRemaining = Math.max(
        0,
        Math.ceil((Math.min(...tokenPool.map((t) => t.cooldownUntil)) - Date.now()) / 1000),
      );
      if (minCooldownRemaining > 0 && tokenPool.every((t) => t.cooldownUntil > Date.now())) {
        return {
          ok: false,
          error: "ALL_TOKENS_COOLDOWN",
          message: `جميع بيانات اعتماد Hugging Face في فترة انتظار مؤقتة (${minCooldownRemaining} ثانية متبقية). يرجى الانتظار قليلاً ثم إعادة المحاولة.`,
          isQuota: true,
          ...fallback,
        };
      }

      // 3. Credentials exist but insufficient quota for all supported durations
      return {
        ok: false,
        error: "QUOTA_EXHAUSTED",
        message:
          "حصة مولد الفيديو المجاني Wan 2.2 مستنفدة حاليًا لجميع الفترات الزمنية المدعومة. حاول مرة أخرى لاحقًا.",
        isQuota: true,
        ...fallback,
      };
    }

    console.log(`[WanVideoService] TOKEN_SELECTED source=${tokenEntry.source}`);

    // Preflight diagnostic check
    const diag = await diagnoseZeroGpuQuota(tokenEntry.token, requiredSeconds);
    if (diag.quotaStatus === "INSUFFICIENT") {
      markTokenQuotaExhausted(
        tokenEntry,
        `ZeroGPU remaining: ${diag.remainingSeconds}s vs ${requiredSeconds}s required`,
        diag.remainingSeconds ?? undefined,
      );
      const alternative = getNextToken(undefined, requiredSeconds);
      if (alternative && alternative.source !== tokenEntry.source && attemptCount < 5) {
        console.log(
          `[WanTokenPool] ${tokenEntry.source} has insufficient quota (${diag.remainingSeconds}s < ${requiredSeconds}s); switching to ${alternative.source}.`,
        );
        return startWanVideo({
          ...params,
          hfToken: alternative.token,
          _attemptCount: attemptCount,
        });
      } else {
        logVideoEvent("PRIMARY_QUOTA_EXHAUSTED");
        const fallback = await evaluateSmartDurationFallback(params);
        return {
          ok: false,
          error: "QUOTA_EXHAUSTED",
          message: fallback.fallbackAvailable
            ? `حصة ZeroGPU الحالية (${fallback.availableGpuSeconds} ثانية) لا تكفي لتوليد فيديو مدته ${fallback.requestedDuration} ثوانٍ (يتطلب ${fallback.requestedGpuSeconds} ثانية). يمكنك توليد فيديو مدته ${fallback.fallbackDuration} ثوانٍ بدلاً من ذلك.`
            : "حصة مولد الفيديو المجاني Wan 2.2 مستنفدة حاليًا. حاول مرة أخرى لاحقًا.",
          isQuota: true,
          ...fallback,
        };
      }
    }

    if (diag.quotaStatus === "UNAVAILABLE") {
      return {
        ok: false,
        error: "ZEROGPU_UNAVAILABLE",
        message: "خدمة Wan 2.2 المجانية غير متاحة حاليًا. حاول مرة أخرى لاحقًا.",
        isZeroGpuUnavailable: true,
      };
    }

    // 1. Upload reference image to Gradio file staging endpoint
    const form = new FormData();
    form.append(
      "files",
      new Blob([new Uint8Array(imageBuffer)], { type: mime }),
      `reference_input.${ext}`,
    );

    console.log(`[WanVideoService] UPLOAD_AUTH source=${tokenEntry.source}`);
    const uploadHeaders: Record<string, string> = {};
    if (tokenEntry.token) {
      uploadHeaders["Authorization"] = `Bearer ${tokenEntry.token}`;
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
        markTokenQuotaExhausted(tokenEntry, errText);
        logVideoEvent("PRIMARY_QUOTA_EXHAUSTED");

        const alternative = getNextToken(undefined, requiredSeconds);
        if (alternative && alternative.source !== tokenEntry.source && attemptCount < 5) {
          console.log(
            `[WanTokenPool] Upload quota detected on ${tokenEntry.source}; trying ${alternative.source}.`,
          );
          return startWanVideo({
            ...params,
            hfToken: alternative.token,
            _attemptCount: attemptCount,
          });
        }

        const fallback = await evaluateSmartDurationFallback(params);
        return {
          ok: false,
          error: "QUOTA_EXHAUSTED",
          message: fallback.fallbackAvailable
            ? `حصة ZeroGPU الحالية (${fallback.availableGpuSeconds} ثانية) لا تكفي لتوليد فيديو مدته ${fallback.requestedDuration} ثوانٍ. يمكنك توليد فيديو مدته ${fallback.fallbackDuration} ثوانٍ بدلاً من ذلك.`
            : "حصة مولد الفيديو المجاني Wan 2.2 مستنفدة حاليًا. حاول مرة أخرى لاحقًا.",
          isQuota: true,
          ...fallback,
        };
      }

      const isUnavailable = isZeroGpuUnavailableError(errText, uploadRes.status);
      if (isUnavailable) {
        return {
          ok: false,
          error: "ZEROGPU_UNAVAILABLE",
          message: "خدمة Wan 2.2 المجانية غير متاحة حاليًا. حاول مرة أخرى لاحقًا.",
          isZeroGpuUnavailable: true,
        };
      }

      throw new Error(
        `Failed to upload reference image to Wan 2.2: ${uploadRes.status} ${errText}`,
      );
    }

    markTokenSuccess(tokenEntry);
    const uploadData = (await uploadRes.json()) as string[];
    const uploadedPath = uploadData?.[0];
    if (!uploadedPath) {
      throw new Error("Wan 2.2 upload did not return a valid server file path");
    }

    // 2. Format final prompt ensuring user prompt is foremost
    const userPrompt = (params.userPrompt || "").trim();
    let promptToSend = (params.prompt || "").trim();
    if (userPrompt && !promptToSend.includes(userPrompt)) {
      promptToSend = `User Instruction: "${userPrompt}"\n\n${promptToSend}`;
    }
    if (cleanSpeechText) {
      promptToSend = `${promptToSend}\n\nSpeaking Performance: The subject is actively speaking expressively toward the camera with natural rhythmic lip and jaw movement, realistic eye blinking, subtle head gestures, and lifelike full-body motion.`;
    }

    console.log(`[WanVideoService] USER PROMPT: ${userPrompt || "(None)"}`);
    console.log(`[WanVideoService] FINAL VIDEO PROMPT: ${promptToSend}`);

    // 3. Prepare parameters for distilled Lightning LoRA Wan 2.2
    const steps = 6;
    const duration = Math.min(5.0, Math.max(1.0, params.durationSeconds || params.duration || 3.5));
    const negativePrompt =
      params.negativePrompt ||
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
        params.seed ?? Math.floor(Math.random() * 1000000), // [7] seed
        true, // [8] randomize_seed (default true)
        null, // [9] end_image
      ],
      event_data: null,
      fn_index: 0,
      api_name: "/generate_video",
      session_hash: sessionHash,
      trigger_id: null,
    };

    const reqHeaders: Record<string, string> = { "Content-Type": "application/json" };
    if (tokenEntry.token) {
      reqHeaders["Authorization"] = `Bearer ${tokenEntry.token}`;
    }

    console.log(`[WanVideoService] QUEUE_AUTH source=${tokenEntry.source}`);
    console.log(
      `[WanVideoService] Submitting job using ${tokenEntry.source} (session: ${sessionHash})...`,
    );
    const joinRes = await fetch(`${GRADIO_BASE}/gradio_api/queue/join`, {
      method: "POST",
      headers: reqHeaders,
      body: JSON.stringify(postPayload),
    });

    if (!joinRes.ok) {
      const errText = await joinRes.text();
      const isQuota = isQuotaExhaustedError(errText, joinRes.status);
      if (isQuota) {
        markTokenQuotaExhausted(tokenEntry, errText);
        logVideoEvent("PRIMARY_QUOTA_EXHAUSTED");

        const alternative = getNextToken(undefined, requiredSeconds);
        if (alternative && alternative.source !== tokenEntry.source && attemptCount < 5) {
          console.log(
            `[WanTokenPool] Queue quota detected on ${tokenEntry.source}; retrying with ${alternative.source}.`,
          );
          return startWanVideo({
            ...params,
            hfToken: alternative.token,
            _attemptCount: attemptCount,
          });
        }

        const fallback = await evaluateSmartDurationFallback(params);
        return {
          ok: false,
          error: "QUOTA_EXHAUSTED",
          message: fallback.fallbackAvailable
            ? `حصة ZeroGPU الحالية (${fallback.availableGpuSeconds} ثانية) لا تكفي لتوليد فيديو مدته ${fallback.requestedDuration} ثوانٍ. يمكنك توليد فيديو مدته ${fallback.fallbackDuration} ثوانٍ بدلاً من ذلك.`
            : "حصة مولد الفيديو المجاني Wan 2.2 مستنفدة حاليًا. حاول مرة أخرى لاحقًا.",
          isQuota: true,
          ...fallback,
        };
      }

      const isUnavailable = isZeroGpuUnavailableError(errText, joinRes.status);
      if (isUnavailable) {
        return {
          ok: false,
          error: "ZEROGPU_UNAVAILABLE",
          message: "خدمة Wan 2.2 المجانية غير متاحة حاليًا. حاول مرة أخرى لاحقًا.",
          isZeroGpuUnavailable: true,
        };
      }

      throw new Error(`Wan 2.2 submission failed: ${joinRes.status} ${errText}`);
    }

    markTokenSuccess(tokenEntry);
    const { event_id } = (await joinRes.json()) as { event_id?: string };
    const operationName = `wan_${event_id || sessionHash}`;

    const audioPromise = cleanSpeechText
      ? synthesizeSpeechAudio({
          text: cleanSpeechText,
          voice: params.voice || "auto",
          style: params.voiceStyle,
          dialectMode: params.dialectMode || "auto",
          imageBase64: imageBuffer.toString("base64"),
          mimeType: mime,
          userPrompt: params.userPrompt,
        }).catch((ttsErr) => {
          console.warn(
            `[WanVideoService] TTS synthesis failed for ${operationName}:`,
            (ttsErr as Error)?.message || ttsErr,
          );
          return null;
        })
      : undefined;

    const safeParams = sanitizeParams(params);
    const job: WanVideoJob = {
      id: operationName,
      status: "running",
      progress: 10,
      videoUrl: null,
      videoBuffer: null,
      error: null,
      createdAt: Date.now(),
      prompt: promptToSend,
      provider: "primary",
      params: safeParams,
      tokenSource: tokenEntry.source,
      hasAudio: false,
      ...(audioPromise ? { audioPromise } : {}),
    };
    activeJobs.set(operationName, job);

    // Start background SSE listener on queue/data
    monitorWanQueueStream(sessionHash, operationName, reqHeaders, tokenEntry).catch((err) => {
      console.warn(`[WanVideoService] Stream monitor error for ${operationName}:`, err);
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
      logVideoEvent("PRIMARY_QUOTA_EXHAUSTED");
      return {
        ok: false,
        error: "QUOTA_EXHAUSTED",
        message: "حصة مولد الفيديو المجاني Wan 2.2 مستنفدة حاليًا. حاول مرة أخرى لاحقًا.",
        isQuota: true,
      };
    }

    const isUnavailable = isZeroGpuUnavailableError(err);
    if (isUnavailable) {
      return {
        ok: false,
        error: "ZEROGPU_UNAVAILABLE",
        message: "خدمة Wan 2.2 المجانية غير متاحة حاليًا. حاول مرة أخرى لاحقًا.",
        isZeroGpuUnavailable: true,
      };
    }

    console.error("[WanVideoService] Failed to start Wan video generation:", errorMsg);
    return {
      ok: false,
      error: "wan_generation_failed",
      message: `تعذر بدء توليد الفيديو بواسطة Wan 2.2: ${errorMsg}`,
      isQuota: false,
    };
  }
}

/* =========================================================
 * QUEUE STREAM
 * ========================================================= */

async function monitorWanQueueStream(
  sessionHash: string,
  operationName: string,
  headers: Record<string, string>,
  tokenEntry: TokenEntry,
) {
  const job = activeJobs.get(operationName);
  if (!job) return;

  const sseUrl = `${GRADIO_BASE}/gradio_api/queue/data?session_hash=${sessionHash}`;
  console.log(
    `[WanVideoService] Connecting to Queue SSE for ${operationName} using ${tokenEntry.source}...`,
  );

  const response = await fetch(sseUrl, { headers });
  if (!response.ok || !response.body) {
    const isQuota = isQuotaExhaustedError(null, response.status);
    if (isQuota) {
      markTokenQuotaExhausted(tokenEntry);
      logVideoEvent("PRIMARY_QUOTA_EXHAUSTED");
      job.status = "failed";
      job.isQuota = true;
      job.errorCode = "QUOTA_EXHAUSTED";
      job.error = "حصة مولد الفيديو المجاني Wan 2.2 مستنفدة حاليًا. حاول مرة أخرى لاحقًا.";
      return;
    }

    const isUnavailable = isZeroGpuUnavailableError(null, response.status);
    if (isUnavailable) {
      job.status = "failed";
      job.errorCode = "ZEROGPU_UNAVAILABLE";
      job.error = "خدمة Wan 2.2 المجانية غير متاحة حاليًا. حاول مرة أخرى لاحقًا.";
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
              console.log(`[WanVideoService] ZeroGPU quota detected during processing.`);
              markTokenQuotaExhausted(tokenEntry, errStr);
              logVideoEvent("PRIMARY_QUOTA_EXHAUSTED");
              job.status = "failed";
              job.isQuota = true;
              job.errorCode = "QUOTA_EXHAUSTED";
              job.error = "حصة مولد الفيديو المجاني Wan 2.2 مستنفدة حاليًا. حاول مرة أخرى لاحقًا.";
              return;
            }

            const isUnavailable = isZeroGpuUnavailableError(errStr);
            if (isUnavailable) {
              job.status = "failed";
              job.errorCode = "ZEROGPU_UNAVAILABLE";
              job.error = "خدمة Wan 2.2 المجانية غير متاحة حاليًا. حاول مرة أخرى لاحقًا.";
              return;
            }

            console.warn("[WanVideoService] Wan job failed:", errStr);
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

            console.log(`[WanVideoService] Job ${operationName} completed. Downloading video.`);
            const videoFetch = await fetch(remoteVideoUrl, { headers });
            if (videoFetch.ok) {
              const arrayBuf = await videoFetch.arrayBuffer();
              let finalVideoBuffer = Buffer.from(arrayBuf);

              if (job.audioPromise) {
                job.progress = 93;
                const audioRes = await job.audioPromise;
                if (audioRes) {
                  let syncedVideoApplied = false;
                  try {
                    refreshTokenPool();
                    const now = Date.now();
                    const candidateTokens = [
                      ...(tokenEntry.token ? [tokenEntry.token] : []),
                      ...tokenPool
                        .filter((entry) => entry.cooldownUntil <= now)
                        .map((entry) => entry.token),
                    ];
                    const lipSynced = await syncLipsOnVideo({
                      videoBuffer: finalVideoBuffer,
                      audioBuffer: audioRes.buffer,
                      audioExt: audioRes.ext,
                      hfTokens: candidateTokens,
                      onTokenQuotaExhausted: (tok, errText, remSec) => {
                        const matched = tokenPool.find((entry) => entry.token === tok);
                        if (matched) {
                          markTokenQuotaExhausted(matched, errText, remSec);
                        }
                      },
                    });
                    if (lipSynced) {
                      finalVideoBuffer = lipSynced.buffer;
                      job.hasAudio = true;
                      job.ttsProvider = `${audioRes.provider}+${lipSynced.engine}`;
                      syncedVideoApplied = true;
                      console.log(
                        `[WanVideoService] Applied Video-to-Video lip-sync (${lipSynced.engine}) onto Wan 2.2 video ${operationName}`,
                      );
                    }
                  } catch (syncErr) {
                    console.log(
                      `[WanVideoService] Video lip-sync pass skipped for ${operationName}:`,
                      (syncErr as Error)?.message || syncErr,
                    );
                  }

                  if (!syncedVideoApplied) {
                    try {
                      finalVideoBuffer = await muxAudioIntoMp4({
                        videoBuffer: finalVideoBuffer,
                        audioBuffer: audioRes.buffer,
                        audioExt: audioRes.ext,
                      });
                      job.hasAudio = true;
                      job.ttsProvider = audioRes.provider;
                      console.log(
                        `[WanVideoService] Merged TTS audio (${audioRes.provider}) into real Wan 2.2 video ${operationName}`,
                      );
                    } catch (muxErr) {
                      console.warn(
                        `[WanVideoService] FFmpeg audio muxing failed for ${operationName}, serving silent video:`,
                        (muxErr as Error)?.message || muxErr,
                      );
                    }
                  }
                }
              }

              job.videoBuffer = finalVideoBuffer;
              job.videoUrl = remoteVideoUrl;
              job.status = "done";
              job.progress = 100;

              try {
                fs.writeFileSync(path.join(CACHE_DIR, `${operationName}.mp4`), job.videoBuffer);
              } catch (fsErr) {
                console.warn("[WanVideoService] Could not write disk cache:", fsErr);
              }

              console.log(
                `[WanVideoService] Cached MP4 for ${operationName} (${job.videoBuffer.byteLength} bytes, hasAudio=${Boolean(job.hasAudio)})`,
              );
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
            markTokenQuotaExhausted(tokenEntry, String(e));
            logVideoEvent("PRIMARY_QUOTA_EXHAUSTED");
            job.status = "failed";
            job.isQuota = true;
            job.errorCode = "QUOTA_EXHAUSTED";
            job.error = "حصة مولد الفيديو المجاني Wan 2.2 مستنفدة حاليًا. حاول مرة أخرى لاحقًا.";
            return;
          }

          const isUnavailable = isZeroGpuUnavailableError(e);
          if (isUnavailable) {
            job.status = "failed";
            job.errorCode = "ZEROGPU_UNAVAILABLE";
            job.error = "خدمة Wan 2.2 المجانية غير متاحة حاليًا. حاول مرة أخرى لاحقًا.";
            return;
          }

          console.warn("[WanVideoService] Error in queue event handler:", e);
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

/* =========================================================
 * JOB / CACHE HELPERS
 * ========================================================= */

export function getWanJob(operationName: string): WanVideoJob | null {
  return activeJobs.get(operationName) || null;
}

export function hasWanCachedVideo(operationName: string): boolean {
  if (!operationName) return false;
  const safeName = path.basename(operationName);
  const diskPath = path.join(CACHE_DIR, `${safeName}.mp4`);
  try {
    return fs.existsSync(diskPath) && fs.statSync(diskPath).size > 0;
  } catch {
    return false;
  }
}

export function getWanVideoBuffer(operationName: string): Buffer | null {
  const job = activeJobs.get(operationName);
  if (job?.videoBuffer) {
    return job.videoBuffer;
  }

  const safeName = path.basename(operationName);
  const diskPath = path.join(CACHE_DIR, `${safeName}.mp4`);
  try {
    if (fs.existsSync(diskPath)) {
      return fs.readFileSync(diskPath);
    }
  } catch {
    // ignore
  }
  return null;
}
