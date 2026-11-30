export type ImageErrorCategory =
  | "safety_block"
  | "auth_error"
  | "timeout_network"
  | "quota_rate_limit"
  | "unsupported_model"
  | "empty_response"
  | "validation_error"
  | "provider_error";

export type ImagePipelineStage =
  | "preflight_validation"
  | "preflight_safety"
  | "conflict_check"
  | "prompt_enhancement"
  | "provider_request"
  | "response_parsing"
  | "completed";

export interface ImageAttemptDiagnostic {
  provider: string;
  model: string;
  stage: ImagePipelineStage;
  ok: boolean;
  errorCategory?: ImageErrorCategory;
  httpStatus?: number;
  errorCode?: string;
  finishReason?: string;
  blockReason?: string;
  note?: string;
}

export interface ImageGenerationDiagnostics {
  traceId: string;
  stoppedStage: ImagePipelineStage;
  errorCategory?: ImageErrorCategory;
  actualModel?: string;
  provider?: string;
  httpStatus?: number;
  errorCode?: string;
  finishReason?: string;
  blockReason?: string;
  enhancedApplied: boolean;
  finalPromptUsed: string;
  attempts: ImageAttemptDiagnostic[];
}

export function createImageTraceId(): string {
  const ts = Date.now().toString(36);
  const rand = Math.random().toString(36).slice(2, 6);
  return `ac_img_${ts}_${rand}`;
}

/**
 * Redacts API tokens, bearer credentials, emails, and raw base64 payloads from diagnostic strings.
 */
export function sanitizeDiagnosticText(raw?: string | null, maxLen = 220): string {
  if (!raw) return "";
  let cleaned = String(raw)
    .replace(/data:image\/[a-zA-Z0-9.+-]+;base64,[A-Za-z0-9+/=]+/g, "[image-data-redacted]")
    .replace(/hf_[A-Za-z0-9]{6,}/g, "hf_[REDACTED]")
    .replace(/AIza[A-Za-z0-9_-]{10,}/g, "AIza[REDACTED]")
    .replace(/Bearer\s+[A-Za-z0-9._-]{6,}/gi, "Bearer [REDACTED]")
    .replace(/([?&](?:key|api_key|apikey|token)=)[^&\s]+/gi, "$1[REDACTED]")
    .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, "[email-redacted]")
    .replace(/\s+/g, " ")
    .trim();

  if (cleaned.length > maxLen) {
    cleaned = `${cleaned.slice(0, maxLen)}…`;
  }
  return cleaned;
}

export interface ProviderFailureSignal {
  rawError?: string;
  httpStatus?: number;
  errorCode?: string;
  finishReason?: string;
  blockReason?: string;
  censored?: boolean;
}

/**
 * Classifies provider failures strictly without ever defaulting to "safety_block".
 * Only returns "safety_block" when there is explicit moderation/safety evidence
 * from the model response (finishReason, blockReason, censored flag, or explicit safety policy error).
 * Generic HTTP/Cloudflare/WAF/rate-limit "blocked" messages are NOT treated as safety blocks.
 */
export function classifyProviderFailure(signal: ProviderFailureSignal): {
  category: ImageErrorCategory;
  httpStatus?: number;
  errorCode?: string;
  finishReason?: string;
  blockReason?: string;
} {
  const raw = signal.rawError || "";
  const lower = raw.toLowerCase();
  const finishUpper = (signal.finishReason || "").toUpperCase();
  const blockUpper = (signal.blockReason || "").toUpperCase();

  // 1. Explicit structured finishReason / blockReason / censored flag
  if (
    signal.censored === true ||
    /^(SAFETY|PROHIBITED_CONTENT|IMAGE_SAFETY|IMAGE_PROHIBITED_CONTENT|SPII|BLOCKLIST)$/.test(
      finishUpper,
    ) ||
    /^(SAFETY|PROHIBITED_CONTENT|BLOCKLIST|OTHER_CONTENT_SAFETY)$/.test(blockUpper)
  ) {
    return {
      category: "safety_block",
      httpStatus: signal.httpStatus,
      errorCode: signal.errorCode,
      finishReason: signal.finishReason || (signal.censored ? "CENSORED" : undefined),
      blockReason: signal.blockReason,
    };
  }

  // 2. Check WAF / CDN / network blocks BEFORE text safety matching so Cloudflare/IP blocks are not misclassified
  const isInfraOrWafBlock =
    /cloudflare|attention required|waf|firewall|ip\s+is\s+blocked|access\s+denied|forbidden|kudosupfront/i.test(
      raw,
    );

  // 3. Explicit provider content-policy / moderation refusal text
  const hasExplicitPolicyRefusal =
    !isInfraOrWafBlock &&
    (/(?:content_policy_violation|safety_policy|safety\s+checker|safety\s+filter|moderation\s+system|nsfw\s+detected|violates?\s+(?:our\s+)?(?:content|usage|safety)\s+policy|explicit\s+(?:sexual|nudity)\s+(?:content|detected)|prohibited_content|image_safety|rejected\s+(?:prompt\s+)?under\s+safety\s+policy|blocked\s+by\s+(?:safety|nsfw|moderation|content\s+policy))/i.test(
      raw,
    ) ||
      (signal.errorCode && /content_policy|safety|nsfw/i.test(signal.errorCode)));

  if (hasExplicitPolicyRefusal) {
    return {
      category: "safety_block",
      httpStatus: signal.httpStatus,
      errorCode: signal.errorCode || "CONTENT_POLICY",
      finishReason: signal.finishReason || "SAFETY",
      blockReason: signal.blockReason,
    };
  }

  // 4. Quota / Rate limit (402, 429, ZeroGPU, FREE_LIMIT)
  if (
    signal.httpStatus === 402 ||
    signal.httpStatus === 429 ||
    /\bhttp\s*(?:402|429)\b/i.test(raw) ||
    /quota|zerogpu|free_limit|resource_exhausted|rate\s*limit|too\s+many\s+requests|free\s+limit|queue\s+busy|retry\s*(?:after|in)/i.test(
      lower,
    )
  ) {
    return {
      category: "quota_rate_limit",
      httpStatus: signal.httpStatus,
      errorCode: signal.errorCode || (signal.httpStatus === 402 ? "FREE_LIMIT" : "RATE_LIMIT"),
      finishReason: signal.finishReason,
      blockReason: signal.blockReason,
    };
  }

  // 5. Auth / API Key / Permissions / Kudos required (401, 403)
  if (
    signal.httpStatus === 401 ||
    signal.httpStatus === 403 ||
    /\bhttp\s*(?:401|403)\b/i.test(raw) ||
    /unauthorized|invalid\s+token|api\s*key\s+not\s+valid|invalid\s+api\s*key|permission\s+denied|kudosupfront|authentication\s+failed|forbidden/i.test(
      lower,
    )
  ) {
    return {
      category: "auth_error",
      httpStatus: signal.httpStatus,
      errorCode:
        signal.errorCode ||
        (/kudosupfront/i.test(raw) ? "KUDOS_REQUIRED" : `HTTP_${signal.httpStatus || 401}`),
      finishReason: signal.finishReason,
      blockReason: signal.blockReason,
    };
  }

  // 6. Timeout / Network errors
  if (
    signal.httpStatus === 504 ||
    signal.httpStatus === 408 ||
    /\bhttp\s*(?:408|504)\b/i.test(raw) ||
    /abort|timeout|timed\s*out|deadline_exceeded|etimedout|econnreset|econnrefused|enotfound|fetch\s+failed|network\s+error|socket\s+hang\s+up|stream\s+exception/i.test(
      lower,
    )
  ) {
    return {
      category: "timeout_network",
      httpStatus: signal.httpStatus,
      errorCode: signal.errorCode || "TIMEOUT_OR_NETWORK",
      finishReason: signal.finishReason,
      blockReason: signal.blockReason,
    };
  }

  // 7. Model does not support image generation / missing endpoint
  if (
    signal.httpStatus === 404 ||
    /\bhttp\s*404\b/i.test(raw) ||
    /does\s+not\s+support\s+image|not\s+supported\s+for|unsupported\s+model|model\s+not\s+found|no\s+image\s+output\s+capability|not\s+an?\s+image\s+model/i.test(
      lower,
    )
  ) {
    return {
      category: "unsupported_model",
      httpStatus: signal.httpStatus,
      errorCode: signal.errorCode || "UNSUPPORTED_MODEL",
      finishReason: signal.finishReason,
      blockReason: signal.blockReason,
    };
  }

  // 8. Empty response (completed with no image)
  if (
    /without\s+image|empty\s+image|no\s+image|no\s+event\s+id|failed\s+to\s+assign\s+event\s+id/i.test(
      lower,
    )
  ) {
    return {
      category: "empty_response",
      httpStatus: signal.httpStatus,
      errorCode: signal.errorCode || "EMPTY_IMAGE_RESPONSE",
      finishReason: signal.finishReason,
      blockReason: signal.blockReason,
    };
  }

  // 9. Generic upstream provider failure (never mislabel as safety block)
  return {
    category: "provider_error",
    httpStatus: signal.httpStatus,
    errorCode:
      signal.errorCode || (signal.httpStatus ? `HTTP_${signal.httpStatus}` : "PROVIDER_ERR"),
    finishReason: signal.finishReason,
    blockReason: signal.blockReason,
  };
}

export function formatClassifiedGenerationError(params: {
  category: ImageErrorCategory;
  traceId: string;
  retryAfterSeconds?: number;
  provider?: string;
  httpStatus?: number;
  errorCode?: string;
  finishReason?: string;
  rawDetail?: string;
}): string {
  const traceTag = `[${params.traceId}]`;
  const detail = sanitizeDiagnosticText(params.rawDetail, 120);

  switch (params.category) {
    case "safety_block":
      return `رفض مزود النموذج الطلب وفق سياسة الأمان الخاصة بالمحتوى${
        params.finishReason ? ` (${params.finishReason})` : ""
      }. يُرجى مراجعة تفاصيل الوصف وتجنب العبارات الحساسة ${traceTag}`;
    case "auth_error":
      return `تعذر التوليد بسبب خطأ في المفتاح أو الصلاحيات لدى المزود${
        params.httpStatus ? ` (HTTP ${params.httpStatus})` : ""
      }${params.errorCode ? ` [${params.errorCode}]` : ""}. تحقق من صلاحية المفتاح أو الرصيد ${traceTag}`;
    case "timeout_network":
      return `انتهت مهلة الاتصال أو تعذر الوصول إلى مزود الصور عبر الشبكة${
        detail ? ` (${detail})` : ""
      }. يُرجى إعادة المحاولة ${traceTag}`;
    case "quota_rate_limit":
      return params.retryAfterSeconds
        ? `تم الوصول لحد معدل الطلبات أو الحصة المؤقتة لدى المزود (يُعاد فتح الطلب بعد ~${params.retryAfterSeconds} ثانية). انتظر قليلاً أو أضف مفتاح Hugging Face ${traceTag}`
        : `تم استنفاد الحصة المجانية المؤقتة لدى المزود${
            params.provider ? ` (${params.provider})` : ""
          }. يمكنك الانتظار قليلاً أو استخدام مفتاح Hugging Face ${traceTag}`;
    case "unsupported_model":
      return `النموذج المحدد لا يدعم توليد الصور أو غير متاح حالياً على هذا المسار${
        params.httpStatus ? ` (HTTP ${params.httpStatus})` : ""
      } ${traceTag}`;
    case "empty_response":
      return `أعاد المزود استجابة مكتملة بدون بيانات صورة وبلا رفض أمان صريح${
        params.provider ? ` (${params.provider})` : ""
      } ${traceTag}`;
    case "validation_error":
      return detail ? `${detail} ${traceTag}` : `المدخلات غير مكتملة أو متعارضة ${traceTag}`;
    default:
      return `حدث خطأ تقني من مزود التوليد${params.provider ? ` (${params.provider})` : ""}${
        params.httpStatus ? ` HTTP ${params.httpStatus}` : ""
      }${detail ? `: ${detail}` : ""}. يُرجى إعادة المحاولة ${traceTag}`;
  }
}

export { evaluateLocalContentPolicy } from "../lib/prompt-policy";
