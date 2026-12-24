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
import type sharpNamespace from "sharp";
import {
  isQuotaExhaustedError,
  isZeroGpuUnavailableError,
  logVideoEvent,
  extractQuotaDetails,
} from "./video-quota";
import { parseHfTokenList } from "./hf-token-pool";
import { synthesizeSpeechAudio, muxAudioIntoMp4 } from "./tts-service";

// Dynamic import helper for sharp to prevent server boot failure on serverless platforms
async function loadSharpModule(): Promise<typeof sharpNamespace | null> {
  try {
    const mod = await import("sharp");
    return (
      (mod as unknown as { default?: typeof sharpNamespace }).default ||
      (mod as unknown as typeof sharpNamespace)
    );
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
  qualityMode?: string | undefined;
  seed?: number | undefined;
  negativePrompt?: string | undefined;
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
function refreshTokenPool(preferredToken?: string): void {
  const discovered: Array<{ source: string; token: string }> = [];
  const seenTokens = new Set<string>();

  if (preferredToken) {
    const clientTokens = parseHfTokenList(preferredToken);
    clientTokens.forEach((tok, idx) => {
      if (tok && !seenTokens.has(tok)) {
        seenTokens.add(tok);
        discovered.push({ source: `USER_TOKEN_${idx + 1}`, token: tok });
      }
    });
  }

  for (let i = 1; i <= 100; i++) {
    const key = `HF_TOKEN_${i}`;
    const vals = parseHfTokenList(process.env[key]);
    for (const val of vals) {
      if (val && !seenTokens.has(val)) {
        seenTokens.add(val);
        discovered.push({ source: key, token: val });
      }
    }
  }

  const fallbacks = parseHfTokenList(
    process.env["HF_TOKEN"] ||
      process.env["HUGGING_FACE_HUB_TOKEN"] ||
      process.env["VITE_HF_TOKEN"],
  );
  for (const fallback of fallbacks) {
    if (fallback && !seenTokens.has(fallback)) {
      seenTokens.add(fallback);
      discovered.push({ source: "HF_TOKEN / fallback", token: fallback });
    }
  }

  const signature = discovered.map((item) => `${item.source}:${maskToken(item.token)}`).join("|");
  if (signature === tokenPoolSignature && tokenPool.length > 0) {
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
    `[WanTokenPool] Loaded ${tokenPool.length} server-side/client credential(s): ${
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
 * Gets the next usable token with round-robin selection, cooldown awareness, and sequential exclusion.
 */
function getNextToken(
  preferredToken?: string,
  requiredGpuSeconds?: number,
  excludeSources?: string[],
): TokenEntry | null {
  refreshTokenPool(preferredToken);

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

  const excludes = new Set(excludeSources || []);
  const now = Date.now();
  const reqSec = requiredGpuSeconds || 1;

  // Smart Quota-Aware Selection: sort tokens by remaining quota descending (if known),
  // prioritizing accounts with sufficient quota for the requested operation.
  const prioritizedPool = [...tokenPool].sort((a, b) => {
    const remA = a.lastKnownRemaining ?? 9999;
    const remB = b.lastKnownRemaining ?? 9999;
    // If both have sufficient quota or unknown, prefer higher remaining
    return remB - remA;
  });

  // First pass: try available tokens not in excludes and not in cooldown
  for (const entry of prioritizedPool) {
    if (!entry || excludes.has(entry.source) || entry.cooldownUntil > now) {
      continue;
    }
    entry.requests++;
    entry.lastUsedAt = now;
    return entry;
  }

  // Second pass: fallback to any token in pool even if excluded or in cooldown
  for (const entry of prioritizedPool) {
    if (!entry) {
      continue;
    }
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
  console.warn(`[WanTokenPool] Credential ${existing.source} noted for quota.`);
  if (details.leftSeconds !== undefined) {
    console.warn(`[WanTokenPool] ${existing.source}: remainingSeconds=${details.leftSeconds}`);
  }
  if (details.resetIn) {
    console.warn(`[WanTokenPool] ${existing.source}: reset=${details.resetIn}`);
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

export interface ZeroGpuPoolAccountItem {
  source: string;
  masked: string;
  accountName: string | null;
  isPro: boolean;
  valid: boolean;
  remainingSeconds: number | null;
  baseSeconds: number | null;
  duplicateOfAccount?: boolean;
  error?: string;
}

export interface ZeroGpuPoolSummary {
  ok: boolean;
  remainingSeconds: number | null;
  usableTokens: number;
  tokenPoolSize: number;
  accountCount: number;
  estimated5sScenes: number | null;
  estimated3sScenes: number | null;
  accounts: ZeroGpuPoolAccountItem[];
}

export async function diagnoseZeroGpuPoolSummary(
  tokenOverride?: string,
): Promise<ZeroGpuPoolSummary> {
  refreshTokenPool();
  const candidates: Array<{ source: string; token: string }> = [];
  const seenTokens = new Set<string>();

  const clientTokens = parseHfTokenList(tokenOverride);
  clientTokens.forEach((tok, idx) => {
    if (!seenTokens.has(tok)) {
      seenTokens.add(tok);
      candidates.push({ source: `USER_TOKEN_${idx + 1}`, token: tok });
    }
  });

  for (const entry of tokenPool) {
    if (entry.token && !seenTokens.has(entry.token)) {
      seenTokens.add(entry.token);
      candidates.push({ source: entry.source, token: entry.token });
    }
  }

  const inspected = await Promise.all(
    candidates.map(async (item): Promise<ZeroGpuPoolAccountItem> => {
      const masked = maskToken(item.token);
      let accountName: string | null = null;
      let isPro = false;
      let valid = true;
      let remainingSeconds: number | null = null;
      let baseSeconds: number | null = null;
      let error: string | undefined;

      try {
        const whoamiController = new AbortController();
        const whoamiTimer = setTimeout(() => whoamiController.abort(), 5000);
        const whoamiRes = await fetch("https://huggingface.co/api/whoami-v2", {
          headers: { Authorization: `Bearer ${item.token}` },
          signal: whoamiController.signal,
        }).finally(() => clearTimeout(whoamiTimer));

        if (whoamiRes.ok) {
          const whoData = (await whoamiRes.json()) as { name?: string; isPro?: boolean };
          accountName = whoData.name?.trim() || null;
          isPro = Boolean(whoData.isPro);
        } else if (whoamiRes.status === 401 || whoamiRes.status === 403) {
          valid = false;
          error = "Invalid token";
        }
      } catch {
        // ignore network hiccup on whoami
      }

      if (valid) {
        try {
          const qController = new AbortController();
          const qTimer = setTimeout(() => qController.abort(), 5000);
          const qRes = await fetch(HF_QUOTA_URL, {
            method: "GET",
            headers: {
              Authorization: `Bearer ${item.token}`,
              Accept: "application/json",
            },
            signal: qController.signal,
          }).finally(() => clearTimeout(qTimer));

          if (qRes.ok) {
            const qData = (await qRes.json()) as {
              base?: number;
              current?: number;
              remaining?: number;
            };
            const cur =
              typeof qData.current === "number"
                ? qData.current
                : typeof qData.remaining === "number"
                  ? qData.remaining
                  : null;
            remainingSeconds = cur !== null ? Math.round(cur) : null;
            baseSeconds = typeof qData.base === "number" ? Math.round(qData.base) : null;
          } else if (qRes.status === 401 || qRes.status === 403) {
            valid = false;
            error = "Unauthorized token";
          }
        } catch {
          // ignore network hiccup on quota
        }
      }

      return {
        source: item.source,
        masked,
        accountName,
        isPro,
        valid,
        remainingSeconds,
        baseSeconds,
        ...(error ? { error } : {}),
      };
    }),
  );

  const seenAccounts = new Set<string>();
  let totalRemaining = 0;
  let hasNumericRemaining = false;
  let usableTokens = 0;
  let uniqueValidAccounts = 0;

  for (const acc of inspected) {
    if (!acc.valid) continue;
    const key = acc.accountName ? acc.accountName.toLowerCase() : `${acc.source}:${acc.masked}`;
    if (seenAccounts.has(key)) {
      acc.duplicateOfAccount = true;
      continue;
    }
    seenAccounts.add(key);
    uniqueValidAccounts++;
    if (typeof acc.remainingSeconds === "number") {
      totalRemaining += acc.remainingSeconds;
      hasNumericRemaining = true;
      if (acc.remainingSeconds > 0) usableTokens++;
    } else {
      usableTokens++;
    }
  }

  const remainingSeconds = hasNumericRemaining ? totalRemaining : null;
  return {
    ok: true,
    remainingSeconds,
    usableTokens,
    tokenPoolSize: inspected.length,
    accountCount: uniqueValidAccounts,
    estimated5sScenes: remainingSeconds !== null ? Math.floor(remainingSeconds / 69) : null,
    estimated3sScenes: remainingSeconds !== null ? Math.floor(remainingSeconds / 48) : null,
    accounts: inspected,
  };
}

/* =========================================================
 * VIDEO GENERATION: IMAGE VALIDATION & NORMALIZATION
 * ========================================================= */

interface BinaryImageSignature {
  format: "png" | "jpeg" | "webp" | "gif" | "bmp" | "non_image_text" | "unknown";
  mime: string;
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
    return { format: "png", mime: "image/png" };
  }
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return { format: "jpeg", mime: "image/jpeg" };
  }
  if (
    buf.length >= 12 &&
    buf.toString("ascii", 0, 4) === "RIFF" &&
    buf.toString("ascii", 8, 12) === "WEBP"
  ) {
    return { format: "webp", mime: "image/webp" };
  }
  if (
    buf.length >= 6 &&
    (buf.toString("ascii", 0, 6) === "GIF87a" || buf.toString("ascii", 0, 6) === "GIF89a")
  ) {
    return { format: "gif", mime: "image/gif" };
  }
  if (buf.length >= 2 && buf[0] === 0x42 && buf[1] === 0x4d) {
    return { format: "bmp", mime: "image/bmp" };
  }

  // Safe heuristic for non-image textual payloads (HTML, JSON, scripts)
  const headerPreview = buf.slice(0, 64).toString("utf8").trim().toLowerCase();
  if (
    headerPreview.startsWith("<!doctype") ||
    headerPreview.startsWith("<html") ||
    headerPreview.startsWith("<?xml") ||
    headerPreview.startsWith("<svg") ||
    headerPreview.startsWith("{") ||
    headerPreview.startsWith("[")
  ) {
    return { format: "non_image_text", mime: "text/plain" };
  }

  return { format: "unknown", mime: "application/octet-stream" };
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

  if (
    effectiveBase64.startsWith("http://") ||
    effectiveBase64.startsWith("https://") ||
    effectiveBase64.startsWith("/")
  ) {
    if (!effectiveUrl) effectiveUrl = effectiveBase64;
    effectiveBase64 = "";
  }

  // 2. Extract binary buffer based on source
  if (effectiveUrl) {
    if (effectiveUrl.startsWith("data:")) {
      const parts = effectiveUrl.split("base64,");
      const b64 = (parts[1] || "").replace(/ /g, "+");
      buf = Buffer.from(b64, "base64");
    } else if (effectiveUrl.startsWith("/")) {
      // Local workspace file path (support public/assets, assets, public, and absolute paths)
      const cleanPath = effectiveUrl.startsWith("/") ? effectiveUrl.slice(1) : effectiveUrl;
      const candidatePaths = [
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
        if (fs.existsSync(p)) {
          console.log(`[WanVideoService] Found path: ${p}`);
          try {
            const fileContent = fs.readFileSync(p);
            // If the file is a text file that contains base64, convert it
            const contentStr = fileContent.toString().trim();
            if (/^[A-Za-z0-9+/=]+$/.test(contentStr) && contentStr.length > 100) {
              buf = Buffer.from(contentStr.split(",").pop()!.replace(/ /g, "+"), "base64");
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

      if (!buf || buf.length === 0) {
        throw new Error(`ملف الصورة المرجعية غير موجود على الخادم: ${effectiveUrl}`);
      }
    } else {
      // Remote HTTP / HTTPS URL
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
        throw new Error("رابط الصورة المرجعية أعاد صفحة ويب أو نص (HTML/JSON) وليس ملف صورة صالح.");
      }
      const arrayBuf = await resp.arrayBuffer();
      buf = Buffer.from(arrayBuf);
    }
  } else if (effectiveBase64) {
    let clean = effectiveBase64;
    // Strip Data URL scheme if present (e.g., data:image/png;base64,...)
    if (clean.includes("base64,")) {
      clean = clean.split("base64,")[1] || clean;
    }

    // Clean URI encoding artifacts
    if (clean.includes("%")) {
      try {
        clean = decodeURIComponent(clean);
      } catch {
        // ignore
      }
    }

    // Clean any whitespace, carriage returns, or transport newlines
    clean = clean.replace(/[\r\n\t\s]/g, "");

    // Repair accidental conversion of '+' into space
    if (clean.includes(" ")) {
      clean = clean.replace(/ /g, "+");
    }

    buf = Buffer.from(clean, "base64");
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
    const sharpFn = await loadSharpModule();
    if (!sharpFn) {
      console.warn(
        "[WanVideoService] Sharp binary not available in current environment; proceeding with verified original buffer.",
      );
      return {
        buffer: buf,
        mime: sig.mime,
        ext: sig.format !== "unknown" ? sig.format : "jpg",
      };
    }

    const sharpImg = sharpFn(buf, { failOn: "none" });
    const meta = await sharpImg.metadata();

    if (!meta.width || !meta.height || meta.width < 16 || meta.height < 16) {
      throw new Error("أبعاد ملف الصورة غير صالحة للعرض والمعالجة.");
    }

    // Convert to standard 3-channel RGB PNG without alpha channel with maximum native fidelity
    const normalizedBuffer = await sharpImg
      .rotate() // Auto-orient according to EXIF
      .flatten({ background: "#ffffff" }) // Strip alpha channel transparency to prevent Wan pipeline failure
      .resize({ width: 1280, height: 720, fit: "inside", withoutEnlargement: true })
      .sharpen({ sigma: 0.8, m1: 1.0, m2: 0.5 })
      .png({ compressionLevel: 6 })
      .toBuffer();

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
      `[WanVideoService] IMAGE_NORMALIZED: format=png, outputBytes=${normalizedBuffer.length}, dimensions=${meta.width}x${meta.height}`,
    );

    return {
      buffer: normalizedBuffer,
      mime: "image/png",
      ext: "png",
    };
  } catch (sharpErr) {
    const detail = (sharpErr as Error)?.message || String(sharpErr);
    console.warn(
      "[WanVideoService] Sharp image normalization warning (falling back to raw buffer):",
      detail,
    );
    return {
      buffer: buf,
      mime: sig.mime !== "application/octet-stream" ? sig.mime : "image/jpeg",
      ext: sig.format !== "unknown" ? sig.format : "jpg",
    };
  }
}

export async function startWanVideo(params: WanVideoParams): Promise<WanVideoStartResult> {
  const attemptCount = ((params._attemptCount as number) || 0) + 1;
  const triedSources: string[] = Array.isArray(params._triedSources)
    ? [...(params._triedSources as string[])]
    : [];

  try {
    const { buffer: imageBuffer, mime, ext } = await resolveImageBytes(params);

    const requiredSeconds = calculateRequiredGpuSeconds(params);
    const tokenEntry = getNextToken(params.hfToken, requiredSeconds, triedSources);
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

    triedSources.push(tokenEntry.source);
    console.log(
      `[WanVideoService] TOKEN_SELECTED source=${tokenEntry.source} (Attempt ${attemptCount}/${Math.max(6, tokenPool.length)})`,
    );

    // Preflight diagnostic check
    const diag = await diagnoseZeroGpuQuota(tokenEntry.token, requiredSeconds);
    if (diag.quotaStatus === "INSUFFICIENT") {
      markTokenQuotaExhausted(
        tokenEntry,
        `ZeroGPU remaining: ${diag.remainingSeconds}s vs ${requiredSeconds}s required (Status: INSUFFICIENT)`,
        diag.remainingSeconds ?? undefined,
      );

      const alternative = getNextToken(undefined, requiredSeconds, triedSources);
      if (alternative && attemptCount <= tokenPool.length + 1) {
        console.log(
          `[WanTokenPool] Credential ${tokenEntry.source} has insufficient quota; rotating to next key: ${alternative.source}.`,
        );
        return startWanVideo({
          ...params,
          hfToken: alternative.token,
          _attemptCount: attemptCount,
          _triedSources: triedSources,
        });
      } else {
        logVideoEvent("PRIMARY_QUOTA_EXHAUSTED");
        const fallback = await evaluateSmartDurationFallback(params);
        return {
          ok: false,
          error: "QUOTA_EXHAUSTED",
          message: fallback.fallbackAvailable
            ? `حصة ZeroGPU الحالية (${fallback.availableGpuSeconds} ثانية) لا تكفي لتوليد فيديو مدته ${fallback.requestedDuration} ثوانٍ. يمكنك توليد فيديو مدته ${fallback.fallbackDuration} ثوانٍ بدلاً من ذلك.`
            : "حصة مولد الفيديو المجاني Wan 2.2 مستنفدة حاليًا عبر جميع الحسابات المتاحة. حاول مرة أخرى لاحقًا.",
          isQuota: true,
          ...fallback,
        };
      }
    } else if (diag.quotaStatus === "UNAVAILABLE") {
      // Space busy / queue full / 503 — DO NOT mark token quota exhausted! Just rotate to next key or report space busy.
      const alternative = getNextToken(undefined, requiredSeconds, triedSources);
      if (alternative && attemptCount <= tokenPool.length + 1) {
        console.log(
          `[WanTokenPool] Space busy/unavailable on ${tokenEntry.source}; trying next key: ${alternative.source} without penalty.`,
        );
        return startWanVideo({
          ...params,
          hfToken: alternative.token,
          _attemptCount: attemptCount,
          _triedSources: triedSources,
        });
      }
      return {
        ok: false,
        error: "ZEROGPU_UNAVAILABLE",
        message:
          "خدمة Wan 2.2 المجانية مشغولة حاليًا أو تعاني من ازدحام في الطابور (Space Busy / Queue Full). حاول مرة أخرى لاحقًا.",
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
      const isUnavailable = isZeroGpuUnavailableError(errText, uploadRes.status);

      if (isQuota || isUnavailable || uploadRes.status === 429 || uploadRes.status === 503) {
        markTokenQuotaExhausted(tokenEntry, errText);
        logVideoEvent("PRIMARY_QUOTA_EXHAUSTED");

        const alternative = getNextToken(undefined, requiredSeconds, triedSources);
        if (alternative && attemptCount <= tokenPool.length + 1) {
          console.log(
            `[WanTokenPool] Upload error/quota on ${tokenEntry.source} (${uploadRes.status}); rotating sequentially to next key: ${alternative.source}.`,
          );
          return startWanVideo({
            ...params,
            hfToken: alternative.token,
            _attemptCount: attemptCount,
            _triedSources: triedSources,
          });
        }

        if (isUnavailable || uploadRes.status === 503) {
          return {
            ok: false,
            error: "ZEROGPU_UNAVAILABLE",
            message: "خدمة Wan 2.2 المجانية غير متاحة حاليًا. حاول مرة أخرى لاحقًا.",
            isZeroGpuUnavailable: true,
          };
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

    console.log(`[WanVideoService] USER PROMPT: ${userPrompt || "(None)"}`);
    console.log(`[WanVideoService] FINAL VIDEO PROMPT: ${promptToSend}`);

    // 3. Prepare parameters for distilled Lightning LoRA Wan 2.2
    const qualityMode = (params.qualityMode || "hq").toLowerCase();
    const steps = qualityMode === "max" ? 16 : qualityMode === "standard" ? 8 : 12;
    console.log(`[WanVideoService] QUALITY MODE: ${qualityMode} (steps: ${steps})`);
    const duration = Math.min(5.0, Math.max(1.0, params.durationSeconds || params.duration || 3.5));
    const negativePrompt =
      params.negativePrompt ||
      "blurry, distorted hands, extra fingers, deformed fingers, low quality, motion blur, camera shake, panning, zooming, morphing artifacts, bad anatomy, bad proportions, 色调艳丽, 过曝, 静态, 细节模糊不清, 字幕, 风格, 作品, 画作, 画面, 静止, 整体发灰, 最差质量, 低质量, JPEG压缩残留, 丑陋的, 残缺的, 多余的手指, 画得不好的手部, 画得不好的脸部, 畸形的, 毁容的, 形态畸形的肢体, 手指融合";

    const sessionHash = Math.random().toString(36).substring(2, 13);
    const postPayload = {
      data: [
        { path: uploadedPath, meta: { _type: "gradio.FileData" } }, // [0] input_image
        promptToSend, // [1] prompt
        steps, // [2] steps (1-12, default 8)
        negativePrompt, // [3] negative_prompt
        duration, // [4] duration_seconds (0.5-5.0, default 3.5)
        3.5, // [5] guidance_scale (0.0-10.0, default 3.5)
        3.5, // [6] guidance_scale_2 (0.0-10.0, default 3.5)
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
      const isUnavailable = isZeroGpuUnavailableError(errText, joinRes.status);

      if (isQuota || isUnavailable || joinRes.status === 429 || joinRes.status === 503) {
        markTokenQuotaExhausted(tokenEntry, errText);
        logVideoEvent("PRIMARY_QUOTA_EXHAUSTED");

        const alternative = getNextToken(undefined, requiredSeconds, triedSources);
        if (alternative && attemptCount <= tokenPool.length + 1) {
          console.log(
            `[WanTokenPool] Queue join error on ${tokenEntry.source} (${joinRes.status}); rotating sequentially to next key: ${alternative.source}.`,
          );
          return startWanVideo({
            ...params,
            hfToken: alternative.token,
            _attemptCount: attemptCount,
            _triedSources: triedSources,
          });
        }

        if (isUnavailable || joinRes.status === 503) {
          return {
            ok: false,
            error: "ZEROGPU_UNAVAILABLE",
            message: "خدمة Wan 2.2 المجانية غير متاحة حاليًا. حاول مرة أخرى لاحقًا.",
            isZeroGpuUnavailable: true,
          };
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

      throw new Error(`Wan 2.2 submission failed: ${joinRes.status} ${errText}`);
    }

    markTokenSuccess(tokenEntry);
    const { event_id } = (await joinRes.json()) as { event_id?: string };
    const operationName = `wan_${event_id || "event"}_${sessionHash}`;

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
              job.videoUrl = remoteVideoUrl;

              // Synthesize speech audio and mux into MP4
              try {
                const textToSpeak = (job.params?.speechText || "").trim();
                if (textToSpeak.length > 0) {
                  console.log(
                    `[WanVideoService] Synthesizing speech audio for video (${textToSpeak.length} chars)...`,
                  );
                  const speechAudio = await synthesizeSpeechAudio({
                    text: textToSpeak,
                    voice: (job.params?.voice as string) || "auto",
                    dialectMode: (job.params?.dialectMode as string) || "auto",
                    userPrompt: job.params?.userPrompt as string,
                  });
                  if (speechAudio && speechAudio.buffer) {
                    const ext = speechAudio.mimeType === "audio/mpeg" ? "mp3" : "wav";
                    console.log(`[WanVideoService] Muxing speech audio into MP4...`);
                    const muxedBuffer = await muxAudioIntoMp4({
                      videoBuffer: finalVideoBuffer,
                      audioBuffer: speechAudio.buffer,
                      audioExt: ext,
                    });
                    if (muxedBuffer && muxedBuffer.length > 1024) {
                      finalVideoBuffer = muxedBuffer;
                      job.hasAudio = true;
                      console.log(
                        `[WanVideoService] Successfully muxed audio into MP4 (${finalVideoBuffer.length} bytes)`,
                      );
                    }
                  }
                }
              } catch (audioErr) {
                console.warn(
                  "[WanVideoService] Audio synthesis/muxing note (serving video without audio):",
                  (audioErr as Error)?.message || audioErr,
                );
              }

              job.videoBuffer = finalVideoBuffer;
              job.status = "done";
              job.progress = 100;

              try {
                fs.writeFileSync(path.join(CACHE_DIR, `${operationName}.mp4`), job.videoBuffer);
              } catch (fsErr) {
                console.warn("[WanVideoService] Could not write disk cache:", fsErr);
              }

              console.log(
                `[WanVideoService] Cached MP4 for ${operationName} (${job.videoBuffer.byteLength} bytes)`,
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
