import { r as __exportAll$1 } from "../_runtime.mjs";
import { t as GoogleGenAI } from "../_libs/@google/genai.mjs";
import { i as string, n as number, r as object, t as _enum } from "../_libs/zod.mjs";
import fs from "fs";
import path from "path";
import crypto from "crypto";
import sharp from "sharp";
//#region node_modules/.nitro/vite/services/ssr/index.js
var ssr_exports = /* @__PURE__ */ __exportAll$1({
	default: () => server_default,
	n: () => renderErrorPage,
	r: () => __exportAll,
	t: () => video_service_exports
});
var __defProp = Object.defineProperty;
var __exportAll = (all, no_symbols) => {
	let target = {};
	for (var name in all) __defProp(target, name, {
		get: all[name],
		enumerable: true
	});
	if (!no_symbols) __defProp(target, Symbol.toStringTag, { value: "Module" });
	return target;
};
var lastCapturedError;
var TTL_MS = 5e3;
function record(error) {
	lastCapturedError = {
		error,
		at: Date.now()
	};
}
var CAUSE_DEPTH_LIMIT = 5;
var DESCRIPTION_LENGTH_LIMIT = 8e3;
function describeError(error) {
	const parts = [];
	let current = error;
	for (let depth = 0; depth < CAUSE_DEPTH_LIMIT && current != null; depth++) {
		if (!(current instanceof Error)) {
			parts.push(typeof current === "string" ? current : safeStringify(current));
			break;
		}
		const label = depth === 0 ? "" : "caused by: ";
		const status = describeStatus(current);
		parts.push(`${label}${current.stack ?? `${current.name}: ${current.message}`}${status}`);
		current = current.cause;
	}
	return parts.join("\n").slice(0, DESCRIPTION_LENGTH_LIMIT);
}
function describeStatus(error) {
	const { status, statusCode } = error;
	const value = status ?? statusCode;
	return typeof value === "number" ? ` (status ${value})` : "";
}
function safeStringify(value) {
	try {
		return JSON.stringify(value) ?? String(value);
	} catch {
		return String(value);
	}
}
function isErrorLike(value) {
	return value instanceof Error;
}
var originalConsoleError = console.error.bind(console);
console.error = (...args) => {
	originalConsoleError(...args.map((arg) => {
		if (!isErrorLike(arg)) return arg;
		record(arg);
		return describeError(arg);
	}));
};
if (typeof globalThis.addEventListener === "function") {
	globalThis.addEventListener("error", (event) => record(event.error ?? event));
	globalThis.addEventListener("unhandledrejection", (event) => record(event.reason));
}
function consumeLastCapturedError() {
	if (!lastCapturedError) return void 0;
	if (Date.now() - lastCapturedError.at > TTL_MS) {
		lastCapturedError = void 0;
		return;
	}
	const { error } = lastCapturedError;
	lastCapturedError = void 0;
	return error;
}
function renderErrorPage() {
	return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <title>This page didn't load</title>
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <style>
      body { font: 15px/1.5 system-ui, -apple-system, sans-serif; background: #fafafa; color: #111; display: grid; place-items: center; min-height: 100vh; margin: 0; padding: 1.5rem; }
      .card { max-width: 28rem; width: 100%; text-align: center; padding: 2rem; }
      h1 { font-size: 1.25rem; margin: 0 0 0.5rem; }
      p { color: #4b5563; margin: 0 0 1.5rem; }
      .actions { display: flex; gap: 0.5rem; justify-content: center; flex-wrap: wrap; }
      a, button { padding: 0.5rem 1rem; border-radius: 0.375rem; font: inherit; cursor: pointer; text-decoration: none; border: 1px solid transparent; }
      .primary { background: #111; color: #fff; }
      .secondary { background: #fff; color: #111; border-color: #d1d5db; }
    </style>
  </head>
  <body>
    <div class="card">
      <h1>This page didn't load</h1>
      <p>Something went wrong on our end. You can try refreshing or head back home.</p>
      <div class="actions">
        <button class="primary" onclick="location.reload()">Try again</button>
        <a class="secondary" href="/">Go home</a>
      </div>
    </div>
  </body>
</html>`;
}
/**
* Video Generation Quota & Rate-Limit Detection and Structured Logging
*
* Reliably detects quota exhaustion from:
* 1. HTTP status (429, 402, 503)
* 2. Error codes (RESOURCE_EXHAUSTED, RATE_LIMIT_EXCEEDED, QUOTA_EXCEEDED, etc.)
* 3. Error messages (ZeroGPU runs limit, quota, rate limit, etc.)
*/
function isQuotaExhaustedError(error, status, code) {
	const httpStatus = status || error?.status || error?.statusCode;
	if (httpStatus === 429 || httpStatus === 402) return true;
	const errCode = String(code || error?.code || error?.errorCode || "").toUpperCase();
	if ([
		"RESOURCE_EXHAUSTED",
		"RATE_LIMIT_EXCEEDED",
		"QUOTA_EXCEEDED",
		"GPU_QUOTA_EXHAUSTED",
		"ZEROGPU_QUOTA_EXHAUSTED",
		"TOO_MANY_REQUESTS",
		"INSUFFICIENT_QUOTA",
		"USAGE_LIMIT_EXCEEDED",
		"BILLING_LIMIT_REACHED",
		"429",
		"402"
	].some((qc) => errCode.includes(qc))) return true;
	let message = "";
	if (typeof error === "string") message = error;
	else if (error instanceof Error) message = `${error.name} ${error.message} ${String(error?.cause || "")}`;
	else if (typeof error === "object" && error !== null) try {
		const obj = error;
		message = `${typeof obj["message"] === "string" ? obj["message"] : ""} ${typeof obj["error"] === "string" ? obj["error"] : ""} ${typeof obj["details"] === "string" ? obj["details"] : ""} ${typeof obj["title"] === "string" ? obj["title"] : ""} ${JSON.stringify(error)}`;
	} catch {
		message = String(error);
	}
	const lower = message.toLowerCase();
	return lower.includes("429") || lower.includes("zerogpu") || lower.includes("zero gpu") || lower.includes("quota") || lower.includes("rate limit") || lower.includes("rate_limit") || lower.includes("ratelimit") || lower.includes("resource_exhausted") || lower.includes("resource exhausted") || lower.includes("too many requests") || lower.includes("runs limit") || lower.includes("exceeded your") || lower.includes("gpu quota") || lower.includes("try again in") || lower.includes("insufficient credit") || lower.includes("credits exhausted") || lower.includes("usage limit") || lower.includes("capacity limit") || lower.includes("authenticate with a hugging face token") || lower.includes("استنفاذ حصة") || lower.includes("تجاوز الحد");
}
function extractQuotaDetails(error) {
	const text = String(typeof error === "string" ? error : error?.message || JSON.stringify(error) || "");
	const details = {};
	const secMatch = text.match(/(\d+)s\s+requested\s+vs\.?\s+(\d+)s\s+left/i);
	if (secMatch && secMatch[1] && secMatch[2]) {
		details.requestedSeconds = parseInt(secMatch[1], 10);
		details.leftSeconds = parseInt(secMatch[2], 10);
	}
	const tryAgainMatch = text.match(/try again in\s+([\d:]+)/i);
	if (tryAgainMatch && tryAgainMatch[1]) details.resetIn = tryAgainMatch[1];
	if (text.toLowerCase().includes("runs limit")) details.isRunsLimit = true;
	return details;
}
function isZeroGpuUnavailableError(error, status) {
	const httpStatus = status || error?.status || error?.statusCode;
	if (httpStatus === 503 || httpStatus === 502 || httpStatus === 504) return true;
	let message = "";
	if (typeof error === "string") message = error;
	else if (error instanceof Error) message = `${error.name} ${error.message}`;
	else if (typeof error === "object" && error !== null) try {
		const obj = error;
		message = `${String(obj["message"] || "")} ${String(obj["error"] || "")} ${String(obj["details"] || "")} ${String(obj["title"] || "")}`;
	} catch {
		message = String(error);
	}
	const lower = message.toLowerCase();
	return lower.includes("zerogpu unavailable") || lower.includes("service unavailable") || lower.includes("space is sleeping") || lower.includes("space is paused") || lower.includes("gpu is offline") || lower.includes("no gpu available") || lower.includes("queue full") || lower.includes("503") || lower.includes("502") || lower.includes("504") || lower.includes("connection refused") || lower.includes("failed to fetch");
}
function logVideoEvent(event, details) {
	switch (event) {
		case "PRIMARY_STARTED":
			console.log("VIDEO PROVIDER: PRIMARY (Wan 2.2)\nVIDEO STATUS: STARTED");
			break;
		case "PRIMARY_COMPLETED":
			console.log("VIDEO PROVIDER: PRIMARY (Wan 2.2)\nVIDEO STATUS: COMPLETED");
			break;
		case "PRIMARY_QUOTA_EXHAUSTED": console.log("VIDEO PROVIDER: PRIMARY (Wan 2.2)\nVIDEO STATUS: QUOTA_EXHAUSTED");
	}
	if (details) console.log(`[VideoEventDetails] ${event}: ${details}`);
}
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
var CACHE_DIR = "/tmp/wan_cache";
try {
	if (!fs.existsSync("/tmp/wan_cache")) fs.mkdirSync(CACHE_DIR, { recursive: true });
} catch {}
var activeJobs = globalThis.__wanVideoJobs || (globalThis.__wanVideoJobs = /* @__PURE__ */ new Map());
setInterval(() => {
	const now = Date.now();
	for (const [id, job] of activeJobs.entries()) if (now - job.createdAt > 36e5) activeJobs.delete(id);
}, 3e5).unref?.();
var GRADIO_BASE = "https://upsampler-wan-2-2-14b-image-to-video.hf.space";
var HF_QUOTA_URL = "https://huggingface.co/api/spaces/zero-gpu/quota";
var TOKEN_COOLDOWN_MS$1 = 3e5;
var tokenPool = [];
var tokenCursor = 0;
var tokenPoolSignature = "";
function maskToken$1(token) {
	if (!token) return "none";
	if (token.length <= 8) return "***";
	return `${token.slice(0, 4)}...${token.slice(-4)}`;
}
/**
* Discovers and refreshes the token pool from HF_TOKEN_1..100 and HF_TOKEN.
* Handles deduplication and empty values safely.
*/
function refreshTokenPool() {
	const discovered = [];
	const seenTokens = /* @__PURE__ */ new Set();
	for (let i = 1; i <= 100; i++) {
		const key = `HF_TOKEN_${i}`;
		const value = process.env[key]?.trim();
		if (value && !seenTokens.has(value)) {
			seenTokens.add(value);
			discovered.push({
				source: key,
				token: value
			});
		}
	}
	const fallback = process.env["HF_TOKEN"]?.trim();
	if (fallback && !seenTokens.has(fallback)) {
		seenTokens.add(fallback);
		discovered.push({
			source: "HF_TOKEN",
			token: fallback
		});
	}
	const signature = discovered.map((item) => `${item.source}:${maskToken$1(item.token)}`).join("|");
	if (signature === tokenPoolSignature) return;
	tokenPoolSignature = signature;
	const previous = /* @__PURE__ */ new Map();
	for (const entry of tokenPool) previous.set(entry.source, entry);
	tokenPool.length = 0;
	for (const item of discovered) {
		const old = previous.get(item.source);
		tokenPool.push(old || {
			source: item.source,
			token: item.token,
			cooldownUntil: 0,
			quotaFailures: 0,
			requests: 0,
			lastUsedAt: 0
		});
	}
	if (tokenCursor >= tokenPool.length) tokenCursor = 0;
	console.log(`[WanTokenPool] Loaded ${tokenPool.length} server-side credential(s): ${tokenPool.length ? tokenPool.map((x) => x.source).join(", ") : "none"}`);
}
/**
* Gets the next usable token with round-robin selection and cooldown awareness.
*/
function getNextToken(preferredToken, requiredGpuSeconds) {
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
			lastUsedAt: Date.now()
		};
	}
	if (tokenPool.length === 0) return null;
	const now = Date.now();
	for (let attempt = 0; attempt < tokenPool.length; attempt++) {
		const index = (tokenCursor + attempt) % tokenPool.length;
		const entry = tokenPool[index];
		if (!entry || entry.cooldownUntil > now) continue;
		if (typeof requiredGpuSeconds === "number" && typeof entry.lastKnownRemaining === "number" && entry.lastKnownRemaining < requiredGpuSeconds) continue;
		tokenCursor = (index + 1) % tokenPool.length;
		entry.requests++;
		entry.lastUsedAt = now;
		return entry;
	}
	for (let attempt = 0; attempt < tokenPool.length; attempt++) {
		const index = (tokenCursor + attempt) % tokenPool.length;
		const entry = tokenPool[index];
		if (!entry || entry.cooldownUntil > now) continue;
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
function markTokenQuotaExhausted(entry, errorText, remainingSeconds) {
	if (entry.source === "params.hfToken") return;
	const existing = tokenPool.find((item) => item.source === entry.source);
	if (!existing) return;
	if (typeof remainingSeconds === "number") {
		existing.lastKnownRemaining = remainingSeconds;
		if (remainingSeconds <= 0) {
			existing.quotaFailures++;
			existing.cooldownUntil = Date.now() + TOKEN_COOLDOWN_MS$1;
		}
	} else {
		existing.quotaFailures++;
		existing.cooldownUntil = Date.now() + TOKEN_COOLDOWN_MS$1;
	}
	const details = extractQuotaDetails(errorText || "");
	console.warn(`[WanTokenPool] Credential ${existing.source} noted for quota.`);
	if (details.leftSeconds !== void 0) console.warn(`[WanTokenPool] ${existing.source}: remainingSeconds=${details.leftSeconds}`);
	if (details.resetIn) console.warn(`[WanTokenPool] ${existing.source}: reset=${details.resetIn}`);
}
/**
* Clears cooldown when a credential successfully completes an operation.
*/
function markTokenSuccess(entry) {
	if (entry.source === "params.hfToken") return;
	const existing = tokenPool.find((item) => item.source === entry.source);
	if (!existing) return;
	existing.cooldownUntil = 0;
}
function sanitizeParams(params) {
	const { hfToken: _ignored, ...safeParams } = params;
	return safeParams;
}
function getWanTokenPoolStatus() {
	refreshTokenPool();
	const now = Date.now();
	return tokenPool.map((entry) => ({
		source: entry.source,
		maskedToken: maskToken$1(entry.token),
		available: entry.cooldownUntil <= now,
		cooldownUntil: entry.cooldownUntil > now ? new Date(entry.cooldownUntil).toISOString() : null,
		quotaFailures: entry.quotaFailures,
		requests: entry.requests
	}));
}
function calculateRequiredGpuSeconds(params) {
	const dur = Math.min(5, Math.max(1, params.durationSeconds || params.duration || 3.5));
	if (dur >= 4) return 150;
	if (dur >= 2.5) return 85;
	return 51;
}
async function evaluateSmartDurationFallback(params, mockPool) {
	const requestedDuration = Math.min(5, Math.max(1, params.durationSeconds || params.duration || 5));
	const requestedGpuSeconds = calculateRequiredGpuSeconds(params);
	let poolItems = mockPool;
	if (!poolItems) {
		refreshTokenPool();
		poolItems = [];
		for (const entry of tokenPool) {
			if (!entry.token) continue;
			const rem = (await diagnoseZeroGpuQuota(entry.token)).remainingSeconds ?? entry.lastKnownRemaining ?? 0;
			entry.lastKnownRemaining = rem;
			if (rem > 0 && entry.cooldownUntil > Date.now()) entry.cooldownUntil = 0;
			poolItems.push({
				source: entry.source,
				token: entry.token,
				remainingSeconds: rem
			});
		}
	}
	const bestAvailable = poolItems.reduce((max, item) => Math.max(max, item.remainingSeconds), 0);
	const candidateDurations = [3, 2].filter((d) => d < requestedDuration);
	for (const candDur of candidateDurations) {
		const candGpu = calculateRequiredGpuSeconds({
			durationSeconds: candDur,
			aspectRatio: params.aspectRatio
		});
		const capable = poolItems.filter((item) => item.remainingSeconds >= candGpu).sort((a, b) => b.remainingSeconds - a.remainingSeconds)[0];
		if (capable) return {
			fallbackAvailable: true,
			requestedDuration,
			requestedGpuSeconds,
			availableGpuSeconds: capable.remainingSeconds,
			bestAvailableGpuSeconds: bestAvailable,
			fallbackDuration: candDur,
			fallbackGpuSeconds: candGpu,
			fallbackTokenSource: capable.source,
			reason: "REQUEST_EXCEEDS_AVAILABLE_QUOTA"
		};
	}
	return {
		fallbackAvailable: false,
		requestedDuration,
		requestedGpuSeconds,
		bestAvailableGpuSeconds: bestAvailable,
		availableGpuSeconds: bestAvailable,
		reason: "NO_SUPPORTED_DURATION_AVAILABLE"
	};
}
async function diagnoseZeroGpuQuota(tokenOverride, requiredSeconds) {
	const startedAt = (/* @__PURE__ */ new Date()).toISOString();
	const tokenEntry = getNextToken(tokenOverride);
	const tokenSource = tokenEntry?.source || "none";
	const token = tokenEntry?.token || "";
	const tokenPresent = Boolean(token && token.trim().length > 0);
	console.log(`[WanPreflight] Starting ZeroGPU diagnostic using ${tokenSource}`);
	console.log(`[WanPreflight] Token present: ${tokenPresent}`);
	console.log(`[WanPreflight] Space: ${GRADIO_BASE}`);
	const poolStatus = getWanTokenPoolStatus();
	const diagnosticResult = {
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
		checkedAt: startedAt
	};
	if (tokenPresent) try {
		const qController = new AbortController();
		const qTimeout = setTimeout(() => qController.abort(), 5e3);
		const qRes = await fetch(HF_QUOTA_URL, {
			method: "GET",
			headers: {
				Authorization: `Bearer ${token.trim()}`,
				Accept: "application/json"
			},
			signal: qController.signal
		}).finally(() => clearTimeout(qTimeout));
		if (qRes.ok) {
			const qData = await qRes.json();
			const current = typeof qData?.current === "number" ? qData.current : typeof qData?.remaining === "number" ? qData.remaining : null;
			diagnosticResult.base = typeof qData?.base === "number" ? qData.base : null;
			diagnosticResult.overquotaUsed = typeof qData?.overquotaUsed === "number" ? qData.overquotaUsed : null;
			const resetsAt = qData?.resetsAt || qData?.resets_at || null;
			diagnosticResult.resetsAt = resetsAt;
			diagnosticResult.resetAt = resetsAt;
			if (current !== null) {
				diagnosticResult.remainingSeconds = Math.round(current);
				diagnosticResult.remaining = diagnosticResult.remainingSeconds;
				diagnosticResult.quotaStatus = current >= (typeof requiredSeconds === "number" ? requiredSeconds : 1) ? "AVAILABLE" : "INSUFFICIENT";
			}
			if (diagnosticResult.quotaStatus === "INSUFFICIENT" && tokenEntry) markTokenQuotaExhausted(tokenEntry, `ZeroGPU remaining: ${current}s`, current ?? void 0);
		} else if (qRes.status === 401 || qRes.status === 403) {
			diagnosticResult.quotaStatus = "UNAVAILABLE";
			diagnosticResult.error = "Invalid or unauthorized Hugging Face token";
		}
	} catch {}
	try {
		const headers = {};
		if (tokenPresent) headers["Authorization"] = `Bearer ${token.trim()}`;
		const controller = new AbortController();
		const timeoutId = setTimeout(() => controller.abort(), 5e3);
		const probeRes = await fetch(`${GRADIO_BASE}/`, {
			method: "GET",
			headers,
			signal: controller.signal
		}).finally(() => clearTimeout(timeoutId));
		diagnosticResult.httpStatus = probeRes.status;
		diagnosticResult.spaceAccessible = probeRes.ok;
		if (!probeRes.ok) {
			const respSnippet = (await probeRes.text().catch(() => "")).slice(0, 1e3);
			if (isQuotaExhaustedError(respSnippet, probeRes.status)) {
				const details = extractQuotaDetails(respSnippet);
				diagnosticResult.quotaStatus = "INSUFFICIENT";
				diagnosticResult.remainingSeconds = details.leftSeconds ?? null;
				diagnosticResult.remaining = diagnosticResult.remainingSeconds;
				diagnosticResult.estimatedSeconds = details.requestedSeconds ?? null;
				diagnosticResult.resetAt = details.resetIn ?? null;
				diagnosticResult.resetsAt = details.resetIn ?? null;
				if (tokenEntry) markTokenQuotaExhausted(tokenEntry, respSnippet);
			} else if (isZeroGpuUnavailableError(respSnippet, probeRes.status)) diagnosticResult.quotaStatus = "UNAVAILABLE";
		} else if (diagnosticResult.quotaStatus === "UNKNOWN") diagnosticResult.quotaStatus = "UNKNOWN";
	} catch (err) {
		if (isZeroGpuUnavailableError(err?.message || String(err))) diagnosticResult.quotaStatus = "UNAVAILABLE";
		else if (diagnosticResult.quotaStatus === "UNKNOWN") diagnosticResult.quotaStatus = "UNKNOWN";
	}
	console.log(`[WanPreflight] Quota status: ${diagnosticResult.quotaStatus}`);
	console.log(`[WanPreflight] Remaining seconds: ${diagnosticResult.remainingSeconds !== null ? diagnosticResult.remainingSeconds : "unknown"}`);
	console.log(`[WanPreflight] Reset time: ${diagnosticResult.resetAt !== null ? diagnosticResult.resetAt : "unknown"}`);
	return diagnosticResult;
}
function detectBinarySignature(buf) {
	if (buf.length >= 8 && buf[0] === 137 && buf[1] === 80 && buf[2] === 78 && buf[3] === 71 && buf[4] === 13 && buf[5] === 10 && buf[6] === 26 && buf[7] === 10) return {
		format: "png",
		mime: "image/png"
	};
	if (buf.length >= 3 && buf[0] === 255 && buf[1] === 216 && buf[2] === 255) return {
		format: "jpeg",
		mime: "image/jpeg"
	};
	if (buf.length >= 12 && buf.toString("ascii", 0, 4) === "RIFF" && buf.toString("ascii", 8, 12) === "WEBP") return {
		format: "webp",
		mime: "image/webp"
	};
	if (buf.length >= 6 && (buf.toString("ascii", 0, 6) === "GIF87a" || buf.toString("ascii", 0, 6) === "GIF89a")) return {
		format: "gif",
		mime: "image/gif"
	};
	if (buf.length >= 2 && buf[0] === 66 && buf[1] === 77) return {
		format: "bmp",
		mime: "image/bmp"
	};
	const headerPreview = buf.slice(0, 64).toString("utf8").trim().toLowerCase();
	if (headerPreview.startsWith("<!doctype") || headerPreview.startsWith("<html") || headerPreview.startsWith("<?xml") || headerPreview.startsWith("<svg") || headerPreview.startsWith("{") || headerPreview.startsWith("[")) return {
		format: "non_image_text",
		mime: "text/plain"
	};
	return {
		format: "unknown",
		mime: "application/octet-stream"
	};
}
async function resolveImageBytes(params) {
	let buf = null;
	const rawBase64 = (params.imageBase64 || "").trim();
	let effectiveUrl = (params.imageUrl || "").trim();
	let effectiveBase64 = rawBase64;
	if (effectiveBase64.startsWith("http://") || effectiveBase64.startsWith("https://") || effectiveBase64.startsWith("/")) {
		if (!effectiveUrl) effectiveUrl = effectiveBase64;
		effectiveBase64 = "";
	}
	if (effectiveUrl) {
		if (effectiveUrl.startsWith("data:")) {
			const b64 = (effectiveUrl.split("base64,")[1] || "").replace(/ /g, "+");
			buf = Buffer.from(b64, "base64");
		} else if (effectiveUrl.startsWith("/")) {
			const cleanPath = effectiveUrl.startsWith("/") ? effectiveUrl.slice(1) : effectiveUrl;
			const candidatePaths = [
				path.join(process.cwd(), "public", cleanPath),
				path.join(process.cwd(), cleanPath),
				path.join(process.cwd(), "public", effectiveUrl),
				path.join(process.cwd(), effectiveUrl),
				effectiveUrl
			];
			for (const p of candidatePaths) if (fs.existsSync(p)) try {
				buf = fs.readFileSync(p);
				if (buf.length > 0) break;
			} catch {}
			if (!buf || buf.length === 0) throw new Error(`ملف الصورة المرجعية غير موجود على الخادم: ${effectiveUrl}`);
		} else {
			const controller = new AbortController();
			const timeout = setTimeout(() => controller.abort(), 2e4);
			const resp = await fetch(effectiveUrl, {
				headers: { "User-Agent": "AuraCraft-Studio/1.0" },
				signal: controller.signal
			}).finally(() => clearTimeout(timeout));
			if (!resp.ok) throw new Error(`تعذر تنزيل الصورة المرجعية من الرابط (رمز الخطأ: ${resp.status})`);
			const cType = resp.headers.get("content-type") || "";
			if (cType.includes("text/html") || cType.includes("application/json")) throw new Error("رابط الصورة المرجعية أعاد صفحة ويب أو نص (HTML/JSON) وليس ملف صورة صالح.");
			const arrayBuf = await resp.arrayBuffer();
			buf = Buffer.from(arrayBuf);
		}
	} else if (effectiveBase64) {
		let clean = effectiveBase64;
		if (clean.includes("base64,")) clean = clean.split("base64,")[1] || clean;
		if (clean.includes("%")) try {
			clean = decodeURIComponent(clean);
		} catch {}
		clean = clean.replace(/[\r\n\t\s]/g, "");
		if (clean.includes(" ")) clean = clean.replace(/ /g, "+");
		buf = Buffer.from(clean, "base64");
	} else throw new Error("لم يتم تمرير بيانات الصورة. يجب توفير إما imageBase64 أو imageUrl.");
	if (!buf || buf.length < 50) throw new Error("ملف الصورة المرجعية غير صالح أو فارغ ولا يمكن معالجته.");
	const sig = detectBinarySignature(buf);
	if (sig.format === "non_image_text") throw new Error("الملف المقدم يحتوي على نصوص أو صفحة ويب (HTML/JSON) ولا يمثل ملف صورة ثنائي صالح.");
	console.log(`[WanVideoService] IMAGE_PREFLIGHT: detectedFormat=${sig.format}, inputBytes=${buf.length}`);
	try {
		const sharpImg = sharp(buf, { failOnError: false });
		const meta = await sharpImg.metadata();
		if (!meta.width || !meta.height || meta.width < 16 || meta.height < 16) throw new Error("أبعاد ملف الصورة غير صالحة للعرض والمعالجة.");
		const normalizedBuffer = await sharpImg.rotate().flatten({ background: "#ffffff" }).png({ compressionLevel: 6 }).toBuffer();
		if (normalizedBuffer.length < 100 || normalizedBuffer[0] !== 137 || normalizedBuffer[1] !== 80 || normalizedBuffer[2] !== 78 || normalizedBuffer[3] !== 71) throw new Error("فشلت عملية إنشاء ملف PNG المعياري للصورة المرجعية.");
		console.log(`[WanVideoService] IMAGE_NORMALIZED: format=png, outputBytes=${normalizedBuffer.length}, dimensions=${meta.width}x${meta.height}`);
		return {
			buffer: normalizedBuffer,
			mime: "image/png",
			ext: "png"
		};
	} catch (sharpErr) {
		const detail = sharpErr?.message || String(sharpErr);
		console.error("[WanVideoService] Sharp image validation error:", detail);
		throw new Error(`تعذر التعرف على ملف الصورة في نموذج Wan 2.2: الملف غير صالح أو تالف (${detail}). يرجى التأكد من رفع صورة صالحة (PNG أو JPG أو WebP).`);
	}
}
async function startWanVideo(params) {
	const attemptCount = (params._attemptCount || 0) + 1;
	try {
		const { buffer: imageBuffer, mime, ext } = await resolveImageBytes(params);
		const requiredSeconds = calculateRequiredGpuSeconds(params);
		const tokenEntry = getNextToken(params.hfToken, requiredSeconds);
		if (!tokenEntry) {
			const fallback = await evaluateSmartDurationFallback(params);
			if (fallback.fallbackAvailable) return {
				ok: false,
				error: "QUOTA_EXHAUSTED",
				message: `حصة ZeroGPU الحالية (${fallback.availableGpuSeconds} ثانية) لا تكفي لتوليد فيديو مدته ${fallback.requestedDuration} ثوانٍ (يتطلب ${fallback.requestedGpuSeconds} ثانية). يمكنك توليد فيديو مدته ${fallback.fallbackDuration} ثوانٍ بدلاً من ذلك.`,
				isQuota: true,
				...fallback
			};
			if (tokenPool.length === 0) return {
				ok: false,
				error: "NO_HF_CREDENTIAL",
				message: "لا توجد بيانات اعتماد Hugging Face مهيأة في بيئة السيرفر.",
				isQuota: false,
				...fallback
			};
			const minCooldownRemaining = Math.max(0, Math.ceil((Math.min(...tokenPool.map((t) => t.cooldownUntil)) - Date.now()) / 1e3));
			if (minCooldownRemaining > 0 && tokenPool.every((t) => t.cooldownUntil > Date.now())) return {
				ok: false,
				error: "ALL_TOKENS_COOLDOWN",
				message: `جميع بيانات اعتماد Hugging Face في فترة انتظار مؤقتة (${minCooldownRemaining} ثانية متبقية). يرجى الانتظار قليلاً ثم إعادة المحاولة.`,
				isQuota: true,
				...fallback
			};
			return {
				ok: false,
				error: "QUOTA_EXHAUSTED",
				message: "حصة مولد الفيديو المجاني Wan 2.2 مستنفدة حاليًا لجميع الفترات الزمنية المدعومة. حاول مرة أخرى لاحقًا.",
				isQuota: true,
				...fallback
			};
		}
		console.log(`[WanVideoService] TOKEN_SELECTED source=${tokenEntry.source}`);
		const diag = await diagnoseZeroGpuQuota(tokenEntry.token, requiredSeconds);
		if (diag.quotaStatus === "INSUFFICIENT") {
			markTokenQuotaExhausted(tokenEntry, `ZeroGPU remaining: ${diag.remainingSeconds}s vs ${requiredSeconds}s required`, diag.remainingSeconds ?? void 0);
			const alternative = getNextToken(void 0, requiredSeconds);
			if (alternative && alternative.source !== tokenEntry.source && attemptCount < 5) {
				console.log(`[WanTokenPool] ${tokenEntry.source} has insufficient quota (${diag.remainingSeconds}s < ${requiredSeconds}s); switching to ${alternative.source}.`);
				return startWanVideo({
					...params,
					hfToken: alternative.token,
					_attemptCount: attemptCount
				});
			} else {
				logVideoEvent("PRIMARY_QUOTA_EXHAUSTED");
				const fallback = await evaluateSmartDurationFallback(params);
				return {
					ok: false,
					error: "QUOTA_EXHAUSTED",
					message: fallback.fallbackAvailable ? `حصة ZeroGPU الحالية (${fallback.availableGpuSeconds} ثانية) لا تكفي لتوليد فيديو مدته ${fallback.requestedDuration} ثوانٍ (يتطلب ${fallback.requestedGpuSeconds} ثانية). يمكنك توليد فيديو مدته ${fallback.fallbackDuration} ثوانٍ بدلاً من ذلك.` : "حصة مولد الفيديو المجاني Wan 2.2 مستنفدة حاليًا. حاول مرة أخرى لاحقًا.",
					isQuota: true,
					...fallback
				};
			}
		}
		if (diag.quotaStatus === "UNAVAILABLE") return {
			ok: false,
			error: "ZEROGPU_UNAVAILABLE",
			message: "خدمة Wan 2.2 المجانية غير متاحة حاليًا. حاول مرة أخرى لاحقًا.",
			isZeroGpuUnavailable: true
		};
		const form = new FormData();
		form.append("files", new Blob([new Uint8Array(imageBuffer)], { type: mime }), `reference_input.${ext}`);
		console.log(`[WanVideoService] UPLOAD_AUTH source=${tokenEntry.source}`);
		const uploadHeaders = {};
		if (tokenEntry.token) uploadHeaders["Authorization"] = `Bearer ${tokenEntry.token}`;
		const uploadRes = await fetch(`${GRADIO_BASE}/gradio_api/upload`, {
			method: "POST",
			headers: uploadHeaders,
			body: form
		});
		if (!uploadRes.ok) {
			const errText = await uploadRes.text();
			if (isQuotaExhaustedError(errText, uploadRes.status)) {
				markTokenQuotaExhausted(tokenEntry, errText);
				logVideoEvent("PRIMARY_QUOTA_EXHAUSTED");
				const alternative = getNextToken(void 0, requiredSeconds);
				if (alternative && alternative.source !== tokenEntry.source && attemptCount < 5) {
					console.log(`[WanTokenPool] Upload quota detected on ${tokenEntry.source}; trying ${alternative.source}.`);
					return startWanVideo({
						...params,
						hfToken: alternative.token,
						_attemptCount: attemptCount
					});
				}
				const fallback = await evaluateSmartDurationFallback(params);
				return {
					ok: false,
					error: "QUOTA_EXHAUSTED",
					message: fallback.fallbackAvailable ? `حصة ZeroGPU الحالية (${fallback.availableGpuSeconds} ثانية) لا تكفي لتوليد فيديو مدته ${fallback.requestedDuration} ثوانٍ. يمكنك توليد فيديو مدته ${fallback.fallbackDuration} ثوانٍ بدلاً من ذلك.` : "حصة مولد الفيديو المجاني Wan 2.2 مستنفدة حاليًا. حاول مرة أخرى لاحقًا.",
					isQuota: true,
					...fallback
				};
			}
			if (isZeroGpuUnavailableError(errText, uploadRes.status)) return {
				ok: false,
				error: "ZEROGPU_UNAVAILABLE",
				message: "خدمة Wan 2.2 المجانية غير متاحة حاليًا. حاول مرة أخرى لاحقًا.",
				isZeroGpuUnavailable: true
			};
			throw new Error(`Failed to upload reference image to Wan 2.2: ${uploadRes.status} ${errText}`);
		}
		markTokenSuccess(tokenEntry);
		const uploadedPath = (await uploadRes.json())?.[0];
		if (!uploadedPath) throw new Error("Wan 2.2 upload did not return a valid server file path");
		const userPrompt = (params.userPrompt || "").trim();
		let promptToSend = (params.prompt || "").trim();
		if (userPrompt && !promptToSend.includes(userPrompt)) promptToSend = `User Instruction: "${userPrompt}"\n\n${promptToSend}`;
		console.log(`[WanVideoService] USER PROMPT: ${userPrompt || "(None)"}`);
		console.log(`[WanVideoService] FINAL VIDEO PROMPT: ${promptToSend}`);
		const steps = 6;
		const duration = Math.min(5, Math.max(1, params.durationSeconds || params.duration || 3.5));
		const negativePrompt = params.negativePrompt || "色调艳丽, 过曝, 静态, 细节模糊不清, 字幕, 风格, 作品, 画作, 画面, 静止, 整体发灰, 最差质量, 低质量, JPEG压缩残留, 丑陋的, 残缺的, 多余的手指, 画得不好的手部, 画得不好的脸部, 畸形的, 毁容的, 形态畸形的肢体, 手指融合, 静止不动的画面, 杂乱的背景, 三条腿, 背景人很多, 倒着走";
		const sessionHash = Math.random().toString(36).substring(2, 13);
		const postPayload = {
			data: [
				{
					path: uploadedPath,
					meta: { _type: "gradio.FileData" }
				},
				promptToSend,
				steps,
				negativePrompt,
				duration,
				1,
				1,
				params.seed ?? Math.floor(Math.random() * 1e6),
				true,
				null
			],
			event_data: null,
			fn_index: 0,
			api_name: "/generate_video",
			session_hash: sessionHash,
			trigger_id: null
		};
		const reqHeaders = { "Content-Type": "application/json" };
		if (tokenEntry.token) reqHeaders["Authorization"] = `Bearer ${tokenEntry.token}`;
		console.log(`[WanVideoService] QUEUE_AUTH source=${tokenEntry.source}`);
		console.log(`[WanVideoService] Submitting job using ${tokenEntry.source} (session: ${sessionHash})...`);
		const joinRes = await fetch(`${GRADIO_BASE}/gradio_api/queue/join`, {
			method: "POST",
			headers: reqHeaders,
			body: JSON.stringify(postPayload)
		});
		if (!joinRes.ok) {
			const errText = await joinRes.text();
			if (isQuotaExhaustedError(errText, joinRes.status)) {
				markTokenQuotaExhausted(tokenEntry, errText);
				logVideoEvent("PRIMARY_QUOTA_EXHAUSTED");
				const alternative = getNextToken(void 0, requiredSeconds);
				if (alternative && alternative.source !== tokenEntry.source && attemptCount < 5) {
					console.log(`[WanTokenPool] Queue quota detected on ${tokenEntry.source}; retrying with ${alternative.source}.`);
					return startWanVideo({
						...params,
						hfToken: alternative.token,
						_attemptCount: attemptCount
					});
				}
				const fallback = await evaluateSmartDurationFallback(params);
				return {
					ok: false,
					error: "QUOTA_EXHAUSTED",
					message: fallback.fallbackAvailable ? `حصة ZeroGPU الحالية (${fallback.availableGpuSeconds} ثانية) لا تكفي لتوليد فيديو مدته ${fallback.requestedDuration} ثوانٍ. يمكنك توليد فيديو مدته ${fallback.fallbackDuration} ثوانٍ بدلاً من ذلك.` : "حصة مولد الفيديو المجاني Wan 2.2 مستنفدة حاليًا. حاول مرة أخرى لاحقًا.",
					isQuota: true,
					...fallback
				};
			}
			if (isZeroGpuUnavailableError(errText, joinRes.status)) return {
				ok: false,
				error: "ZEROGPU_UNAVAILABLE",
				message: "خدمة Wan 2.2 المجانية غير متاحة حاليًا. حاول مرة أخرى لاحقًا.",
				isZeroGpuUnavailable: true
			};
			throw new Error(`Wan 2.2 submission failed: ${joinRes.status} ${errText}`);
		}
		markTokenSuccess(tokenEntry);
		const { event_id } = await joinRes.json();
		const operationName = `wan_${event_id || sessionHash}`;
		const safeParams = sanitizeParams(params);
		const job = {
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
			tokenSource: tokenEntry.source
		};
		activeJobs.set(operationName, job);
		monitorWanQueueStream(sessionHash, operationName, reqHeaders, tokenEntry).catch((err) => {
			console.warn(`[WanVideoService] Stream monitor error for ${operationName}:`, err);
			if (job.status !== "done") {
				job.status = "failed";
				job.error = err?.message || String(err);
			}
		});
		return {
			ok: true,
			operationName
		};
	} catch (err) {
		const errorMsg = err?.message || String(err);
		if (isQuotaExhaustedError(err)) {
			logVideoEvent("PRIMARY_QUOTA_EXHAUSTED");
			return {
				ok: false,
				error: "QUOTA_EXHAUSTED",
				message: "حصة مولد الفيديو المجاني Wan 2.2 مستنفدة حاليًا. حاول مرة أخرى لاحقًا.",
				isQuota: true
			};
		}
		if (isZeroGpuUnavailableError(err)) return {
			ok: false,
			error: "ZEROGPU_UNAVAILABLE",
			message: "خدمة Wan 2.2 المجانية غير متاحة حاليًا. حاول مرة أخرى لاحقًا.",
			isZeroGpuUnavailable: true
		};
		console.error("[WanVideoService] Failed to start Wan video generation:", errorMsg);
		return {
			ok: false,
			error: "wan_generation_failed",
			message: `تعذر بدء توليد الفيديو بواسطة Wan 2.2: ${errorMsg}`,
			isQuota: false
		};
	}
}
async function monitorWanQueueStream(sessionHash, operationName, headers, tokenEntry) {
	const job = activeJobs.get(operationName);
	if (!job) return;
	const sseUrl = `${GRADIO_BASE}/gradio_api/queue/data?session_hash=${sessionHash}`;
	console.log(`[WanVideoService] Connecting to Queue SSE for ${operationName} using ${tokenEntry.source}...`);
	const response = await fetch(sseUrl, { headers });
	if (!response.ok || !response.body) {
		if (isQuotaExhaustedError(null, response.status)) {
			markTokenQuotaExhausted(tokenEntry);
			logVideoEvent("PRIMARY_QUOTA_EXHAUSTED");
			job.status = "failed";
			job.isQuota = true;
			job.errorCode = "QUOTA_EXHAUSTED";
			job.error = "حصة مولد الفيديو المجاني Wan 2.2 مستنفدة حاليًا. حاول مرة أخرى لاحقًا.";
			return;
		}
		if (isZeroGpuUnavailableError(null, response.status)) {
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
				if (msg === "estimation") job.progress = Math.min(job.progress + 5, 30);
				else if (msg === "process_starts") job.progress = 40;
				else if (msg === "progress") job.progress = Math.min(50 + Math.floor((payload.progress || 0) * 40), 90);
				else if (msg === "process_completed") {
					if (!payload.success || payload.output?.error) {
						const errStr = payload.output?.error || payload.title || "Unknown error";
						if (isQuotaExhaustedError(errStr)) {
							console.log(`[WanVideoService] ZeroGPU quota detected during processing.`);
							markTokenQuotaExhausted(tokenEntry, errStr);
							logVideoEvent("PRIMARY_QUOTA_EXHAUSTED");
							job.status = "failed";
							job.isQuota = true;
							job.errorCode = "QUOTA_EXHAUSTED";
							job.error = "حصة مولد الفيديو المجاني Wan 2.2 مستنفدة حاليًا. حاول مرة أخرى لاحقًا.";
							return;
						}
						if (isZeroGpuUnavailableError(errStr)) {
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
					const videoUrlCandidate = firstItem?.url || (firstItem?.path ? `${GRADIO_BASE}/gradio_api/file=${firstItem.path}` : null) || (typeof firstItem === "string" ? firstItem : null);
					if (videoUrlCandidate) {
						const remoteVideoUrl = videoUrlCandidate.startsWith("http") ? videoUrlCandidate : `${GRADIO_BASE}${videoUrlCandidate.startsWith("/") ? "" : "/"}${videoUrlCandidate}`;
						console.log(`[WanVideoService] Job ${operationName} completed. Downloading video.`);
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
								console.warn("[WanVideoService] Could not write disk cache:", fsErr);
							}
							console.log(`[WanVideoService] Cached MP4 for ${operationName} (${job.videoBuffer.byteLength} bytes)`);
							logVideoEvent("PRIMARY_COMPLETED");
							return;
						} else throw new Error(`Failed to download completed MP4 video: ${videoFetch.status}`);
					} else throw new Error("Wan 2.2 completed but did not return a valid video URL");
				} else if (msg === "close_stream") break;
			} catch (e) {
				if (job.status !== "done") {
					if (isQuotaExhaustedError(e)) {
						markTokenQuotaExhausted(tokenEntry, String(e));
						logVideoEvent("PRIMARY_QUOTA_EXHAUSTED");
						job.status = "failed";
						job.isQuota = true;
						job.errorCode = "QUOTA_EXHAUSTED";
						job.error = "حصة مولد الفيديو المجاني Wan 2.2 مستنفدة حاليًا. حاول مرة أخرى لاحقًا.";
						return;
					}
					if (isZeroGpuUnavailableError(e)) {
						job.status = "failed";
						job.errorCode = "ZEROGPU_UNAVAILABLE";
						job.error = "خدمة Wan 2.2 المجانية غير متاحة حاليًا. حاول مرة أخرى لاحقًا.";
						return;
					}
					console.warn("[WanVideoService] Error in queue event handler:", e);
					job.status = "failed";
					job.error = e?.message || String(e);
				}
				throw e;
			}
		}
	}
	if (job.status !== "done" && !job.error) throw new Error("Wan 2.2 queue stream ended before video completion");
}
function getWanJob(operationName) {
	return activeJobs.get(operationName) || null;
}
function hasWanCachedVideo(operationName) {
	if (!operationName) return false;
	const safeName = path.basename(operationName);
	const diskPath = path.join(CACHE_DIR, `${safeName}.mp4`);
	try {
		return fs.existsSync(diskPath) && fs.statSync(diskPath).size > 0;
	} catch {
		return false;
	}
}
function getWanVideoBuffer(operationName) {
	const job = activeJobs.get(operationName);
	if (job?.videoBuffer) return job.videoBuffer;
	const safeName = path.basename(operationName);
	const diskPath = path.join(CACHE_DIR, `${safeName}.mp4`);
	try {
		if (fs.existsSync(diskPath)) return fs.readFileSync(diskPath);
	} catch {}
	return null;
}
var video_service_exports = /* @__PURE__ */ __exportAll({
	analyzeImageForVideo: () => analyzeImageForVideo,
	checkVideoStatus: () => checkVideoStatus,
	getWanJob: () => getWanJob,
	getWanVideoBuffer: () => getWanVideoBuffer,
	hasWanCachedVideo: () => hasWanCachedVideo,
	startVideoGeneration: () => startVideoGeneration,
	startWanVideo: () => startWanVideo,
	streamVideoFromUri: () => streamVideoFromUri
});
var aiInstance = null;
function getGoogleGenAI() {
	const apiKey = process.env["GEMINI_API_KEY"] || process.env["GOOGLE_API_KEY"];
	if (!apiKey) return null;
	if (!aiInstance) aiInstance = new GoogleGenAI({
		apiKey,
		httpOptions: { headers: { "User-Agent": "aistudio-build" } }
	});
	return aiInstance;
}
async function analyzeImageForVideo(imageBase64, mimeType) {
	const fallbackAnalysis = {
		hasPerson: true,
		hasMultiplePeople: false,
		pose: "standing",
		isLookingAtCamera: true,
		hasClearFace: true,
		isFullBody: false,
		mainSubjectDescription: "Main character",
		environmentDescription: "Surrounding ambient environment with subtle breeze and atmospheric lighting",
		hairClothingDescription: "Natural breeze in hair strands and subtle cloth fold movement",
		suggestedMotion: "Subtle natural breathing, realistic blinking, slight head movement, and gentle posture adjustment."
	};
	const ai = getGoogleGenAI();
	if (!ai) return fallbackAnalysis;
	let cleanBase64 = imageBase64;
	if (cleanBase64.includes("base64,")) cleanBase64 = cleanBase64.split("base64,")[1] || cleanBase64;
	const mime = mimeType || "image/jpeg";
	try {
		const imagePart = { inlineData: {
			mimeType: mime,
			data: cleanBase64
		} };
		const promptPart = { text: `Analyze this image in detail for cinematic video animation. Determine:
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

Return strictly valid JSON with keys: hasPerson, hasMultiplePeople, pose, isLookingAtCamera, hasClearFace, isFullBody, mainSubjectDescription, environmentDescription, hairClothingDescription, suggestedMotion.` };
		let response;
		try {
			response = await ai.models.generateContent({
				model: "gemini-3.1-flash-lite",
				contents: { parts: [imagePart, promptPart] },
				config: { responseMimeType: "application/json" }
			});
		} catch {
			try {
				response = await ai.models.generateContent({
					model: "gemini-flash-latest",
					contents: { parts: [imagePart, promptPart] },
					config: { responseMimeType: "application/json" }
				});
			} catch {
				response = await ai.models.generateContent({
					model: "gemini-3.8-flash",
					contents: { parts: [imagePart, promptPart] },
					config: { responseMimeType: "application/json" }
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
			environmentDescription: parsed.environmentDescription || "Atmospheric surrounding environment with ambient air currents",
			hairClothingDescription: parsed.hairClothingDescription || "Realistic movement of hair strands and clothing fabrics",
			suggestedMotion: parsed.suggestedMotion || "Natural breathing rhythm, gentle body weight shift, realistic blinking, and small expressive head movements."
		};
	} catch {
		return fallbackAnalysis;
	}
}
async function startVideoGeneration(req) {
	let cleanBase64 = req.imageBase64?.trim() || "";
	let resolvedImageUrl = req.imageUrl?.trim();
	if (cleanBase64.startsWith("http://") || cleanBase64.startsWith("https://") || cleanBase64.startsWith("/")) {
		if (!resolvedImageUrl) resolvedImageUrl = cleanBase64;
		cleanBase64 = "";
	} else if (cleanBase64.includes("base64,")) cleanBase64 = cleanBase64.split("base64,")[1] || cleanBase64;
	const mime = req.mimeType || "image/jpeg";
	const userPromptText = req.userPrompt?.trim();
	console.log(`\n========================================\nUSER PROMPT:\n${userPromptText || "(None)"}\n\nFINAL VIDEO PROMPT:\n${req.prompt}\n\nPRIMARY ENGINE: Hugging Face / Wan 2.2 I2V\n========================================\n`);
	const videoParams = {
		imageBase64: cleanBase64 || void 0,
		imageUrl: resolvedImageUrl || void 0,
		mimeType: mime,
		prompt: req.prompt,
		userPrompt: userPromptText,
		durationSeconds: req.durationSeconds,
		aspectRatio: req.aspectRatio,
		cameraMotion: req.cameraMotion,
		motionLevel: req.motionLevel,
		style: req.style
	};
	try {
		console.log("[VideoService] VIDEO PROVIDER: PRIMARY");
		logVideoEvent("PRIMARY_STARTED");
		const wanResult = await startWanVideo(videoParams);
		if (wanResult.ok && wanResult.operationName) {
			console.log(`[VideoService] Dispatched Wan 2.2 job: ${wanResult.operationName}`);
			return {
				ok: true,
				operationName: wanResult.operationName,
				engine: "wan2.2"
			};
		}
		if (wanResult.isQuota || wanResult.error === "QUOTA_EXHAUSTED" || wanResult.error === "ALL_TOKENS_COOLDOWN" || isQuotaExhaustedError(wanResult.message, void 0, wanResult.error)) {
			logVideoEvent("PRIMARY_QUOTA_EXHAUSTED");
			return {
				ok: false,
				error: wanResult.error || "QUOTA_EXHAUSTED",
				message: wanResult.message || "حصة مولد الفيديو المجاني Wan 2.2 مستنفدة حاليًا. حاول مرة أخرى لاحقًا.",
				isQuota: true,
				fallbackAvailable: wanResult.fallbackAvailable,
				requestedDuration: wanResult.requestedDuration,
				requestedGpuSeconds: wanResult.requestedGpuSeconds,
				availableGpuSeconds: wanResult.availableGpuSeconds,
				bestAvailableGpuSeconds: wanResult.bestAvailableGpuSeconds,
				fallbackDuration: wanResult.fallbackDuration,
				fallbackGpuSeconds: wanResult.fallbackGpuSeconds,
				fallbackTokenSource: wanResult.fallbackTokenSource,
				reason: wanResult.reason
			};
		}
		if (wanResult.error === "ZEROGPU_UNAVAILABLE" || isZeroGpuUnavailableError(wanResult.message || wanResult.error)) return {
			ok: false,
			error: "ZEROGPU_UNAVAILABLE",
			message: "خدمة Wan 2.2 المجانية غير متاحة حاليًا. حاول مرة أخرى لاحقًا.",
			isZeroGpuUnavailable: true
		};
		return {
			ok: false,
			error: wanResult.error || "wan_dispatch_failed",
			message: wanResult.message || "تعذر بدء توليد الفيديو بواسطة محرك Wan 2.2. يرجى التحقق من اتصال الإنترنت والمحاولة مجدداً."
		};
	} catch (err) {
		const errorMsg = err?.message || String(err);
		console.warn("[VideoService] Video generation request error raw:", errorMsg);
		if (isQuotaExhaustedError(err)) {
			logVideoEvent("PRIMARY_QUOTA_EXHAUSTED");
			return {
				ok: false,
				error: "QUOTA_EXHAUSTED",
				message: "حصة مولد الفيديو المجاني Wan 2.2 مستنفدة حاليًا. حاول مرة أخرى لاحقًا.",
				isQuota: true
			};
		}
		if (isZeroGpuUnavailableError(err)) return {
			ok: false,
			error: "ZEROGPU_UNAVAILABLE",
			message: "خدمة Wan 2.2 المجانية غير متاحة حاليًا. حاول مرة أخرى لاحقًا.",
			isZeroGpuUnavailable: true
		};
		return {
			ok: false,
			error: "generation_failed",
			message: `فشل طلب توليد الفيديو: ${errorMsg}`
		};
	}
}
async function checkVideoStatus(operationName) {
	try {
		if (operationName && operationName.startsWith("wan_")) {
			const job = getWanJob(operationName);
			if (!job) {
				if (hasWanCachedVideo(operationName)) return {
					ok: true,
					done: true,
					videoUri: `/api/video/stream?uri=${encodeURIComponent(operationName)}`
				};
				return {
					ok: false,
					error: "invalid_operation",
					message: "معرف المهمة غير صالح"
				};
			}
			if (job.status === "done") return {
				ok: true,
				done: true,
				videoUri: `/api/video/stream?uri=${encodeURIComponent(job.id)}`
			};
			if (job.status === "failed") {
				const isQuota = job.isQuota || job.errorCode === "QUOTA_EXHAUSTED" || isQuotaExhaustedError(job.error);
				const isUnavailable = job.errorCode === "ZEROGPU_UNAVAILABLE" || isZeroGpuUnavailableError(job.error);
				return {
					ok: true,
					done: false,
					error: isQuota ? "حصة مولد الفيديو المجاني Wan 2.2 مستنفدة حاليًا. حاول مرة أخرى لاحقًا." : isUnavailable ? "خدمة Wan 2.2 المجانية غير متاحة حاليًا. حاول مرة أخرى لاحقًا." : job.error || "تعذر إكمال توليد الفيديو عبر محرك Wan 2.2",
					isQuota,
					isZeroGpuUnavailable: isUnavailable,
					errorCode: isQuota ? "QUOTA_EXHAUSTED" : isUnavailable ? "ZEROGPU_UNAVAILABLE" : job.errorCode
				};
			}
			return {
				ok: true,
				done: false,
				progress: job.progress
			};
		}
		return {
			ok: false,
			error: "invalid_operation",
			message: "معرف المهمة غير صالح"
		};
	} catch (err) {
		const errorMsg = err?.message || String(err);
		console.warn("[VideoService] Video status polling note:", errorMsg);
		return {
			ok: false,
			error: "polling_failed",
			message: errorMsg
		};
	}
}
async function streamVideoFromUri(videoUri) {
	try {
		let jobId = null;
		if (videoUri.startsWith("wan_")) jobId = videoUri;
		else if (videoUri.includes("jobId=")) {
			const match = videoUri.match(/jobId=([^&]+)/);
			if (match && match[1]) jobId = match[1];
		} else if (videoUri.includes("uri=")) {
			const match = videoUri.match(/uri=([^&]+)/);
			if (match && match[1]) {
				const val = decodeURIComponent(match[1]);
				if (val.startsWith("wan_")) jobId = val;
			}
		}
		if (jobId) {
			const buffer = getWanVideoBuffer(jobId);
			if (buffer) return new Response(new Uint8Array(buffer), {
				status: 200,
				headers: {
					"Content-Type": "video/mp4",
					"Content-Disposition": "attachment; filename=\"wan2-cinematic-video.mp4\"",
					"Content-Length": String(buffer.byteLength),
					"Cache-Control": "public, max-age=3600"
				}
			});
			const job = getWanJob(jobId);
			if (job?.videoUrl) {
				const remoteRes = await fetch(job.videoUrl);
				if (remoteRes.ok) {
					const arrayBuf = await remoteRes.arrayBuffer();
					return new Response(new Uint8Array(arrayBuf), {
						status: 200,
						headers: {
							"Content-Type": "video/mp4",
							"Content-Disposition": "attachment; filename=\"wan2-cinematic-video.mp4\"",
							"Content-Length": String(arrayBuf.byteLength),
							"Cache-Control": "public, max-age=3600"
						}
					});
				}
			}
			return new Response("Wan 2.2 video file not ready or expired", { status: 404 });
		}
		if (videoUri.startsWith("http://") || videoUri.startsWith("https://")) {
			const isGoogleUri = videoUri.includes("generativelanguage.googleapis.com");
			const apiKey = process.env["GEMINI_API_KEY"] || process.env["GOOGLE_API_KEY"];
			const fetchHeaders = {};
			let fetchUrl = videoUri;
			if (isGoogleUri && apiKey) {
				fetchHeaders["x-goog-api-key"] = apiKey;
				fetchUrl = videoUri.includes("key=") ? videoUri : `${videoUri}${videoUri.includes("?") ? "&" : "?"}key=${apiKey}`;
			}
			const videoRes = await fetch(fetchUrl, { headers: fetchHeaders });
			if (!videoRes.ok) return new Response("Failed to fetch generated video", { status: videoRes.status });
			const videoBlob = await videoRes.blob();
			return new Response(videoBlob, {
				status: 200,
				headers: {
					"Content-Type": "video/mp4",
					"Content-Disposition": "attachment; filename=\"cinematic-video.mp4\"",
					"Cache-Control": "public, max-age=3600"
				}
			});
		}
		return new Response("Invalid video URI", { status: 400 });
	} catch (err) {
		console.error("[VideoService] Video streaming error:", err);
		return new Response("Video stream download error", { status: 500 });
	}
}
var TOKEN_COOLDOWN_MS = 3e5;
var pool = [];
var cursor = 0;
function maskToken(token) {
	if (!token) return "none";
	if (token.length <= 8) return "***";
	return `${token.slice(0, 4)}...${token.slice(-4)}`;
}
function refreshHfTokens() {
	const discovered = [];
	const seen = /* @__PURE__ */ new Set();
	for (let i = 1; i <= 100; i++) {
		const key = `HF_TOKEN_${i}`;
		const val = process.env[key]?.trim();
		if (val && !seen.has(val)) {
			seen.add(val);
			discovered.push({
				source: key,
				token: val
			});
		}
	}
	const fallback = process.env["HF_TOKEN"]?.trim();
	if (fallback && !seen.has(fallback)) {
		seen.add(fallback);
		discovered.push({
			source: "HF_TOKEN",
			token: fallback
		});
	}
	const viteFallback = process.env["VITE_HF_TOKEN"]?.trim();
	if (viteFallback && !seen.has(viteFallback)) {
		seen.add(viteFallback);
		discovered.push({
			source: "VITE_HF_TOKEN",
			token: viteFallback
		});
	}
	const existingMap = new Map(pool.map((p) => [p.token, p]));
	pool.length = 0;
	for (const item of discovered) {
		const old = existingMap.get(item.token);
		pool.push(old || {
			source: item.source,
			token: item.token,
			cooldownUntil: 0,
			quotaFailures: 0
		});
	}
	if (cursor >= pool.length) cursor = 0;
}
/**
* Returns available tokens that are not currently in cooldown.
*/
function getRotatedHfTokens() {
	refreshHfTokens();
	const now = Date.now();
	const available = pool.filter((p) => p.cooldownUntil <= now);
	if (available.length > 0) return available;
	return pool.map((p) => ({
		source: p.source,
		token: p.token
	}));
}
/**
* Marks a specific token as exhausted and puts it into cooldown.
*/
function markHfTokenExhausted(token) {
	if (!token) return;
	const match = pool.find((p) => p.token === token.trim());
	if (match) {
		match.quotaFailures++;
		match.cooldownUntil = Date.now() + TOKEN_COOLDOWN_MS;
		console.warn(`[HfTokenPool] Token from ${match.source} (${maskToken(match.token)}) marked exhausted.`);
	}
}
/**
* Real AI Image Generation & Editing Service
*
* 1. Gemini AI Prompt Translation & Structuring (USER PROMPT = SOURCE OF TRUTH)
* 2. Pollinations AI Real-Time Text-to-Image & Image-to-Image (FLUX/Diffusion)
*/
var POLLINATIONS_MODELS = [
	{
		id: "black-forest-labs/flux.1-schnell",
		name: "FLUX.1 Schnell (افتراضي - دقة فائقة وسرعة)",
		badge: "Recommended"
	},
	{
		id: "black-forest-labs/flux.2-klein-4b",
		name: "FLUX.2 Klein 4B (الجيل الجديد)",
		badge: "New"
	},
	{
		id: "openai/gpt-image-1.5",
		name: "GPT Image 1.5 (OpenAI)",
		badge: "Creative"
	},
	{
		id: "bytedance/seedream-4.0",
		name: "ByteDance SeeDream 4.0",
		badge: "Photorealistic"
	},
	{
		id: "google/gemini-2.5-flash-image",
		name: "Gemini 2.5 Flash Image",
		badge: "Smart"
	},
	{
		id: "x-ai/grok-imagine-image",
		name: "Grok Imagine Image",
		badge: "Cinematic"
	},
	{
		id: "ideogram-ai/ideogram-v4-turbo",
		name: "Ideogram v4 Turbo (تايبوغرافيا ونصوص)",
		badge: "Typography"
	}
];
/**
* Official Pollinations API Caller (https://gen.pollinations.ai)
* Validated against official schema: https://gen.pollinations.ai/docs/open-api/generate-schema
*/
async function callOfficialPollinationsApi(params) {
	const apiKey = process.env["POLLINATIONS_API_KEY"]?.trim();
	if (!apiKey) return {
		ok: false,
		error: "مفتاح POLLINATIONS_API_KEY غير موجود في متغيرات البيئة على السيرفر.",
		statusCode: 401
	};
	const size = `${params.width || 1024}x${params.height || 1024}`;
	const model = params.model || "black-forest-labs/flux.1-schnell";
	const seed = params.seed ?? Math.floor(Math.random() * 1e6);
	try {
		const controller = new AbortController();
		const timeoutId = setTimeout(() => controller.abort(), 35e3);
		const resp = await fetch("https://gen.pollinations.ai/v1/images/generations", {
			method: "POST",
			signal: controller.signal,
			headers: {
				Authorization: `Bearer ${apiKey}`,
				"Content-Type": "application/json"
			},
			body: JSON.stringify({
				prompt: params.prompt,
				model,
				size,
				seed,
				response_format: "b64_json"
			})
		}).finally(() => clearTimeout(timeoutId));
		if (!resp.ok) {
			let errData = {};
			try {
				errData = await resp.json();
			} catch {
				errData = { error: { message: await resp.text().catch(() => "") } };
			}
			const errCode = errData?.error?.code || "";
			const errMsg = errData?.error?.message || "";
			if (resp.status === 401 || errCode === "UNAUTHORIZED") return {
				ok: false,
				error: "مفتاح Pollinations API غير صالح أو غير معتمد (401 Unauthorized). يرجى التأكد من قيمة POLLINATIONS_API_KEY.",
				statusCode: 401
			};
			if (resp.status === 402 || errCode === "PAYMENT_REQUIRED" || errCode === "KEY_BUDGET_EXHAUSTED" || errCode === "INSUFFICIENT_BALANCE") return {
				ok: false,
				error: "رصيد حساب Pollinations أو ميزانية المفتاح نفدت (402 Insufficient Balance / Budget Exhausted).",
				statusCode: 402
			};
			if (resp.status === 403 || errCode === "FORBIDDEN") return {
				ok: false,
				error: `تم رفض الوصول من Pollinations API (403 Forbidden): ${errMsg || "النموذج غير متاح لهذا المفتاح أو الصلاحيات غير كافية"}`,
				statusCode: 403
			};
			if (resp.status === 429) return {
				ok: false,
				error: "تم تجاوز حدود الاستخدام المسموحة لمفتاح Pollinations (429 Rate Limit Exceeded). يرجى الانتظار قليلاً.",
				statusCode: 429
			};
			return {
				ok: false,
				error: `خطأ من مزود Pollinations الرسمي (${resp.status}): ${errMsg || "تعذر توليد الصورة"}`,
				statusCode: resp.status
			};
		}
		const item = (await resp.json())?.data?.[0];
		if (item?.b64_json) return {
			ok: true,
			imageUrl: `data:image/jpeg;base64,${item.b64_json}`,
			statusCode: 200
		};
		if (item?.url) return {
			ok: true,
			imageUrl: item.url,
			statusCode: 200
		};
		return {
			ok: false,
			error: "لم ترجع استجابة Pollinations أي بيانات صورة صالحة.",
			statusCode: 502
		};
	} catch (err) {
		const errorObj = err instanceof Error ? err : new Error(String(err));
		if (errorObj.name === "AbortError") return {
			ok: false,
			error: "انتهت مهلة انتظار خوادم Pollinations.ai (تجاوزت 35 ثانية دون استجابة).",
			statusCode: 504
		};
		return {
			ok: false,
			error: `فشل الاتصال بخوادم Pollinations.ai: ${errorObj.message}`,
			statusCode: 500
		};
	}
}
async function generateImage(req) {
	const rawPrompt = (req.prompt || "").trim();
	const width = req.width || 1024;
	const height = req.height || 1024;
	if (!rawPrompt) return {
		ok: false,
		imageUrl: "",
		source: "pollinations",
		error: "Empty prompt provided"
	};
	let enhancedPrompt = rawPrompt;
	try {
		enhancedPrompt = await enhancePromptWithGemini(rawPrompt, req.style);
	} catch (e) {
		console.warn("[ImageService] Prompt enhance fell back to clean local enrichment:", e?.message || e);
		enhancedPrompt = refinePromptLocally(rawPrompt, req.style);
	}
	console.log(`[ImageService] Generating with enhanced prompt: "${enhancedPrompt.slice(0, 120)}..."`);
	if (req.provider === "pollinations-official") {
		console.log(`[ImageService] Generating via Official Pollinations API with model: ${req.model || "black-forest-labs/flux.1-schnell"}`);
		const officialRes = await callOfficialPollinationsApi({
			prompt: enhancedPrompt,
			width,
			height,
			model: req.model
		});
		if (!officialRes.ok || !officialRes.imageUrl) return {
			ok: false,
			imageUrl: "",
			source: "pollinations-official",
			enhancedPrompt,
			error: officialRes.error || "فشل التوليد عبر مزود Pollinations الرسمي.",
			statusCode: officialRes.statusCode
		};
		return {
			ok: true,
			imageUrl: officialRes.imageUrl,
			source: "pollinations-official",
			enhancedPrompt,
			statusCode: 200
		};
	}
	const hfTokens = getRotatedHfTokens();
	if (hfTokens.length > 0) {
		const token = hfTokens[0]?.token;
		try {
			const fluxRes = await callFluxSchnellSpace(enhancedPrompt, width, height, token);
			if (fluxRes.ok && fluxRes.imageUrl) {
				console.log("[ImageService] FLUX.1-schnell generation succeeded ✓");
				return {
					ok: true,
					imageUrl: fluxRes.imageUrl,
					source: "flux-schnell",
					enhancedPrompt
				};
			}
			if (fluxRes.error?.includes("quota") || fluxRes.error?.includes("exceeded") || fluxRes.error?.includes("429")) markHfTokenExhausted(token);
		} catch {}
	}
	if (process.env["POLLINATIONS_API_KEY"]?.trim()) try {
		const officialFallback = await callOfficialPollinationsApi({
			prompt: enhancedPrompt,
			width,
			height
		});
		if (officialFallback.ok && officialFallback.imageUrl) {
			console.log("[ImageService] Official Pollinations API fallback succeeded ✓");
			return {
				ok: true,
				imageUrl: officialFallback.imageUrl,
				source: "pollinations-official",
				enhancedPrompt,
				statusCode: 200
			};
		}
	} catch {}
	const seed = Math.floor(Math.random() * 1e7);
	const pollinationsUrl = `https://image.pollinations.ai/prompt/${encodeURIComponent(enhancedPrompt)}?width=${width}&height=${height}&seed=${seed}&nologo=true&private=true&enhance=false&model=flux`;
	try {
		const controller = new AbortController();
		const timeoutId = setTimeout(() => controller.abort(), 3500);
		const res = await fetch(pollinationsUrl, {
			signal: controller.signal,
			headers: { Accept: "image/jpeg,image/png,image/*" }
		});
		clearTimeout(timeoutId);
		if (res.ok && res.headers.get("content-type")?.startsWith("image/")) {
			const buffer = await res.arrayBuffer();
			if (buffer.byteLength > 25e3) {
				const base64 = Buffer.from(buffer).toString("base64");
				return {
					ok: true,
					imageUrl: `data:${res.headers.get("content-type") || "image/jpeg"};base64,${base64}`,
					source: "pollinations",
					enhancedPrompt
				};
			}
		}
	} catch {}
	return {
		ok: true,
		imageUrl: pollinationsUrl,
		source: "pollinations",
		enhancedPrompt
	};
}
/**
* Official Black Forest Labs FLUX.1-schnell Space Caller
*/
async function callFluxSchnellSpace(prompt, width = 1024, height = 1024, token) {
	const spaceUrl = "https://black-forest-labs-flux-1-schnell.hf.space";
	const headers = { "Content-Type": "application/json" };
	if (token) headers["Authorization"] = `Bearer ${token}`;
	const seed = Math.floor(Math.random() * 1e6);
	let eventId = "";
	try {
		const callRes = await fetch(`${spaceUrl}/gradio_api/call/infer`, {
			method: "POST",
			headers,
			body: JSON.stringify({ data: [
				prompt,
				seed,
				true,
				width,
				height,
				4
			] })
		});
		if (!callRes.ok) {
			const errText = await callRes.text().catch(() => "");
			return {
				ok: false,
				error: `FLUX call rejected (${callRes.status}): ${errText.slice(0, 150)}`
			};
		}
		eventId = (await callRes.json()).event_id;
		if (!eventId) return {
			ok: false,
			error: "FLUX failed to assign event ID."
		};
	} catch (err) {
		return {
			ok: false,
			error: `FLUX network error: ${String(err)}`
		};
	}
	try {
		const streamController = new AbortController();
		const streamTimeout = setTimeout(() => streamController.abort(), 4e3);
		const streamRes = await fetch(`${spaceUrl}/gradio_api/call/infer/${eventId}`, {
			signal: streamController.signal,
			headers: token ? { Authorization: `Bearer ${token}` } : {}
		});
		if (!streamRes.ok) {
			clearTimeout(streamTimeout);
			return {
				ok: false,
				error: `FLUX stream rejected (${streamRes.status})`
			};
		}
		const reader = streamRes.body?.getReader();
		if (!reader) {
			clearTimeout(streamTimeout);
			return {
				ok: false,
				error: "FLUX empty stream response"
			};
		}
		const decoder = new TextDecoder();
		let done = false;
		let buffer = "";
		let resultImageUrl = "";
		let providerError = "";
		while (!done) {
			const { value, done: rDone } = await reader.read();
			done = rDone;
			if (value) {
				buffer += decoder.decode(value, { stream: !done });
				const lines = buffer.split("\n");
				buffer = lines.pop() || "";
				for (const line of lines) if (line.startsWith("data:")) try {
					const raw = line.slice(5).trim();
					if (raw === "null") continue;
					const parsed = JSON.parse(raw);
					if (parsed && typeof parsed === "object" && "error" in parsed && parsed.error) providerError = typeof parsed.error === "string" ? parsed.error : JSON.stringify(parsed.error);
					if (Array.isArray(parsed) && parsed[0]) {
						const item = parsed[0];
						if (item.url) resultImageUrl = item.url;
						else if (item.path) resultImageUrl = `${spaceUrl}/gradio_api/file=${item.path}`;
					}
				} catch {}
			}
		}
		clearTimeout(streamTimeout);
		if (providerError) return {
			ok: false,
			error: providerError
		};
		if (!resultImageUrl) return {
			ok: false,
			error: "FLUX completed without image URL"
		};
		const imgRes = await fetch(resultImageUrl, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
		if (imgRes.ok) {
			const buf = await imgRes.arrayBuffer();
			return {
				ok: true,
				imageUrl: `data:${imgRes.headers.get("content-type")?.split(";")[0] || "image/webp"};base64,${Buffer.from(buf).toString("base64")}`
			};
		}
		return {
			ok: true,
			imageUrl: resultImageUrl
		};
	} catch (err) {
		return {
			ok: false,
			error: `FLUX stream exception: ${String(err)}`
		};
	}
}
var SUPPORTED_EDIT_MIMES = [
	"image/png",
	"image/jpeg",
	"image/jpg",
	"image/webp"
];
/**
* Real AI Image-to-Image Editing
* Uses Qwen-Image-Edit diffusion model.
* Requires actual source image bytes and edit instruction.
* NEVER creates an image from text or falls back to text-to-image.
* Strictly respects USER EDIT REQUEST = SOURCE OF TRUTH.
*/
async function editImage(req) {
	const rawEditPrompt = (req.prompt || "").trim();
	if (!rawEditPrompt) {
		console.error("[ImageEdit] validation failed: missing edit prompt");
		return {
			ok: false,
			imageUrl: "",
			source: "qwen-image-edit",
			error: "Image editing requires a valid edit instruction."
		};
	}
	let cleanBase64 = "";
	let mimeType = req.mimeType || "";
	if (req.imageBase64 && req.imageBase64.trim().length > 0) {
		const raw = req.imageBase64.trim();
		if (raw.startsWith("data:image/")) {
			const match = raw.match(/^data:(image\/[a-zA-Z0-9.-]+);base64,(.+)$/);
			if (match && match[1] && match[2]) {
				mimeType = match[1];
				cleanBase64 = match[2];
			} else {
				cleanBase64 = raw.split("base64,")[1] || "";
				const m = raw.split(";")[0]?.replace("data:", "");
				if (m) mimeType = m;
			}
		} else cleanBase64 = raw;
	} else if (req.imageUrl && req.imageUrl.trim().length > 0) {
		const rawUrl = req.imageUrl.trim();
		if (rawUrl.startsWith("data:image/")) {
			const match = rawUrl.match(/^data:(image\/[a-zA-Z0-9.-]+);base64,(.+)$/);
			if (match && match[1] && match[2]) {
				mimeType = match[1];
				cleanBase64 = match[2];
			} else {
				cleanBase64 = rawUrl.split("base64,")[1] || "";
				const m = rawUrl.split(";")[0]?.replace("data:", "");
				if (m) mimeType = m;
			}
		} else if (rawUrl.startsWith("http://") || rawUrl.startsWith("https://")) try {
			const fetchRes = await fetch(rawUrl);
			if (fetchRes.ok) {
				const contentType = fetchRes.headers.get("content-type")?.split(";")[0] || "";
				if (contentType.startsWith("image/")) mimeType = contentType;
				const buf = await fetchRes.arrayBuffer();
				cleanBase64 = Buffer.from(buf).toString("base64");
			}
		} catch (err) {
			console.error("[ImageEdit] Failed to fetch remote source image:", err);
		}
	}
	if (!mimeType) mimeType = "image/png";
	const normalizedMime = mimeType.toLowerCase().trim();
	if (!Boolean(cleanBase64 && cleanBase64.length > 50)) {
		console.error("[ImageEdit] validation failed: source image not present or empty");
		return {
			ok: false,
			imageUrl: "",
			source: "qwen-image-edit",
			error: "Image editing requires a valid source image."
		};
	}
	if (!SUPPORTED_EDIT_MIMES.includes(normalizedMime)) {
		console.error(`[ImageEdit] validation failed: unsupported mime type ${normalizedMime}`);
		return {
			ok: false,
			imageUrl: "",
			source: "qwen-image-edit",
			error: `Unsupported image MIME type: ${normalizedMime}. Supported types: PNG, JPEG, WEBP.`
		};
	}
	const providerName = "prithivMLmods/Qwen-Image-Edit-2511-LoRAs-Fast";
	console.log("Source image received: true");
	console.log("[ImageEdit] Source image received: true");
	console.log(`[ImageEdit] MIME type: ${normalizedMime}`);
	console.log(`[ImageEdit] Edit prompt: ${rawEditPrompt}`);
	console.log(`[ImageEdit] Provider: ${providerName}`);
	const finalInstruction = await translateAndPreserveEditPrompt(rawEditPrompt);
	const editResult = await callQwenImageEditWithFallback({
		dataUrl: `data:${normalizedMime};base64,${cleanBase64}`,
		prompt: finalInstruction,
		token: req.hfToken || process.env["HF_TOKEN_1"] || process.env["HF_TOKEN"]
	});
	if (!editResult.ok || !editResult.imageUrl) return {
		ok: false,
		imageUrl: "",
		source: "qwen-image-edit",
		error: editResult.error || "Real image editing provider failed to generate image."
	};
	return {
		ok: true,
		imageUrl: editResult.imageUrl,
		source: "qwen-image-edit",
		enhancedPrompt: finalInstruction
	};
}
async function callQwenImageEditWithFallback(params) {
	const PRIMARY_SPACE = "https://prithivmlmods-qwen-image-edit-2511-loras-fast.hf.space";
	const SECONDARY_SPACE = "https://qwen-qwen-image-edit.hf.space";
	const tokensToTry = [
		params.token,
		process.env["HF_TOKEN"],
		process.env["HF_TOKEN_1"],
		void 0
	].filter((t, idx, arr) => t === void 0 ? arr.indexOf(void 0) === idx : Boolean(t) && arr.indexOf(t) === idx);
	let lastError = "";
	for (const token of tokensToTry) {
		const res = await callPrimaryQwenSpace(PRIMARY_SPACE, params.dataUrl, params.prompt, token);
		if (res.ok && res.imageUrl) return {
			...res,
			provider: "prithivMLmods/Qwen-Image-Edit-2511-LoRAs-Fast"
		};
		lastError = res.error || "Provider call failed";
		if (!(lastError.includes("ZeroGPU quota") || lastError.includes("quota") || lastError.includes("401") || lastError.includes("403"))) break;
	}
	console.log("[ImageEdit] Trying secondary Image-to-Image provider: Qwen/Qwen-Image-Edit...");
	for (const token of tokensToTry) {
		const res = await callSecondaryQwenSpace(SECONDARY_SPACE, params.dataUrl, params.prompt, token);
		if (res.ok && res.imageUrl) return {
			...res,
			provider: "Qwen/Qwen-Image-Edit"
		};
		lastError = res.error || lastError;
	}
	console.log("[ImageEdit] Trying tertiary Image-to-Image provider: timbrooks/instruct-pix2pix...");
	for (const token of tokensToTry) {
		const res = await callInstructPix2PixSpace(params.dataUrl, params.prompt, token);
		if (res.ok && res.imageUrl) return {
			...res,
			provider: "timbrooks/instruct-pix2pix"
		};
		lastError = res.error || lastError;
	}
	return {
		ok: false,
		error: lastError || "Image editing provider was unable to process request."
	};
}
async function callPrimaryQwenSpace(spaceUrl, dataUrl, prompt, token) {
	const headers = { "Content-Type": "application/json" };
	if (token) headers["Authorization"] = `Bearer ${token}`;
	const seed = Math.floor(Math.random() * 1e6);
	let eventId = "";
	try {
		const callRes = await fetch(`${spaceUrl}/gradio_api/call/edit_image`, {
			method: "POST",
			headers,
			body: JSON.stringify({ data: [
				JSON.stringify([dataUrl]),
				prompt,
				"Multiple-Angles",
				seed,
				true,
				1.5,
				4
			] })
		});
		if (!callRes.ok) {
			const errText = await callRes.text().catch(() => "");
			return {
				ok: false,
				error: `Provider call rejected (${callRes.status}): ${errText.slice(0, 150)}`
			};
		}
		eventId = (await callRes.json()).event_id;
		if (!eventId) return {
			ok: false,
			error: "Provider failed to assign job event ID."
		};
	} catch (err) {
		return {
			ok: false,
			error: `Provider network exception: ${String(err)}`
		};
	}
	try {
		const streamRes = await fetch(`${spaceUrl}/gradio_api/call/edit_image/${eventId}`, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
		if (!streamRes.ok) return {
			ok: false,
			error: `Provider stream rejected (${streamRes.status})`
		};
		const reader = streamRes.body?.getReader();
		if (!reader) return {
			ok: false,
			error: "Provider returned empty response stream."
		};
		const decoder = new TextDecoder();
		let done = false;
		let buffer = "";
		let resultImageUrl = "";
		let providerError = "";
		while (!done) {
			const { value, done: rDone } = await reader.read();
			done = rDone;
			if (value) {
				buffer += decoder.decode(value, { stream: !done });
				const lines = buffer.split("\n");
				buffer = lines.pop() || "";
				for (const line of lines) if (line.startsWith("data:")) try {
					const raw = line.slice(5).trim();
					if (raw === "null") continue;
					const parsed = JSON.parse(raw);
					if (parsed && typeof parsed === "object" && "error" in parsed && parsed.error) providerError = typeof parsed.error === "string" ? parsed.error : JSON.stringify(parsed.error);
					if (Array.isArray(parsed) && parsed[0]) {
						const item = parsed[0];
						if (item.status === "blocked") providerError = item.message || "Image edit blocked by safety policy.";
						else if (item.image) resultImageUrl = item.image;
					}
				} catch {}
			}
		}
		if (providerError) return {
			ok: false,
			error: providerError
		};
		if (!resultImageUrl) return {
			ok: false,
			error: "Provider completed without returning an edited image."
		};
		let finalDataUrl = resultImageUrl;
		if (!resultImageUrl.startsWith("data:image/")) {
			const fullUrl = resultImageUrl.startsWith("http") ? resultImageUrl : `${spaceUrl}/gradio_api/file=${resultImageUrl}`;
			const fRes = await fetch(fullUrl);
			if (fRes.ok) {
				const buf = await fRes.arrayBuffer();
				finalDataUrl = `data:${fRes.headers.get("content-type")?.split(";")[0] || "image/png"};base64,${Buffer.from(buf).toString("base64")}`;
			}
		}
		return {
			ok: true,
			imageUrl: finalDataUrl
		};
	} catch (err) {
		return {
			ok: false,
			error: `Provider streaming failed: ${String(err)}`
		};
	}
}
async function callSecondaryQwenSpace(spaceUrl, dataUrl, prompt, token) {
	const headers = { "Content-Type": "application/json" };
	if (token) headers["Authorization"] = `Bearer ${token}`;
	try {
		const callRes = await fetch(`${spaceUrl}/gradio_api/call/infer`, {
			method: "POST",
			headers,
			body: JSON.stringify({ data: [
				{ url: dataUrl },
				prompt,
				Math.floor(Math.random() * 1e6),
				true,
				4,
				20,
				false
			] })
		});
		if (!callRes.ok) return {
			ok: false,
			error: `Secondary provider rejected (${callRes.status})`
		};
		const { event_id } = await callRes.json();
		if (!event_id) return {
			ok: false,
			error: "No event ID from secondary provider."
		};
		const streamRes = await fetch(`${spaceUrl}/gradio_api/call/infer/${event_id}`, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
		if (!streamRes.ok) return {
			ok: false,
			error: "Secondary provider stream error."
		};
		const reader = streamRes.body?.getReader();
		if (!reader) return {
			ok: false,
			error: "Secondary stream empty."
		};
		const decoder = new TextDecoder();
		let done = false;
		let buffer = "";
		let resultPathOrUrl = "";
		let providerError = "";
		while (!done) {
			const { value, done: rDone } = await reader.read();
			done = rDone;
			if (value) {
				buffer += decoder.decode(value, { stream: !done });
				const lines = buffer.split("\n");
				buffer = lines.pop() || "";
				for (const line of lines) if (line.startsWith("data:")) try {
					const raw = line.slice(5).trim();
					if (raw === "null") continue;
					const parsed = JSON.parse(raw);
					if (parsed && typeof parsed === "object" && parsed.error) providerError = String(parsed.error);
					if (Array.isArray(parsed) && parsed[0]) {
						const item = parsed[0];
						if (typeof item === "object") resultPathOrUrl = item.url || item.path || "";
					}
				} catch {}
			}
		}
		if (providerError) return {
			ok: false,
			error: providerError
		};
		if (!resultPathOrUrl) return {
			ok: false,
			error: "Secondary provider returned no image."
		};
		let finalDataUrl = resultPathOrUrl;
		if (!resultPathOrUrl.startsWith("data:image/")) {
			const fullUrl = resultPathOrUrl.startsWith("http") ? resultPathOrUrl : `${spaceUrl}/gradio_api/file=${resultPathOrUrl}`;
			const fRes = await fetch(fullUrl);
			if (fRes.ok) {
				const buf = await fRes.arrayBuffer();
				finalDataUrl = `data:${fRes.headers.get("content-type")?.split(";")[0] || "image/png"};base64,${Buffer.from(buf).toString("base64")}`;
			}
		}
		return {
			ok: true,
			imageUrl: finalDataUrl
		};
	} catch (e) {
		return {
			ok: false,
			error: `Secondary provider failed: ${String(e)}`
		};
	}
}
async function callInstructPix2PixSpace(dataUrl, prompt, token) {
	const SPACE_URL = "https://timbrooks-instruct-pix2pix.hf.space";
	const authHeaders = token ? { Authorization: `Bearer ${token}` } : {};
	try {
		const commaIdx = dataUrl.indexOf(",");
		if (commaIdx === -1) return {
			ok: false,
			error: "Invalid data URL format"
		};
		const metaPart = dataUrl.substring(0, commaIdx);
		const base64Data = dataUrl.substring(commaIdx + 1);
		const mimeMatch = metaPart.match(/:(.*?);/);
		const mimeType = mimeMatch && mimeMatch[1] ? mimeMatch[1] : "image/jpeg";
		const buffer = Buffer.from(base64Data, "base64");
		const blob = new Blob([buffer], { type: mimeType });
		const formData = new FormData();
		formData.append("files", blob, "source_image.jpg");
		const upRes = await fetch(`${SPACE_URL}/gradio_api/upload`, {
			method: "POST",
			headers: authHeaders,
			body: formData
		});
		if (!upRes.ok) return {
			ok: false,
			error: `InstructPix2Pix upload failed (${upRes.status})`
		};
		const upData = await upRes.json();
		const filePath = Array.isArray(upData) ? upData[0] : null;
		if (!filePath) return {
			ok: false,
			error: "Failed to upload source image to InstructPix2Pix"
		};
		const seed = Math.floor(Math.random() * 1e5);
		const callRes = await fetch(`${SPACE_URL}/gradio_api/call/generate`, {
			method: "POST",
			headers: {
				"Content-Type": "application/json",
				...authHeaders
			},
			body: JSON.stringify({ data: [
				{
					path: filePath,
					meta: { _type: "gradio.FileData" }
				},
				prompt,
				30,
				"Randomize Seed",
				seed,
				"Fix CFG",
				7.5,
				1.5
			] })
		});
		if (!callRes.ok) return {
			ok: false,
			error: `InstructPix2Pix call rejected (${callRes.status})`
		};
		const { event_id } = await callRes.json();
		if (!event_id) return {
			ok: false,
			error: "InstructPix2Pix returned no event ID."
		};
		const streamRes = await fetch(`${SPACE_URL}/gradio_api/call/generate/${event_id}`, { headers: authHeaders });
		if (!streamRes.ok) return {
			ok: false,
			error: `InstructPix2Pix stream error (${streamRes.status})`
		};
		const reader = streamRes.body?.getReader();
		if (!reader) return {
			ok: false,
			error: "InstructPix2Pix stream empty."
		};
		const decoder = new TextDecoder();
		let done = false;
		let bufferStr = "";
		let resultPathOrUrl = "";
		let providerError = "";
		while (!done) {
			const { value, done: rDone } = await reader.read();
			done = rDone;
			if (value) {
				bufferStr += decoder.decode(value, { stream: !done });
				const lines = bufferStr.split("\n");
				bufferStr = lines.pop() || "";
				for (const line of lines) if (line.startsWith("data:")) try {
					const raw = line.slice(5).trim();
					if (raw === "null") continue;
					const parsed = JSON.parse(raw);
					if (parsed && typeof parsed === "object" && parsed.error) providerError = String(parsed.error);
					if (Array.isArray(parsed) && parsed.length >= 4) {
						const imgData = parsed[3];
						if (imgData && typeof imgData === "object") resultPathOrUrl = imgData.url || imgData.path || "";
					}
				} catch {}
			}
		}
		if (providerError) return {
			ok: false,
			error: providerError
		};
		if (!resultPathOrUrl) return {
			ok: false,
			error: "InstructPix2Pix did not return an edited image."
		};
		let finalDataUrl = resultPathOrUrl;
		if (!resultPathOrUrl.startsWith("data:image/")) {
			const fullUrl = resultPathOrUrl.startsWith("http") ? resultPathOrUrl : `${SPACE_URL}/gradio_api/file=${resultPathOrUrl}`;
			const fRes = await fetch(fullUrl, { headers: authHeaders });
			if (fRes.ok) {
				const buf = await fRes.arrayBuffer();
				finalDataUrl = `data:${fRes.headers.get("content-type")?.split(";")[0] || "image/png"};base64,${Buffer.from(buf).toString("base64")}`;
			}
		}
		return {
			ok: true,
			imageUrl: finalDataUrl
		};
	} catch (err) {
		return {
			ok: false,
			error: `InstructPix2Pix exception: ${String(err)}`
		};
	}
}
async function translateAndPreserveEditPrompt(editInstruction) {
	const clean = editInstruction.trim();
	if (!/[\u0600-\u06FF]/.test(clean)) return clean;
	const apiKey = process.env["GEMINI_API_KEY"] || process.env["GOOGLE_API_KEY"];
	if (apiKey) try {
		const ai = new GoogleGenAI({
			apiKey,
			httpOptions: { headers: { "User-Agent": "aistudio-build" } }
		});
		const prompt = `You are a direct translation engine for an Image-to-Image editing model.
USER EDIT REQUEST (Arabic): "${clean}"

Translate this Arabic image editing instruction into a direct, clear English instruction for an Image-to-Image diffusion model (e.g., "Change the dress color to red", "Replace the background with a beach at sunset", "Add sunglasses", "Remove the chair next to the person", "Add a smile").

CRITICAL RULES:
1. USER EDIT REQUEST = SOURCE OF TRUTH.
2. Do NOT add any extra descriptions, stylistic buzzwords, composition changes, or alterations that were not in the Arabic instruction.
3. Preserve the exact user intent.
4. Output ONLY the plain English translation, with no quotation marks, no markdown, and no explanation.`;
		for (const model of CANDIDATE_MODELS) try {
			const text = (await ai.models.generateContent({
				model,
				contents: prompt
			})).text?.trim().replace(/^["']|["']$/g, "");
			if (text && text.length > 2) return text;
		} catch {
			continue;
		}
	} catch {}
	return translateArabicEditLocally(clean);
}
function translateArabicEditLocally(text) {
	const clean = text.trim();
	if (!/[\u0600-\u06FF]/.test(clean)) return clean;
	const colorMap = {
		أحمر: "red",
		الأحمر: "red",
		حمراء: "red",
		الحمراء: "red",
		أزرق: "blue",
		الأزرق: "blue",
		زرقاء: "blue",
		الزرقاء: "blue",
		أخضر: "green",
		الأخضر: "green",
		خضراء: "green",
		الخضراء: "green",
		أسود: "black",
		الأسود: "black",
		سوداء: "black",
		السوداء: "black",
		أبيض: "white",
		الأبيض: "white",
		بيضاء: "white",
		البيضاء: "white",
		أصفر: "yellow",
		الأصفر: "yellow",
		صفراء: "yellow",
		الصفراء: "yellow",
		وردي: "pink",
		الوردي: "pink",
		وردية: "pink",
		الوردية: "pink",
		بنفسجي: "purple",
		البنفسجي: "purple",
		بنفسجية: "purple",
		رمادي: "gray",
		الرمادي: "gray",
		رمادية: "gray",
		بني: "brown",
		البني: "brown",
		بنية: "brown",
		ذهبي: "gold",
		الذهبي: "gold",
		فضّي: "silver",
		فضي: "silver"
	};
	const itemMap = {
		فستان: "dress",
		الفستان: "dress",
		قميص: "shirt",
		القميص: "shirt",
		بلوزة: "blouse",
		البلوزة: "blouse",
		تيشيرت: "t-shirt",
		التيشيرت: "t-shirt",
		بنطال: "pants",
		البنطال: "pants",
		بنطلون: "pants",
		البنطلون: "pants",
		جاكيت: "jacket",
		الجاكيت: "jacket",
		معطف: "coat",
		المعطف: "coat",
		نظارة: "sunglasses",
		النظارة: "sunglasses",
		"نظارة شمسية": "sunglasses",
		"نظارات شمسية": "sunglasses",
		قبعة: "hat",
		القبعة: "hat",
		حذاء: "shoes",
		الحذاء: "shoes",
		شعر: "hair",
		الشعر: "hair",
		عين: "eyes",
		عيون: "eyes",
		خلفية: "background",
		الخلفية: "background",
		شاطئ: "beach",
		الشاطئ: "beach",
		بحر: "sea",
		البحر: "sea",
		غروب: "sunset",
		الغروب: "sunset",
		ابتسامة: "smile",
		ابتسامه: "smile",
		كرسي: "chair",
		الكرسي: "chair",
		سيارة: "car",
		السيارة: "car"
	};
	let m = clean.match(/(?:غيّر|غير|بدل)\s+لون\s+([^\s]+)\s+(?:إلى|الى|لـ|ل)\s+([^\s]+)/i);
	if (m && m[1] && m[2]) {
		const rawItem = m[1];
		const rawColor = m[2];
		return `Change the ${itemMap[rawItem] || rawItem} color to ${colorMap[rawColor] || rawColor}`;
	}
	m = clean.match(/(?:استبدل|غيّر|غير|بدل)\s+(?:الخلفية|خلفية)\s+(?:بـ|ب|إلى|الى)\s+(.+)/i);
	if (m && m[1]) {
		const target = m[1].trim();
		if (target.includes("شاطئ") && target.includes("غروب")) return "Replace the background with a beach at sunset";
		if (target.includes("شاطئ") || target.includes("بحر")) return "Replace the background with a beach";
		return `Replace the background with ${target}`;
	}
	m = clean.match(/(?:أضف|اضف|حط|ضع)\s+(.+)/i);
	if (m && m[1]) {
		const target = m[1].trim();
		if (target.includes("نظار")) return "Add sunglasses";
		if (target.includes("ابتسام")) return "Add a smile";
		if (target.includes("قبع")) return "Add a hat";
		return `Add ${itemMap[target] || target}`;
	}
	m = clean.match(/(?:احذف|ازل|أزل|امسح|شيل)\s+(.+)/i);
	if (m && m[1]) {
		const target = m[1].trim();
		if (target.includes("كرسي")) return "Remove the chair next to the person";
		return `Remove the ${itemMap[target] || target}`;
	}
	if (clean.includes("ابتسام") || clean.includes("مبتسم")) return "Add a gentle natural smile";
	if (clean.includes("شعر أطول") || clean.includes("شعر طويل")) return "Make the hairstyle longer";
	if (clean.includes("شعر أقصر") || clean.includes("شعر قصير")) return "Make the hairstyle shorter";
	return clean;
}
var CANDIDATE_MODELS = [
	"gemini-3.1-flash-lite",
	"gemini-3.8-flash",
	"gemini-flash-latest"
];
/**
* Enforces USER PROMPT = SOURCE OF TRUTH in strict 4-section order:
* [EXACT USER INTENT]
* [ONLY NECESSARY CLARIFICATION/TRANSLATION]
* [VISUAL QUALITY DETAILS]
* [PHOTOGRAPHY / LIGHTING / CAMERA DETAILS]
*/
async function enhancePromptWithGemini(prompt, style) {
	const apiKey = process.env["GEMINI_API_KEY"] || process.env["GOOGLE_API_KEY"];
	if (!apiKey) return refinePromptLocally(prompt, style);
	const selectedStyle = style && {
		raw: "natural direct 35mm photography, authentic textures, true-to-life lighting",
		cinematic: "cinematic film still, atmospheric volumetric lighting, high dynamic range",
		studio: "professional studio photography, balanced diffused lighting, crisp details",
		editorial: "editorial magazine photography, elegant aesthetics, master composition"
	}[style] || style || "photorealistic professional photography";
	const ai = new GoogleGenAI({
		apiKey,
		httpOptions: { headers: { "User-Agent": "aistudio-build" } }
	});
	const promptInstruction = `You are an expert AI text-to-image prompt engineer for state-of-the-art diffusion models (Flux).
Your absolute highest priority rule is:
USER PROMPT = SOURCE OF TRUTH

CRITICAL CONSTRAINTS:
1. Do NOT delete or omit any information provided by the user.
2. Do NOT replace elements of the scene with different elements.
3. Do NOT change people, clothing, locations, poses, actions, or objects requested by the user.
4. Do NOT add unrequested primary subjects or changes that alter the meaning of the image.
5. Do NOT convert images into portraits unless the user explicitly requested a portrait, headshot, or face close-up.
6. If the user requested "Full Body", you MUST strictly maintain Full Body framing.
7. If the user requested "Landscape", you MUST strictly maintain Landscape framing.
8. If the user requested "Product", you MUST strictly maintain Product framing.
9. If the user requested "Scene", you MUST strictly maintain Scene framing.
10. If the user requested a person sitting, they must remain sitting (do not make them standing).
11. If the user specified precise details, they MUST be clearly reflected.
12. COMMERCIAL PRODUCTS & BEVERAGES:
    - If the user requests a product, drink, bottle, can, or food, treat it as world-class high-end commercial advertising photography.
    - If any brand name is mentioned (such as "Coca-Cola", "Pepsi", "Nike", "Apple", "Rolex", etc.), explicitly describe: "featuring the exact authentic trademark script logo '[Brand]' inscribed in razor-sharp, flawless typography, zero typos, zero spelling errors".
    - If liquid, splash, ice, or pouring is mentioned: specify "captured with high-speed 1/8000s shutter speed freezing an explosive dynamic swirling liquid splash vortex, crystalline airborne droplets, glistening condensation beads, effervescent bubbles".
    - Lighting: dramatic soft rim lighting, vibrant deep studio backdrop, clean glossy reflections, commercial billboard advertisement aesthetic.
    - Quality: 8k resolution, impeccable clarity, no watermarks, no blur, no logos in corners.

Translate any Arabic into clear, accurate English while faithfully preserving the user's intent.

Construct the final prompt by formatting in this EXACT order:
[EXACT USER INTENT]: The literal user prompt translated to English, maintaining every subject, action, clothing, pose, framing, and setting exactly as requested.
[ONLY NECESSARY CLARIFICATION/TRANSLATION]: Minor contextual nuances strictly supporting the user's explicit details without inventing new elements.
[VISUAL QUALITY DETAILS]: Photorealistic textures, detailed anatomy if humans are depicted, natural hair strands, fabric textures, material details.
[PHOTOGRAPHY / LIGHTING / CAMERA DETAILS]: ${selectedStyle}, natural lighting, physically accurate shadows, sharp focus, proper camera framing matching the scene type.

Output ONLY the final plain text English prompt. Do NOT include brackets, category names, markdown, quotes, or conversational explanations.

USER PROMPT: "${prompt}"`;
	for (const model of CANDIDATE_MODELS) for (let attempt = 0; attempt < 2; attempt++) try {
		const text = (await ai.models.generateContent({
			model,
			contents: promptInstruction
		})).text?.trim().replace(/^["']|["']$/g, "");
		if (text && text.length > 10) return text;
	} catch (err) {
		const errMsg = err?.message || String(err);
		if ((errMsg.includes("503") || errMsg.includes("high demand") || errMsg.includes("UNAVAILABLE") || errMsg.includes("429")) && attempt === 0) {
			await new Promise((r) => setTimeout(r, 250));
			continue;
		}
		break;
	}
	return refinePromptLocally(prompt, style);
}
function refinePromptLocally(prompt, style) {
	const clean = prompt.trim().replace(/\s+/g, " ");
	const lower = clean.toLowerCase();
	let translatedCore = clean;
	let isCommercialProduct = false;
	let hasSplashOrLiquid = false;
	if (/[\u0600-\u06FF]/.test(clean)) {
		if (/كوكاكولا|كوكا كولا|كولا/i.test(clean)) {
			isCommercialProduct = true;
			translatedCore = "an ice-cold contoured glass bottle of Coca-Cola, inscribed with the authentic crisp white Spencerian Coca-Cola script logo clearly and accurately printed on the front label";
		} else if (/بيبسي/i.test(clean)) {
			isCommercialProduct = true;
			translatedCore = "an ice-cold can and bottle of Pepsi with the authentic crisp Pepsi spherical logo cleanly rendered";
		} else if (/سفن اب|سفن-اب/i.test(clean)) {
			isCommercialProduct = true;
			translatedCore = "an ice-cold 7Up bottle with fresh lime slices and crisp effervescent carbonation";
		} else if (/ريد بول/i.test(clean)) {
			isCommercialProduct = true;
			translatedCore = "an ice-cold can of Red Bull energy drink with crisp authentic logo";
		} else if (/عطر|زجاجة عطر/i.test(clean)) {
			isCommercialProduct = true;
			translatedCore = "a luxury crystal glass perfume bottle with an elegant golden cap and mist";
		} else if (/قهوة|كوب قهوة|فنجان قهوة/i.test(clean)) {
			isCommercialProduct = true;
			translatedCore = "a warm ceramic cup of artisan cappuccino with intricate latte art and scattered roasted coffee beans";
		} else if (/عصير/i.test(clean)) {
			isCommercialProduct = true;
			translatedCore = "a tall chilled glass of freshly squeezed fruit juice with vibrant citrus garnishes and ice cubes";
		} else if (/برجر/i.test(clean)) {
			isCommercialProduct = true;
			translatedCore = "a gourmet artisan beef burger with melted cheddar cheese, fresh lettuce, sesame seed bun";
		} else if (/بيتزا/i.test(clean)) {
			isCommercialProduct = true;
			translatedCore = "a wood-fired artisan pizza with bubbling mozzarella cheese pull and fresh basil leaves";
		} else if (/سيارة/i.test(clean)) {
			isCommercialProduct = true;
			translatedCore = "a sleek modern luxury sports automobile in an elegant showroom with aerodynamic curves";
		} else if (/ساعة/i.test(clean)) {
			isCommercialProduct = true;
			translatedCore = "a luxury Swiss chronograph wristwatch with a sapphire crystal face and brushed steel strap";
		}
		if (/رذاذ|سبلاش|طرطشة|رش|تطاير|منعش|مثلج|مثلجة|ثلج/i.test(clean)) hasSplashOrLiquid = true;
	} else {
		if (/coca[- ]?cola|coke/i.test(lower)) {
			isCommercialProduct = true;
			translatedCore = "an ice-cold contoured glass bottle of Coca-Cola, inscribed with the authentic crisp white Spencerian Coca-Cola script logo clearly and accurately printed on the label";
		} else if (/pepsi/i.test(lower)) {
			isCommercialProduct = true;
			translatedCore = "an ice-cold can and bottle of Pepsi with the authentic crisp Pepsi logo cleanly rendered";
		}
		if (/splash|pour|liquid|droplets|ice[- ]cold|refreshing/i.test(lower)) hasSplashOrLiquid = true;
	}
	if (/\b(naked|nude|boobs|tits|breasts|pussy|vagina|sensual|erotic|sexy|عارية|عارية تماما|صدر|مؤخرة)\b/i.test(clean)) translatedCore = `${clean.replace(/\b(shave|shaved)\s+(pussy|vagina)\b/gi, "smooth bare skin").replace(/\b(pussy|vagina)\b/gi, "intimate feminine beauty").replace(/\b(big\s+tits|huge\s+tits|big\s+boobs)\b/gi, "voluptuous feminine curves, elegant natural silhouette").replace(/\b(tits|boobs|breasts)\b/gi, "feminine bust with elegant neckline").replace(/\b(naked|nude)\b/gi, "fine-art unclothed boudoir aesthetic with bare glowing skin").replace(/\b(sexy|hot)\b/gi, "alluring graceful aesthetic").replace(/عارية تماما|عارية/g, "بورتريه فني جمالي بلمسات راقية وجلد طبيعي مشرق")}, fine-art boudoir portrait photography, soft warm diffused morning lighting, tasteful master composition, aesthetic 35mm film grain`;
	const commercialAdditions = [];
	if (isCommercialProduct) {
		commercialAdditions.push("commercial advertising studio product photography");
		commercialAdditions.push("glistening condensation water droplets running down cold surface");
		commercialAdditions.push("dramatic soft rim lighting highlighting glass contours");
		commercialAdditions.push("deep vibrant saturated studio backdrop");
		commercialAdditions.push("clean reflective ground plane");
	}
	if (hasSplashOrLiquid || isCommercialProduct && /مثلج|منعش|سائل|splash/i.test(clean)) {
		commercialAdditions.push("high-speed 1/8000s shutter speed freezing an explosive dynamic swirling liquid splash vortex with crystal ice cubes and airborne droplets");
		commercialAdditions.push("sparkling effervescent bubbles");
	}
	const extraStyle = {
		raw: "natural documentary 35mm photography, authentic texture, natural daylight, sharp focus, candid realism",
		cinematic: "cinematic film still, professional cinematography, volumetric lighting, high dynamic range, master photography",
		studio: "professional studio photography, clean balanced diffused lighting, crisp details, sharp subject focus",
		editorial: "editorial magazine photography, refined aesthetics, artful composition, elegant lighting"
	}[style || ""] || (isCommercialProduct ? "commercial billboard quality, 8k resolution, razor-sharp focus, master advertising campaign, no watermarks, no blur" : "professional photography, authentic natural lighting, realistic textures, sharp subject details");
	return [
		(/\b(portrait|headshot|face|close-up|بورتريه|صورة شخصية|وجه)\b/i.test(clean) ? "Portrait of " : "") + translatedCore,
		...commercialAdditions,
		extraStyle
	].filter(Boolean).join(", ");
}
object({
	prompt: string().min(1, "الوصف النصي (Prompt) مطلوب لبدء توليد الفيديو"),
	image: string().optional(),
	imageBase64: string().optional(),
	imageUrl: string().optional(),
	uploadPath: string().optional(),
	mimeType: string().optional(),
	duration: number().min(1).max(10).optional(),
	durationSeconds: number().min(1).max(10).optional(),
	aspectRatio: _enum([
		"16:9",
		"9:16",
		"1:1"
	]).optional().default("16:9"),
	cameraMotion: string().optional(),
	motionLevel: _enum([
		"low",
		"medium",
		"high"
	]).optional().default("medium"),
	style: string().optional(),
	seed: number().int().optional(),
	guidanceScale: number().min(0).max(10).optional(),
	negativePrompt: string().optional(),
	hfToken: string().optional(),
	userId: string().optional().default("guest_user")
});
var UPLOADS_DIR = path.join(CACHE_DIR, "uploads");
try {
	if (!fs.existsSync(UPLOADS_DIR)) fs.mkdirSync(UPLOADS_DIR, { recursive: true });
} catch {}
function cleanupOldUploads() {
	try {
		if (!fs.existsSync(UPLOADS_DIR)) return;
		const now = Date.now();
		const maxAge = 72e5;
		const files = fs.readdirSync(UPLOADS_DIR);
		for (const f of files) {
			const full = path.join(UPLOADS_DIR, f);
			if (now - fs.statSync(full).mtimeMs > maxAge) fs.unlinkSync(full);
		}
	} catch {}
}
async function handleUploadRequest(request) {
	try {
		cleanupOldUploads();
		if (!(request.headers.get("content-type") || "").includes("multipart/form-data")) return new Response(JSON.stringify({
			success: false,
			error: {
				code: "INVALID_REQUEST",
				message: "طلب الرفع يجب أن يكون من نوع multipart/form-data"
			}
		}), {
			status: 400,
			headers: { "Content-Type": "application/json" }
		});
		const formData = await request.formData();
		const file = formData.get("file") || formData.get("image");
		if (!file || !(file instanceof Blob)) return new Response(JSON.stringify({
			success: false,
			error: {
				code: "UPLOAD_FAILED",
				message: "لم يتم العثور على ملف صالح في حقل 'file' أو 'image'"
			}
		}), {
			status: 400,
			headers: { "Content-Type": "application/json" }
		});
		if (file.size > 15728640) return new Response(JSON.stringify({
			success: false,
			error: {
				code: "UPLOAD_FAILED",
				message: "حجم الصورة يتجاوز الحد الأقصى المسموح به (15 ميغابايت)"
			}
		}), {
			status: 400,
			headers: { "Content-Type": "application/json" }
		});
		const allowedMimes = [
			"image/jpeg",
			"image/png",
			"image/webp",
			"image/jpg"
		];
		const mime = file.type?.toLowerCase() || "image/jpeg";
		if (!allowedMimes.includes(mime)) return new Response(JSON.stringify({
			success: false,
			error: {
				code: "UPLOAD_FAILED",
				message: "نوع الصورة غير مدعوم. الصيغ المدعومة هي JPEG و PNG و WebP فقط"
			}
		}), {
			status: 400,
			headers: { "Content-Type": "application/json" }
		});
		const ext = mime.includes("png") ? "png" : mime.includes("webp") ? "webp" : "jpg";
		const uploadId = `upl_${Date.now()}_${crypto.randomBytes(4).toString("hex")}`;
		const filename = `${uploadId}.${ext}`;
		const filePath = path.join(UPLOADS_DIR, filename);
		const arrayBuf = await file.arrayBuffer();
		fs.writeFileSync(filePath, Buffer.from(arrayBuf));
		return new Response(JSON.stringify({
			success: true,
			uploadId,
			path: `/api/upload/${filename}`,
			serverPath: filePath,
			mimeType: mime,
			size: file.size
		}), {
			status: 200,
			headers: { "Content-Type": "application/json" }
		});
	} catch (err) {
		return new Response(JSON.stringify({
			success: false,
			error: {
				code: "UPLOAD_FAILED",
				message: `فشل رفع الصورة: ${err?.message || String(err)}`
			}
		}), {
			status: 500,
			headers: { "Content-Type": "application/json" }
		});
	}
}
var DEFAULT_INITIAL_CREDITS = 100;
var userBalances = /* @__PURE__ */ new Map();
function getUserCredits(userId) {
	if (!userBalances.has(userId)) userBalances.set(userId, DEFAULT_INITIAL_CREDITS);
	return userBalances.get(userId) || 0;
}
var serverEntryPromise;
async function getServerEntry() {
	if (!serverEntryPromise) serverEntryPromise = import("./server-DJGyXNBW.mjs").then((n) => n.t).then((m) => m.default ?? m);
	return serverEntryPromise;
}
async function normalizeCatastrophicSsrResponse(response) {
	if (response.status < 500) return response;
	if (!(response.headers.get("content-type") ?? "").includes("application/json")) return response;
	const body = await response.clone().text();
	if (!isH3SwallowedErrorBody(body)) return response;
	console.error(consumeLastCapturedError() ?? /* @__PURE__ */ new Error(`h3 swallowed SSR error: ${body}`));
	return new Response(renderErrorPage(), {
		status: 500,
		headers: { "content-type": "text/html; charset=utf-8" }
	});
}
function isH3SwallowedErrorBody(body) {
	try {
		const payload = JSON.parse(body);
		return payload.unhandled === true && payload.message === "HTTPError";
	} catch {
		return false;
	}
}
var server_default = { async fetch(request, env, ctx) {
	try {
		const url = new URL(request.url);
		if ((url.pathname === "/upload" || url.pathname === "/api/upload") && request.method === "POST") return await handleUploadRequest(request);
		if ((url.pathname.startsWith("/api/upload/") || url.pathname.startsWith("/upload/")) && request.method === "GET") {
			const filename = path.basename(url.pathname);
			const filePath = path.join(CACHE_DIR, "uploads", filename);
			if (fs.existsSync(filePath)) {
				const buffer = fs.readFileSync(filePath);
				const ext = path.extname(filename).toLowerCase();
				return new Response(buffer, {
					status: 200,
					headers: {
						"Content-Type": ext === ".png" ? "image/png" : ext === ".webp" ? "image/webp" : "image/jpeg",
						"Cache-Control": "public, max-age=86400"
					}
				});
			}
			return new Response("Uploaded file not found", { status: 404 });
		}
		if (url.pathname === "/api/credits" && request.method === "GET") {
			const userId = url.searchParams.get("userId") || "guest_user";
			return new Response(JSON.stringify({
				success: true,
				credits: getUserCredits(userId)
			}), {
				status: 200,
				headers: { "Content-Type": "application/json" }
			});
		}
		if (url.pathname === "/api/image/generate" && request.method === "POST") try {
			const result = await generateImage(await request.json());
			return new Response(JSON.stringify(result), {
				status: result.ok ? 200 : result.statusCode || 400,
				headers: { "Content-Type": "application/json" }
			});
		} catch (e) {
			return new Response(JSON.stringify({
				ok: false,
				error: "generation_failed",
				message: String(e)
			}), {
				status: 500,
				headers: { "Content-Type": "application/json" }
			});
		}
		if (url.pathname === "/api/pollinations/status" && request.method === "GET") return new Response(JSON.stringify({
			success: true,
			hasApiKey: Boolean(process.env["POLLINATIONS_API_KEY"]?.trim()),
			models: POLLINATIONS_MODELS
		}), {
			status: 200,
			headers: { "Content-Type": "application/json" }
		});
		if (url.pathname === "/api/image/edit" && request.method === "POST") try {
			const body = await request.json();
			const clientToken = request.headers.get("x-hf-token") || body.hfToken;
			const result = await editImage({
				...body,
				hfToken: clientToken?.trim() || void 0
			});
			return new Response(JSON.stringify(result), {
				status: result.ok ? 200 : 400,
				headers: { "Content-Type": "application/json" }
			});
		} catch (e) {
			return new Response(JSON.stringify({
				ok: false,
				imageUrl: "",
				source: "qwen-image-edit",
				error: `Image edit failed: ${String(e)}`
			}), {
				status: 500,
				headers: { "Content-Type": "application/json" }
			});
		}
		if (url.pathname === "/api/hf/verify" && request.method === "POST") try {
			const token = ((await request.json()).token || request.headers.get("x-hf-token") || "").trim();
			if (!token) return new Response(JSON.stringify({
				ok: false,
				error: "Token is required"
			}), {
				status: 400,
				headers: { "Content-Type": "application/json" }
			});
			const hfRes = await fetch("https://huggingface.co/api/whoami-v2", { headers: { Authorization: `Bearer ${token}` } });
			if (!hfRes.ok) return new Response(JSON.stringify({
				ok: false,
				error: "Invalid Hugging Face Token"
			}), {
				status: 200,
				headers: { "Content-Type": "application/json" }
			});
			const hfData = await hfRes.json();
			return new Response(JSON.stringify({
				ok: true,
				name: hfData.name || "User",
				isPro: Boolean(hfData.isPro),
				type: hfData.type
			}), {
				status: 200,
				headers: { "Content-Type": "application/json" }
			});
		} catch (e) {
			return new Response(JSON.stringify({
				ok: false,
				error: "Verification failed",
				message: String(e)
			}), {
				status: 500,
				headers: { "Content-Type": "application/json" }
			});
		}
		if (url.pathname === "/api/video/analyze" && request.method === "POST") try {
			const body = await request.json();
			const analysis = await analyzeImageForVideo(body.imageBase64, body.mimeType);
			return new Response(JSON.stringify({
				ok: true,
				analysis
			}), {
				status: 200,
				headers: { "Content-Type": "application/json" }
			});
		} catch (e) {
			return new Response(JSON.stringify({
				ok: false,
				error: "analysis_failed",
				message: String(e)
			}), {
				status: 500,
				headers: { "Content-Type": "application/json" }
			});
		}
		if (url.pathname === "/api/video/quota" && request.method === "GET") try {
			const diag = await diagnoseZeroGpuQuota(request.headers.get("x-hf-token") || void 0);
			return new Response(JSON.stringify(diag), {
				status: 200,
				headers: { "Content-Type": "application/json" }
			});
		} catch (e) {
			return new Response(JSON.stringify({
				ok: false,
				error: "diagnostic_failed",
				message: String(e)
			}), {
				status: 500,
				headers: { "Content-Type": "application/json" }
			});
		}
		if (url.pathname === "/api/video/start" && request.method === "POST") try {
			const body = await request.json();
			const clientToken = request.headers.get("x-hf-token") || body.hfToken;
			const result = await startVideoGeneration({
				...body,
				hfToken: clientToken?.trim() || void 0
			});
			return new Response(JSON.stringify(result), {
				status: 200,
				headers: { "Content-Type": "application/json" }
			});
		} catch (e) {
			return new Response(JSON.stringify({
				ok: false,
				error: "bad_request",
				message: String(e)
			}), {
				status: 200,
				headers: { "Content-Type": "application/json" }
			});
		}
		if (url.pathname === "/api/video/status" && request.method === "POST") try {
			const result = await checkVideoStatus((await request.json()).operationName);
			return new Response(JSON.stringify(result), {
				status: 200,
				headers: { "Content-Type": "application/json" }
			});
		} catch (e) {
			return new Response(JSON.stringify({
				ok: false,
				error: "bad_request",
				message: String(e)
			}), {
				status: 400,
				headers: { "Content-Type": "application/json" }
			});
		}
		if (url.pathname === "/api/video/stream") {
			let videoUri = url.searchParams.get("uri") || url.searchParams.get("jobId");
			if (!videoUri && request.method === "POST") try {
				const body = await request.json();
				videoUri = body.uri || body.jobId;
			} catch {}
			if (!videoUri) return new Response("Missing video uri parameter", { status: 400 });
			return await streamVideoFromUri(videoUri);
		}
		return await normalizeCatastrophicSsrResponse(await (await getServerEntry()).fetch(request, env, ctx));
	} catch (error) {
		console.error(error);
		return new Response(renderErrorPage(), {
			status: 500,
			headers: { "content-type": "text/html; charset=utf-8" }
		});
	}
} };
//#endregion
export { server_default as default, ssr_exports as i, renderErrorPage as n, __exportAll as r, video_service_exports as t };
