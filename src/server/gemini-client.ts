import { GoogleGenAI } from "@google/genai";

const modelCooldownUntil = new Map<string, number>();

export function getGeminiApiKey(): string | undefined {
  const key = process.env["GEMINI_API_KEY"] || process.env["GOOGLE_API_KEY"];
  return key?.trim() || undefined;
}

export function createGeminiClient(timeoutMs = 26000): GoogleGenAI | null {
  const apiKey = getGeminiApiKey();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      timeout: timeoutMs,
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

function extractErrorText(err: unknown): string {
  if (!err) return "";
  if (typeof err === "string") return err;
  if (err instanceof Error) return err.message || String(err);
  try {
    return JSON.stringify(err);
  } catch {
    return String(err);
  }
}

export function isGeminiQuotaError(err: unknown): boolean {
  const text = extractErrorText(err);
  return /429|RESOURCE_EXHAUSTED|quota\s*exceeded|GenerateRequestsPerDay|rateLimitExceeded/i.test(
    text,
  );
}

export function isGeminiTimeoutOrTransientError(err: unknown): boolean {
  const text = extractErrorText(err);
  return /504|DEADLINE_EXCEEDED|503|UNAVAILABLE|high\s*demand|timeout|timed\s*out|abort|ECONNRESET/i.test(
    text,
  );
}

export function parseGeminiRetryDelayMs(err: unknown): number | undefined {
  const text = extractErrorText(err);
  if (!text) return undefined;

  // Match JSON RetryInfo: "retryDelay":"31815s" or "retryDelay": "45s"
  const retryDelayMatch = text.match(/"retryDelay"\s*:\s*"(\d+(?:\.\d+)?)s"/i);
  if (retryDelayMatch) {
    const sec = Math.ceil(parseFloat(retryDelayMatch[1]));
    if (Number.isFinite(sec) && sec > 0) {
      return sec * 1000;
    }
  }

  // Match "Please retry in 8h50m15.2s" or "Please retry in 42.5s"
  const humanHoursMatch = text.match(/retry\s+in\s+(?:(\d+)h)?(?:(\d+)m)?(\d+(?:\.\d+)?)s/i);
  if (humanHoursMatch) {
    const h = parseInt(humanHoursMatch[1] || "0", 10);
    const m = parseInt(humanHoursMatch[2] || "0", 10);
    const s = Math.ceil(parseFloat(humanHoursMatch[3] || "0"));
    const totalSec = h * 3600 + m * 60 + s;
    if (totalSec > 0) {
      return totalSec * 1000;
    }
  }

  return undefined;
}

export function isGeminiModelCoolingDown(model: string): boolean {
  const until = modelCooldownUntil.get(model);
  if (!until) return false;
  if (Date.now() >= until) {
    modelCooldownUntil.delete(model);
    return false;
  }
  return true;
}

export function markGeminiModelFailure(model: string, err: unknown): void {
  if (isGeminiQuotaError(err)) {
    const parsedMs = parseGeminiRetryDelayMs(err) ?? 120_000;
    // Cap daily quota backoff to 30 minutes per process lifecycle so exhausted free-tier models
    // are skipped immediately without spamming 429 requests.
    const cooldownMs = Math.max(30_000, Math.min(parsedMs, 30 * 60 * 1000));
    modelCooldownUntil.set(model, Date.now() + cooldownMs);
    return;
  }

  if (isGeminiTimeoutOrTransientError(err)) {
    // Brief 15s cooldown on 504/503 so back-to-back steps use healthy fallback first
    modelCooldownUntil.set(model, Date.now() + 15_000);
  }
}

export function resetGeminiCooldownsForTests(): void {
  modelCooldownUntil.clear();
}

export function formatGeminiCompactNote(err: unknown): string {
  const text = extractErrorText(err);
  if (/429|RESOURCE_EXHAUSTED/i.test(text)) {
    const retryMs = parseGeminiRetryDelayMs(err);
    const retryLabel = retryMs
      ? retryMs >= 3600_000
        ? `~${Math.round(retryMs / 3600_000)}h`
        : `${Math.round(retryMs / 1000)}s`
      : "cooldown";
    return `HTTP 429 quota reached (${retryLabel})`;
  }
  if (/504|DEADLINE_EXCEEDED/i.test(text)) {
    return "HTTP 504 deadline exceeded";
  }
  if (/503|UNAVAILABLE/i.test(text)) {
    return "HTTP 503 temporary capacity";
  }
  if (/timeout|abort/i.test(text)) {
    return "request timeout";
  }
  return text.replace(/\s+/g, " ").slice(0, 90) || "unavailable";
}

export function filterAvailableGeminiModels<T extends string>(models: readonly T[]): T[] {
  return models.filter((m) => !isGeminiModelCoolingDown(m));
}
