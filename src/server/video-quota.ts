/**
 * Video Generation Quota & Rate-Limit Detection and Structured Logging
 *
 * Reliably detects quota exhaustion from:
 * 1. HTTP status (429, 402, 503)
 * 2. Error codes (RESOURCE_EXHAUSTED, RATE_LIMIT_EXCEEDED, QUOTA_EXCEEDED, etc.)
 * 3. Error messages (ZeroGPU runs limit, quota, rate limit, etc.)
 */

export function isQuotaExhaustedError(
  error: unknown,
  status?: number,
  code?: string | number,
): boolean {
  // 1. Check HTTP Status Code
  const httpStatus =
    status ||
    (error as { status?: number; statusCode?: number })?.status ||
    (error as { statusCode?: number })?.statusCode;

  if (httpStatus === 429 || httpStatus === 402) {
    return true;
  }

  // 2. Check Error Code
  const errCode = String(
    code ||
      (error as { code?: string | number })?.code ||
      (error as { errorCode?: string | number })?.errorCode ||
      "",
  ).toUpperCase();

  const quotaCodes = [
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
    "402",
  ];

  if (quotaCodes.some((qc) => errCode.includes(qc))) {
    return true;
  }

  // 3. Check Error Message & Cause text across multiple indicators
  let message = "";
  if (typeof error === "string") {
    message = error;
  } else if (error instanceof Error) {
    message = `${error.name} ${error.message} ${String((error as { cause?: unknown })?.cause || "")}`;
  } else if (typeof error === "object" && error !== null) {
    try {
      const obj = error as Record<string, unknown>;
      const msg = typeof obj["message"] === "string" ? obj["message"] : "";
      const err = typeof obj["error"] === "string" ? obj["error"] : "";
      const det = typeof obj["details"] === "string" ? obj["details"] : "";
      const tit = typeof obj["title"] === "string" ? obj["title"] : "";
      message = `${msg} ${err} ${det} ${tit} ${JSON.stringify(error)}`;
    } catch {
      message = String(error);
    }
  }

  const lower = message.toLowerCase();

  return (
    lower.includes("429") ||
    lower.includes("zerogpu") ||
    lower.includes("zero gpu") ||
    lower.includes("quota") ||
    lower.includes("rate limit") ||
    lower.includes("rate_limit") ||
    lower.includes("ratelimit") ||
    lower.includes("resource_exhausted") ||
    lower.includes("resource exhausted") ||
    lower.includes("too many requests") ||
    lower.includes("runs limit") ||
    lower.includes("exceeded your") ||
    lower.includes("gpu quota") ||
    lower.includes("try again in") ||
    lower.includes("insufficient credit") ||
    lower.includes("credits exhausted") ||
    lower.includes("usage limit") ||
    lower.includes("capacity limit") ||
    lower.includes("authenticate with a hugging face token") ||
    lower.includes("استنفاذ حصة") ||
    lower.includes("تجاوز الحد")
  );
}

export interface QuotaDetails {
  requestedSeconds?: number | undefined;
  leftSeconds?: number | undefined;
  resetIn?: string | undefined;
  isRunsLimit?: boolean | undefined;
}

export function extractQuotaDetails(error: unknown): QuotaDetails {
  const text = String(
    typeof error === "string" ? error : (error as Error)?.message || JSON.stringify(error) || "",
  );

  const details: QuotaDetails = {};

  // Check "110s requested vs. 67s left"
  const secMatch = text.match(/(\d+)s\s+requested\s+vs\.?\s+(\d+)s\s+left/i);
  if (secMatch && secMatch[1] && secMatch[2]) {
    details.requestedSeconds = parseInt(secMatch[1], 10);
    details.leftSeconds = parseInt(secMatch[2], 10);
  }

  // Check "Try again in 23:34:36"
  const tryAgainMatch = text.match(/try again in\s+([\d:]+)/i);
  if (tryAgainMatch && tryAgainMatch[1]) {
    details.resetIn = tryAgainMatch[1];
  }

  // Check ZeroGPU runs limit
  if (text.toLowerCase().includes("runs limit")) {
    details.isRunsLimit = true;
  }

  return details;
}

export function isZeroGpuUnavailableError(error: unknown, status?: number): boolean {
  const httpStatus =
    status ||
    (error as { status?: number; statusCode?: number })?.status ||
    (error as { statusCode?: number })?.statusCode;

  if (httpStatus === 503 || httpStatus === 502 || httpStatus === 504) {
    return true;
  }

  let message = "";
  if (typeof error === "string") {
    message = error;
  } else if (error instanceof Error) {
    message = `${error.name} ${error.message}`;
  } else if (typeof error === "object" && error !== null) {
    try {
      const obj = error as Record<string, unknown>;
      message = `${String(obj["message"] || "")} ${String(obj["error"] || "")} ${String(obj["details"] || "")} ${String(obj["title"] || "")}`;
    } catch {
      message = String(error);
    }
  }

  const lower = message.toLowerCase();
  return (
    lower.includes("zerogpu unavailable") ||
    lower.includes("service unavailable") ||
    lower.includes("space is sleeping") ||
    lower.includes("space is paused") ||
    lower.includes("gpu is offline") ||
    lower.includes("no gpu available") ||
    lower.includes("queue full") ||
    lower.includes("503") ||
    lower.includes("502") ||
    lower.includes("504") ||
    lower.includes("connection refused") ||
    lower.includes("failed to fetch")
  );
}

export type VideoLogEvent = "PRIMARY_STARTED" | "PRIMARY_COMPLETED" | "PRIMARY_QUOTA_EXHAUSTED";

export function logVideoEvent(event: VideoLogEvent, details?: string) {
  switch (event) {
    case "PRIMARY_STARTED":
      console.log("VIDEO PROVIDER: PRIMARY (Wan 2.2)\nVIDEO STATUS: STARTED");
      break;
    case "PRIMARY_COMPLETED":
      console.log("VIDEO PROVIDER: PRIMARY (Wan 2.2)\nVIDEO STATUS: COMPLETED");
      break;
    case "PRIMARY_QUOTA_EXHAUSTED":
      console.log("VIDEO PROVIDER: PRIMARY (Wan 2.2)\nVIDEO STATUS: QUOTA_EXHAUSTED");
      break;
  }
  if (details) {
    console.log(`[VideoEventDetails] ${event}: ${details}`);
  }
}
