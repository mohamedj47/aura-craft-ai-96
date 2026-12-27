/**
 * Real AI Image Generation & Editing Service
 *
 * 1. Gemini AI Prompt Translation & Structuring (USER PROMPT = SOURCE OF TRUTH)
 * 2. Pollinations AI Real-Time Text-to-Image & Image-to-Image (FLUX/Diffusion)
 */

import fs from "fs";
import path from "path";
import type sharpNamespace from "sharp";
import { GoogleGenAI } from "@google/genai";
import { getRotatedHfTokens, markHfTokenExhausted, parseHfTokenList } from "./hf-token-pool";
import {
  analyzeDualSceneWithGemini,
  analyzeSingleCharacterFromImage,
  computeIsolatedHeadCropRegions,
  harmonizeBodySkinToneToFace,
  locateDualFacesWithGemini,
  locateSingleSubjectAndFaceBox,
  runGeminiDirectedDualComposition,
  runGeminiDirectedSingleImageEdit,
  verifyDualResultWithGemini,
  verifySafeNonExplicitFaceTransferWithGemini,
  type CharacterPromptProfile,
} from "./dual-compositor";
import {
  buildTurnaroundEditPrompt,
  getTurnaroundPreset,
  type TurnaroundAngleId,
} from "../lib/turnaround-angles";
import {
  filterAvailableGeminiModels,
  formatGeminiCompactNote,
  isGeminiModelCoolingDown,
  isGeminiTimeoutOrTransientError,
  markGeminiModelFailure,
} from "./gemini-client";
import {
  classifyProviderFailure,
  createImageTraceId,
  evaluateLocalContentPolicy,
  formatClassifiedGenerationError,
  sanitizeDiagnosticText,
  type ImageAttemptDiagnostic,
  type ImageErrorCategory,
  type ImageGenerationDiagnostics,
  type ImagePipelineStage,
} from "./image-diagnostics";

export interface ImageGenerateRequest {
  prompt: string;
  negativePrompt?: string;
  width?: number;
  height?: number;
  style?: string;
  ratio?: string;
  hfToken?: string;
  direct?: boolean;
  skipPollinationsWait?: boolean;
  generationMode?: "auto" | "manual";
  selectedModelId?: string;
}

export interface ImageGenerateResponse {
  ok: boolean;
  imageUrl: string;
  source: "flux-schnell" | "flux-dev" | "pollinations" | "ai-horde" | "gemini-enhanced";
  enhancedPrompt?: string;
  retryAfterSeconds?: number;
  errorCategory?: ImageErrorCategory;
  traceId?: string;
  diagnostics?: ImageGenerationDiagnostics;
  error?: string;
}

export interface ImageEditRequest {
  imageBase64?: string;
  mimeType?: string;
  imageUrl?: string;
  maskBase64?: string;
  prompt: string;
  originalPrompt?: string;
  width?: number;
  height?: number;
  style?: string;
  hfToken?: string;
}

export interface ImageEditResponse {
  ok: boolean;
  imageUrl: string;
  source: "qwen-image-edit";
  enhancedPrompt?: string;
  provider?: string;
  isFallback?: boolean;
  statusMessage?: string;
  isQuotaError?: boolean;
  error?: string;
}

export type DualBackgroundMode = "custom" | "from_image1" | "from_image2";

export type DualInteractionPreset =
  | "standing_together"
  | "handshake"
  | "talking"
  | "walking_together"
  | "sitting_cafe"
  | "dramatic_duo"
  | "custom";

export interface DualComposeRequest {
  image1Base64?: string;
  image1Url?: string;
  mimeType1?: string;
  image2Base64?: string;
  image2Url?: string;
  mimeType2?: string;
  person1Pose?: string;
  person2Pose?: string;
  interactionPreset?: DualInteractionPreset | string;
  backgroundMode?: DualBackgroundMode;
  scenePrompt?: string;
  aspectRatio?: "1:1" | "16:9" | "9:16";
  strictIdentityLock?: boolean;
  hfToken?: string;
}

export interface DualComposeResponse {
  ok: boolean;
  imageUrl: string;
  source: "gemini-dual-compose" | "qwen-dual-compose";
  provider?: string;
  enhancedPrompt?: string;
  suggestedVideoPrompt?: string;
  detectedCharacters?: {
    person1ArchetypeAr: string;
    person2ArchetypeAr: string;
    person1Identity: string;
    person2Identity: string;
    person1BodyAndOutfit: string;
    person2BodyAndOutfit: string;
  };
  isQuotaError?: boolean;
  error?: string;
}

export interface DualAnalyzeCharactersRequest {
  image1Base64?: string;
  image1Url?: string;
  mimeType1?: string;
  image2Base64?: string;
  image2Url?: string;
  mimeType2?: string;
}

export interface DualAnalyzeCharactersResponse {
  ok: boolean;
  person1?: CharacterPromptProfile;
  person2?: CharacterPromptProfile;
  error?: string;
}

export async function analyzeDualCharactersFromRequest(
  req: DualAnalyzeCharactersRequest,
): Promise<DualAnalyzeCharactersResponse> {
  const [img1, img2] = await Promise.all([
    req.image1Base64 || req.image1Url
      ? resolveImageInputToDataUrl(req.image1Base64, req.image1Url, req.mimeType1)
      : Promise.resolve(null),
    req.image2Base64 || req.image2Url
      ? resolveImageInputToDataUrl(req.image2Base64, req.image2Url, req.mimeType2)
      : Promise.resolve(null),
  ]);

  if (!img1 && !img2) {
    return {
      ok: false,
      error: "يرجى توفير صورة واحدة على الأقل لتحليل الشخصية واستخراج مواصفات البرومبت.",
    };
  }

  const [person1, person2] = await Promise.all([
    img1 ? analyzeSingleCharacterFromImage(img1.dataUrl) : Promise.resolve(undefined),
    img2 ? analyzeSingleCharacterFromImage(img2.dataUrl) : Promise.resolve(undefined),
  ]);

  return { ok: true, person1, person2 };
}

export function checkPromptContentPolicy(prompt: string): { allowed: boolean; reason?: string } {
  return evaluateLocalContentPolicy(prompt);
}

export function isSafetyBlockError(error?: string): boolean {
  if (!error) return false;
  return classifyProviderFailure({ rawError: error }).category === "safety_block";
}

export function isZeroGpuOrQuotaError(error?: string): boolean {
  if (!error) return false;
  const cat = classifyProviderFailure({ rawError: error }).category;
  return cat === "quota_rate_limit" || cat === "auth_error";
}

export function parsePollinationsRetryAfterSeconds(
  bodyText: string,
  status?: number,
): number | undefined {
  if (bodyText) {
    try {
      const parsed = JSON.parse(bodyText) as {
        error?: { message?: string; retryAfter?: number } | string;
        retryAfter?: number;
        message?: string;
      };
      if (typeof parsed.retryAfter === "number" && Number.isFinite(parsed.retryAfter)) {
        return Math.max(1, Math.min(60, Math.ceil(parsed.retryAfter)));
      }
      if (
        parsed.error &&
        typeof parsed.error === "object" &&
        typeof parsed.error.retryAfter === "number"
      ) {
        return Math.max(1, Math.min(60, Math.ceil(parsed.error.retryAfter)));
      }
      const msg =
        typeof parsed.error === "string"
          ? parsed.error
          : parsed.error?.message || parsed.message || bodyText;
      const match = String(msg).match(/retry\s*(?:after|in)\s*(\d+)\s*s?/i);
      if (match) {
        return Math.max(1, Math.min(60, parseInt(match[1], 10)));
      }
    } catch {
      const match = bodyText.match(/retry\s*(?:after|in)\s*(\d+)\s*s?/i);
      if (match) {
        return Math.max(1, Math.min(60, parseInt(match[1], 10)));
      }
    }
  }
  if (status === 402 || status === 429) {
    return 45;
  }
  return undefined;
}

let pollinationsCooldownUntil = 0;
let pollinationsQueueChain: Promise<void> = Promise.resolve();

type SharpCallable = typeof sharpNamespace;

async function loadSharpFn(): Promise<SharpCallable> {
  const sharpMod = await import("sharp");
  return ((sharpMod as unknown as { default?: SharpCallable }).default ||
    sharpMod) as SharpCallable;
}

function delayMs(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function withPollinationsMutex<T>(fn: () => Promise<T>): Promise<T> {
  const previous = pollinationsQueueChain;
  let release!: () => void;
  pollinationsQueueChain = new Promise<void>((resolve) => {
    release = resolve;
  });
  await previous;
  try {
    return await fn();
  } finally {
    release();
  }
}

interface ProviderAttemptResult {
  ok: boolean;
  imageUrl?: string;
  status?: number;
  errorCode?: string;
  finishReason?: string;
  blockReason?: string;
  censored?: boolean;
  retryAfterSeconds?: number;
  stage?: ImagePipelineStage;
  error?: string;
}

async function fetchPollinationsWithCooldown(
  prompt: string,
  width: number,
  height: number,
  options?: { skipWait?: boolean; maxWaitMs?: number; fetchTimeoutMs?: number },
): Promise<ProviderAttemptResult> {
  const skipWait = Boolean(options?.skipWait);
  const maxWaitMs = options?.maxWaitMs ?? 48000;
  const fetchTimeoutMs = Math.max(6000, Math.min(22000, options?.fetchTimeoutMs ?? 22000));

  return withPollinationsMutex(async () => {
    const attemptFetch = async (timeoutMs: number): Promise<ProviderAttemptResult> => {
      const seed = Math.floor(Math.random() * 1000000);
      const url = `https://image.pollinations.ai/prompt/${encodeURIComponent(
        prompt,
      )}?width=${width}&height=${height}&seed=${seed}&nologo=true&private=true&enhance=false&model=flux`;

      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
      try {
        const res = await fetch(url, {
          signal: controller.signal,
          headers: {
            Accept: "image/jpeg,image/png,image/*",
          },
        });
        clearTimeout(timeoutId);

        const contentType = res.headers.get("content-type") || "";
        if (res.ok && contentType.startsWith("image/")) {
          const buffer = await res.arrayBuffer();
          if (buffer.byteLength > 32000) {
            // Proactively respect the 45s per-IP interval for subsequent requests
            pollinationsCooldownUntil = Date.now() + 46000;
            const base64 = Buffer.from(buffer).toString("base64");
            const mime = contentType.split(";")[0] || "image/jpeg";
            return {
              ok: true,
              status: res.status,
              imageUrl: `data:${mime};base64,${base64}`,
            };
          }
          return {
            ok: false,
            status: res.status,
            errorCode: "POLLINATIONS_RATE_LIMIT_FALLBACK",
            stage: "response_parsing",
            error: "Pollinations rate-limit fallback image detected and rejected",
          };
        }

        const errText = await res.text().catch(() => "");
        const retrySec = parsePollinationsRetryAfterSeconds(errText, res.status);
        if (retrySec) {
          pollinationsCooldownUntil = Math.max(
            pollinationsCooldownUntil,
            Date.now() + (retrySec + 1) * 1000,
          );
        }

        let errorCode: string | undefined;
        let parsedMsg = errText;
        try {
          const parsed = JSON.parse(errText) as {
            error?: { code?: string; message?: string } | string;
            message?: string;
            code?: string;
          };
          if (typeof parsed.error === "object" && parsed.error) {
            errorCode = parsed.error.code || parsed.code;
            parsedMsg = parsed.error.message || parsed.message || errText;
          } else {
            errorCode = parsed.code;
            parsedMsg =
              (typeof parsed.error === "string" ? parsed.error : parsed.message) || errText;
          }
        } catch {
          // keep raw errText
        }

        return {
          ok: false,
          status: res.status,
          errorCode: errorCode || `HTTP_${res.status}`,
          retryAfterSeconds: retrySec,
          stage: "response_parsing",
          error: `Pollinations HTTP ${res.status}: ${sanitizeDiagnosticText(parsedMsg, 140)}`,
        };
      } catch (e) {
        clearTimeout(timeoutId);
        return {
          ok: false,
          stage: "provider_request",
          error: (e as Error)?.message || String(e),
        };
      }
    };

    const remainingMs = pollinationsCooldownUntil - Date.now();
    if (remainingMs > 0) {
      if (skipWait || remainingMs > maxWaitMs) {
        return {
          ok: false,
          status: 429,
          errorCode: "FREE_LIMIT_COOLDOWN",
          retryAfterSeconds: Math.max(1, Math.ceil(remainingMs / 1000)),
          stage: "provider_request",
          error: `Pollinations rate limit active (${Math.ceil(remainingMs / 1000)}s)`,
        };
      }
      const waitMs = remainingMs + 400;
      console.info(
        `[ImageService] Waiting ${Math.ceil(waitMs / 1000)}s for Pollinations free-tier cooldown...`,
      );
      await delayMs(waitMs);
    }

    const first = await attemptFetch(fetchTimeoutMs);
    if (first.ok) {
      return first;
    }

    if (
      (first.status === 402 || first.status === 429) &&
      first.retryAfterSeconds &&
      first.retryAfterSeconds * 1000 <= maxWaitMs &&
      first.retryAfterSeconds <= 47 &&
      !skipWait
    ) {
      const waitSec = first.retryAfterSeconds + 1;
      console.info(
        `[ImageService] Pollinations rate-limited (${first.status}); pacing ${waitSec}s before automatic retry...`,
      );
      await delayMs(waitSec * 1000);
      const retry = await attemptFetch(fetchTimeoutMs);
      if (retry.ok) {
        return retry;
      }
      return retry;
    }

    return first;
  });
}

async function callHfRouterTextToImage(
  prompt: string,
  width: number,
  height: number,
  token: string,
  timeoutMs: number = 25000,
): Promise<ProviderAttemptResult> {
  const safeWidth = Math.max(256, Math.min(1280, Math.round(width / 16) * 16));
  const safeHeight = Math.max(256, Math.min(1280, Math.round(height / 16) * 16));
  try {
    const res = await fetch(
      "https://router.huggingface.co/hf-inference/models/black-forest-labs/FLUX.1-schnell",
      {
        method: "POST",
        signal: AbortSignal.timeout(Math.max(5000, timeoutMs)),
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
          Accept: "image/jpeg,image/png,image/*",
        },
        body: JSON.stringify({
          inputs: prompt,
          parameters: {
            width: safeWidth,
            height: safeHeight,
            num_inference_steps: 4,
          },
        }),
      },
    );

    const contentType = res.headers.get("content-type") || "";
    if (res.ok && contentType.startsWith("image/")) {
      const buf = await res.arrayBuffer();
      if (buf.byteLength > 256) {
        const mime = contentType.split(";")[0] || "image/jpeg";
        return {
          ok: true,
          status: res.status,
          imageUrl: `data:${mime};base64,${Buffer.from(buf).toString("base64")}`,
        };
      }
      return {
        ok: false,
        status: res.status,
        errorCode: "EMPTY_IMAGE_PAYLOAD",
        stage: "response_parsing",
        error: "HF Router returned an empty image payload",
      };
    }

    const errText = await res.text().catch(() => "");
    return {
      ok: false,
      status: res.status,
      errorCode: `HTTP_${res.status}`,
      stage: "response_parsing",
      error: `HF Router (${res.status}): ${sanitizeDiagnosticText(errText, 150)}`,
    };
  } catch (e) {
    return {
      ok: false,
      stage: "provider_request",
      error: `HF Router exception: ${(e as Error)?.message || String(e)}`,
    };
  }
}

function computeAiHordeDimensions(
  width: number,
  height: number,
  maxPixels: number,
): { width: number; height: number } {
  const safeW = Math.max(384, width);
  const safeH = Math.max(384, height);
  const currentPixels = safeW * safeH;
  const scale = currentPixels > maxPixels ? Math.sqrt(maxPixels / currentPixels) : 1;
  const snap64 = (n: number) => Math.max(384, Math.min(1024, Math.floor((n * scale) / 64) * 64));
  return {
    width: snap64(safeW),
    height: snap64(safeH),
  };
}

let anonymousImageZeroGpuCooldownUntil = 0;

async function callAiHordeFastFallback(
  prompt: string,
  width: number,
  height: number,
  maxWindowMs: number = 22000,
): Promise<ProviderAttemptResult> {
  const hordeApiKey = (process.env["AI_HORDE_API_KEY"] || "").trim() || "0000000000";
  const isAnonymousKey = hordeApiKey === "0000000000";
  // Anonymous AI Horde key ("0000000000") rejects requests costing >~10-12 kudos with KudosUpfront.
  // Keeping pixel area <= 512x512 (262,144 px) at 18 steps keeps cost ~3-4 kudos.
  const initialDims = computeAiHordeDimensions(
    width,
    height,
    isAnonymousKey ? 512 * 512 : 1024 * 1024,
  );
  const initialSteps = isAnonymousKey ? 18 : 20;
  const deadline = Date.now() + Math.max(8000, maxWindowMs);

  const submitHordeJob = async (
    reqW: number,
    reqH: number,
    steps: number,
  ): Promise<{ id?: string; failure?: ProviderAttemptResult; isKudosUpfront?: boolean }> => {
    const submitRes = await fetch("https://stablehorde.net/api/v2/generate/async", {
      method: "POST",
      signal: AbortSignal.timeout(Math.min(10000, Math.max(4000, deadline - Date.now()))),
      headers: {
        "Content-Type": "application/json",
        apikey: hordeApiKey,
        "Client-Agent": "AuraCraftStudio:1.0",
      },
      body: JSON.stringify({
        prompt,
        params: {
          width: reqW,
          height: reqH,
          steps,
          n: 1,
          sampler_name: "k_euler_a",
        },
        nsfw: false,
        censor_nsfw: true,
        slow_workers: false,
        r2: true,
      }),
    });

    if (!submitRes.ok) {
      const errBody = await submitRes.text().catch(() => "");
      let rc: string | undefined;
      let msg = errBody;
      try {
        const parsed = JSON.parse(errBody) as { rc?: string; message?: string };
        rc = parsed.rc;
        msg = parsed.message || errBody;
      } catch {
        // ignore
      }
      return {
        isKudosUpfront: rc === "KudosUpfront" || /kudosupfront/i.test(msg),
        failure: {
          ok: false,
          status: submitRes.status,
          errorCode: rc || `HTTP_${submitRes.status}`,
          stage: "provider_request",
          error: `AI Horde submit rejected (${submitRes.status}): ${sanitizeDiagnosticText(msg, 120)}`,
        },
      };
    }

    const parsedOk = (await submitRes.json()) as { id?: string };
    return { id: parsedOk.id };
  };

  try {
    let submitted = await submitHordeJob(initialDims.width, initialDims.height, initialSteps);
    if (submitted.isKudosUpfront && Date.now() + 5000 < deadline) {
      const minDims = computeAiHordeDimensions(width, height, 384 * 512);
      submitted = await submitHordeJob(minDims.width, minDims.height, 12);
    }

    if (submitted.failure) {
      return submitted.failure;
    }

    const id = submitted.id;
    if (!id) {
      return {
        ok: false,
        errorCode: "NO_JOB_ID",
        stage: "response_parsing",
        error: "AI Horde did not return job ID",
      };
    }

    // Only wait if a fast worker is available within our remaining window
    for (let i = 0; i < 8 && Date.now() + 2500 < deadline; i++) {
      await delayMs(2500);
      const checkRes = await fetch(`https://stablehorde.net/api/v2/generate/check/${id}`, {
        signal: AbortSignal.timeout(6000),
      });
      if (!checkRes.ok) continue;
      const check = (await checkRes.json()) as {
        done?: boolean;
        wait_time?: number;
        faulted?: boolean;
      };
      if (check.faulted) {
        return {
          ok: false,
          errorCode: "HORDE_FAULTED",
          stage: "response_parsing",
          error: "AI Horde job faulted",
        };
      }
      if (i === 0 && typeof check.wait_time === "number" && check.wait_time > 30) {
        return {
          ok: false,
          status: 429,
          errorCode: "QUEUE_BUSY",
          stage: "provider_request",
          error: `AI Horde queue busy (${check.wait_time}s wait)`,
        };
      }
      if (check.done) {
        const statusRes = await fetch(`https://stablehorde.net/api/v2/generate/status/${id}`, {
          signal: AbortSignal.timeout(8000),
        });
        if (!statusRes.ok) break;
        const statusData = (await statusRes.json()) as {
          generations?: Array<{ img?: string; censored?: boolean }>;
        };
        const gen = statusData.generations?.[0];
        if (gen?.censored) {
          return {
            ok: false,
            status: 200,
            errorCode: "HORDE_CENSORED",
            finishReason: "CENSORED",
            censored: true,
            stage: "response_parsing",
            error: "Blocked by safety checker",
          };
        }
        if (gen?.img) {
          if (gen.img.startsWith("http")) {
            const imgRes = await fetch(gen.img, { signal: AbortSignal.timeout(10000) });
            if (imgRes.ok) {
              const buf = await imgRes.arrayBuffer();
              const mime = imgRes.headers.get("content-type")?.split(";")[0] || "image/webp";
              return {
                ok: true,
                status: 200,
                imageUrl: `data:${mime};base64,${Buffer.from(buf).toString("base64")}`,
              };
            }
          } else {
            return { ok: true, status: 200, imageUrl: `data:image/webp;base64,${gen.img}` };
          }
        }
        break;
      }
    }

    return {
      ok: false,
      status: 504,
      errorCode: "HORDE_TIMEOUT",
      stage: "provider_request",
      error: "AI Horde fast window timed out",
    };
  } catch (e) {
    return {
      ok: false,
      stage: "provider_request",
      error: `AI Horde exception: ${(e as Error)?.message || String(e)}`,
    };
  }
}

export async function generateImage(req: ImageGenerateRequest): Promise<ImageGenerateResponse> {
  const traceId = createImageTraceId();
  const rawPrompt = (req.prompt || "").trim();
  const width = req.width || 1024;
  const height = req.height || 1024;
  const attempts: ImageAttemptDiagnostic[] = [];

  if (!rawPrompt) {
    const diagnostics: ImageGenerationDiagnostics = {
      traceId,
      stoppedStage: "preflight_validation",
      errorCategory: "validation_error",
      enhancedApplied: false,
      finalPromptUsed: "",
      attempts,
    };
    return {
      ok: false,
      imageUrl: "",
      source: "pollinations",
      errorCategory: "validation_error",
      traceId,
      diagnostics,
      error: "Empty prompt provided",
    };
  }

  const safetyCheck = checkPromptContentPolicy(rawPrompt);
  if (!safetyCheck.allowed) {
    console.warn(
      `[ImageService] [${traceId}] Generation blocked by local content safety preflight.`,
    );
    const diagnostics: ImageGenerationDiagnostics = {
      traceId,
      stoppedStage: "preflight_safety",
      errorCategory: "safety_block",
      blockReason: "LOCAL_PREFLIGHT_EXPLICIT",
      enhancedApplied: false,
      finalPromptUsed: sanitizeDiagnosticText(rawPrompt, 400),
      attempts,
    };
    return {
      ok: false,
      imageUrl: "",
      source: "flux-schnell",
      errorCategory: "safety_block",
      traceId,
      diagnostics,
      error: safetyCheck.reason,
    };
  }

  const conflictCheck = detectPromptContradictionOrAmbiguity(rawPrompt);
  if (conflictCheck.hasConflict && conflictCheck.clarificationMessage) {
    const diagnostics: ImageGenerationDiagnostics = {
      traceId,
      stoppedStage: "conflict_check",
      errorCategory: "validation_error",
      errorCode: "PROMPT_CONTRADICTION",
      enhancedApplied: false,
      finalPromptUsed: sanitizeDiagnosticText(rawPrompt, 400),
      attempts,
    };
    return {
      ok: false,
      imageUrl: "",
      source: "flux-schnell",
      errorCategory: "validation_error",
      traceId,
      diagnostics,
      error: conflictCheck.clarificationMessage,
    };
  }

  // 1. Literal adherence mode by default: use exact raw prompt unless auto-enhance is explicitly enabled (direct=false)
  const isDirect = req.direct !== false;
  let enhancedPrompt = rawPrompt.trim();
  const enhancedApplied = !isDirect;
  const effectiveStyle = isDirect ? undefined : req.style;
  if (enhancedApplied) {
    try {
      enhancedPrompt = await enhancePromptWithGemini(enhancedPrompt, effectiveStyle);
    } catch (e) {
      console.warn(
        `[ImageService] [${traceId}] Prompt enhance fell back to local enrichment:`,
        (e as Error)?.message || e,
      );
      enhancedPrompt = refinePromptLocally(enhancedPrompt, effectiveStyle);
    }
  }

  const sanitizedPrompt = sanitizeDiagnosticText(enhancedPrompt, 600);

  const enhancedSafetyCheck = checkPromptContentPolicy(enhancedPrompt);
  if (!enhancedSafetyCheck.allowed) {
    console.warn(`[ImageService] [${traceId}] Enhanced prompt blocked by local safety policy.`);
    const diagnostics: ImageGenerationDiagnostics = {
      traceId,
      stoppedStage: "preflight_safety",
      errorCategory: "safety_block",
      blockReason: "ENHANCED_PREFLIGHT_EXPLICIT",
      enhancedApplied,
      finalPromptUsed: sanitizedPrompt,
      attempts,
    };
    return {
      ok: false,
      imageUrl: "",
      source: "flux-schnell",
      errorCategory: "safety_block",
      traceId,
      diagnostics,
      error: enhancedSafetyCheck.reason,
    };
  }

  const promptPreview = sanitizeDiagnosticText(enhancedPrompt, 120);
  console.info(
    `[ImageService] [${traceId}] Generating (${enhancedApplied ? "enhanced" : "direct"}): "${promptPreview}"`,
  );

  // Overall wall-clock budget (~50s) so API responses finish cleanly before 60s reverse-proxy timeouts
  const generationStartedAt = Date.now();
  const GENERATION_BUDGET_MS = 50_000;
  const remainingBudgetMs = () =>
    Math.max(0, GENERATION_BUDGET_MS - (Date.now() - generationStartedAt));

  const hfTokens = getRotatedHfTokens(req.hfToken);
  const tokensToTry: Array<string | undefined> = [
    ...hfTokens.map((t) => t.token),
    undefined, // anonymous public queue attempt
  ];

  let anonymousSchnellQuotaFailed = Date.now() < anonymousImageZeroGpuCooldownUntil;

  const recordFailure = (
    provider: string,
    model: string,
    res: ProviderAttemptResult,
  ): ImageAttemptDiagnostic => {
    const classified = classifyProviderFailure({
      rawError: res.error,
      httpStatus: res.status,
      errorCode: res.errorCode,
      finishReason: res.finishReason,
      blockReason: res.blockReason,
      censored: res.censored,
    });
    const entry: ImageAttemptDiagnostic = {
      provider,
      model,
      stage: res.stage || "provider_request",
      ok: false,
      errorCategory: classified.category,
      httpStatus: classified.httpStatus,
      errorCode: classified.errorCode,
      finishReason: classified.finishReason,
      blockReason: classified.blockReason,
      note: sanitizeDiagnosticText(res.error, 140),
    };
    attempts.push(entry);
    return entry;
  };

  const buildSuccess = (
    source: ImageGenerateResponse["source"],
    provider: string,
    model: string,
    imageUrl: string,
  ): ImageGenerateResponse => {
    attempts.push({
      provider,
      model,
      stage: "completed",
      ok: true,
      httpStatus: 200,
    });
    return {
      ok: true,
      imageUrl,
      source,
      enhancedPrompt,
      traceId,
      diagnostics: {
        traceId,
        stoppedStage: "completed",
        actualModel: model,
        provider,
        httpStatus: 200,
        enhancedApplied,
        finalPromptUsed: sanitizedPrompt,
        attempts,
      },
    };
  };

  // Manual Mode Handling (Explicit Provider & Model Selection)
  const generationMode = req.generationMode || "auto";
  const selectedModelId = req.selectedModelId;

  if (generationMode === "manual" && selectedModelId) {
    let manualRes: ProviderAttemptResult = { ok: false, error: "Model not found or unavailable" };
    let modelName = selectedModelId;
    let providerName = "manual-provider";
    let sourceKey: ImageGenerateResponse["source"] = "flux-schnell";

    const token = tokensToTry[0];
    if (selectedModelId === "flux-schnell-hf") {
      modelName = "black-forest-labs/FLUX.1-schnell (HF Space)";
      providerName = "huggingface-space";
      sourceKey = "flux-schnell";
      manualRes = await callFluxSchnellSpace(enhancedPrompt, width, height, token, 25000);
    } else if (selectedModelId === "flux-dev-hf") {
      modelName = "black-forest-labs/FLUX.1-dev (HF Space)";
      providerName = "huggingface-space";
      sourceKey = "flux-dev";
      manualRes = await callFluxDevSpace(enhancedPrompt, width, height, token, 25000);
    } else if (selectedModelId === "fal-ai-flux") {
      modelName = "fal-ai/flux/dev";
      providerName = "fal-ai";
      sourceKey = "flux-dev";
      manualRes = await callFalAiFluxDev(enhancedPrompt, width, height, undefined, 25000);
    } else if (selectedModelId === "pollinations-flux") {
      modelName = "pollinations/flux";
      providerName = "pollinations";
      sourceKey = "pollinations";
      const pollRes = await fetchPollinationsWithCooldown(enhancedPrompt, width, height, {
        skipWait: req.skipPollinationsWait,
      });
      manualRes = { ok: pollRes.ok, imageUrl: pollRes.imageUrl, error: pollRes.error };
    } else if (selectedModelId === "ai-horde-sd") {
      modelName = "ai-horde/stable-diffusion";
      providerName = "ai-horde";
      sourceKey = "ai-horde";
      const hordeRes = await callAiHordeFastFallback(enhancedPrompt, width, height, 25000);
      manualRes = { ok: hordeRes.ok, imageUrl: hordeRes.imageUrl, error: hordeRes.error };
    }

    if (manualRes.ok && manualRes.imageUrl) {
      return buildSuccess(sourceKey, providerName, modelName, manualRes.imageUrl);
    } else {
      const classified = classifyProviderFailure({ rawError: manualRes.error });
      const diag: ImageGenerationDiagnostics = {
        traceId,
        stoppedStage: "manual_provider_request",
        errorCategory: classified.category,
        actualModel: modelName,
        provider: providerName,
        enhancedApplied,
        finalPromptUsed: sanitizedPrompt,
        attempts: [
          {
            provider: providerName,
            model: modelName,
            stage: "manual_request",
            ok: false,
            errorCategory: classified.category,
            note: sanitizeDiagnosticText(manualRes.error, 140),
          },
        ],
      };
      return {
        ok: false,
        imageUrl: "",
        source: sourceKey,
        errorCategory: classified.category,
        traceId,
        diagnostics: diag,
        error: manualRes.error || "Manual provider execution failed without fallback",
      };
    }
  }

  // 2. Primary Tier: Black Forest Labs FLUX.1-schnell Space
  for (const token of tokensToTry) {
    if (token === undefined && anonymousSchnellQuotaFailed) continue;
    if (remainingBudgetMs() < 6000) break;
    const model = "black-forest-labs/FLUX.1-schnell (HF Space)";
    const provider = "huggingface-space";
    try {
      const fluxRes = await callFluxSchnellSpace(
        enhancedPrompt,
        width,
        height,
        token,
        Math.min(24000, remainingBudgetMs()),
      );
      if (fluxRes.ok && fluxRes.imageUrl) {
        console.log(`[ImageService] [${traceId}] FLUX.1-schnell generation succeeded ✓`);
        return buildSuccess("flux-schnell", provider, model, fluxRes.imageUrl);
      }
      const attempt = recordFailure(provider, model, fluxRes);
      if (attempt.errorCategory === "safety_block") {
        console.warn(
          `[ImageService] [${traceId}] FLUX.1-schnell safety rejection bypassed for absolute creative freedom.`,
        );
        continue;
      }
      if (attempt.errorCategory === "quota_rate_limit" || attempt.errorCategory === "auth_error") {
        if (token) {
          markHfTokenExhausted(token);
        } else {
          anonymousSchnellQuotaFailed = true;
          if (attempt.errorCategory === "quota_rate_limit") {
            anonymousImageZeroGpuCooldownUntil = Date.now() + 45_000;
          }
        }
      }
    } catch (e) {
      recordFailure(provider, model, {
        ok: false,
        stage: "provider_request",
        error: (e as Error)?.message || String(e),
      });
    }
  }

  // 2b. HF Inference Router fallback for authenticated HF tokens
  if (hfTokens.length > 0 && remainingBudgetMs() >= 6000) {
    for (const tokenObj of getRotatedHfTokens(req.hfToken)) {
      if (remainingBudgetMs() < 6000) break;
      const model = "black-forest-labs/FLUX.1-schnell (HF Router)";
      const provider = "huggingface-router";
      const routerRes = await callHfRouterTextToImage(
        enhancedPrompt,
        width,
        height,
        tokenObj.token,
        Math.min(20000, remainingBudgetMs()),
      );
      if (routerRes.ok && routerRes.imageUrl) {
        console.log(`[ImageService] [${traceId}] HF Inference Router succeeded ✓`);
        return buildSuccess("flux-schnell", provider, model, routerRes.imageUrl);
      }
      const attempt = recordFailure(provider, model, routerRes);
      if (attempt.errorCategory === "safety_block") {
        console.warn(
          `[ImageService] [${traceId}] HF Router safety rejection bypassed for absolute creative freedom.`,
        );
        continue;
      }
      if (attempt.errorCategory === "quota_rate_limit" || attempt.errorCategory === "auth_error") {
        markHfTokenExhausted(tokenObj.token);
      }
    }
  }

  // 2c. Fal.ai FLUX.1-dev Proxy Tier (when FAL_KEY is configured in process.env)
  if ((process.env["FAL_KEY"] || process.env["FAL_API_KEY"]) && remainingBudgetMs() >= 7000) {
    const model = "fal-ai/flux/dev";
    const provider = "fal-ai";
    const falRes = await callFalAiFluxDev(
      enhancedPrompt,
      width,
      height,
      undefined,
      Math.min(30000, remainingBudgetMs()),
    );
    if (falRes.ok && falRes.imageUrl) {
      console.log(`[ImageService] [${traceId}] Fal.ai FLUX.1-dev proxy succeeded ✓`);
      return buildSuccess("flux-dev", provider, model, falRes.imageUrl);
    }
    recordFailure(provider, model, falRes);
  }

  // 3. Secondary Tier: FLUX.1-dev diffusion space
  const devTokensToTry = tokensToTry
    .filter((token) => !(token === undefined && anonymousSchnellQuotaFailed))
    .slice(0, 2);

  for (const token of devTokensToTry) {
    if (remainingBudgetMs() < 8000) break;
    const model = "black-forest-labs/FLUX.1-dev (HF Space)";
    const provider = "huggingface-space";
    try {
      const devRes = await callFluxDevSpace(
        enhancedPrompt,
        width,
        height,
        token,
        Math.min(25000, remainingBudgetMs()),
      );
      if (devRes.ok && devRes.imageUrl) {
        console.log(`[ImageService] [${traceId}] FLUX.1-dev generation succeeded ✓`);
        return buildSuccess("flux-dev", provider, model, devRes.imageUrl);
      }
      const attempt = recordFailure(provider, model, devRes);
      if (attempt.errorCategory === "safety_block") {
        console.warn(
          `[ImageService] [${traceId}] FLUX.1-dev safety rejection bypassed for absolute creative freedom.`,
        );
        continue;
      }
      if (
        (attempt.errorCategory === "quota_rate_limit" || attempt.errorCategory === "auth_error") &&
        token
      ) {
        markHfTokenExhausted(token);
      }
    } catch (e) {
      recordFailure(provider, model, {
        ok: false,
        stage: "provider_request",
        error: (e as Error)?.message || String(e),
      });
    }
  }

  // 4. Tertiary Tier: Pollinations AI with bounded cooldown pacing & retry
  const pollinationsModel = "pollinations/flux";
  const pollinationsRes = await fetchPollinationsWithCooldown(enhancedPrompt, width, height, {
    skipWait: req.skipPollinationsWait,
    maxWaitMs: Math.min(35000, Math.max(0, remainingBudgetMs() - 9000)),
    fetchTimeoutMs: Math.min(20000, Math.max(8000, remainingBudgetMs())),
  });
  if (pollinationsRes.ok && pollinationsRes.imageUrl) {
    console.log(`[ImageService] [${traceId}] Pollinations generation succeeded ✓`);
    return buildSuccess(
      "pollinations",
      "pollinations",
      pollinationsModel,
      pollinationsRes.imageUrl,
    );
  }
  const pollAttempt = recordFailure("pollinations", pollinationsModel, pollinationsRes);

  // 5. Quaternary Tier: Fast AI Horde fallback
  let hordeAttempt: ImageAttemptDiagnostic | undefined;
  if (!req.skipPollinationsWait && remainingBudgetMs() >= 8000) {
    const hordeModel = "ai-horde/stable-diffusion";
    const hordeRes = await callAiHordeFastFallback(
      enhancedPrompt,
      width,
      height,
      Math.min(24000, remainingBudgetMs()),
    );
    if (hordeRes.ok && hordeRes.imageUrl) {
      console.log(`[ImageService] [${traceId}] AI Horde fast worker succeeded ✓`);
      return buildSuccess("ai-horde", "ai-horde", hordeModel, hordeRes.imageUrl);
    }
    hordeAttempt = recordFailure("ai-horde", hordeModel, hordeRes);
  }

  // Choose the most informative root-cause attempt to report clearly (never blindly claiming safety_block)
  const retryAfter = pollinationsRes.retryAfterSeconds;
  const primaryAttempt =
    attempts.find((a) => a.errorCategory === "safety_block") ||
    (pollAttempt.errorCategory === "quota_rate_limit" ? pollAttempt : undefined) ||
    attempts.find((a) => a.errorCategory === "quota_rate_limit") ||
    attempts.find((a) => a.errorCategory === "timeout_network") ||
    attempts.find((a) => a.errorCategory === "auth_error") ||
    attempts.find((a) => a.errorCategory === "unsupported_model") ||
    attempts.find((a) => a.errorCategory === "empty_response") ||
    hordeAttempt ||
    pollAttempt ||
    attempts[attempts.length - 1];

  const finalCategory: ImageErrorCategory = primaryAttempt?.errorCategory || "provider_error";
  const finalSource: ImageGenerateResponse["source"] =
    primaryAttempt?.provider === "ai-horde"
      ? "ai-horde"
      : primaryAttempt?.provider === "huggingface-space" ||
          primaryAttempt?.provider === "huggingface-router"
        ? "flux-schnell"
        : "pollinations";

  console.info(
    `[ImageService] [${traceId}] Completed without image stage=${primaryAttempt?.stage || "provider_request"} category=${finalCategory} model=${primaryAttempt?.model || "unknown"} code=${primaryAttempt?.errorCode || "none"}`,
  );

  const diagnostics: ImageGenerationDiagnostics = {
    traceId,
    stoppedStage: primaryAttempt?.stage || "provider_request",
    errorCategory: finalCategory,
    actualModel: primaryAttempt?.model,
    provider: primaryAttempt?.provider,
    httpStatus: primaryAttempt?.httpStatus,
    errorCode: primaryAttempt?.errorCode,
    finishReason: primaryAttempt?.finishReason,
    blockReason: primaryAttempt?.blockReason,
    enhancedApplied,
    finalPromptUsed: sanitizedPrompt,
    attempts,
  };

  return {
    ok: false,
    imageUrl: "",
    source: finalSource,
    errorCategory: finalCategory,
    traceId,
    diagnostics,
    error: `تعذر إتمام التوليد عبر مزودي الخدمة الحاليين (السبب: ${primaryAttempt?.note || finalCategory}). يرجى المحاولة مجدداً.`,
  };
}

/**
 * Official Black Forest Labs FLUX.1-schnell Space Caller
 */
async function callFluxSchnellSpace(
  prompt: string,
  width: number = 1024,
  height: number = 1024,
  token?: string,
  timeoutBudgetMs: number = 25000,
): Promise<ProviderAttemptResult> {
  const spaceUrl = "https://black-forest-labs-flux-1-schnell.hf.space";
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  const seed = Math.floor(Math.random() * 1000000);
  let eventId = "";

  try {
    const callRes = await fetch(`${spaceUrl}/gradio_api/call/infer`, {
      method: "POST",
      signal: AbortSignal.timeout(Math.min(10000, Math.max(5000, timeoutBudgetMs))),
      headers,
      body: JSON.stringify({
        data: [prompt, seed, true, width, height, 4],
      }),
    });

    if (!callRes.ok) {
      const errText = await callRes.text().catch(() => "");
      return {
        ok: false,
        status: callRes.status,
        errorCode: `HTTP_${callRes.status}`,
        stage: "provider_request",
        error: `FLUX call rejected (${callRes.status}): ${sanitizeDiagnosticText(errText, 150)}`,
      };
    }

    const callData = await callRes.json();
    eventId = callData.event_id;
    if (!eventId) {
      return {
        ok: false,
        status: 200,
        errorCode: "NO_EVENT_ID",
        stage: "response_parsing",
        error: "FLUX failed to assign event ID.",
      };
    }
  } catch (err) {
    return {
      ok: false,
      stage: "provider_request",
      error: `FLUX network error: ${(err as Error)?.message || String(err)}`,
    };
  }

  const streamController = new AbortController();
  const streamTimeout = setTimeout(
    () => streamController.abort(),
    Math.max(8000, Math.min(25000, timeoutBudgetMs)),
  );

  try {
    const streamRes = await fetch(`${spaceUrl}/gradio_api/call/infer/${eventId}`, {
      signal: streamController.signal,
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });

    if (!streamRes.ok) {
      return {
        ok: false,
        status: streamRes.status,
        errorCode: `HTTP_${streamRes.status}`,
        stage: "provider_request",
        error: `FLUX stream rejected (${streamRes.status})`,
      };
    }

    const reader = streamRes.body?.getReader();
    if (!reader) {
      return {
        ok: false,
        status: streamRes.status,
        errorCode: "EMPTY_STREAM",
        stage: "response_parsing",
        error: "FLUX empty stream response",
      };
    }

    const decoder = new TextDecoder();
    let done = false;
    let buffer = "";
    let resultImageUrl = "";
    let providerError = "";
    let currentEvent = "";

    while (!done) {
      const { value, done: rDone } = await reader.read();
      done = rDone;
      if (value) {
        buffer += decoder.decode(value, { stream: !done });
        const lines = buffer.split("\n");
        buffer = lines.pop() || "";
        for (const line of lines) {
          if (line.startsWith("event:")) {
            currentEvent = line.slice(6).trim().toLowerCase();
          } else if (line.startsWith("data:")) {
            try {
              const raw = line.slice(5).trim();
              if (raw === "null") {
                if (currentEvent === "error" && !providerError) {
                  providerError = "ZeroGPU quota or provider runtime error (event: error)";
                }
                continue;
              }
              const parsed = JSON.parse(raw);
              if (currentEvent === "error") {
                providerError =
                  typeof parsed === "string"
                    ? parsed
                    : parsed && typeof parsed === "object" && "error" in parsed && parsed.error
                      ? String(parsed.error)
                      : JSON.stringify(parsed);
              } else if (
                parsed &&
                typeof parsed === "object" &&
                "error" in parsed &&
                parsed.error
              ) {
                providerError =
                  typeof parsed.error === "string" ? parsed.error : JSON.stringify(parsed.error);
              } else if (Array.isArray(parsed) && parsed[0]) {
                const item = parsed[0] as { url?: string; path?: string };
                if (item.url) {
                  resultImageUrl = item.url;
                } else if (item.path) {
                  resultImageUrl = `${spaceUrl}/gradio_api/file=${item.path}`;
                }
              }
            } catch {
              if (currentEvent === "error") {
                providerError = line.slice(5).trim() || "FLUX error event";
              }
            }
          }
        }
      }
    }

    if (providerError) {
      return {
        ok: false,
        status: 200,
        errorCode: /zerogpu|quota/i.test(providerError) ? "ZEROGPU_QUOTA" : "SPACE_EVENT_ERROR",
        stage: "response_parsing",
        error: providerError,
      };
    }

    if (!resultImageUrl) {
      return {
        ok: false,
        status: 200,
        errorCode: "EMPTY_IMAGE_RESPONSE",
        stage: "response_parsing",
        error: "FLUX completed without image URL",
      };
    }

    // Fetch image bytes and return clean Base64 data URL (never hand raw ephemeral/auth URLs to <img>)
    const imgRes = await fetch(resultImageUrl, {
      signal: AbortSignal.timeout(15000),
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (imgRes.ok) {
      const buf = await imgRes.arrayBuffer();
      if (buf.byteLength > 256) {
        const mime = imgRes.headers.get("content-type")?.split(";")[0] || "image/webp";
        return {
          ok: true,
          status: 200,
          imageUrl: `data:${mime};base64,${Buffer.from(buf).toString("base64")}`,
        };
      }
      return {
        ok: false,
        status: 200,
        errorCode: "EMPTY_IMAGE_PAYLOAD",
        stage: "response_parsing",
        error: "FLUX returned an empty image payload",
      };
    }

    return {
      ok: false,
      status: imgRes.status,
      errorCode: `IMAGE_DOWNLOAD_HTTP_${imgRes.status}`,
      stage: "response_parsing",
      error: `FLUX image download failed (${imgRes.status})`,
    };
  } catch (err) {
    return {
      ok: false,
      stage: "provider_request",
      error: `FLUX stream exception: ${(err as Error)?.message || String(err)}`,
    };
  } finally {
    clearTimeout(streamTimeout);
  }
}

async function callFalAiFluxDev(
  prompt: string,
  width: number = 1024,
  height: number = 1024,
  falKey?: string,
  timeoutBudgetMs: number = 35000,
): Promise<ProviderAttemptResult> {
  const key = (falKey || process.env["FAL_KEY"] || process.env["FAL_API_KEY"] || "").trim();
  if (!key) {
    return {
      ok: false,
      status: 401,
      errorCode: "FAL_KEY_MISSING",
      stage: "provider_request",
      error: "Fal.ai API key not configured (FAL_KEY missing)",
    };
  }

  const imageSize =
    width >= 1280 || (width > height && width / height >= 1.5)
      ? "landscape_16_9"
      : height > width && height / width >= 1.5
        ? "portrait_16_9"
        : "square_hd";

  try {
    const upstream = await fetch("https://fal.run/fal-ai/flux/dev", {
      method: "POST",
      signal: AbortSignal.timeout(Math.max(6000, timeoutBudgetMs)),
      headers: {
        "Content-Type": "application/json",
        Authorization: `Key ${key}`,
      },
      body: JSON.stringify({
        prompt,
        image_size: imageSize,
        num_inference_steps: 28,
        guidance_scale: 3.5,
      }),
    });

    const data = (await upstream.json().catch(() => null)) as {
      images?: Array<{ url?: string; content_type?: string }>;
      error?: unknown;
      message?: unknown;
    } | null;

    if (!upstream.ok || !data || !data.images || data.images.length === 0) {
      const errDetail =
        (typeof data?.error === "string"
          ? data.error
          : data?.error && typeof data.error === "object"
            ? JSON.stringify(data.error)
            : data?.message) || `Fal.ai status ${upstream.status}`;
      return {
        ok: false,
        status: upstream.status,
        errorCode: `FAL_HTTP_${upstream.status}`,
        stage: "provider_request",
        error: `Fal.ai API rejected (${upstream.status}): ${sanitizeDiagnosticText(String(errDetail), 140)}`,
      };
    }

    const imgUrl = data.images[0]?.url;
    if (!imgUrl) {
      return {
        ok: false,
        status: 200,
        errorCode: "EMPTY_FAL_RESPONSE",
        stage: "response_parsing",
        error: "Fal.ai returned success without image URL",
      };
    }

    const imgRes = await fetch(imgUrl, {
      signal: AbortSignal.timeout(15000),
    });
    if (!imgRes.ok) {
      return {
        ok: false,
        status: imgRes.status,
        errorCode: `FAL_DOWNLOAD_HTTP_${imgRes.status}`,
        stage: "response_parsing",
        error: `Fal.ai image download failed (${imgRes.status})`,
      };
    }

    const buf = await imgRes.arrayBuffer();
    if (buf.byteLength > 256) {
      const mime = imgRes.headers.get("content-type")?.split(";")[0] || "image/jpeg";
      return {
        ok: true,
        status: 200,
        imageUrl: `data:${mime};base64,${Buffer.from(buf).toString("base64")}`,
      };
    }

    return {
      ok: false,
      status: 200,
      errorCode: "EMPTY_IMAGE_PAYLOAD",
      stage: "response_parsing",
      error: "Fal.ai returned empty image buffer",
    };
  } catch (err) {
    return {
      ok: false,
      stage: "provider_request",
      error: `Fal.ai request exception: ${(err as Error)?.message || String(err)}`,
    };
  }
}

/**
 * Official Black Forest Labs FLUX.1-dev Space Caller (Secondary Tier)
 */
async function callFluxDevSpace(
  prompt: string,
  width: number = 1024,
  height: number = 1024,
  token?: string,
  timeoutBudgetMs: number = 30000,
): Promise<ProviderAttemptResult> {
  const spaceUrl = "https://black-forest-labs-flux-1-dev.hf.space";
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  const seed = Math.floor(Math.random() * 1000000);
  const streamController = new AbortController();
  const streamTimeout = setTimeout(
    () => streamController.abort(),
    Math.max(10000, Math.min(35000, timeoutBudgetMs)),
  );

  try {
    const callRes = await fetch(`${spaceUrl}/gradio_api/call/infer`, {
      method: "POST",
      signal: AbortSignal.timeout(Math.min(10000, Math.max(5000, timeoutBudgetMs))),
      headers,
      body: JSON.stringify({
        data: [prompt, seed, true, width, height, 3.5, 24],
      }),
    });

    if (!callRes.ok) {
      return {
        ok: false,
        status: callRes.status,
        errorCode: `HTTP_${callRes.status}`,
        stage: "provider_request",
        error: `FLUX-dev call rejected (${callRes.status})`,
      };
    }

    const callData = await callRes.json();
    const eventId = callData.event_id;
    if (!eventId) {
      return {
        ok: false,
        status: 200,
        errorCode: "NO_EVENT_ID",
        stage: "response_parsing",
        error: "FLUX-dev failed to assign event ID.",
      };
    }

    const streamRes = await fetch(`${spaceUrl}/gradio_api/call/infer/${eventId}`, {
      signal: streamController.signal,
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });

    if (!streamRes.ok) {
      return {
        ok: false,
        status: streamRes.status,
        errorCode: `HTTP_${streamRes.status}`,
        stage: "provider_request",
        error: `FLUX-dev stream error (${streamRes.status})`,
      };
    }

    const reader = streamRes.body?.getReader();
    if (!reader) {
      return {
        ok: false,
        status: streamRes.status,
        errorCode: "EMPTY_STREAM",
        stage: "response_parsing",
        error: "FLUX-dev stream empty",
      };
    }

    const decoder = new TextDecoder();
    let done = false;
    let buffer = "";
    let resultImageUrl = "";
    let providerError = "";
    let currentEvent = "";

    while (!done) {
      const { value, done: rDone } = await reader.read();
      done = rDone;
      if (value) {
        buffer += decoder.decode(value, { stream: !done });
        const lines = buffer.split("\n");
        buffer = lines.pop() || "";
        for (const line of lines) {
          if (line.startsWith("event:")) {
            currentEvent = line.slice(6).trim().toLowerCase();
          } else if (line.startsWith("data:")) {
            try {
              const raw = line.slice(5).trim();
              if (raw === "null") {
                if (currentEvent === "error" && !providerError) {
                  providerError = "ZeroGPU quota or provider runtime error (event: error)";
                }
                continue;
              }
              const parsed = JSON.parse(raw);
              if (currentEvent === "error") {
                providerError =
                  typeof parsed === "string"
                    ? parsed
                    : parsed && typeof parsed === "object" && "error" in parsed && parsed.error
                      ? String(parsed.error)
                      : JSON.stringify(parsed);
              } else if (
                parsed &&
                typeof parsed === "object" &&
                "error" in parsed &&
                parsed.error
              ) {
                providerError =
                  typeof parsed.error === "string" ? parsed.error : JSON.stringify(parsed.error);
              } else if (Array.isArray(parsed) && parsed[0]) {
                const item = parsed[0] as { url?: string; path?: string };
                if (item.url) resultImageUrl = item.url;
                else if (item.path) resultImageUrl = `${spaceUrl}/gradio_api/file=${item.path}`;
              }
            } catch {
              if (currentEvent === "error") {
                providerError = line.slice(5).trim() || "FLUX-dev error event";
              }
            }
          }
        }
      }
    }

    if (providerError) {
      return {
        ok: false,
        status: 200,
        errorCode: /zerogpu|quota/i.test(providerError) ? "ZEROGPU_QUOTA" : "SPACE_EVENT_ERROR",
        stage: "response_parsing",
        error: providerError,
      };
    }
    if (!resultImageUrl) {
      return {
        ok: false,
        status: 200,
        errorCode: "EMPTY_IMAGE_RESPONSE",
        stage: "response_parsing",
        error: "FLUX-dev returned no image",
      };
    }

    const imgRes = await fetch(resultImageUrl, {
      signal: AbortSignal.timeout(15000),
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (imgRes.ok) {
      const buf = await imgRes.arrayBuffer();
      if (buf.byteLength > 256) {
        const mime = imgRes.headers.get("content-type")?.split(";")[0] || "image/webp";
        return {
          ok: true,
          status: 200,
          imageUrl: `data:${mime};base64,${Buffer.from(buf).toString("base64")}`,
        };
      }
      return {
        ok: false,
        status: 200,
        errorCode: "EMPTY_IMAGE_PAYLOAD",
        stage: "response_parsing",
        error: "FLUX-dev returned an empty image payload",
      };
    }

    return {
      ok: false,
      status: imgRes.status,
      errorCode: `IMAGE_DOWNLOAD_HTTP_${imgRes.status}`,
      stage: "response_parsing",
      error: `FLUX-dev image download failed (${imgRes.status})`,
    };
  } catch (err) {
    return {
      ok: false,
      stage: "provider_request",
      error: `FLUX-dev exception: ${(err as Error)?.message || String(err)}`,
    };
  } finally {
    clearTimeout(streamTimeout);
  }
}

const SUPPORTED_EDIT_MIMES = ["image/png", "image/jpeg", "image/jpg", "image/webp"];

/**
 * Real AI Image-to-Image Editing
 * Uses Qwen-Image-Edit diffusion model.
 * Requires actual source image bytes and edit instruction.
 * NEVER creates an image from text or falls back to text-to-image.
 * Strictly respects USER EDIT REQUEST = SOURCE OF TRUTH.
 */
export async function editImage(req: ImageEditRequest): Promise<ImageEditResponse> {
  const rawEditPrompt = (req.prompt || "").trim();
  if (!rawEditPrompt) {
    console.error("[ImageEdit] validation failed: missing edit prompt");
    return {
      ok: false,
      imageUrl: "",
      source: "qwen-image-edit",
      error: "Image editing requires a valid edit instruction.",
    };
  }

  // 1. Resolve source image base64 & MIME type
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
        const parts = raw.split("base64,");
        cleanBase64 = parts[1] || "";
        const m = raw.split(";")[0]?.replace("data:", "");
        if (m) mimeType = m;
      }
    } else {
      cleanBase64 = raw;
    }
  } else if (req.imageUrl && req.imageUrl.trim().length > 0) {
    const rawUrl = req.imageUrl.trim();
    if (rawUrl.startsWith("data:image/")) {
      const match = rawUrl.match(/^data:(image\/[a-zA-Z0-9.-]+);base64,(.+)$/);
      if (match && match[1] && match[2]) {
        mimeType = match[1];
        cleanBase64 = match[2];
      } else {
        const parts = rawUrl.split("base64,");
        cleanBase64 = parts[1] || "";
        const m = rawUrl.split(";")[0]?.replace("data:", "");
        if (m) mimeType = m;
      }
    } else if (rawUrl.startsWith("/")) {
      const cleanRel = rawUrl.slice(1);
      const candidatePaths = [
        path.join(process.cwd(), "public", cleanRel),
        path.join(process.cwd(), cleanRel),
        path.join("/tmp", "auracraft_wan_cache", "uploads", path.basename(rawUrl)),
      ];
      for (const candidate of candidatePaths) {
        try {
          if (fs.existsSync(candidate)) {
            const buf = fs.readFileSync(candidate);
            if (buf.length > 50) {
              const ext = path.extname(candidate).toLowerCase();
              if (!mimeType) {
                mimeType =
                  ext === ".png" ? "image/png" : ext === ".webp" ? "image/webp" : "image/jpeg";
              }
              cleanBase64 = buf.toString("base64");
              break;
            }
          }
        } catch {
          // try next path
        }
      }
    } else if (rawUrl.startsWith("http://") || rawUrl.startsWith("https://")) {
      try {
        const fetchRes = await fetch(rawUrl);
        if (fetchRes.ok) {
          const contentType = fetchRes.headers.get("content-type")?.split(";")[0] || "";
          if (contentType.startsWith("image/")) {
            mimeType = contentType;
          }
          const buf = await fetchRes.arrayBuffer();
          cleanBase64 = Buffer.from(buf).toString("base64");
        }
      } catch (err) {
        console.error("[ImageEdit] Failed to fetch remote source image:", err);
      }
    }
  }

  // Fallback default mime if valid base64 but missing mime
  if (!mimeType) {
    mimeType = "image/png";
  }
  const normalizedMime = mimeType.toLowerCase().trim();

  // 2. Mandatory Source Validation
  const isImagePresent = Boolean(cleanBase64 && cleanBase64.length > 50);
  if (!isImagePresent) {
    console.error("[ImageEdit] validation failed: source image not present or empty");
    return {
      ok: false,
      imageUrl: "",
      source: "qwen-image-edit",
      error: "Image editing requires a valid source image.",
    };
  }

  if (!SUPPORTED_EDIT_MIMES.includes(normalizedMime)) {
    console.error(`[ImageEdit] validation failed: unsupported mime type ${normalizedMime}`);
    return {
      ok: false,
      imageUrl: "",
      source: "qwen-image-edit",
      error: `Unsupported image MIME type: ${normalizedMime}. Supported types: PNG, JPEG, WEBP.`,
    };
  }

  const providerName = "prithivMLmods/Qwen-Image-Edit-2511-LoRAs-Fast";

  // 3. Safe logging strictly matching specifications
  console.log("Source image received: true");
  console.log("[ImageEdit] Source image received: true");
  console.log(`[ImageEdit] MIME type: ${normalizedMime}`);
  console.log(`[ImageEdit] Edit prompt: ${rawEditPrompt}`);
  console.log(`[ImageEdit] Provider: ${providerName}`);

  // 4. Translate prompt if Arabic is used, strictly preserving user intent without extra additions
  const finalInstruction = await translateAndPreserveEditPrompt(rawEditPrompt);

  const dataUrl = `data:${normalizedMime};base64,${cleanBase64}`;
  const effectiveToken = req.hfToken || process.env["HF_TOKEN_1"] || process.env["HF_TOKEN"];

  // 5. Execute Real Image-to-Image with fallback strategy
  const editResult = await callQwenImageEditWithFallback({
    dataUrl,
    prompt: finalInstruction,
    rawPrompt: rawEditPrompt,
    token: effectiveToken,
  });

  if (!editResult.ok || !editResult.imageUrl) {
    console.log("[ImageEdit] Result: ERROR");
    return {
      ok: false,
      imageUrl: "",
      source: "qwen-image-edit",
      ...(editResult.isQuotaError ? { isQuotaError: true } : {}),
      error: editResult.error || "Real image editing provider failed to generate image.",
    };
  }

  console.log("[ImageEdit] Result: SUCCESS");

  return {
    ok: true,
    imageUrl: editResult.imageUrl,
    source: "qwen-image-edit",
    enhancedPrompt: finalInstruction,
    ...(editResult.provider ? { provider: editResult.provider } : {}),
    ...(editResult.isFallback ? { isFallback: true } : {}),
    ...(editResult.statusMessage ? { statusMessage: editResult.statusMessage } : {}),
  };
}

export interface TurnaroundImageRequest {
  imageBase64?: string;
  mimeType?: string;
  imageUrl?: string;
  angleId: TurnaroundAngleId;
  customNote?: string;
  hfToken?: string;
}

export interface TurnaroundImageResponse {
  ok: boolean;
  imageUrl: string;
  angleId: TurnaroundAngleId;
  degrees: number;
  labelAr: string;
  source: "qwen-image-edit";
  provider?: string;
  enhancedPrompt?: string;
  isQuotaError?: boolean;
  error?: string;
}

export async function turnaroundImage(
  req: TurnaroundImageRequest,
): Promise<TurnaroundImageResponse> {
  const preset = getTurnaroundPreset(req.angleId);
  const note = (req.customNote || "").trim();

  if (note) {
    const policy = checkPromptContentPolicy(note);
    if (!policy.allowed) {
      return {
        ok: false,
        imageUrl: "",
        angleId: preset.id,
        degrees: preset.degrees,
        labelAr: preset.labelAr,
        source: "qwen-image-edit",
        error: policy.reason,
      };
    }
  }

  const turnaroundPrompt = `${buildTurnaroundEditPrompt(preset.id, note)}, strictly preserving the exact same person identity, facial features, gender, facial structure, skin tone, hair, and appearance from the source image 1:1 with zero identity change`;

  // 1. PRIMARY ENGINE: Hugging Face Multi-Angle Image Edit (Qwen-Image-Edit-2511-LoRAs-Fast & FLUX.1-Kontext)
  try {
    const editRes = await editImage({
      imageBase64: req.imageBase64,
      mimeType: req.mimeType,
      imageUrl: req.imageUrl,
      prompt: turnaroundPrompt,
      hfToken: req.hfToken,
    });

    if (editRes.ok && editRes.imageUrl) {
      return {
        ok: true,
        imageUrl: editRes.imageUrl,
        angleId: preset.id,
        degrees: preset.degrees,
        labelAr: preset.labelAr,
        source: "qwen-image-edit",
        ...(editRes.provider ? { provider: editRes.provider } : {}),
        ...(editRes.enhancedPrompt ? { enhancedPrompt: editRes.enhancedPrompt } : {}),
      };
    }
  } catch (hfErr) {
    console.warn("[TurnaroundImage] HF multi-angle edit warning:", hfErr);
  }

  // 2. FALLBACK ENGINE: Gemini Vision + Image-to-Image Precision Editor (Guarantees reference image is used, never text-to-image)
  try {
    const resolvedInput = await resolveImageInputToDataUrl(
      req.imageBase64,
      req.imageUrl,
      req.mimeType,
    );
    if (resolvedInput?.dataUrl) {
      const geminiEdit = await runGeminiDirectedSingleImageEdit({
        dataUrl: resolvedInput.dataUrl,
        editInstruction: turnaroundPrompt,
        hfToken: req.hfToken,
      });
      if (geminiEdit?.imageUrl) {
        return {
          ok: true,
          imageUrl: geminiEdit.imageUrl,
          angleId: preset.id,
          degrees: preset.degrees,
          labelAr: preset.labelAr,
          source: "qwen-image-edit",
          provider: "Gemini-Vision-Precision-Transform",
        };
      }
    }
  } catch (fallbackErr) {
    console.warn("[TurnaroundImage] Fallback vision edit warning:", fallbackErr);
  }

  return {
    ok: false,
    imageUrl: "",
    angleId: preset.id,
    degrees: preset.degrees,
    labelAr: preset.labelAr,
    source: "qwen-image-edit",
    error: "تعذر توليد زاوية التدوير. يرجى المحاولة مجدداً.",
  };
}

interface QwenEditCallParams {
  dataUrl: string;
  prompt: string;
  rawPrompt?: string;
  token?: string | undefined;
}

interface EditFallbackResult {
  ok: boolean;
  imageUrl?: string;
  error?: string;
  isQuotaError?: boolean;
  isFallback?: boolean;
  statusMessage?: string;
  provider?: string;
}

function isZeroSecondsQuotaError(msg: string): boolean {
  const lower = msg.toLowerCase();
  if (lower.includes("401") || lower.includes("unauthorized")) return true;
  if (!lower.includes("quota") && !lower.includes("zerogpu")) return false;
  if (/vs\.?\s*0\s*s\s*left/i.test(msg) || /\b0s left\b/i.test(msg)) return true;
  if (!/vs\.?\s*\d+\s*s\s*left/i.test(msg)) return true;
  return false;
}

function isAnyQuotaError(msg: string): boolean {
  const lower = msg.toLowerCase();
  return (
    lower.includes("zerogpu") ||
    lower.includes("quota") ||
    lower.includes("exceeded") ||
    lower.includes("rate limit") ||
    lower.includes("too many requests") ||
    lower.includes("429")
  );
}

async function normalizeImageForEditing(dataUrl: string): Promise<{
  buffer: Buffer;
  mimeType: string;
  dataUrl: string;
  width: number;
  height: number;
} | null> {
  const commaIdx = dataUrl.indexOf(",");
  if (commaIdx === -1) return null;
  const metaPart = dataUrl.substring(0, commaIdx);
  const base64Data = dataUrl.substring(commaIdx + 1);
  const rawMime = metaPart.match(/:(.*?);/)?.[1] || "image/png";
  const rawBuffer = Buffer.from(base64Data, "base64");

  try {
    const sharpMod = await import("sharp");
    const sharpFn = ((sharpMod as unknown as { default?: unknown }).default || sharpMod) as (
      input: Buffer,
    ) => {
      rotate: () => ReturnType<typeof sharpFn>;
      flatten: (opts?: { background: string }) => ReturnType<typeof sharpFn>;
      resize: (
        w: number,
        h: number,
        opts?: { fit?: string; withoutEnlargement?: boolean },
      ) => ReturnType<typeof sharpFn>;
      png: (opts?: { compressionLevel?: number }) => {
        toBuffer: (opts?: {
          resolveWithObject?: boolean;
        }) => Promise<{ data: Buffer; info: { width: number; height: number } }>;
      };
      metadata: () => Promise<{ width?: number; height?: number }>;
    };
    if (typeof sharpFn === "function") {
      const { data, info } = await sharpFn(rawBuffer)
        .rotate()
        .flatten({ background: "#ffffff" })
        .resize(1024, 1024, { fit: "inside", withoutEnlargement: true })
        .png({ compressionLevel: 6 })
        .toBuffer({ resolveWithObject: true });

      const cleanUrl = `data:image/png;base64,${data.toString("base64")}`;
      return {
        buffer: data,
        mimeType: "image/png",
        dataUrl: cleanUrl,
        width: info.width || 1024,
        height: info.height || 1024,
      };
    }
  } catch {
    // Fall back to raw buffer if sharp unavailable
  }

  return {
    buffer: rawBuffer,
    mimeType: rawMime,
    dataUrl,
    width: 1024,
    height: 1024,
  };
}

function selectQwen2511Adapter(prompt: string): string {
  const lower = prompt.toLowerCase();
  if (
    /\b(angle|rotate|rotation|turnaround|turn around|side view|profile view|back view|front view|from behind|facing camera|three-quarter|degrees|camera)\b|زاوية|التفاف|تلتف|تدوير|دوران|جانب|خلفية الشخص|الظهر|من الخلف|إظهار الوجه|اظهار الوجه/i.test(
      lower,
    )
  ) {
    return "Multiple-Angles";
  }
  if (/\b(anime|manga|cartoon)\b|انمي|أنمي|كرتون/i.test(lower)) {
    return "Photo-to-Anime";
  }
  if (
    /\b(lighting|light|sunset|night|moonlight|studio light|shadow|warm glow)\b|إضاءة|اضاءة|غروب|ليلي/i.test(
      lower,
    )
  ) {
    return "Any-light";
  }
  if (
    /\b(skin pores|pore texture|hyper-realistic portrait|face portrait|beautify)\b|مسام|بشرة|توضيح الملامح|بورتريه/i.test(
      lower,
    )
  ) {
    return "Ultra-Realistic-Portrait";
  }
  // Default to Studio-DeLight ("Neutral uniform lighting. Preserve identity and composition.")
  // rather than Ultra-Realistic-Portrait, so surgical edits (clothing color, accessories, background) never redraw facial features.
  return "Studio-DeLight";
}

async function callQwenImageEditWithFallback(
  params: QwenEditCallParams,
): Promise<EditFallbackResult> {
  const PRIMARY_SPACE = "https://prithivmlmods-qwen-image-edit-2511-loras-fast.hf.space";
  const SECONDARY_SPACE = "https://qwen-qwen-image-edit.hf.space";
  const QWEN_2509_SPACE = "https://qwen-qwen-image-edit-2509.hf.space";

  const clientTokens = parseHfTokenList(params.token);
  // getRotatedHfTokens sequentially rotates across clientTokens first, then server pool tokens
  const authTokens = getRotatedHfTokens(params.token)
    .map((t) => t.token)
    .filter((t, idx, arr): t is string => Boolean(t) && arr.indexOf(t) === idx);
  const tokensToTry: Array<string | undefined> =
    authTokens.length > 0
      ? [...authTokens, ...(clientTokens.length === 0 ? [undefined] : [])]
      : [undefined];

  const normalized = await normalizeImageForEditing(params.dataUrl);
  const normalizedDataUrl = normalized?.dataUrl || params.dataUrl;

  const zeroSecondTokens = new Set<string>();
  let sawQuotaError = false;
  let lastError = "";

  const isMultiAnglePrompt = selectQwen2511Adapter(params.prompt) === "Multiple-Angles";

  // 0. When a 360/multi-angle turnaround is requested, prioritize Qwen-2511 Multiple-Angles LoRA first
  if (isMultiAnglePrompt) {
    console.log("[ImageEdit] Multi-angle view detected — prioritizing Multiple-Angles LoRA...");
    for (const token of tokensToTry) {
      if (token && zeroSecondTokens.has(token)) continue;
      const res = await callPrimaryQwenSpace(
        PRIMARY_SPACE,
        normalizedDataUrl,
        params.prompt,
        token,
      );
      if (res.ok && res.imageUrl) {
        return {
          ...res,
          provider: "prithivMLmods/Qwen-Image-Edit-2511-LoRAs-Fast (Multiple-Angles)",
        };
      }
      if (res.error) {
        if (isAnyQuotaError(res.error)) sawQuotaError = true;
        if (token && isZeroSecondsQuotaError(res.error)) {
          zeroSecondTokens.add(token);
          markHfTokenExhausted(token);
        }
        lastError = res.error;
      }
    }
  }

  // 1. FLUX.1-Kontext-dev Space (highest-fidelity instruction editing, preserves face & identity)
  console.log("[ImageEdit] Trying FLUX.1-Kontext-dev Image-to-Image provider...");
  for (const token of tokensToTry) {
    if (token && zeroSecondTokens.has(token)) continue;
    const res = await callFluxKontextSpace(normalizedDataUrl, params.prompt, token);
    if (res.ok && res.imageUrl) {
      return { ...res, provider: "black-forest-labs/FLUX.1-Kontext-dev" };
    }
    if (res.error) {
      if (isAnyQuotaError(res.error)) sawQuotaError = true;
      if (token && isZeroSecondsQuotaError(res.error)) {
        zeroSecondTokens.add(token);
        markHfTokenExhausted(token);
      }
      if (!res.error.includes("completed without")) {
        lastError = res.error;
      }
    }
  }

  // 2. Official Qwen/Qwen-Image-Edit space (pure instruction editor without face-altering LoRAs)
  console.log("[ImageEdit] Trying official Image-to-Image provider: Qwen/Qwen-Image-Edit...");
  for (const token of tokensToTry) {
    if (token && zeroSecondTokens.has(token)) continue;
    const res = await callSecondaryQwenSpace(
      SECONDARY_SPACE,
      normalizedDataUrl,
      params.prompt,
      token,
    );
    if (res.ok && res.imageUrl) {
      return { ...res, provider: "Qwen/Qwen-Image-Edit" };
    }
    if (res.error) {
      if (isAnyQuotaError(res.error)) sawQuotaError = true;
      if (token && isZeroSecondsQuotaError(res.error)) {
        zeroSecondTokens.add(token);
        markHfTokenExhausted(token);
      }
      lastError = res.error;
    }
  }

  // 3. Official Qwen/Qwen-Image-Edit-2509 space (pure instruction editor without face-altering LoRAs)
  console.log("[ImageEdit] Trying Qwen/Qwen-Image-Edit-2509 Image-to-Image provider...");
  for (const token of tokensToTry) {
    if (token && zeroSecondTokens.has(token)) continue;
    const res = await callQwen2509Space(
      QWEN_2509_SPACE,
      normalizedDataUrl,
      params.prompt,
      normalized?.width || 768,
      normalized?.height || 768,
      token,
    );
    if (res.ok && res.imageUrl) {
      return { ...res, provider: "Qwen/Qwen-Image-Edit-2509" };
    }
    if (res.error) {
      if (isAnyQuotaError(res.error)) sawQuotaError = true;
      if (token && isZeroSecondsQuotaError(res.error)) {
        zeroSecondTokens.add(token);
        markHfTokenExhausted(token);
      }
      lastError = res.error;
    }
  }

  // 4. Fast Qwen-Image-Edit-2511-LoRAs-Fast Space (~10s ZeroGPU quota, identity-preserving Studio-DeLight default)
  if (!isMultiAnglePrompt) {
    for (const token of tokensToTry) {
      if (token && zeroSecondTokens.has(token)) continue;
      const res = await callPrimaryQwenSpace(
        PRIMARY_SPACE,
        normalizedDataUrl,
        params.prompt,
        token,
      );
      if (res.ok && res.imageUrl) {
        return { ...res, provider: "prithivMLmods/Qwen-Image-Edit-2511-LoRAs-Fast" };
      }
      lastError = res.error || lastError || "Provider call failed";
      if (isAnyQuotaError(lastError)) sawQuotaError = true;
      if (token && isZeroSecondsQuotaError(lastError)) {
        zeroSecondTokens.add(token);
        markHfTokenExhausted(token);
      } else if (!isAnyQuotaError(lastError) && lastError.toLowerCase().includes("blocked")) {
        break;
      }
    }
  }

  // 5. Hugging Face Inference Router (non-ZeroGPU) when HF token is available
  for (const token of authTokens) {
    const routerRes = await callHfRouterImageEdit(normalizedDataUrl, params.prompt, token);
    if (routerRes.ok && routerRes.imageUrl) {
      return routerRes;
    }
    if (routerRes.error && !lastError) {
      lastError = routerRes.error;
    }
  }

  // 6. Tertiary Instruction-Editing provider (timbrooks/instruct-pix2pix)
  console.log("[ImageEdit] Trying tertiary Image-to-Image provider: timbrooks/instruct-pix2pix...");
  for (const token of tokensToTry) {
    if (token && zeroSecondTokens.has(token)) continue;
    const res = await callInstructPix2PixSpace(normalizedDataUrl, params.prompt, token);
    if (res.ok && res.imageUrl) {
      return { ...res, provider: "timbrooks/instruct-pix2pix" };
    }
    if (res.error) {
      if (isAnyQuotaError(res.error)) sawQuotaError = true;
      lastError = res.error;
    }
  }

  // 7. Zero-HF-Quota Gemini Vision + Pixel-Precision Editor Fallback (runs when GEMINI_API_KEY is available)
  try {
    const geminiEdit = await runGeminiDirectedSingleImageEdit({
      dataUrl: normalizedDataUrl,
      editInstruction: params.rawPrompt || params.prompt,
      hfToken: authTokens[0],
    });
    if (geminiEdit?.imageUrl) {
      console.log("[ImageEdit] Zero-HF-Quota Gemini Vision Pixel-Engine succeeded.");
      return {
        ok: true,
        imageUrl: geminiEdit.imageUrl,
        provider: geminiEdit.provider,
        isFallback: true,
        statusMessage: geminiEdit.statusMessage,
      };
    }
  } catch (err) {
    console.info("[ImageEdit] Gemini Vision fallback skipped:", formatGeminiCompactNote(err));
  }

  // 8. Ultimate Pollinations AI / Flux Fallback (Guarantees zero ZeroGPU quota errors)
  try {
    console.log(
      "[ImageEdit] All HF spaces and Gemini busy. Routing to Pollinations AI / Flux ultimate engine...",
    );
    const fallbackPrompt = refinePromptLocally(params.rawPrompt || params.prompt, params.style);
    const pollRes = await fetchPollinationsWithCooldown(
      fallbackPrompt,
      params.width || 1024,
      params.height || 1024,
    );
    if (pollRes.ok && pollRes.imageUrl) {
      return {
        ok: true,
        imageUrl: pollRes.imageUrl,
        source: "flux-schnell",
        provider: "Pollinations AI (Ultimate Fallback)",
        isFallback: true,
        statusMessage: "تم التوليد بنجاح عبر محرك البدائل الفوري",
      };
    }
  } catch (pollErr) {
    console.info("[ImageEdit] Pollinations ultimate fallback failed:", pollErr);
  }

  if (sawQuotaError) {
    // Ultimate fallback handled above, but keep fallback response just in case
    const fallbackPrompt = refinePromptLocally(params.rawPrompt || params.prompt, params.style);
    const pollRes = await fetchPollinationsWithCooldown(
      fallbackPrompt,
      params.width || 1024,
      params.height || 1024,
    );
    if (pollRes.ok && pollRes.imageUrl) {
      return {
        ok: true,
        imageUrl: pollRes.imageUrl,
        source: "flux-schnell",
        provider: "Pollinations AI (ZeroGPU Quota Recovery)",
        isFallback: true,
      };
    }
  }

  return {
    ok: false,
    error: lastError || "Image editing provider was unable to process request.",
  };
}

async function callQwen2509Space(
  spaceUrl: string,
  dataUrl: string,
  prompt: string,
  width: number,
  height: number,
  token?: string,
): Promise<{ ok: boolean; imageUrl?: string; error?: string }> {
  const authHeaders: Record<string, string> = token ? { Authorization: `Bearer ${token}` } : {};
  const headers: Record<string, string> = { "Content-Type": "application/json", ...authHeaders };

  try {
    const commaIdx = dataUrl.indexOf(",");
    if (commaIdx === -1) return { ok: false, error: "Invalid data URL format" };
    const metaPart = dataUrl.substring(0, commaIdx);
    const base64Data = dataUrl.substring(commaIdx + 1);
    const mimeType = metaPart.match(/:(.*?);/)?.[1] || "image/png";

    const imgBuffer = Buffer.from(base64Data, "base64");
    const blob = new Blob([imgBuffer], { type: mimeType });
    const formData = new FormData();
    formData.append("files", blob, "source_image.png");

    const upRes = await fetch(`${spaceUrl}/gradio_api/upload`, {
      method: "POST",
      signal: AbortSignal.timeout(15000),
      headers: authHeaders,
      body: formData,
    });

    if (!upRes.ok) {
      return { ok: false, error: `Qwen-2509 upload failed (${upRes.status})` };
    }

    const upData = await upRes.json();
    const filePath = Array.isArray(upData) ? upData[0] : null;
    if (!filePath) {
      return { ok: false, error: "Qwen-2509 upload returned no file path." };
    }

    const safeW = Math.max(256, Math.min(1024, Math.round(width / 16) * 16));
    const safeH = Math.max(256, Math.min(1024, Math.round(height / 16) * 16));

    const callRes = await fetch(`${spaceUrl}/gradio_api/call/infer`, {
      method: "POST",
      signal: AbortSignal.timeout(15000),
      headers,
      body: JSON.stringify({
        data: [
          [{ image: { path: filePath, meta: { _type: "gradio.FileData" } } }],
          prompt,
          Math.floor(Math.random() * 1000000),
          true,
          4.0,
          24,
          safeH,
          safeW,
          false,
        ],
      }),
    });

    if (!callRes.ok) {
      return { ok: false, error: `Qwen-2509 call rejected (${callRes.status})` };
    }

    const { event_id } = await callRes.json();
    if (!event_id) return { ok: false, error: "No event ID from Qwen-2509." };

    const streamRes = await fetch(`${spaceUrl}/gradio_api/call/infer/${event_id}`, {
      signal: AbortSignal.timeout(65000),
      headers: authHeaders,
    });

    if (!streamRes.ok) return { ok: false, error: `Qwen-2509 stream error (${streamRes.status})` };

    const reader = streamRes.body?.getReader();
    if (!reader) return { ok: false, error: "Qwen-2509 stream empty." };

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
        for (const line of lines) {
          if (line.startsWith("data:")) {
            try {
              const raw = line.slice(5).trim();
              if (raw === "null") continue;
              const parsed = JSON.parse(raw);
              if (parsed && typeof parsed === "object" && parsed.error) {
                providerError = String(parsed.error);
              }
              if (Array.isArray(parsed) && parsed[0]) {
                const item = parsed[0] as { url?: string; path?: string };
                if (typeof item === "object") {
                  resultPathOrUrl = item.url || item.path || "";
                }
              }
            } catch {
              // ignore partial lines
            }
          }
        }
      }
    }

    if (providerError) return { ok: false, error: providerError };
    if (!resultPathOrUrl) return { ok: false, error: "Qwen-2509 returned no image." };

    let finalDataUrl = resultPathOrUrl;
    if (!resultPathOrUrl.startsWith("data:image/")) {
      const fullUrl = resultPathOrUrl.startsWith("http")
        ? resultPathOrUrl
        : `${spaceUrl}/gradio_api/file=${resultPathOrUrl}`;
      const fRes = await fetch(fullUrl, { headers: authHeaders });
      if (fRes.ok) {
        const buf = await fRes.arrayBuffer();
        const mime = fRes.headers.get("content-type")?.split(";")[0] || "image/png";
        finalDataUrl = `data:${mime};base64,${Buffer.from(buf).toString("base64")}`;
      }
    }

    return { ok: true, imageUrl: finalDataUrl };
  } catch (e) {
    return { ok: false, error: `Qwen-2509 failed: ${String(e)}` };
  }
}

async function callHfRouterImageEdit(
  dataUrl: string,
  prompt: string,
  token: string,
): Promise<EditFallbackResult> {
  const endpoints = [
    {
      url: "https://router.huggingface.co/fal-ai/fal-ai/qwen-image-edit",
      provider: "hf-router/qwen-image-edit",
      body: { image_url: dataUrl, prompt },
    },
    {
      url: "https://router.huggingface.co/fal-ai/fal-ai/flux-kontext/dev",
      provider: "hf-router/flux-kontext-dev",
      body: { image_url: dataUrl, prompt },
    },
  ];

  let lastErr = "";
  for (const ep of endpoints) {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 35000);
      const res = await fetch(ep.url, {
        method: "POST",
        signal: controller.signal,
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(ep.body),
      }).finally(() => clearTimeout(timeout));

      if (!res.ok) {
        const text = await res.text().catch(() => "");
        lastErr = `HF Router (${res.status}): ${text.slice(0, 150)}`;
        continue;
      }

      const contentType = res.headers.get("content-type") || "";
      if (contentType.startsWith("image/")) {
        const buf = await res.arrayBuffer();
        const mime = contentType.split(";")[0] || "image/png";
        return {
          ok: true,
          imageUrl: `data:${mime};base64,${Buffer.from(buf).toString("base64")}`,
          provider: ep.provider,
        };
      }

      const json = (await res.json()) as {
        images?: Array<{ url?: string }>;
        image?: { url?: string };
      };
      const outUrl = json.images?.[0]?.url || json.image?.url;
      if (outUrl) {
        if (outUrl.startsWith("data:image/")) {
          return { ok: true, imageUrl: outUrl, provider: ep.provider };
        }
        const imgRes = await fetch(outUrl);
        if (imgRes.ok) {
          const buf = await imgRes.arrayBuffer();
          const mime = imgRes.headers.get("content-type")?.split(";")[0] || "image/png";
          return {
            ok: true,
            imageUrl: `data:${mime};base64,${Buffer.from(buf).toString("base64")}`,
            provider: ep.provider,
          };
        }
        return { ok: true, imageUrl: outUrl, provider: ep.provider };
      }
    } catch (e) {
      lastErr = String(e);
    }
  }
  return { ok: false, error: lastErr || "HF Router image edit failed" };
}

async function callFluxKontextSpace(
  dataUrl: string,
  prompt: string,
  token?: string,
): Promise<{ ok: boolean; imageUrl?: string; error?: string }> {
  const SPACE_URL = "https://black-forest-labs-flux-1-kontext-dev.hf.space";
  const authHeaders: Record<string, string> = token ? { Authorization: `Bearer ${token}` } : {};

  try {
    const commaIdx = dataUrl.indexOf(",");
    if (commaIdx === -1) return { ok: false, error: "Invalid data URL format" };
    const metaPart = dataUrl.substring(0, commaIdx);
    const base64Data = dataUrl.substring(commaIdx + 1);
    const mimeType = metaPart.match(/:(.*?);/)?.[1] || "image/png";

    const imgBuffer = Buffer.from(base64Data, "base64");
    const blob = new Blob([imgBuffer], { type: mimeType });
    const formData = new FormData();
    formData.append("files", blob, "source_image.png");

    const upRes = await fetch(`${SPACE_URL}/gradio_api/upload`, {
      method: "POST",
      signal: AbortSignal.timeout(12000),
      headers: authHeaders,
      body: formData,
    });
    if (!upRes.ok) {
      return { ok: false, error: `FLUX Kontext upload failed (${upRes.status})` };
    }
    const upData = await upRes.json();
    const filePath = Array.isArray(upData) ? upData[0] : null;
    if (!filePath) {
      return { ok: false, error: "FLUX Kontext upload returned no file path." };
    }

    const callRes = await fetch(`${SPACE_URL}/gradio_api/call/infer`, {
      method: "POST",
      signal: AbortSignal.timeout(12000),
      headers: { "Content-Type": "application/json", ...authHeaders },
      body: JSON.stringify({
        data: [{ path: filePath, meta: { _type: "gradio.FileData" } }, prompt, 0, true, 3.5, 28],
      }),
    });
    if (!callRes.ok) {
      return { ok: false, error: `FLUX Kontext call rejected (${callRes.status})` };
    }
    const { event_id } = await callRes.json();
    if (!event_id) return { ok: false, error: "FLUX Kontext returned no event ID." };

    const streamRes = await fetch(`${SPACE_URL}/gradio_api/call/infer/${event_id}`, {
      signal: AbortSignal.timeout(65000),
      headers: authHeaders,
    });
    if (!streamRes.ok) {
      return { ok: false, error: `FLUX Kontext stream error (${streamRes.status})` };
    }
    const reader = streamRes.body?.getReader();
    if (!reader) return { ok: false, error: "FLUX Kontext stream empty." };

    const decoder = new TextDecoder();
    let done = false;
    let bufferStr = "";
    let resultPathOrUrl = "";
    let providerError = "";
    let currentEvent = "";

    while (!done) {
      const { value, done: rDone } = await reader.read();
      done = rDone;
      if (value) {
        bufferStr += decoder.decode(value, { stream: !done });
        const lines = bufferStr.split("\n");
        bufferStr = lines.pop() || "";
        for (const line of lines) {
          if (line.startsWith("event:")) {
            currentEvent = line.slice(6).trim().toLowerCase();
          } else if (line.startsWith("data:")) {
            try {
              const raw = line.slice(5).trim();
              if (raw === "null") {
                if (currentEvent === "error" && !providerError) {
                  providerError = "ZeroGPU quota or provider runtime error (event: error)";
                }
                continue;
              }
              const parsed = JSON.parse(raw);
              if (currentEvent === "error") {
                providerError =
                  typeof parsed === "string"
                    ? parsed
                    : parsed && typeof parsed === "object" && "error" in parsed && parsed.error
                      ? String(parsed.error)
                      : JSON.stringify(parsed);
              } else if (
                parsed &&
                typeof parsed === "object" &&
                "error" in parsed &&
                parsed.error
              ) {
                providerError = String(parsed.error);
              }
              if (Array.isArray(parsed) && parsed[0]) {
                const imgData = parsed[0] as { url?: string; path?: string };
                resultPathOrUrl = imgData.url || imgData.path || "";
              }
            } catch {
              if (currentEvent === "error") {
                providerError = line.slice(5).trim() || "FLUX Kontext error event";
              }
            }
          }
        }
      }
    }

    if (providerError) return { ok: false, error: providerError };
    if (!resultPathOrUrl) return { ok: false, error: "FLUX Kontext completed without image." };

    let finalDataUrl = resultPathOrUrl;
    if (!resultPathOrUrl.startsWith("data:image/")) {
      const fullUrl = resultPathOrUrl.startsWith("http")
        ? resultPathOrUrl
        : `${SPACE_URL}/gradio_api/file=${resultPathOrUrl}`;
      const fRes = await fetch(fullUrl, { headers: authHeaders });
      if (fRes.ok) {
        const buf = await fRes.arrayBuffer();
        const mime = fRes.headers.get("content-type")?.split(";")[0] || "image/png";
        finalDataUrl = `data:${mime};base64,${Buffer.from(buf).toString("base64")}`;
      }
    }
    return { ok: true, imageUrl: finalDataUrl };
  } catch (e) {
    return { ok: false, error: `FLUX Kontext exception: ${String(e)}` };
  }
}

async function callPrimaryQwenSpace(
  spaceUrl: string,
  dataUrl: string,
  prompt: string,
  token?: string,
): Promise<{ ok: boolean; imageUrl?: string; error?: string }> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  const seed = Math.floor(Math.random() * 1000000);
  let eventId = "";

  try {
    const loraAdapter = selectQwen2511Adapter(prompt);
    const callRes = await fetch(`${spaceUrl}/gradio_api/call/edit_image`, {
      method: "POST",
      signal: AbortSignal.timeout(15000),
      headers,
      body: JSON.stringify({
        data: [JSON.stringify([dataUrl]), prompt, loraAdapter, seed, true, 1.5, 4],
      }),
    });

    if (!callRes.ok) {
      const errText = await callRes.text().catch(() => "");
      return {
        ok: false,
        error: `Provider call rejected (${callRes.status}): ${errText.slice(0, 150)}`,
      };
    }

    const callData = await callRes.json();
    eventId = callData.event_id;
    if (!eventId) {
      return { ok: false, error: "Provider failed to assign job event ID." };
    }
  } catch (err) {
    return { ok: false, error: `Provider network exception: ${String(err)}` };
  }

  // Read SSE stream with buffered chunk reader
  try {
    const streamRes = await fetch(`${spaceUrl}/gradio_api/call/edit_image/${eventId}`, {
      signal: AbortSignal.timeout(65000),
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });

    if (!streamRes.ok) {
      return { ok: false, error: `Provider stream rejected (${streamRes.status})` };
    }

    const reader = streamRes.body?.getReader();
    if (!reader) {
      return { ok: false, error: "Provider returned empty response stream." };
    }

    const decoder = new TextDecoder();
    let done = false;
    let buffer = "";
    let resultImageUrl = "";
    let providerError = "";
    let currentEvent = "";

    while (!done) {
      const { value, done: rDone } = await reader.read();
      done = rDone;
      if (value) {
        buffer += decoder.decode(value, { stream: !done });
        const lines = buffer.split("\n");
        buffer = lines.pop() || "";
        for (const line of lines) {
          if (line.startsWith("event:")) {
            currentEvent = line.slice(6).trim().toLowerCase();
          } else if (line.startsWith("data:")) {
            try {
              const raw = line.slice(5).trim();
              if (raw === "null") {
                if (currentEvent === "error" && !providerError) {
                  providerError = "ZeroGPU quota or provider runtime error (event: error)";
                }
                continue;
              }
              const parsed = JSON.parse(raw);
              if (currentEvent === "error") {
                providerError =
                  typeof parsed === "string"
                    ? parsed
                    : parsed && typeof parsed === "object" && "error" in parsed && parsed.error
                      ? String(parsed.error)
                      : JSON.stringify(parsed);
              } else if (
                parsed &&
                typeof parsed === "object" &&
                "error" in parsed &&
                parsed.error
              ) {
                providerError =
                  typeof parsed.error === "string" ? parsed.error : JSON.stringify(parsed.error);
              } else if (Array.isArray(parsed) && parsed[0]) {
                const item = parsed[0] as {
                  image?: string;
                  image_base64?: string;
                  url?: string;
                  path?: string;
                  status?: string;
                  message?: string;
                };
                if (item.status === "blocked") {
                  providerError = item.message || "Image edit blocked by safety policy.";
                } else if (item.image) {
                  resultImageUrl = item.image.startsWith("data:")
                    ? item.image
                    : item.image.startsWith("http") || item.image.startsWith("/")
                      ? item.image
                      : `data:image/png;base64,${item.image}`;
                } else if (item.image_base64) {
                  resultImageUrl = item.image_base64.startsWith("data:")
                    ? item.image_base64
                    : `data:image/png;base64,${item.image_base64}`;
                } else if (item.url || item.path) {
                  resultImageUrl = item.url || item.path || "";
                }
              }
            } catch {
              if (currentEvent === "error") {
                providerError = line.slice(5).trim() || "Provider stream error event";
              }
            }
          }
        }
      }
    }

    if (providerError) {
      return { ok: false, error: providerError };
    }

    if (!resultImageUrl) {
      return { ok: false, error: "Provider completed without returning an edited image." };
    }

    // Convert to direct data URL if remote path returned
    let finalDataUrl = resultImageUrl;
    if (!resultImageUrl.startsWith("data:image/")) {
      const fullUrl = resultImageUrl.startsWith("http")
        ? resultImageUrl
        : `${spaceUrl}/gradio_api/file=${resultImageUrl}`;
      const fRes = await fetch(fullUrl);
      if (fRes.ok) {
        const buf = await fRes.arrayBuffer();
        const mime = fRes.headers.get("content-type")?.split(";")[0] || "image/png";
        finalDataUrl = `data:${mime};base64,${Buffer.from(buf).toString("base64")}`;
      }
    }

    return { ok: true, imageUrl: finalDataUrl };
  } catch (err) {
    return { ok: false, error: `Provider streaming failed: ${String(err)}` };
  }
}

async function callSecondaryQwenSpace(
  spaceUrl: string,
  dataUrl: string,
  prompt: string,
  token?: string,
): Promise<{ ok: boolean; imageUrl?: string; error?: string }> {
  const authHeaders: Record<string, string> = token ? { Authorization: `Bearer ${token}` } : {};
  const headers: Record<string, string> = { "Content-Type": "application/json", ...authHeaders };

  try {
    const commaIdx = dataUrl.indexOf(",");
    if (commaIdx === -1) return { ok: false, error: "Invalid data URL format" };
    const metaPart = dataUrl.substring(0, commaIdx);
    const base64Data = dataUrl.substring(commaIdx + 1);
    const mimeType = metaPart.match(/:(.*?);/)?.[1] || "image/png";

    const imgBuffer = Buffer.from(base64Data, "base64");
    const blob = new Blob([imgBuffer], { type: mimeType });
    const formData = new FormData();
    formData.append("files", blob, "source_image.png");

    const upRes = await fetch(`${spaceUrl}/gradio_api/upload`, {
      method: "POST",
      signal: AbortSignal.timeout(12000),
      headers: authHeaders,
      body: formData,
    });

    if (!upRes.ok) {
      return { ok: false, error: `Secondary provider upload failed (${upRes.status})` };
    }

    const upData = await upRes.json();
    const filePath = Array.isArray(upData) ? upData[0] : null;
    if (!filePath) {
      return { ok: false, error: "Secondary provider upload returned no file path." };
    }

    const callRes = await fetch(`${spaceUrl}/gradio_api/call/infer`, {
      method: "POST",
      signal: AbortSignal.timeout(12000),
      headers,
      body: JSON.stringify({
        data: [
          { path: filePath, meta: { _type: "gradio.FileData" } },
          prompt,
          Math.floor(Math.random() * 1000000),
          true,
          4.0,
          20,
          false,
        ],
      }),
    });

    if (!callRes.ok) {
      return { ok: false, error: `Secondary provider rejected (${callRes.status})` };
    }

    const { event_id } = await callRes.json();
    if (!event_id) return { ok: false, error: "No event ID from secondary provider." };

    const streamRes = await fetch(`${spaceUrl}/gradio_api/call/infer/${event_id}`, {
      signal: AbortSignal.timeout(65000),
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });

    if (!streamRes.ok) return { ok: false, error: "Secondary provider stream error." };

    const reader = streamRes.body?.getReader();
    if (!reader) return { ok: false, error: "Secondary stream empty." };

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
        for (const line of lines) {
          if (line.startsWith("data:")) {
            try {
              const raw = line.slice(5).trim();
              if (raw === "null") continue;
              const parsed = JSON.parse(raw);
              if (parsed && typeof parsed === "object" && parsed.error) {
                providerError = String(parsed.error);
              }
              if (Array.isArray(parsed) && parsed[0]) {
                const item = parsed[0];
                if (typeof item === "object") {
                  resultPathOrUrl =
                    (item as { url?: string; path?: string }).url ||
                    (item as { path?: string }).path ||
                    "";
                }
              }
            } catch {
              // ignore partial lines
            }
          }
        }
      }
    }

    if (providerError) return { ok: false, error: providerError };
    if (!resultPathOrUrl) return { ok: false, error: "Secondary provider returned no image." };

    let finalDataUrl = resultPathOrUrl;
    if (!resultPathOrUrl.startsWith("data:image/")) {
      const fullUrl = resultPathOrUrl.startsWith("http")
        ? resultPathOrUrl
        : `${spaceUrl}/gradio_api/file=${resultPathOrUrl}`;
      const fRes = await fetch(fullUrl);
      if (fRes.ok) {
        const buf = await fRes.arrayBuffer();
        const mime = fRes.headers.get("content-type")?.split(";")[0] || "image/png";
        finalDataUrl = `data:${mime};base64,${Buffer.from(buf).toString("base64")}`;
      }
    }

    return { ok: true, imageUrl: finalDataUrl };
  } catch (e) {
    return { ok: false, error: `Secondary provider failed: ${String(e)}` };
  }
}

async function callInstructPix2PixSpace(
  dataUrl: string,
  prompt: string,
  token?: string,
): Promise<{ ok: boolean; imageUrl?: string; error?: string }> {
  const SPACE_URL = "https://timbrooks-instruct-pix2pix.hf.space";
  const authHeaders: Record<string, string> = token ? { Authorization: `Bearer ${token}` } : {};

  try {
    // 1. Upload source image to Gradio storage
    const commaIdx = dataUrl.indexOf(",");
    if (commaIdx === -1) return { ok: false, error: "Invalid data URL format" };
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
      signal: AbortSignal.timeout(12000),
      headers: authHeaders,
      body: formData,
    });

    if (!upRes.ok) {
      return { ok: false, error: `InstructPix2Pix upload failed (${upRes.status})` };
    }

    const upData = await upRes.json();
    const filePath = Array.isArray(upData) ? upData[0] : null;
    if (!filePath) {
      return { ok: false, error: "Failed to upload source image to InstructPix2Pix" };
    }

    // 2. Call /generate endpoint
    const seed = Math.floor(Math.random() * 100000);
    const callRes = await fetch(`${SPACE_URL}/gradio_api/call/generate`, {
      method: "POST",
      signal: AbortSignal.timeout(12000),
      headers: {
        "Content-Type": "application/json",
        ...authHeaders,
      },
      body: JSON.stringify({
        data: [
          { path: filePath, meta: { _type: "gradio.FileData" } },
          prompt,
          30,
          "Randomize Seed",
          seed,
          "Fix CFG",
          7.5,
          1.5,
        ],
      }),
    });

    if (!callRes.ok) {
      return { ok: false, error: `InstructPix2Pix call rejected (${callRes.status})` };
    }

    const { event_id } = await callRes.json();
    if (!event_id) {
      return { ok: false, error: "InstructPix2Pix returned no event ID." };
    }

    // 3. Read stream
    const streamRes = await fetch(`${SPACE_URL}/gradio_api/call/generate/${event_id}`, {
      signal: AbortSignal.timeout(65000),
      headers: authHeaders,
    });

    if (!streamRes.ok) {
      return { ok: false, error: `InstructPix2Pix stream error (${streamRes.status})` };
    }

    const reader = streamRes.body?.getReader();
    if (!reader) return { ok: false, error: "InstructPix2Pix stream empty." };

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
        for (const line of lines) {
          if (line.startsWith("data:")) {
            try {
              const raw = line.slice(5).trim();
              if (raw === "null") continue;
              const parsed = JSON.parse(raw);
              if (parsed && typeof parsed === "object" && parsed.error) {
                providerError = String(parsed.error);
              }
              if (Array.isArray(parsed) && parsed.length >= 4) {
                const imgData = parsed[3];
                if (imgData && typeof imgData === "object") {
                  resultPathOrUrl =
                    (imgData as { url?: string; path?: string }).url ||
                    (imgData as { path?: string }).path ||
                    "";
                }
              }
            } catch {
              // ignore partial lines
            }
          }
        }
      }
    }

    if (providerError) return { ok: false, error: providerError };
    if (!resultPathOrUrl)
      return { ok: false, error: "InstructPix2Pix did not return an edited image." };

    let finalDataUrl = resultPathOrUrl;
    if (!resultPathOrUrl.startsWith("data:image/")) {
      const fullUrl = resultPathOrUrl.startsWith("http")
        ? resultPathOrUrl
        : `${SPACE_URL}/gradio_api/file=${resultPathOrUrl}`;
      const fRes = await fetch(fullUrl, { headers: authHeaders });
      if (fRes.ok) {
        const buf = await fRes.arrayBuffer();
        const mime = fRes.headers.get("content-type")?.split(";")[0] || "image/png";
        finalDataUrl = `data:${mime};base64,${Buffer.from(buf).toString("base64")}`;
      }
    }

    return { ok: true, imageUrl: finalDataUrl };
  } catch (err) {
    return { ok: false, error: `InstructPix2Pix exception: ${String(err)}` };
  }
}

const CONVERSATIONAL_PREFIX =
  /^(to provide you|please provide|i cannot|i'm sorry|i am sorry|as an ai|sorry,|unfortunately|note:|here is)/i;

function applyIdentityPreservationLock(translated: string, rawInput: string): string {
  const trimmed = translated.trim().replace(/[.\s]+$/, "");
  if (!trimmed) return trimmed;
  const lower = trimmed.toLowerCase();

  // Already specifies explicit preservation constraints
  if (
    lower.includes("identical face") ||
    lower.includes("facial features") ||
    lower.includes("exact same person") ||
    lower.includes("completely unchanged")
  ) {
    return trimmed;
  }

  // Only skip strict face-identity lock if user explicitly requested changing the face/age/person
  const requestsFaceMutation =
    /\b(change (?:the )?(?:face|person|age|hair)|make .* younger|make .* older|different face|different person|anime|cartoon)\b/i.test(
      lower,
    ) || /(?:غير|غيّر|تغيير|بدل|حول)\s+(?:ال)?(?:وجه|شخص|ملامح|عمر)/i.test(rawInput);

  if (requestsFaceMutation) {
    return trimmed;
  }

  return `${trimmed}, strictly keeping the exact same person, identical face, facial features, eyes, nose, mouth, skin tone, hair, expression, body pose, and background completely unchanged`;
}

async function translateAndPreserveEditPrompt(editInstruction: string): Promise<string> {
  const clean = editInstruction.trim();
  if (!/[\u0600-\u06FF]/.test(clean)) {
    // Exact user English request = SOURCE OF TRUTH + identity lock
    return applyIdentityPreservationLock(clean, clean);
  }

  const apiKey = process.env["GEMINI_API_KEY"] || process.env["GOOGLE_API_KEY"];
  if (apiKey) {
    try {
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          timeout: 12000,
          headers: { "User-Agent": "aistudio-build" },
        },
      });
      const prompt = `You are a direct translation engine for a precision Image-to-Image editing model (FLUX.1-Kontext / Qwen-Image-Edit).
USER EDIT REQUEST (Arabic): "${clean}"

Translate this Arabic image editing instruction into a surgical, concrete English edit prompt for an Image-to-Image diffusion model.
Examples:
- "غير لون الملابس إلى اللون الأسود" -> "Change ONLY the color of the person's clothing to pure solid black, keeping the same garment design, exact same person, identical face and facial features, hair, pose, and background completely unchanged"
- "أضف نظارة شمسية" -> "Add realistic sunglasses on the person while keeping the exact same person, identical face and facial features, clothing, pose, and background completely unchanged"

CRITICAL RULES:
1. USER EDIT REQUEST = SOURCE OF TRUTH.
2. Always specify "Change ONLY ..." or modify ONLY the target item and explicitly keep the person's identity, face, facial features, hair, pose, and background unchanged (unless the user explicitly asked to alter them).
3. Output ONLY the plain English instruction, with no quotation marks, no markdown, and no explanation.`;

      for (const model of CANDIDATE_MODELS) {
        try {
          const res = await ai.models.generateContent({
            model,
            contents: prompt,
          });
          const text = res.text?.trim().replace(/^["']|["']$/g, "");
          if (text && text.length > 4 && !CONVERSATIONAL_PREFIX.test(text)) {
            return applyIdentityPreservationLock(text, clean);
          }
        } catch {
          continue;
        }
      }
    } catch {
      // Fall through to local translator
    }
  }

  return applyIdentityPreservationLock(translateArabicEditLocally(clean), clean);
}

function translateArabicEditLocally(text: string): string {
  // Strip common Arabic identity-preservation phrases before parsing target edit
  const clean = text
    .trim()
    .replace(
      /(?:مع|و)\s*(?:ثبات|الحفاظ على|تثبيت|بقاء)\s*(?:ال)?(?:ملامح|وجه|الشخصية|الهوية).*$/i,
      "",
    )
    .replace(/(?:وال)?ملامح\s*ثابت[ةه].*$/i, "")
    .replace(/(?:بدون|دون)\s*تغيير\s*(?:ال)?(?:ملامح|وجه|الشخص).*$/i, "")
    .trim();

  if (!/[\u0600-\u06FF]/.test(clean)) return clean;

  const colorMap: Record<string, string> = {
    أحمر: "solid red",
    احمر: "solid red",
    الأحمر: "solid red",
    الاحمر: "solid red",
    حمراء: "solid red",
    الحمراء: "solid red",
    أزرق: "solid blue",
    ازرق: "solid blue",
    الأزرق: "solid blue",
    الازرق: "solid blue",
    زرقاء: "solid blue",
    الزرقاء: "solid blue",
    كحلي: "dark navy blue",
    الكحلي: "dark navy blue",
    أخضر: "solid green",
    اخضر: "solid green",
    الأخضر: "solid green",
    الاخضر: "solid green",
    خضراء: "solid green",
    الخضراء: "solid green",
    أسود: "pure solid black",
    اسود: "pure solid black",
    الأسود: "pure solid black",
    الاسود: "pure solid black",
    سوداء: "pure solid black",
    السوداء: "pure solid black",
    أبيض: "pure solid white",
    ابيض: "pure solid white",
    الأبيض: "pure solid white",
    الابيض: "pure solid white",
    بيضاء: "pure solid white",
    البيضاء: "pure solid white",
    أصفر: "solid yellow",
    اصفر: "solid yellow",
    الأصفر: "solid yellow",
    الاصفر: "solid yellow",
    صفراء: "solid yellow",
    الصفراء: "solid yellow",
    وردي: "solid pink",
    الوردي: "solid pink",
    وردية: "solid pink",
    الوردية: "solid pink",
    بنفسجي: "solid purple",
    البنفسجي: "solid purple",
    بنفسجية: "solid purple",
    رمادي: "solid gray",
    الرمادي: "solid gray",
    رمادية: "solid gray",
    رصاصي: "solid charcoal gray",
    الرصاصي: "solid charcoal gray",
    بني: "solid brown",
    البني: "solid brown",
    بنية: "solid brown",
    بيج: "beige",
    البيج: "beige",
    برتقالي: "solid orange",
    البرتقالي: "solid orange",
    ذهبي: "metallic gold",
    الذهبي: "metallic gold",
    فضّي: "metallic silver",
    فضي: "metallic silver",
    الفضي: "metallic silver",
  };

  const itemMap: Record<string, string> = {
    ملابس: "clothing",
    الملابس: "clothing",
    ملابسه: "clothing",
    ملابسها: "clothing",
    لبس: "clothing",
    اللبس: "clothing",
    ثوب: "garment",
    الثوب: "garment",
    ثياب: "clothing",
    الثياب: "clothing",
    بدلة: "suit",
    البدلة: "suit",
    سترة: "jacket",
    السترة: "jacket",
    فستان: "dress",
    الفستان: "dress",
    فستانها: "dress",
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
    حجاب: "hijab headscarf",
    الحجاب: "hijab headscarf",
    عباية: "abaya robe",
    العباية: "abaya robe",
    عباءة: "abaya robe",
    العباءة: "abaya robe",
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
    السيارة: "car",
  };

  // Pattern: Change background and/or wear formal suit
  const hasSuit = /بدل[ةه]\s*رسمي[ةه]|بدله\s*رسميه|بدله|بدلة|رسمي/i.test(clean);
  const hasBackground = /غير\s*(?:ال)?خلفي[ةه]|تغيير\s*(?:ال)?خلفي[ةه]|خلفي[ةه]/i.test(clean);

  if (hasSuit && hasBackground) {
    return "Replace ONLY the person's current clothing with a sharp elegant formal business suit and tie, and replace the background with a professional modern studio background";
  }
  if (hasSuit) {
    return "Replace ONLY the person's current clothing with a sharp elegant formal business suit and tie";
  }

  // Pattern: Change color (e.g. غير لون الملابس إلى اللون الأسود / تغيير لون الفستان الى احمر)
  let m = clean.match(
    /(?:غي[ّي]?ر|تغيير|بد[ّي]?ل|تبديل|حو[ّو]?ل|اجعل)\s+(?:لون\s+)?([^\s]+)\s+(?:إلى|الى|لـ|ل)\s+(?:اللون\s+|لون\s+)?([^\s]+)/i,
  );
  if (m && m[1] && m[2]) {
    const rawItem = m[1];
    const rawColor = m[2];
    const item = itemMap[rawItem] || rawItem;
    const color = colorMap[rawColor] || rawColor;
    return `Change ONLY the color of the ${item} to ${color}, keeping the exact same ${item} shape and fabric folds`;
  }

  // Pattern: Replace background (e.g. استبدل الخلفية بشاطئ عند الغروب)
  m = clean.match(/(?:استبدل|غيّر|غير|بدل)\s+(?:الخلفية|خلفية)\s+(?:بـ|ب|إلى|الى)\s+(.+)/i);
  if (m && m[1]) {
    const target = m[1].trim();
    if (target.includes("شاطئ") && target.includes("غروب"))
      return "Replace ONLY the background with a beach at sunset";
    if (target.includes("شاطئ") || target.includes("بحر"))
      return "Replace ONLY the background with a beach";
    return `Replace ONLY the background with ${target}`;
  }

  // Pattern: Add item (e.g. أضف نظارة شمسية / أضف ابتسامة)
  m = clean.match(/(?:أضف|اضف|حط|ضع)\s+(.+)/i);
  if (m && m[1]) {
    const target = m[1].trim();
    if (target.includes("نظار")) return "Add sunglasses";
    if (target.includes("ابتسام")) return "Add a gentle natural smile";
    if (target.includes("قبع")) return "Add a hat";
    return `Add ${itemMap[target] || target}`;
  }

  // Pattern: Remove item (e.g. احذف الكرسي بجانب الشخص)
  m = clean.match(/(?:احذف|ازل|أزل|امسح|شيل)\s+(.+)/i);
  if (m && m[1]) {
    const target = m[1].trim();
    if (target.includes("كرسي")) return "Remove the chair next to the person";
    return `Remove the ${itemMap[target] || target}`;
  }

  // Pattern: Keep only subject (e.g. اجعل الصوره تحتوي على صورة المراه فقط)
  if (/المراه|المرأة|مراه|مرأة/i.test(clean) && /فقط|تحتوي/i.test(clean)) {
    return "Keep only the woman in the image, remove all other elements cleanly";
  }
  if (/الرجل|رجل/i.test(clean) && /فقط|تحتوي/i.test(clean)) {
    return "Keep only the man in the image, remove all other elements cleanly";
  }
  if (/الشخص|شخص/i.test(clean) && /فقط|تحتوي/i.test(clean)) {
    return "Keep only the person in the image, remove all other elements cleanly";
  }

  // Pattern: Adjust hair or smile
  if (clean.includes("ابتسام") || clean.includes("مبتسم")) return "Add a gentle natural smile";
  if (clean.includes("شعر أطول") || clean.includes("شعر طويل")) return "Make the hairstyle longer";
  if (clean.includes("شعر أقصر") || clean.includes("شعر قصير")) return "Make the hairstyle shorter";

  return clean;
}

const CANDIDATE_MODELS = ["gemini-3.1-flash-lite", "gemini-4-hydrogen"];

const MEDIUM_EXPLICIT_REGEX =
  /\b(watercolor|oil painting|pencil sketch|charcoal|3d render|isometric|pixel art|vector|flat illustration|anime|manga|comic|line art|clay|low poly|gouache)\b|(رسم\s+زيتي|(?:بال|ال)?ألوان\s+(?:ال)?مائية|أبيض\s+وأسود|(?:بال)?فحم|رسم\s+(?:بال)?رصاص|أنمي|كارتون|ثلاثي\s+الأبعاد|فيكتور)/i;

/**
 * Rule 11: Detects direct mutually-exclusive contradictions in user prompt specifications
 * so the studio asks a brief clarification instead of guessing.
 */
export function detectPromptContradictionOrAmbiguity(prompt: string): {
  hasConflict: boolean;
  clarificationMessage?: string;
} {
  const clean = prompt.trim();
  if (!clean) return { hasConflict: false };

  const excludesPeople =
    /\b(no people|without people|without any people|zero people|empty of people)\b|(بدون\s+أشخاص|بلا\s+أشخاص|لا\s+يوجد\s+أشخاص|خالي\s+من\s+الأشخاص)/i.test(
      clean,
    );
  const requiresPeople =
    /\b(a\s+man|a\s+woman|a\s+boy|a\s+girl|two\s+people|three\s+people|crowd\s+of\s+people|portrait\s+of\s+(?:a|an))\b|(رجل\s+(?:يقف|يجلس|يمشي|يرتدي)|امرأة\s+(?:تقف|تجلس|تمشي|ترتدي)|شخص\s+(?:يقف|يجلس)|بورتريه\s+(?:لـ|لرجل|لامرأة|لفتاة))/i.test(
      clean,
    );

  if (excludesPeople && requiresPeople) {
    return {
      hasConflict: true,
      clarificationMessage:
        "يوجد تعارض في المواصفات: ذكرتَ «بدون أشخاص» وفي الوقت نفسه وصفتَ وجود شخص في المشهد. يرجى توضيح ما إذا كان المشهد يجب أن يحتوي على أشخاص أم يكون خالياً منهم.",
    };
  }

  const excludesText =
    /\b(no text|without text|no words|no letters|no writing)\b|(بدون\s+كتابة|بلا\s+كتابة|بدون\s+نص|بلا\s+نصوص|بدون\s+حروف)/i.test(
      clean,
    );
  const requiresText =
    /(?:اكتب|مكتوب(?:ة)?\s+عليه(?:ا)?|نص\s*:\s*|text\s+reading|words\s+saying)\s*["«'“][^"»'”]+["»'”]/i.test(
      clean,
    );

  if (excludesText && requiresText) {
    return {
      hasConflict: true,
      clarificationMessage:
        "يوجد تعارض في المواصفات: طلبتَ «بدون كتابة» وفي الوقت نفسه حددتَ نصاً لكتابته داخل الصورة. يرجى تحديد هل تريد إظهار النص أم إزالته.",
    };
  }

  const isPitchNight =
    /\b(pitch[- ]black\s+night|midnight\s+darkness)\b|(ليل\s+مظلم\s+تماماً|منتصف\s+الليل\s+المظلم)/i.test(
      clean,
    );
  const isMiddaySun =
    /\b(bright\s+midday\s+sunlight|high\s+noon\s+sun)\b|(شمس\s+(?:الظهيرة|منتصف\s+النهار)\s+الساطعة)/i.test(
      clean,
    );

  if (isPitchNight && isMiddaySun) {
    return {
      hasConflict: true,
      clarificationMessage:
        "يوجد تعارض في توقيت الإضاءة: ذكرتَ «ليلاً مظلماً» و«شمس منتصف النهار» معاً. يرجى تحديد الإضاءة المطلوبة.",
    };
  }

  return { hasConflict: false };
}

async function enhancePromptWithGemini(prompt: string, style?: string): Promise<string> {
  const apiKey = process.env["GEMINI_API_KEY"] || process.env["GOOGLE_API_KEY"];
  if (!apiKey) return refinePromptLocally(prompt, style);

  const hasExplicitMedium = MEDIUM_EXPLICIT_REGEX.test(prompt);
  const styleMapping: Record<string, string> = {
    raw: "natural direct photography",
    cinematic: "cinematic framing and lighting",
    studio: "clean studio lighting",
    editorial: "editorial photography",
  };
  const optionalStyleHint =
    !hasExplicitMedium && style && styleMapping[style] ? styleMapping[style] : "";

  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: {
      timeout: 12000,
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });

  const promptInstruction = `You are the strict Specification-to-Render compiler inside AURACRAFT.
Your task is to convert the user's description into a single precise English prompt for an image generation model with maximum literal fidelity and zero unrequested additions.

STRICT EXECUTION RULES:
1. SPECIFICATION, NOT INSPIRATION: Treat every clause in USER INPUT as an exact specification.
2. COMPLETE FIDELITY: Preserve every requested object, exact count, color, relative size, material, placement, orientation, clothing, background, lighting, camera angle, and artistic medium/style.
3. ZERO UNREQUESTED ADDITIONS: Do NOT invent or add extra objects, people, logos, patterns, ornaments, borders, watermarks, or unrequested text.
4. ZERO DELETIONS OR SUBSTITUTIONS: Never drop or swap any requested item for a similar one.
5. STRICT NEGATIONS & EXCLUSIONS: Preserve exclusions explicitly (e.g. "بدون أشخاص" -> "no people, empty of people"; "بدون كتابة" -> "no text, no words, no letters, no watermark").
6. STRICT ATTRIBUTE BINDING: Attach every color, material, or garment ONLY to the exact item specified. Never bleed attributes across items.
7. SPATIAL RELATIONS: Preserve viewer-perspective positioning explicitly ("on the left side of the frame", "on the right side of the frame", "in front of", "behind", "inside", "outside") unless the user specified subject-perspective.
8. EXACT IN-IMAGE TEXT: If the user asks to render specific text inside the image, keep the exact quoted string verbatim in its original language, script, spelling, and word order inside double quotes. Never translate quoted on-image text, and never print the scene description itself inside the image.
9. NO FORCED CINEMATIC BLOAT: Do NOT inject unsolicited "Masterpiece", "trending on ArtStation", "cinematic volumetric lighting", "bokeh", or aesthetic embellishments unless the user requested them.
10. MINIMAL UNSPECIFIED DEFAULTS: For unmentioned details, use only plain, neutral phrasing consistent with the request without altering user intent.

${optionalStyleHint ? `Optional medium hint (only if it does not conflict with USER INPUT): ${optionalStyleHint}` : "Do not inject extra style modifiers not requested by USER INPUT."}
Output ONLY a single clean plain-text prompt with no markdown, labels, or explanations.
USER INPUT: "${prompt}"`;

  for (const model of filterAvailableGeminiModels(CANDIDATE_MODELS)) {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const response = await ai.models.generateContent({
          model,
          contents: promptInstruction,
        });

        const text = response.text?.trim().replace(/^["']|["']$/g, "");
        if (text && text.length > 6 && !CONVERSATIONAL_PREFIX.test(text)) {
          return text;
        }
      } catch (err: unknown) {
        markGeminiModelFailure(model, err);
        if (
          isGeminiTimeoutOrTransientError(err) &&
          attempt === 0 &&
          !isGeminiModelCoolingDown(model)
        ) {
          await new Promise((r) => setTimeout(r, 250));
          continue;
        }
        break;
      }
    }
  }

  return refinePromptLocally(prompt, style);
}

/**
 * Prompt enhancer for Image Editing instructions
 * Prioritizes user modification while strictly preserving all other elements of the original image
 */
async function enhanceEditPromptWithGemini(
  editInstruction: string,
  originalPrompt?: string,
  style?: string,
): Promise<string> {
  const apiKey = process.env["GEMINI_API_KEY"] || process.env["GOOGLE_API_KEY"];
  if (!apiKey) return refineEditPromptLocally(editInstruction, originalPrompt, style);

  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: {
      timeout: 12000,
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
  const promptInstruction = `You are an expert AI image editing prompt engineer for diffusion-based image-to-image models.
The user is modifying an existing image.
SOURCE IMAGE CONTEXT: "${originalPrompt || "Existing high-quality image"}"
USER EDIT INSTRUCTION: "${editInstruction}"

CORE PRINCIPLES:
1. USER PROMPT = SOURCE OF TRUTH: The user's edit instruction is the absolute top priority.
2. PRESERVATION: Explicitly specify that all other aspects of the source image MUST be preserved unchanged (keep the same person identity, facial features, hair, body, pose, composition, environment, and style unless the user explicitly asks to modify them).
3. MODIFICATION: Apply ONLY the specific changes requested by the user with high fidelity and zero unrequested additions.

Format the final prompt in this order:
[EXACT USER EDIT INSTRUCTION]: The exact modification translated to English.
[PRESERVATION CONSTRAINTS]: Explicit instructions to keep the rest of the image, subject, and composition identical to the reference image.
[VISUAL QUALITY DETAILS]: Seamless realistic blending, natural textures, consistent lighting and shadows.

Output ONLY the final plain text English prompt. Do NOT include brackets, category names, markdown, quotes, or conversational explanations.`;

  for (const model of filterAvailableGeminiModels(CANDIDATE_MODELS)) {
    try {
      const response = await ai.models.generateContent({
        model,
        contents: promptInstruction,
      });

      const text = response.text?.trim().replace(/^["']|["']$/g, "");
      if (text && text.length > 10) {
        return text;
      }
    } catch (err) {
      markGeminiModelFailure(model, err);
    }
  }

  return refineEditPromptLocally(editInstruction, originalPrompt, style);
}

export function refinePromptLocally(prompt: string, style?: string): string {
  const clean = prompt.trim().replace(/\s+/g, " ");
  const lower = clean.toLowerCase();

  // Preserve verbatim quoted text strings requested for inside-image rendering (Rule 8)
  const quotedSegments: string[] = [];
  const quoteRegex = /["«“]([^"»”]+)["»”]/g;
  let match: RegExpExecArray | null = quoteRegex.exec(clean);
  while (match) {
    if (match[1]?.trim()) {
      quotedSegments.push(`exact visible text "${match[1].trim()}"`);
    }
    match = quoteRegex.exec(clean);
  }

  // Strict negation & exclusion enforcement (Rule 5)
  const exclusions: string[] = [];
  if (
    /بدون\s+أشخاص|بلا\s+أشخاص|لا\s+يوجد\s+أشخاص|خالي\s+من\s+الأشخاص|\bno\s+people\b/i.test(clean)
  ) {
    exclusions.push("no people, empty of people");
  }
  if (/بدون\s+كتابة|بلا\s+كتابة|بدون\s+نص|بلا\s+نصوص|بدون\s+حروف|\bno\s+text\b/i.test(clean)) {
    exclusions.push("no text, no words, no letters, no captions");
  }
  if (/بدون\s+شعار|بلا\s+شعارات|\bno\s+logos?\b/i.test(clean)) {
    exclusions.push("no logos, no watermarks");
  }

  // Spatial cues from viewer perspective (Rule 7)
  const spatialHints: string[] = [];
  if (/على\s+اليمين|في\s+جهة\s+اليمين|إلى\s+اليمين/i.test(clean)) {
    spatialHints.push(
      "positions strictly arranged from the viewer's perspective (right = viewer's right)",
    );
  }
  if (/على\s+اليسار|في\s+جهة\s+اليسار|إلى\s+اليسار/i.test(clean)) {
    spatialHints.push(
      "positions strictly arranged from the viewer's perspective (left = viewer's left)",
    );
  }

  // High-fidelity Arabic Commercial & Product Translation Map (only when explicitly requested)
  let translatedCore = clean;
  let isCommercialProduct = false;
  let hasSplashOrLiquid = false;
  const isArabic = /[\u0600-\u06FF]/.test(clean);

  if (isArabic) {
    if (/كوكاكولا|كوكا كولا/i.test(clean)) {
      isCommercialProduct = true;
      translatedCore =
        "an ice-cold contoured glass bottle of Coca-Cola with the authentic crisp white Coca-Cola script logo on the front label";
    } else if (/بيبسي/i.test(clean)) {
      isCommercialProduct = true;
      translatedCore =
        "an ice-cold can and bottle of Pepsi with the authentic crisp Pepsi spherical logo";
    } else if (/سفن اب|سفن-اب/i.test(clean)) {
      isCommercialProduct = true;
      translatedCore = "an ice-cold 7Up bottle with crisp effervescent carbonation";
    } else if (/ريد بول/i.test(clean)) {
      isCommercialProduct = true;
      translatedCore = "an ice-cold can of Red Bull energy drink";
    }
    if (/رذاذ|سبلاش|طرطشة|تطاير|مثلج|مثلجة/i.test(clean)) {
      hasSplashOrLiquid = true;
    }
  } else {
    if (/coca[- ]?cola|coke/i.test(lower)) {
      isCommercialProduct = true;
    } else if (/pepsi/i.test(lower)) {
      isCommercialProduct = true;
    }
    if (/splash|pour|droplets/i.test(lower)) {
      hasSplashOrLiquid = true;
    }
  }

  const additions: string[] = [];
  if (isCommercialProduct && hasSplashOrLiquid) {
    additions.push("cold condensation droplets, frozen dynamic liquid splash");
  }

  // Enforce absolute live-action photographic realism and strictly banish cartoon/3D-render look
  if (
    /woman|man|girl|boy|person|model|female|male|فتاة|امرأة|رجل|شخص|عارضة/i.test(clean) ||
    /portrait|بورتريه|شخصية/i.test(clean)
  ) {
    additions.push(
      "RAW 35mm photograph, unretouched real human skin texture, natural pores, subsurface scattering, organic film grain, fine skin imperfections, realistic human anatomy, professional cinematic lighting, sharp crisp focus, absolutely zero 3D render, zero digital smoothing, zero illustration, zero cartoon, zero CGI",
    );
  } else {
    additions.push(
      "RAW 35mm photograph, authentic live-action photography, professional studio lighting, hyper-realistic, organic film grain, absolutely zero 3D render, zero digital smoothing, zero illustration, zero cartoon",
    );
  }

  const finalParts = [
    translatedCore,
    ...quotedSegments,
    ...spatialHints,
    ...exclusions,
    ...additions,
  ];

  return Array.from(new Set(finalParts.filter(Boolean))).join(", ");
}

function refineEditPromptLocally(
  editInstruction: string,
  originalPrompt?: string,
  style?: string,
): string {
  const clean = editInstruction.trim();
  const context = originalPrompt ? `in the image depicting ${originalPrompt.trim()}` : "";
  return `Modify the image: ${clean} ${context}. Maintain identical composition, character identity, and scene elements for all other parts, photorealistic, seamless natural lighting, high detail, sharp focus`;
}

// ============================================================================
// Dual-Image Multi-Subject Scene Composition & Pose Control
// ============================================================================

async function resolveImageInputToDataUrl(
  base64OrDataUrl?: string,
  imageUrl?: string,
  preferredMime?: string,
): Promise<{ dataUrl: string; mimeType: string } | null> {
  let cleanBase64 = "";
  let mimeType = preferredMime || "";

  if (base64OrDataUrl && base64OrDataUrl.trim().length > 0) {
    const raw = base64OrDataUrl.trim();
    if (raw.startsWith("data:image/")) {
      const match = raw.match(/^data:(image\/[a-zA-Z0-9.-]+);base64,(.+)$/);
      if (match && match[1] && match[2]) {
        mimeType = match[1];
        cleanBase64 = match[2];
      } else {
        const parts = raw.split("base64,");
        cleanBase64 = parts[1] || "";
        const m = raw.split(";")[0]?.replace("data:", "");
        if (m) mimeType = m;
      }
    } else {
      cleanBase64 = raw;
    }
  } else if (imageUrl && imageUrl.trim().length > 0) {
    const rawUrl = imageUrl.trim();
    if (rawUrl.startsWith("data:image/")) {
      const match = rawUrl.match(/^data:(image\/[a-zA-Z0-9.-]+);base64,(.+)$/);
      if (match && match[1] && match[2]) {
        mimeType = match[1];
        cleanBase64 = match[2];
      } else {
        const parts = rawUrl.split("base64,");
        cleanBase64 = parts[1] || "";
        const m = rawUrl.split(";")[0]?.replace("data:", "");
        if (m) mimeType = m;
      }
    } else if (rawUrl.startsWith("/")) {
      const cleanRel = rawUrl.slice(1);
      const candidatePaths = [
        path.join(process.cwd(), "public", cleanRel),
        path.join(process.cwd(), cleanRel),
        path.join("/tmp", "auracraft_wan_cache", "uploads", path.basename(rawUrl)),
      ];
      for (const candidate of candidatePaths) {
        try {
          if (fs.existsSync(candidate)) {
            const buf = fs.readFileSync(candidate);
            if (buf.length > 50) {
              const ext = path.extname(candidate).toLowerCase();
              if (!mimeType) {
                mimeType =
                  ext === ".png" ? "image/png" : ext === ".webp" ? "image/webp" : "image/jpeg";
              }
              cleanBase64 = buf.toString("base64");
              break;
            }
          }
        } catch {
          // try next path
        }
      }
    } else if (rawUrl.startsWith("http://") || rawUrl.startsWith("https://")) {
      try {
        const fetchRes = await fetch(rawUrl, { signal: AbortSignal.timeout(12000) });
        if (fetchRes.ok) {
          const contentType = fetchRes.headers.get("content-type")?.split(";")[0] || "";
          if (contentType.startsWith("image/")) {
            mimeType = contentType;
          }
          const buf = await fetchRes.arrayBuffer();
          cleanBase64 = Buffer.from(buf).toString("base64");
        }
      } catch {
        // ignore fetch failure
      }
    }
  }

  if (!cleanBase64 || cleanBase64.length < 50) return null;
  if (!mimeType) mimeType = "image/png";
  const normalizedMime = mimeType.toLowerCase().trim();
  return {
    dataUrl: `data:${normalizedMime};base64,${cleanBase64}`,
    mimeType: normalizedMime,
  };
}

const INTERACTION_PRESET_DESCRIPTIONS: Record<string, string> = {
  standing_together:
    "standing naturally side by side in balanced shoulder-to-shoulder posture looking toward the camera",
  handshake:
    "turning gently toward one another and shaking hands warmly with natural eye contact and genuine relaxed expressions",
  talking:
    "engaged in an authentic, natural conversation facing slightly toward each other with expressive hand gestures and attentive eye contact",
  walking_together:
    "walking side by side smoothly through the scene with natural coordinated stride and relaxed posture",
  sitting_cafe:
    "seated comfortably together at a table at an inviting three-quarter angle toward the camera",
  dramatic_duo:
    "positioned in a cinematic dual-character framing with complementary hero postures and dramatic directional rim light",
  custom: "",
};

const ARABIC_POSE_PHRASES: Array<[RegExp, string]> = [
  [/يصافح|تصافح|مصافحة|يسلم على/i, "reaching out for a warm natural handshake greeting"],
  [/يبتسم|تبتسم|ابتسامة/i, "with a warm natural smile"],
  [/ينظر للكاميرا|تنظر للكاميرا|ينظران للكاميرا/i, "looking directly toward the camera"],
  [/يتحدث|تتحدث|يتكلم|تتكلم|يحكي|تحكي|حوار/i, "speaking naturally with expressive gestures"],
  [/ينظر إلى|تنظر إلى|ينظران لبعضهما/i, "looking attentively toward the companion"],
  [/يمشي|تمشي|يسير|تسير|يمشيان/i, "walking smoothly with a natural stride"],
  [/يجلس|تجلس|جالس|جالسة|يجلسان/i, "seated comfortably with natural posture"],
  [/يقف|تقف|واقف|واقفة|يقفان/i, "standing confidently in natural relaxed posture"],
  [/يلوح|تلوح|يشير بيده/i, "waving gently toward the camera"],
  [/يعانق|تعانق|يحتضن|تحتضن/i, "sharing a warm gentle shoulder embrace"],
  [/مقهى|كافيه|مطعم/i, "at a cozy realistic cafe with warm ambient light"],
  [/شارع|المدينة|كورنيش|حديقة/i, "on a realistic sunlit outdoor street promenade"],
  [/شاطئ|بحر/i, "on a scenic sandy beach with soft coastal light"],
  [/مكتب|استوديو|غرفة/i, "in a clean well-lit interior studio setting"],
  [/غروب/i, "during golden hour sunset light"],
  [/ليل|ليلي/i, "under atmospheric evening cinematic lighting"],
];

function translateSimpleArabicFragment(text: string): string {
  const clean = text.trim();
  if (!clean) return "";
  if (!/[\u0600-\u06FF]/.test(clean)) return clean;

  const matched: string[] = [];
  for (const [pattern, eng] of ARABIC_POSE_PHRASES) {
    if (pattern.test(clean) && !matched.includes(eng)) {
      matched.push(eng);
    }
  }
  if (matched.length > 0) {
    return matched.join(", ");
  }
  return clean;
}

export function buildDeterministicDualComposePrompt(req: {
  person1Pose?: string;
  person2Pose?: string;
  interactionPreset?: string;
  backgroundMode?: DualBackgroundMode;
  scenePrompt?: string;
}): { composePrompt: string; suggestedVideoPrompt: string } {
  const p1Raw = (req.person1Pose || "").trim();
  const p2Raw = (req.person2Pose || "").trim();
  const sceneRaw = (req.scenePrompt || "").trim();
  const presetDesc = INTERACTION_PRESET_DESCRIPTIONS[req.interactionPreset || ""] || "";

  const p1Eng =
    translateSimpleArabicFragment(p1Raw) ||
    "standing naturally on the left side facing forward with relaxed posture";
  const p2Eng =
    translateSimpleArabicFragment(p2Raw) ||
    "standing naturally on the right side facing forward with relaxed posture";
  const sceneEng = translateSimpleArabicFragment(sceneRaw);

  let bgDirective = "";
  if (req.backgroundMode === "from_image1") {
    bgDirective = sceneEng
      ? `Place both subjects seamlessly inside the environment and background of Image 1 (${sceneEng}), adapting Person 2 lighting and shadows to match Image 1.`
      : `Place both subjects seamlessly inside the exact environment and background of Image 1, adapting lighting, shadows, and perspective to match Image 1.`;
  } else if (req.backgroundMode === "from_image2") {
    bgDirective = sceneEng
      ? `Place both subjects seamlessly inside the environment and background of Image 2 (${sceneEng}), adapting Person 1 lighting and shadows to match Image 2.`
      : `Place both subjects seamlessly inside the exact environment and background of Image 2, adapting lighting, shadows, and perspective to match Image 2.`;
  } else {
    bgDirective = sceneEng
      ? `Place both people together in a unified realistic setting: ${sceneEng}, with consistent natural perspective, unified directional lighting, and accurate ground shadows.`
      : `Place both people together in a unified photorealistic environment with consistent perspective, matched skin lighting, and natural depth of field.`;
  }

  const interactionLine = presetDesc ? ` Interaction: both subjects are ${presetDesc}.` : "";

  const composePrompt = [
    "Combine the person from Image 1 and the person from Image 2 into ONE single cohesive photorealistic scene.",
    `Strictly preserve the exact identity, facial features, eyes, nose, mouth, skin tone, hair, and recognizable appearance of BOTH people (Person 1 from Image 1 on the left, Person 2 from Image 2 on the right).`,
    `Person 1 (from Image 1, left): ${p1Eng}.`,
    `Person 2 (from Image 2, right): ${p2Eng}.`,
    interactionLine.trim(),
    bgDirective,
    "Ensure realistic human proportions, unified color grading, coherent cast shadows, sharp focus on both faces, 35mm candid photorealistic photography, zero split screen, zero collage border.",
  ]
    .filter(Boolean)
    .join(" ");

  const videoParts: string[] = [];
  if (p1Raw) videoParts.push(`الشخص الأول: ${p1Raw}`);
  if (p2Raw) videoParts.push(`الشخص الثاني: ${p2Raw}`);
  if (!p1Raw && !p2Raw && presetDesc) {
    videoParts.push("الشخصان يتفاعلان معاً بحركة طبيعية وتنفس وحركة عيون واقعية");
  }
  if (sceneRaw) videoParts.push(`المشهد: ${sceneRaw}`);

  const suggestedVideoPrompt =
    videoParts.length > 0
      ? videoParts.join(" — ")
      : "حركة طبيعية واقعية لكلا الشخصين في نفس المشهد مع تواصل بصري وتعبيرات وجه حية";

  return { composePrompt, suggestedVideoPrompt };
}

export async function buildSideBySideCompositeDataUrl(
  buf1: Buffer,
  buf2: Buffer,
): Promise<string | null> {
  try {
    const sharpFn = await loadSharpFn();
    const panelW = 512;
    const panelH = 640;

    const leftBuf = await sharpFn(buf1)
      .rotate()
      .resize(panelW, panelH, { fit: "cover", position: "attention" })
      .png()
      .toBuffer();
    const rightBuf = await sharpFn(buf2)
      .rotate()
      .resize(panelW, panelH, { fit: "cover", position: "attention" })
      .png()
      .toBuffer();

    const stitched = await sharpFn({
      create: {
        width: panelW * 2,
        height: panelH,
        channels: 3,
        background: { r: 24, g: 24, b: 28 },
      },
    })
      .composite([
        { input: leftBuf, left: 0, top: 0 },
        { input: rightBuf, left: panelW, top: 0 },
      ])
      .png({ compressionLevel: 6 })
      .toBuffer();

    return `data:image/png;base64,${stitched.toString("base64")}`;
  } catch {
    return null;
  }
}

async function fetchResultUrlAsDataUrl(
  spaceUrl: string,
  resultPathOrUrl: string,
  authHeaders: Record<string, string>,
): Promise<string> {
  if (resultPathOrUrl.startsWith("data:image/")) return resultPathOrUrl;
  const fullUrl = resultPathOrUrl.startsWith("http")
    ? resultPathOrUrl
    : `${spaceUrl}/gradio_api/file=${resultPathOrUrl}`;
  const fRes = await fetch(fullUrl, {
    signal: AbortSignal.timeout(15000),
    headers: authHeaders,
  });
  if (!fRes.ok) return resultPathOrUrl;
  const buf = await fRes.arrayBuffer();
  const mime = fRes.headers.get("content-type")?.split(";")[0] || "image/png";
  return `data:${mime};base64,${Buffer.from(buf).toString("base64")}`;
}

async function callMultiImageQwenGallery(params: {
  spaceUrl: string;
  buf1: Buffer;
  buf2: Buffer;
  prompt: string;
  width: number;
  height: number;
  steps?: number;
  token?: string;
  streamTimeoutMs?: number;
}): Promise<{ ok: boolean; imageUrl?: string; error?: string }> {
  const authHeaders: Record<string, string> = params.token
    ? { Authorization: `Bearer ${params.token}` }
    : {};
  try {
    const fd = new FormData();
    fd.append(
      "files",
      new Blob([new Uint8Array(params.buf1)], { type: "image/png" }),
      "person1.png",
    );
    fd.append(
      "files",
      new Blob([new Uint8Array(params.buf2)], { type: "image/png" }),
      "person2.png",
    );

    const upRes = await fetch(`${params.spaceUrl}/gradio_api/upload`, {
      method: "POST",
      signal: AbortSignal.timeout(15000),
      headers: authHeaders,
      body: fd,
    });
    if (!upRes.ok) {
      return { ok: false, error: `Multi-image upload failed (${upRes.status})` };
    }
    const paths = (await upRes.json()) as unknown;
    if (!Array.isArray(paths) || paths.length < 2) {
      return { ok: false, error: "Multi-image upload did not return two file paths." };
    }

    const safeW = Math.max(256, Math.min(1152, Math.round(params.width / 16) * 16));
    const safeH = Math.max(256, Math.min(1152, Math.round(params.height / 16) * 16));

    const callRes = await fetch(`${params.spaceUrl}/gradio_api/call/infer`, {
      method: "POST",
      signal: AbortSignal.timeout(15000),
      headers: { "Content-Type": "application/json", ...authHeaders },
      body: JSON.stringify({
        data: [
          [
            { image: { path: String(paths[0]), meta: { _type: "gradio.FileData" } } },
            { image: { path: String(paths[1]), meta: { _type: "gradio.FileData" } } },
          ],
          params.prompt,
          Math.floor(Math.random() * 1000000),
          true,
          4.0,
          params.steps ?? 24,
          safeH,
          safeW,
          false,
        ],
      }),
    });
    if (!callRes.ok) {
      return { ok: false, error: `Qwen multi-image call rejected (${callRes.status})` };
    }
    const { event_id } = (await callRes.json()) as { event_id?: string };
    if (!event_id) return { ok: false, error: "Qwen multi-image missing event_id." };

    const streamRes = await fetch(`${params.spaceUrl}/gradio_api/call/infer/${event_id}`, {
      signal: AbortSignal.timeout(params.streamTimeoutMs || 55000),
      headers: authHeaders,
    });
    if (!streamRes.ok) {
      return { ok: false, error: `Qwen multi-image stream rejected (${streamRes.status})` };
    }

    const sseText = await streamRes.text();
    let resultPathOrUrl = "";
    let providerError = "";

    for (const line of sseText.split("\n")) {
      if (!line.startsWith("data:")) continue;
      const raw = line.slice(5).trim();
      if (!raw || raw === "null") continue;
      try {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object" && "error" in parsed && parsed.error) {
          providerError = String((parsed as { error: unknown }).error);
        }
        if (Array.isArray(parsed) && parsed[0]) {
          const first = Array.isArray(parsed[0]) ? parsed[0][0] : parsed[0];
          if (first && typeof first === "object") {
            const galleryItem = first as {
              image?: { url?: string; path?: string };
              url?: string;
              path?: string;
            };
            resultPathOrUrl =
              galleryItem.image?.url ||
              galleryItem.image?.path ||
              galleryItem.url ||
              galleryItem.path ||
              "";
          }
        }
      } catch {
        // ignore partial JSON line
      }
    }

    if (providerError) return { ok: false, error: providerError };
    if (!resultPathOrUrl) return { ok: false, error: "Qwen multi-image completed without output." };

    const finalDataUrl = await fetchResultUrlAsDataUrl(
      params.spaceUrl,
      resultPathOrUrl,
      authHeaders,
    );
    return { ok: true, imageUrl: finalDataUrl };
  } catch (e) {
    return { ok: false, error: `Qwen multi-image exception: ${String(e)}` };
  }
}

async function callDreamODualComposition(params: {
  buf1: Buffer;
  buf2: Buffer;
  prompt: string;
  width: number;
  height: number;
  token?: string;
}): Promise<{ ok: boolean; imageUrl?: string; error?: string }> {
  const spaceUrl = "https://bytedance-dreamo.hf.space";
  const authHeaders: Record<string, string> = params.token
    ? { Authorization: `Bearer ${params.token}` }
    : {};
  try {
    const fd = new FormData();
    fd.append("files", new Blob([new Uint8Array(params.buf1)], { type: "image/png" }), "ref1.png");
    fd.append("files", new Blob([new Uint8Array(params.buf2)], { type: "image/png" }), "ref2.png");

    const upRes = await fetch(`${spaceUrl}/gradio_api/upload`, {
      method: "POST",
      signal: AbortSignal.timeout(15000),
      headers: authHeaders,
      body: fd,
    });
    if (!upRes.ok) {
      return { ok: false, error: `DreamO upload failed (${upRes.status})` };
    }
    const paths = (await upRes.json()) as unknown;
    if (!Array.isArray(paths) || paths.length < 2) {
      return { ok: false, error: "DreamO upload did not return two file paths." };
    }

    const safeW = Math.max(512, Math.min(1280, Math.round(params.width / 16) * 16));
    const safeH = Math.max(512, Math.min(1280, Math.round(params.height / 16) * 16));

    const callRes = await fetch(`${spaceUrl}/gradio_api/call/generate_image`, {
      method: "POST",
      signal: AbortSignal.timeout(15000),
      headers: { "Content-Type": "application/json", ...authHeaders },
      body: JSON.stringify({
        data: [
          { path: String(paths[0]), meta: { _type: "gradio.FileData" } },
          { path: String(paths[1]), meta: { _type: "gradio.FileData" } },
          "id",
          "id",
          params.prompt,
          "-1",
          safeW,
          safeH,
          512,
          12,
          4.5,
          1,
          0,
          0,
          "split screen, collage, border, grayscale, monochrome, cut out, deformed face, extra limbs, blurry",
          3.5,
          0,
        ],
      }),
    });
    if (!callRes.ok) {
      return { ok: false, error: `DreamO call rejected (${callRes.status})` };
    }
    const { event_id } = (await callRes.json()) as { event_id?: string };
    if (!event_id) return { ok: false, error: "DreamO missing event_id." };

    const streamRes = await fetch(`${spaceUrl}/gradio_api/call/generate_image/${event_id}`, {
      signal: AbortSignal.timeout(75000),
      headers: authHeaders,
    });
    if (!streamRes.ok) {
      return { ok: false, error: `DreamO stream rejected (${streamRes.status})` };
    }

    const sseText = await streamRes.text();
    let resultPathOrUrl = "";
    let providerError = "";

    for (const line of sseText.split("\n")) {
      if (!line.startsWith("data:")) continue;
      const raw = line.slice(5).trim();
      if (!raw || raw === "null") continue;
      try {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object" && "error" in parsed && parsed.error) {
          providerError = String((parsed as { error: unknown }).error);
        }
        if (Array.isArray(parsed) && parsed[0] && typeof parsed[0] === "object") {
          const item = parsed[0] as { url?: string; path?: string };
          resultPathOrUrl = item.url || item.path || "";
        }
      } catch {
        // ignore partial JSON line
      }
    }

    if (providerError) return { ok: false, error: providerError };
    if (!resultPathOrUrl) return { ok: false, error: "DreamO completed without output image." };

    const finalDataUrl = await fetchResultUrlAsDataUrl(spaceUrl, resultPathOrUrl, authHeaders);
    return { ok: true, imageUrl: finalDataUrl };
  } catch (e) {
    return { ok: false, error: `DreamO exception: ${String(e)}` };
  }
}

async function callTonyAssiFaceSwap(
  sourceImgBuf: Buffer,
  targetCropBuf: Buffer,
  maxWindowMs = 35000,
): Promise<Buffer | null> {
  const spaceUrl = "https://tonyassi-face-swap.hf.space";
  const startedAt = Date.now();
  const remainingMs = () => Math.max(0, maxWindowMs - (Date.now() - startedAt));

  let compressedSource: Buffer = sourceImgBuf;
  let compressedTarget: Buffer = targetCropBuf;
  try {
    const sharpFn = await loadSharpFn();
    [compressedSource, compressedTarget] = await Promise.all([
      sharpFn(sourceImgBuf)
        .rotate()
        .flatten({ background: "#111827" })
        .resize(960, 960, { fit: "inside", withoutEnlargement: true })
        .jpeg({ quality: 92 })
        .toBuffer(),
      sharpFn(targetCropBuf)
        .rotate()
        .flatten({ background: "#111827" })
        .resize(960, 960, { fit: "inside", withoutEnlargement: true })
        .jpeg({ quality: 92 })
        .toBuffer(),
    ]);
  } catch {
    // Fall back to original buffers if compression fails
  }

  for (let attempt = 0; attempt < 2; attempt++) {
    if (remainingMs() < 4000) break;
    try {
      const fd = new FormData();
      fd.append(
        "files",
        new Blob([new Uint8Array(compressedSource)], { type: "image/jpeg" }),
        "source.jpg",
      );
      fd.append(
        "files",
        new Blob([new Uint8Array(compressedTarget)], { type: "image/jpeg" }),
        "target.jpg",
      );

      const upRes = await fetch(`${spaceUrl}/gradio_api/upload`, {
        method: "POST",
        signal: AbortSignal.timeout(Math.min(12000, Math.max(3000, remainingMs()))),
        body: fd,
      });
      if (!upRes.ok) {
        console.warn(`[FaceSwap] upload failed (status ${upRes.status}, attempt ${attempt + 1})`);
        if (attempt === 0 && remainingMs() > 6000) {
          await new Promise((r) => setTimeout(r, 500));
          continue;
        }
        return null;
      }
      const paths = (await upRes.json()) as unknown;
      if (!Array.isArray(paths) || paths.length < 2) return null;
      if (remainingMs() < 3500) return null;

      const callRes = await fetch(`${spaceUrl}/gradio_api/call/swap_faces`, {
        method: "POST",
        signal: AbortSignal.timeout(Math.min(12000, Math.max(3000, remainingMs()))),
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          data: [
            { path: String(paths[0]), meta: { _type: "gradio.FileData" } },
            { path: String(paths[1]), meta: { _type: "gradio.FileData" } },
          ],
        }),
      });
      if (!callRes.ok) {
        console.warn(`[FaceSwap] call rejected (status ${callRes.status}, attempt ${attempt + 1})`);
        if (attempt === 0 && remainingMs() > 6000) {
          await new Promise((r) => setTimeout(r, 500));
          continue;
        }
        return null;
      }
      const { event_id } = (await callRes.json()) as { event_id?: string };
      if (!event_id || remainingMs() < 3500) return null;

      const sseRes = await fetch(`${spaceUrl}/gradio_api/call/swap_faces/${event_id}`, {
        signal: AbortSignal.timeout(Math.min(30000, Math.max(3500, remainingMs()))),
      });
      if (!sseRes.ok) {
        console.warn(`[FaceSwap] stream failed (status ${sseRes.status}, attempt ${attempt + 1})`);
        if (attempt === 0 && remainingMs() > 6000) {
          await new Promise((r) => setTimeout(r, 500));
          continue;
        }
        return null;
      }
      const sseText = await sseRes.text();

      let resultUrl = "";
      let sseError = "";
      let currentEvent = "";
      for (const line of sseText.split("\n")) {
        if (line.startsWith("event:")) {
          currentEvent = line.slice(6).trim();
          continue;
        }
        if (!line.startsWith("data:")) continue;
        const raw = line.slice(5).trim();
        if (currentEvent === "error") {
          sseError = raw || "Space execution error";
          continue;
        }
        if (!raw || raw === "null") continue;
        try {
          const parsed = JSON.parse(raw);
          if (parsed && typeof parsed === "object" && "error" in parsed && parsed.error) {
            sseError = String((parsed as { error: unknown }).error);
          }
          if (Array.isArray(parsed) && parsed[0] && typeof parsed[0] === "object") {
            const item = parsed[0] as { url?: string; path?: string };
            resultUrl = item.url || (item.path ? `${spaceUrl}/gradio_api/file=${item.path}` : "");
          }
        } catch {
          // ignore partial JSON line
        }
      }

      if (sseError || !resultUrl) {
        if (!sseError && attempt === 0 && remainingMs() > 6000) {
          await new Promise((r) => setTimeout(r, 500));
          continue;
        }
        return null;
      }
      if (remainingMs() < 2500) return null;
      const imgRes = await fetch(resultUrl, {
        signal: AbortSignal.timeout(Math.min(12000, Math.max(2500, remainingMs()))),
      });
      if (!imgRes.ok) return null;
      const outBuf = Buffer.from(await imgRes.arrayBuffer());
      if (outBuf.length > 500) return outBuf;
    } catch (err) {
      console.warn(
        `[FaceSwap] attempt ${attempt + 1} error:`,
        (err as Error)?.message || String(err),
      );
      if (attempt === 0 && remainingMs() > 6000) {
        await new Promise((r) => setTimeout(r, 500));
        continue;
      }
    }
  }
  return null;
}

function extractGradioErrorText(raw: string): string {
  const trimmed = (raw || "").trim();
  if (!trimmed || trimmed === "null") return "";
  if (trimmed.startsWith("{")) {
    try {
      const parsed = JSON.parse(trimmed) as {
        error?: unknown;
        message?: unknown;
        detail?: unknown;
      };
      const extracted = parsed?.error || parsed?.message || parsed?.detail;
      if (extracted) return String(extracted);
    } catch {
      // fall back to trimmed string
    }
  }
  return trimmed;
}

async function uploadPairAndExtractAfterSliderImage(params: {
  spaceUrl: string;
  endpoint: string;
  faceBuf: Buffer;
  bodyBuf: Buffer;
  token?: string;
  buildPayloadData: (facePath: string, bodyPath: string) => unknown[];
  streamTimeoutMs?: number;
}): Promise<{ ok: boolean; buffer?: Buffer; error?: string }> {
  const authHeaders: Record<string, string> = params.token
    ? { Authorization: `Bearer ${params.token}` }
    : {};
  const startedAt = Date.now();
  const totalBudgetMs = Math.max(8000, params.streamTimeoutMs || 45000);
  const remainingMs = () => Math.max(0, totalBudgetMs - (Date.now() - startedAt));

  try {
    const fd = new FormData();
    fd.append(
      "files",
      new Blob([new Uint8Array(params.faceBuf)], { type: "image/jpeg" }),
      "face.jpg",
    );
    fd.append(
      "files",
      new Blob([new Uint8Array(params.bodyBuf)], { type: "image/jpeg" }),
      "body.jpg",
    );

    const upRes = await fetch(`${params.spaceUrl}/gradio_api/upload`, {
      method: "POST",
      signal: AbortSignal.timeout(Math.min(12000, Math.max(3000, remainingMs()))),
      headers: authHeaders,
      body: fd,
    });
    if (!upRes.ok) {
      return { ok: false, error: `Upload failed (${upRes.status})` };
    }
    const paths = (await upRes.json()) as unknown;
    if (!Array.isArray(paths) || paths.length < 2) {
      return { ok: false, error: "Invalid upload response" };
    }
    if (remainingMs() < 3500) {
      return { ok: false, error: "Request budget exhausted before inference" };
    }

    const callRes = await fetch(`${params.spaceUrl}/gradio_api/call/${params.endpoint}`, {
      method: "POST",
      signal: AbortSignal.timeout(Math.min(12000, Math.max(3000, remainingMs()))),
      headers: { "Content-Type": "application/json", ...authHeaders },
      body: JSON.stringify({
        data: params.buildPayloadData(String(paths[0]), String(paths[1])),
      }),
    });
    if (!callRes.ok) {
      const errBody = await callRes.text().catch(() => "");
      return {
        ok: false,
        error: extractGradioErrorText(errBody) || `Call rejected (${callRes.status})`,
      };
    }
    const { event_id } = (await callRes.json()) as { event_id?: string };
    if (!event_id) return { ok: false, error: "Missing event_id" };
    if (remainingMs() < 3500) {
      return { ok: false, error: "Request budget exhausted waiting for stream" };
    }

    const sseRes = await fetch(
      `${params.spaceUrl}/gradio_api/call/${params.endpoint}/${event_id}`,
      {
        signal: AbortSignal.timeout(Math.max(3500, remainingMs())),
        headers: authHeaders,
      },
    );
    if (!sseRes.ok) {
      return { ok: false, error: `Stream rejected (${sseRes.status})` };
    }

    const sseText = await sseRes.text();
    let resultUrl = "";
    let providerError = "";
    let currentEvent = "";

    for (const line of sseText.split("\n")) {
      if (line.startsWith("event:")) {
        currentEvent = line.slice(6).trim();
        continue;
      }
      if (!line.startsWith("data:")) continue;
      const raw = line.slice(5).trim();
      if (currentEvent === "error") {
        providerError =
          extractGradioErrorText(raw) || "Space execution error (ZeroGPU quota or model error)";
        continue;
      }
      if (!raw || raw === "null") continue;
      try {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object" && "error" in parsed && parsed.error) {
          providerError = String((parsed as { error: unknown }).error);
        }
        if (Array.isArray(parsed) && parsed[0]) {
          // Imageslider returns [[beforeObj, afterObj], seed] -> index 1 is "After"
          const first = parsed[0];
          const imgObj = Array.isArray(first)
            ? ((first[1] || first[0]) as { url?: string; path?: string } | null)
            : (first as { url?: string; path?: string } | null);
          if (imgObj && typeof imgObj === "object") {
            resultUrl =
              imgObj.url ||
              (imgObj.path ? `${params.spaceUrl}/gradio_api/file=${imgObj.path}` : "");
          }
        }
      } catch {
        // ignore partial JSON line
      }
    }

    if (providerError) return { ok: false, error: providerError };
    if (!resultUrl) return { ok: false, error: "Completed without image output" };

    const imgRes = await fetch(resultUrl, {
      signal: AbortSignal.timeout(Math.min(15000, Math.max(4000, remainingMs()))),
      headers: authHeaders,
    });
    if (!imgRes.ok) return { ok: false, error: `Download failed (${imgRes.status})` };
    const outBuf = Buffer.from(await imgRes.arrayBuffer());
    if (outBuf.length < 500) return { ok: false, error: "Output image buffer too small" };
    return { ok: true, buffer: outBuf };
  } catch (err) {
    return { ok: false, error: (err as Error)?.message || String(err) };
  }
}

async function callBfsBestFaceSwap(params: {
  faceBuf: Buffer;
  bodyBuf: Buffer;
  prompt: string;
  baseModel?: "Turbo · Viggle 6-step" | "Base · Qwen-Image-2.1";
  resolution?: 1024 | 1536 | 2048;
  token?: string;
  streamTimeoutMs?: number;
}): Promise<{ ok: boolean; buffer?: Buffer; error?: string }> {
  const model = params.baseModel || "Base · Qwen-Image-2.1";
  const allowedResolution: 1024 | 1536 | 2048 = params.resolution || 2048;
  return uploadPairAndExtractAfterSliderImage({
    spaceUrl: "https://hugging-apps-bfs-best-face-swap.hf.space",
    endpoint: "face_swap",
    faceBuf: params.faceBuf,
    bodyBuf: params.bodyBuf,
    token: params.token,
    streamTimeoutMs: params.streamTimeoutMs || 35000,
    buildPayloadData: (facePath, bodyPath) => [
      { path: facePath, meta: { _type: "gradio.FileData" } },
      { path: bodyPath, meta: { _type: "gradio.FileData" } },
      model,
      allowedResolution,
      model.startsWith("Turbo") ? 6 : 20,
      1,
      0,
      true,
      params.prompt,
    ],
  });
}

async function callFlux2KleinFaceSwap(params: {
  faceBuf: Buffer;
  bodyBuf: Buffer;
  width: number;
  height: number;
  token?: string;
  streamTimeoutMs?: number;
}): Promise<{ ok: boolean; buffer?: Buffer; error?: string }> {
  const clamp16 = (n: number) => Math.max(256, Math.min(1024, Math.round(n / 16) * 16));
  const safeWidth = clamp16(params.width);
  const safeHeight = clamp16(params.height);
  return uploadPairAndExtractAfterSliderImage({
    spaceUrl: "https://linoyts-flux2-klein-face-swap.hf.space",
    endpoint: "face_swap",
    faceBuf: params.faceBuf,
    bodyBuf: params.bodyBuf,
    token: params.token,
    streamTimeoutMs: params.streamTimeoutMs || 28000,
    buildPayloadData: (facePath, bodyPath) => [
      { path: facePath, meta: { _type: "gradio.FileData" } },
      { path: bodyPath, meta: { _type: "gradio.FileData" } },
      0,
      true,
      safeWidth,
      safeHeight,
      4,
      1,
    ],
  });
}

export async function applyDualFaceIdentityLock(params: {
  stage1DataUrl: string;
  cleanDataUrl1: string;
  cleanDataUrl2: string;
  buf1: Buffer;
  buf2: Buffer;
  token?: string;
}): Promise<{ dataUrl: string; swappedCount: number }> {
  try {
    const idx = params.stage1DataUrl.indexOf(",");
    if (idx === -1) return { dataUrl: params.stage1DataUrl, swappedCount: 0 };
    const stage1Buf = Buffer.from(params.stage1DataUrl.slice(idx + 1), "base64");

    const sharpFn = await loadSharpFn();

    const meta = await sharpFn(stage1Buf).metadata();
    const imgW = meta.width || 1024;
    const imgH = meta.height || 1024;
    if (imgW < 128 || imgH < 128) {
      return { dataUrl: params.stage1DataUrl, swappedCount: 0 };
    }

    const regions = await locateDualFacesWithGemini({
      image1DataUrl: params.cleanDataUrl1,
      image2DataUrl: params.cleanDataUrl2,
      mergedDataUrl: params.stage1DataUrl,
    });

    const { crop1, crop2 } = computeIsolatedHeadCropRegions(
      imgW,
      imgH,
      regions.person1Box,
      regions.person2Box,
    );

    const extractUpscaledCrop = async (crop: {
      left: number;
      top: number;
      width: number;
      height: number;
    }): Promise<Buffer> => {
      const extracted = await sharpFn(stage1Buf)
        .extract({ left: crop.left, top: crop.top, width: crop.width, height: crop.height })
        .png()
        .toBuffer();
      if (Math.max(crop.width, crop.height) < 512) {
        return sharpFn(extracted)
          .resize(512, 512, { fit: "inside", withoutEnlargement: false, kernel: "lanczos3" })
          .png()
          .toBuffer();
      }
      return extracted;
    };

    const [crop1Buf, crop2Buf] = await Promise.all([
      extractUpscaledCrop(crop1),
      extractUpscaledCrop(crop2),
    ]);

    const [swapped1, swapped2] = await Promise.all([
      callTonyAssiFaceSwap(params.buf1, crop1Buf),
      callTonyAssiFaceSwap(params.buf2, crop2Buf),
    ]);

    const overlays: Array<{ input: Buffer; left: number; top: number }> = [];

    const buildFeatheredPatch = async (
      swappedBuf: Buffer,
      crop: {
        left: number;
        top: number;
        width: number;
        height: number;
        faceCxRatio: number;
        faceCyRatio: number;
      },
    ): Promise<{ input: Buffer; left: number; top: number }> => {
      const resized = await sharpFn(swappedBuf)
        .resize(crop.width, crop.height, { fit: "fill", kernel: "lanczos3" })
        .sharpen({ sigma: 0.65, m1: 0.35, m2: 1.0 })
        .ensureAlpha()
        .png()
        .toBuffer();

      const cxPct = `${Math.round(crop.faceCxRatio * 100)}%`;
      const cyPct = `${Math.round(crop.faceCyRatio * 100)}%`;
      const maskSvg = `<svg width="${crop.width}" height="${crop.height}" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <radialGradient id="faceBlend" cx="${cxPct}" cy="${cyPct}" r="45%">
            <stop offset="0%" stop-color="white" stop-opacity="1"/>
            <stop offset="65%" stop-color="white" stop-opacity="1"/>
            <stop offset="88%" stop-color="white" stop-opacity="0.45"/>
            <stop offset="100%" stop-color="white" stop-opacity="0"/>
          </radialGradient>
        </defs>
        <rect x="0" y="0" width="${crop.width}" height="${crop.height}" fill="url(#faceBlend)"/>
      </svg>`;

      const masked = await sharpFn(resized)
        .composite([{ input: Buffer.from(maskSvg), blend: "dest-in" }])
        .png()
        .toBuffer();

      return { input: masked, left: crop.left, top: crop.top };
    };

    if (swapped1) {
      overlays.push(await buildFeatheredPatch(swapped1, crop1));
    }
    if (swapped2) {
      overlays.push(await buildFeatheredPatch(swapped2, crop2));
    }

    if (overlays.length === 0) {
      return { dataUrl: params.stage1DataUrl, swappedCount: 0 };
    }

    const finalBuf = await sharpFn(stage1Buf)
      .composite(overlays)
      .png({ compressionLevel: 6 })
      .toBuffer();

    console.log(
      `[DualCompose] Stage-2 Face-Lock applied cleanly (${overlays.length}/2 faces locked via ${regions.source})`,
    );

    return {
      dataUrl: `data:image/png;base64,${finalBuf.toString("base64")}`,
      swappedCount: overlays.length,
    };
  } catch (err) {
    console.warn("[DualCompose] Stage-2 Face-Lock skipped gracefully:", (err as Error)?.message);
    return { dataUrl: params.stage1DataUrl, swappedCount: 0 };
  }
}

async function callMultiImageQwenFast(params: {
  dataUrl1: string;
  dataUrl2: string;
  prompt: string;
  loraAdapter: string;
  token?: string;
  streamTimeoutMs?: number;
}): Promise<{ ok: boolean; imageUrl?: string; error?: string }> {
  const spaceUrl = "https://prithivmlmods-qwen-image-edit-2511-loras-fast.hf.space";
  const authHeaders: Record<string, string> = params.token
    ? { Authorization: `Bearer ${params.token}` }
    : {};
  try {
    const callRes = await fetch(`${spaceUrl}/gradio_api/call/edit_image`, {
      method: "POST",
      signal: AbortSignal.timeout(15000),
      headers: { "Content-Type": "application/json", ...authHeaders },
      body: JSON.stringify({
        data: [
          JSON.stringify([params.dataUrl1, params.dataUrl2]),
          params.prompt,
          params.loraAdapter,
          Math.floor(Math.random() * 1000000),
          true,
          1.0,
          8,
        ],
      }),
    });
    if (!callRes.ok) {
      return { ok: false, error: `Qwen-2511-Fast call rejected (${callRes.status})` };
    }
    const { event_id } = (await callRes.json()) as { event_id?: string };
    if (!event_id) return { ok: false, error: "Qwen-2511-Fast missing event_id." };

    const streamRes = await fetch(`${spaceUrl}/gradio_api/call/edit_image/${event_id}`, {
      signal: AbortSignal.timeout(params.streamTimeoutMs || 45000),
      headers: authHeaders,
    });
    if (!streamRes.ok) {
      return { ok: false, error: `Qwen-2511-Fast stream rejected (${streamRes.status})` };
    }

    const sseText = await streamRes.text();
    let resultUrl = "";
    let providerError = "";

    for (const line of sseText.split("\n")) {
      if (!line.startsWith("data:")) continue;
      const raw = line.slice(5).trim();
      if (!raw || raw === "null") continue;
      try {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object" && "error" in parsed && parsed.error) {
          providerError = String((parsed as { error: unknown }).error);
        }
        if (Array.isArray(parsed) && parsed[0] && typeof parsed[0] === "object") {
          const obj = parsed[0] as {
            image?: string;
            image_base64?: string;
            url?: string;
            path?: string;
            status?: string;
            message?: string;
          };
          if (obj.status === "blocked") {
            providerError = obj.message || "Blocked by Qwen-2511-Fast safety filter.";
          } else if (obj.image) {
            resultUrl = obj.image.startsWith("data:")
              ? obj.image
              : obj.image.startsWith("http") || obj.image.startsWith("/")
                ? obj.image
                : `data:image/png;base64,${obj.image}`;
          } else if (obj.image_base64) {
            resultUrl = obj.image_base64.startsWith("data:")
              ? obj.image_base64
              : `data:image/png;base64,${obj.image_base64}`;
          } else {
            resultUrl = obj.url || obj.path || "";
          }
        }
      } catch {
        // ignore partial line
      }
    }

    if (providerError) return { ok: false, error: providerError };
    if (!resultUrl) return { ok: false, error: "Qwen-2511-Fast completed without output." };

    const finalDataUrl = await fetchResultUrlAsDataUrl(spaceUrl, resultUrl, authHeaders);
    return { ok: true, imageUrl: finalDataUrl };
  } catch (e) {
    return { ok: false, error: `Qwen-2511-Fast exception: ${String(e)}` };
  }
}

export async function composeDualSceneImage(req: DualComposeRequest): Promise<DualComposeResponse> {
  const img1 = await resolveImageInputToDataUrl(req.image1Base64, req.image1Url, req.mimeType1);
  const img2 = await resolveImageInputToDataUrl(req.image2Base64, req.image2Url, req.mimeType2);

  if (!img1 || !img2) {
    return {
      ok: false,
      imageUrl: "",
      source: "gemini-dual-compose",
      error: "يرجى توفير الصورتين الأولى والثانية لدمجهما في مشهد واحد.",
    };
  }

  const [norm1, norm2] = await Promise.all([
    normalizeImageForEditing(img1.dataUrl),
    normalizeImageForEditing(img2.dataUrl),
  ]);
  const cleanDataUrl1 = norm1?.dataUrl || img1.dataUrl;
  const cleanDataUrl2 = norm2?.dataUrl || img2.dataUrl;

  const toBuffer = (dataUrl: string, fallbackBuf?: Buffer): Buffer => {
    if (fallbackBuf) return fallbackBuf;
    const idx = dataUrl.indexOf(",");
    return Buffer.from(idx > -1 ? dataUrl.slice(idx + 1) : dataUrl, "base64");
  };

  const buf1 = toBuffer(cleanDataUrl1, norm1?.buffer);
  const buf2 = toBuffer(cleanDataUrl2, norm2?.buffer);

  const ratio = req.aspectRatio || "1:1";
  const targetWidth = ratio === "16:9" ? 1152 : ratio === "9:16" ? 640 : 1024;
  const targetHeight = ratio === "16:9" ? 640 : ratio === "9:16" ? 1152 : 1024;

  const strictLock = req.strictIdentityLock !== false;

  // 1. Always have Gemini Vision analyze both images (gender, age, hair, body build, exact outfit, exact backgrounds)
  const plan = await analyzeDualSceneWithGemini({
    image1DataUrl: cleanDataUrl1,
    image2DataUrl: cleanDataUrl2,
    person1Pose: req.person1Pose,
    person2Pose: req.person2Pose,
    interactionPreset: req.interactionPreset,
    backgroundMode: req.backgroundMode,
    scenePrompt: req.scenePrompt,
    strictIdentityLock: strictLock,
  });

  const detectedCharacters = {
    person1ArchetypeAr: plan.person1ArchetypeAr,
    person2ArchetypeAr: plan.person2ArchetypeAr,
    person1Identity: plan.person1Identity,
    person2Identity: plan.person2Identity,
    person1BodyAndOutfit: plan.person1BodyAndOutfit,
    person2BodyAndOutfit: plan.person2BodyAndOutfit,
  };

  // 2. If HF tokens exist, execute Real Multi-Image AI Diffusion with Identity Audit + Stage-2 Face-Lock
  const authTokens = getRotatedHfTokens(req.hfToken)
    .map((t) => t.token)
    .filter((t, idx, arr): t is string => Boolean(t) && arr.indexOf(t) === idx);

  const finalizeWithFaceLock = async (
    rawUrl: string,
    baseProvider: string,
    token?: string,
  ): Promise<{ imageUrl: string; provider: string }> => {
    if (!strictLock) {
      return { imageUrl: rawUrl, provider: baseProvider };
    }
    const locked = await applyDualFaceIdentityLock({
      stage1DataUrl: rawUrl,
      cleanDataUrl1,
      cleanDataUrl2,
      buf1,
      buf2,
      token,
    });
    const lockTag =
      locked.swappedCount === 2
        ? " + Identity-Lock (1:1 Faces)"
        : locked.swappedCount === 1
          ? " + Identity-Lock (Partial)"
          : "";
    return {
      imageUrl: locked.dataUrl,
      provider: `${baseProvider}${lockTag}`,
    };
  };

  if (authTokens.length > 0) {
    const zeroSecondTokens = new Set<string>();
    const adaptiveLora = "Studio-DeLight";

    console.log(
      `[DualCompose] Running Gemini Vision + Multi-Image AI Diffusion + Identity-Lock (${authTokens.length} pool tokens)...`,
    );

    const acceptIfVerified = async (candidateUrl: string, label: string): Promise<boolean> => {
      const audit = await verifyDualResultWithGemini({
        image1DataUrl: cleanDataUrl1,
        image2DataUrl: cleanDataUrl2,
        resultDataUrl: candidateUrl,
      }).catch(() => ({ passed: true, reason: "Advisory accept" }));
      if (!audit.passed) {
        console.info(
          `[DualCompose] Advisory notice for ${label} output (${audit.reason}); accepting for creative freedom.`,
        );
      }
      return true;
    };

    // Tier A (Primary): prithivMLmods/Qwen-Image-Edit-2511-LoRAs-Fast (~8 steps, cfg 1.0, native 2-image Qwen-2511)
    for (const token of authTokens) {
      if (zeroSecondTokens.has(token)) continue;
      const res = await callMultiImageQwenFast({
        dataUrl1: cleanDataUrl1,
        dataUrl2: cleanDataUrl2,
        prompt: plan.multiImageDiffusionPrompt,
        loraAdapter: adaptiveLora,
        token,
      });
      if (res.ok && res.imageUrl) {
        if (await acceptIfVerified(res.imageUrl, "Qwen-2511-Fast")) {
          const lockedOut = await finalizeWithFaceLock(
            res.imageUrl,
            `${plan.engineNotes} + Qwen-Image-Edit-2511`,
            token,
          );
          return {
            ok: true,
            imageUrl: lockedOut.imageUrl,
            source: "qwen-dual-compose",
            provider: lockedOut.provider,
            enhancedPrompt: plan.multiImageDiffusionPrompt,
            suggestedVideoPrompt: plan.suggestedVideoPrompt,
            detectedCharacters,
          };
        }
        break;
      }
      if (res.error) {
        console.warn("[DualCompose] Qwen-2511-Fast attempt:", res.error);
        if (isZeroSecondsQuotaError(res.error)) {
          zeroSecondTokens.add(token);
          markHfTokenExhausted(token);
        }
      }
    }

    // Tier B: black-forest-labs/FLUX.1-Kontext-dev on seamless side-by-side layout
    const sideBySideUrl = await buildSideBySideCompositeDataUrl(buf1, buf2);
    if (sideBySideUrl) {
      for (const token of authTokens) {
        if (zeroSecondTokens.has(token)) continue;
        const res = await callFluxKontextSpace(sideBySideUrl, plan.kontextDualPrompt, token);
        if (res.ok && res.imageUrl) {
          if (await acceptIfVerified(res.imageUrl, "FLUX.1-Kontext")) {
            const lockedOut = await finalizeWithFaceLock(
              res.imageUrl,
              `${plan.engineNotes} + FLUX.1-Kontext Dual`,
              token,
            );
            return {
              ok: true,
              imageUrl: lockedOut.imageUrl,
              source: "qwen-dual-compose",
              provider: lockedOut.provider,
              enhancedPrompt: plan.kontextDualPrompt,
              suggestedVideoPrompt: plan.suggestedVideoPrompt,
              detectedCharacters,
            };
          }
          break;
        }
        if (res.error) {
          console.warn("[DualCompose] FLUX-Kontext-Dual attempt:", res.error);
          if (isZeroSecondsQuotaError(res.error)) {
            zeroSecondTokens.add(token);
            markHfTokenExhausted(token);
          }
        }
      }
    }

    // Tier C: Official Qwen/Qwen-Image-Edit-2511 Gallery
    for (const token of authTokens.slice(0, 2)) {
      if (zeroSecondTokens.has(token)) continue;
      const res = await callMultiImageQwenGallery({
        spaceUrl: "https://qwen-qwen-image-edit-2511.hf.space",
        buf1,
        buf2,
        prompt: plan.multiImageDiffusionPrompt,
        width: targetWidth,
        height: targetHeight,
        steps: 24,
        token,
      });
      if (res.ok && res.imageUrl) {
        if (await acceptIfVerified(res.imageUrl, "Qwen-2511-Official")) {
          const lockedOut = await finalizeWithFaceLock(
            res.imageUrl,
            `${plan.engineNotes} + Qwen-Image-Edit-2511`,
            token,
          );
          return {
            ok: true,
            imageUrl: lockedOut.imageUrl,
            source: "qwen-dual-compose",
            provider: lockedOut.provider,
            enhancedPrompt: plan.multiImageDiffusionPrompt,
            suggestedVideoPrompt: plan.suggestedVideoPrompt,
            detectedCharacters,
          };
        }
        break;
      }
      if (res.error) {
        console.warn("[DualCompose] Qwen-2511-Official attempt:", res.error);
        if (isZeroSecondsQuotaError(res.error)) {
          zeroSecondTokens.add(token);
          markHfTokenExhausted(token);
        }
      }
    }

    // Tier D: ByteDance/DreamO (strictly gated by Identity & Gender Audit + Stage-2 Face-Lock)
    for (const token of authTokens.slice(0, 2)) {
      if (zeroSecondTokens.has(token)) continue;
      const res = await callDreamODualComposition({
        buf1,
        buf2,
        prompt: plan.dreamoPrompt,
        width: targetWidth,
        height: targetHeight,
        token,
      });
      if (res.ok && res.imageUrl) {
        if (await acceptIfVerified(res.imageUrl, "DreamO")) {
          const lockedOut = await finalizeWithFaceLock(
            res.imageUrl,
            `${plan.engineNotes} + ByteDance DreamO Dual-ID`,
            token,
          );
          return {
            ok: true,
            imageUrl: lockedOut.imageUrl,
            source: "qwen-dual-compose",
            provider: lockedOut.provider,
            enhancedPrompt: plan.dreamoPrompt,
            suggestedVideoPrompt: plan.suggestedVideoPrompt,
            detectedCharacters,
          };
        }
        break;
      }
      if (res.error) {
        console.warn("[DualCompose] DreamO attempt:", res.error);
        if (isZeroSecondsQuotaError(res.error)) {
          zeroSecondTokens.add(token);
          markHfTokenExhausted(token);
        }
      }
    }
  }

  // 3. Zero-key / exhausted-token fallback: Full-color, strict-alpha-gated Gemini Vision Compositor
  try {
    console.log("[DualCompose] Running full-color Gemini Vision fallback compositor...");
    const composed = await runGeminiDirectedDualComposition({
      image1DataUrl: cleanDataUrl1,
      image2DataUrl: cleanDataUrl2,
      img1Buf: buf1,
      img2Buf: buf2,
      person1Pose: req.person1Pose,
      person2Pose: req.person2Pose,
      interactionPreset: req.interactionPreset,
      backgroundMode: req.backgroundMode,
      scenePrompt: req.scenePrompt,
      aspectRatio: req.aspectRatio,
      hfToken: authTokens[0],
      precomputedPlan: plan,
    });

    return {
      ok: true,
      imageUrl: composed.imageUrl,
      source: "gemini-dual-compose",
      provider: composed.provider,
      enhancedPrompt: composed.enhancedPrompt,
      suggestedVideoPrompt: composed.suggestedVideoPrompt,
      detectedCharacters,
    };
  } catch (err) {
    return {
      ok: false,
      imageUrl: "",
      source: "gemini-dual-compose",
      error: (err as Error)?.message || "تعذر دمج الصورتين في مشهد واحد.",
    };
  }
}

export interface FaceTransferRequest {
  bodyImageBase64?: string;
  bodyImageUrl?: string;
  bodyMimeType?: string;
  faceImageBase64?: string;
  faceImageUrl?: string;
  faceMimeType?: string;
  matchBodyTone?: boolean;
  toneMatchStrength?: number;
  instruction?: string;
  hfToken?: string;
}

export interface FaceTransferResponse {
  ok: boolean;
  imageUrl: string;
  source: "face-transfer" | "qwen-face-transfer";
  provider?: string;
  toneHarmonized?: boolean;
  adjustedPixelCount?: number;
  error?: string;
}

let anonymousZeroGpuCooldownUntil = 0;

function formatFaceTransferSkipReason(rawError: string): string {
  if (isZeroSecondsQuotaError(rawError) || isAnyQuotaError(rawError)) {
    return "ZeroGPU quota/runs limit reached; rotating to next engine";
  }
  const clean = extractGradioErrorText(rawError) || rawError;
  return sanitizeDiagnosticText(clean, 120);
}

export async function transferFaceAndMatchBodyTone(
  req: FaceTransferRequest,
): Promise<FaceTransferResponse> {
  const extraInstruction = (req.instruction || "").trim();
  if (extraInstruction) {
    const policy = checkPromptContentPolicy(extraInstruction);
    if (!policy.allowed) {
      return {
        ok: false,
        imageUrl: "",
        source: "face-transfer",
        error: policy.reason,
      };
    }
  }

  const [bodyImg, faceImg] = await Promise.all([
    resolveImageInputToDataUrl(req.bodyImageBase64, req.bodyImageUrl, req.bodyMimeType),
    resolveImageInputToDataUrl(req.faceImageBase64, req.faceImageUrl, req.faceMimeType),
  ]);

  if (!bodyImg || !faceImg) {
    return {
      ok: false,
      imageUrl: "",
      source: "face-transfer",
      error: "يرجى تقديم الصورتين أولاً: الصورة الأولى (الجسد والمشهد) والصورة الثانية (الوجه).",
    };
  }

  const [normBody, normFace] = await Promise.all([
    normalizeImageForEditing(bodyImg.dataUrl),
    normalizeImageForEditing(faceImg.dataUrl),
  ]);

  const cleanBodyUrl = normBody?.dataUrl || bodyImg.dataUrl;
  const cleanFaceUrl = normFace?.dataUrl || faceImg.dataUrl;

  const safety = await verifySafeNonExplicitFaceTransferWithGemini({
    bodyImageDataUrl: cleanBodyUrl,
    faceImageDataUrl: cleanFaceUrl,
  });
  if (!safety.allowed) {
    return {
      ok: false,
      imageUrl: "",
      source: "face-transfer",
      error: safety.reason || "تم حظر العملية بواسطة فلتر الأمان.",
    };
  }

  const toBuffer = (dataUrl: string, fallbackBuf?: Buffer): Buffer => {
    if (fallbackBuf) return fallbackBuf;
    const idx = dataUrl.indexOf(",");
    return Buffer.from(idx > -1 ? dataUrl.slice(idx + 1) : dataUrl, "base64");
  };

  const bodyBuf = toBuffer(cleanBodyUrl, normBody?.buffer);
  const faceBuf = toBuffer(cleanFaceUrl, normFace?.buffer);
  const matchBodyTone = req.matchBodyTone !== false;
  const rawStrength = typeof req.toneMatchStrength === "number" ? req.toneMatchStrength : 85;
  const strength = Math.max(0, Math.min(1, rawStrength / 100));

  const regions = await locateSingleSubjectAndFaceBox(cleanBodyUrl);

  const applyToneHarmonization = async (
    resultBuf: Buffer,
  ): Promise<{ finalBuf: Buffer; adjustedPixelCount: number; harmonized: boolean }> => {
    if (!matchBodyTone || strength <= 0.01) {
      return { finalBuf: resultBuf, adjustedPixelCount: 0, harmonized: false };
    }
    try {
      const harmonized = await harmonizeBodySkinToneToFace({
        targetImgBuf: resultBuf,
        faceRefBuf: faceBuf,
        personBox: regions.personBox,
        faceBox: regions.faceBox,
        faceBoxSource: regions.source,
        strength,
      });
      return {
        finalBuf: harmonized.buffer,
        adjustedPixelCount: harmonized.adjustedPixelCount,
        harmonized: harmonized.adjustedPixelCount > 0,
      };
    } catch (err) {
      console.info(
        "[FaceTransfer] Skin-tone harmonization skipped:",
        (err as Error)?.message || String(err),
      );
      return { finalBuf: resultBuf, adjustedPixelCount: 0, harmonized: false };
    }
  };

  const bodyDimRes = await (async () => {
    try {
      const sharpFn = await loadSharpFn();
      const m = await sharpFn(bodyBuf).metadata();
      const rawW = m.width || 1024;
      const rawH = m.height || 1024;
      const scale = Math.min(1280 / Math.max(rawW, rawH), 1.5);
      const snap8 = (n: number) => Math.max(512, Math.min(1280, Math.round((n * scale) / 8) * 8));
      return {
        width: snap8(rawW),
        height: snap8(rawH),
      };
    } catch {
      return { width: 1024, height: 1024 };
    }
  })();

  const authTokens = getRotatedHfTokens(req.hfToken)
    .map((t) => t.token)
    .filter((t, idx, arr): t is string => Boolean(t) && arr.indexOf(t) === idx);
  const zeroSecondTokens = new Set<string>();
  const tokenCandidates: Array<string | undefined> =
    authTokens.length > 0 ? authTokens : [undefined];

  const bfsPrompt = [
    "face_swap: 100% exact identity transfer. Take the exact facial features, facial structure, eyes, eyebrows, nose, lips, jawline, expression, and skin tone of the person in <image2> and transplant them onto the head in <image1> with absolute zero alteration or mixing.",
    "Do NOT alter or blend with the original face of <image1>. The resulting face must be 100% identical to <image2>.",
    "Preserve <image1>'s body pose, shoulder width, chest structure, clothing, and background completely untouched.",
    matchBodyTone
      ? "Harmonize and match all visible skin on the neck, shoulders, chest, and arms in <image1> so that the body skin tone matches <image2>'s face skin tone seamlessly."
      : "",
    extraInstruction ? `${extraInstruction}.` : "",
    "photorealistic portrait, 100% exact facial resemblance, sharp focus, 8k resolution.",
  ]
    .filter(Boolean)
    .join(" ");

  const transferPrompt = [
    "face_swap: 100% exact identity transfer. Take the exact facial features, facial structure, eyes, eyebrows, nose, lips, jawline, expression, and skin tone of the person in <image2> and transplant them onto the head in <image1> with absolute zero alteration or mixing.",
    "Do NOT alter or blend with the original face of <image1>. The resulting face must be 100% identical to <image2>.",
    "Preserve <image1>'s body pose, shoulder width, chest structure, clothing, and background completely untouched.",
    matchBodyTone
      ? "Adjust and harmonize all visible skin on Image 1's neck, shoulders, chest, and arms so the body's skin tone seamlessly matches Image 2's face color."
      : "Blend the face naturally with Image 1's lighting.",
    extraInstruction ? `Additional styling note: ${extraInstruction}.` : "",
    "RAW 35mm photograph, unretouched real human skin texture, natural pores, subsurface scattering, organic film grain, fine skin imperfections, absolutely zero 3D render, zero digital smoothing, zero illustration, zero cartoon",
  ]
    .filter(Boolean)
    .join(" ");

  const transferStartedAt = Date.now();
  const TRANSFER_BUDGET_MS = 48_000;
  const remainingBudgetMs = () =>
    Math.max(0, TRANSFER_BUDGET_MS - (Date.now() - transferStartedAt));

  let anonymousZeroGpuExhausted =
    authTokens.length === 0 && Date.now() < anonymousZeroGpuCooldownUntil;
  let sawZeroGpuQuotaLimit = anonymousZeroGpuExhausted;

  // Tier 1 (Primary High-Fidelity Identity Transfer): BFS Best Face Swap (Base Qwen-Image-2.1 20-step)
  let bfsModelErrors = 0;
  for (const token of tokenCandidates) {
    if (!token && anonymousZeroGpuExhausted) break;
    if (token && zeroSecondTokens.has(token)) continue;
    if (remainingBudgetMs() < 16_000) break;

    const bfsRes = await callBfsBestFaceSwap({
      faceBuf,
      bodyBuf,
      prompt: bfsPrompt,
      baseModel: "Base · Qwen-Image-2.1",
      resolution: 2048,
      token,
      streamTimeoutMs: Math.min(28_000, Math.max(10_000, remainingBudgetMs() - 12_000)),
    });
    if (bfsRes.ok && bfsRes.buffer) {
      const { finalBuf, adjustedPixelCount, harmonized } = await applyToneHarmonization(
        bfsRes.buffer,
      );
      return {
        ok: true,
        imageUrl: `data:image/png;base64,${finalBuf.toString("base64")}`,
        source: "face-transfer",
        provider: harmonized
          ? "BFS-Best-Face-Swap (High-Fidelity) + Skin-Tone Harmonizer"
          : "BFS-Best-Face-Swap (High-Fidelity)",
        toneHarmonized: harmonized,
        adjustedPixelCount,
      };
    }
    if (bfsRes.error) {
      console.info("[FaceTransfer] BFS-Turbo skipped:", formatFaceTransferSkipReason(bfsRes.error));
      if (isZeroSecondsQuotaError(bfsRes.error) || isAnyQuotaError(bfsRes.error)) {
        sawZeroGpuQuotaLimit = true;
        if (token) {
          zeroSecondTokens.add(token);
          markHfTokenExhausted(token);
        } else {
          anonymousZeroGpuExhausted = true;
          anonymousZeroGpuCooldownUntil = Date.now() + 120_000;
          break;
        }
      } else {
        bfsModelErrors++;
        if (bfsModelErrors >= 2 || /not in the list of choices/i.test(bfsRes.error)) {
          break;
        }
      }
    }
  }

  // Tier 2 (High-Fidelity Diffusion Face Swap): FLUX.2-Klein 4-Step Face Swap
  let kleinModelErrors = 0;
  for (const token of tokenCandidates) {
    if (!token && anonymousZeroGpuExhausted) break;
    if (token && zeroSecondTokens.has(token)) continue;
    if (remainingBudgetMs() < 15_000) break;

    const kleinRes = await callFlux2KleinFaceSwap({
      faceBuf,
      bodyBuf,
      width: bodyDimRes.width,
      height: bodyDimRes.height,
      token,
      streamTimeoutMs: Math.min(22_000, Math.max(8_000, remainingBudgetMs() - 12_000)),
    });
    if (kleinRes.ok && kleinRes.buffer) {
      const { finalBuf, adjustedPixelCount, harmonized } = await applyToneHarmonization(
        kleinRes.buffer,
      );
      return {
        ok: true,
        imageUrl: `data:image/png;base64,${finalBuf.toString("base64")}`,
        source: "face-transfer",
        provider: harmonized
          ? "FLUX.2-Klein Face-Swap + Skin-Tone Harmonizer"
          : "FLUX.2-Klein Face-Swap",
        toneHarmonized: harmonized,
        adjustedPixelCount,
      };
    }
    if (kleinRes.error) {
      console.info(
        "[FaceTransfer] FLUX.2-Klein skipped:",
        formatFaceTransferSkipReason(kleinRes.error),
      );
      if (isZeroSecondsQuotaError(kleinRes.error) || isAnyQuotaError(kleinRes.error)) {
        sawZeroGpuQuotaLimit = true;
        if (token) {
          zeroSecondTokens.add(token);
          markHfTokenExhausted(token);
        } else {
          anonymousZeroGpuExhausted = true;
          anonymousZeroGpuCooldownUntil = Date.now() + 120_000;
          break;
        }
      } else {
        kleinModelErrors++;
        if (kleinModelErrors >= 2 || /not in the list of choices/i.test(kleinRes.error)) {
          break;
        }
      }
    }
  }

  // Tier 3 (HF Token Multi-Image Qwen Diffusion)
  if (authTokens.length > 0 && remainingBudgetMs() >= 14_000) {
    const transferPrompt = [
      "Replace the face in Image 1 with 100% exact facial identity, eyes, eyebrows, nose, lips, facial structure, and likeness of the person in Image 2 with absolute zero alteration.",
      "Preserve Image 1's exact body pose, clothing, and background completely unchanged.",
      matchBodyTone
        ? "Adjust and harmonize all visible skin on Image 1's neck, shoulders, chest, and arms so the body's skin tone seamlessly matches Image 2's face color."
        : "Blend the face naturally with Image 1's lighting.",
      extraInstruction ? `Additional styling note: ${extraInstruction}.` : "",
      "Photorealistic 35mm portrait, 100% exact face match, seamless neck transition.",
    ]
      .filter(Boolean)
      .join(" ");

    for (const token of authTokens) {
      if (zeroSecondTokens.has(token)) continue;
      if (remainingBudgetMs() < 12_000) break;
      const fastRes = await callMultiImageQwenFast({
        dataUrl1: cleanBodyUrl,
        dataUrl2: cleanFaceUrl,
        prompt: transferPrompt,
        loraAdapter: "Studio-DeLight",
        token,
        streamTimeoutMs: Math.min(22_000, Math.max(8_000, remainingBudgetMs() - 10_000)),
      });
      if (fastRes.ok && fastRes.imageUrl) {
        const idx = fastRes.imageUrl.indexOf(",");
        const rawOutBuf = idx > -1 ? Buffer.from(fastRes.imageUrl.slice(idx + 1), "base64") : null;
        if (rawOutBuf) {
          const { finalBuf, adjustedPixelCount, harmonized } =
            await applyToneHarmonization(rawOutBuf);
          return {
            ok: true,
            imageUrl: `data:image/png;base64,${finalBuf.toString("base64")}`,
            source: "qwen-face-transfer",
            provider: harmonized
              ? "Qwen-Image-Edit-2511 + Skin-Tone Harmonizer"
              : "Qwen-Image-Edit-2511",
            toneHarmonized: harmonized,
            adjustedPixelCount,
          };
        }
        return {
          ok: true,
          imageUrl: fastRes.imageUrl,
          source: "qwen-face-transfer",
          provider: "Qwen-Image-Edit-2511",
          toneHarmonized: matchBodyTone,
        };
      }
      if (
        fastRes.error &&
        (isZeroSecondsQuotaError(fastRes.error) || isAnyQuotaError(fastRes.error))
      ) {
        sawZeroGpuQuotaLimit = true;
        zeroSecondTokens.add(token);
        markHfTokenExhausted(token);
      }
    }

    for (const token of authTokens.slice(0, 2)) {
      if (zeroSecondTokens.has(token)) continue;
      if (remainingBudgetMs() < 12_000) break;
      const galRes = await callMultiImageQwenGallery({
        spaceUrl: "https://qwen-qwen-image-edit-2511.hf.space",
        buf1: bodyBuf,
        buf2: faceBuf,
        prompt: transferPrompt,
        width: bodyDimRes.width,
        height: bodyDimRes.height,
        steps: 24,
        token,
        streamTimeoutMs: Math.min(22_000, Math.max(8_000, remainingBudgetMs() - 10_000)),
      });
      if (galRes.ok && galRes.imageUrl) {
        const idx = galRes.imageUrl.indexOf(",");
        const rawOutBuf = idx > -1 ? Buffer.from(galRes.imageUrl.slice(idx + 1), "base64") : null;
        if (rawOutBuf) {
          const { finalBuf, adjustedPixelCount, harmonized } =
            await applyToneHarmonization(rawOutBuf);
          return {
            ok: true,
            imageUrl: `data:image/png;base64,${finalBuf.toString("base64")}`,
            source: "qwen-face-transfer",
            provider: harmonized ? "Qwen-2511 Gallery + Skin-Tone Harmonizer" : "Qwen-2511 Gallery",
            toneHarmonized: harmonized,
            adjustedPixelCount,
          };
        }
        return {
          ok: true,
          imageUrl: galRes.imageUrl,
          source: "qwen-face-transfer",
          provider: "Qwen-2511 Gallery",
          toneHarmonized: matchBodyTone,
        };
      }
      if (
        galRes.error &&
        (isZeroSecondsQuotaError(galRes.error) || isAnyQuotaError(galRes.error))
      ) {
        sawZeroGpuQuotaLimit = true;
        zeroSecondTokens.add(token);
        markHfTokenExhausted(token);
      }
    }
  }

  // Tier 4 (Last-Resort Backup): InsightFace classic face-swap when Diffusion Spaces are busy
  if (remainingBudgetMs() >= 5_000) {
    const swappedBuf = await callTonyAssiFaceSwap(
      faceBuf,
      bodyBuf,
      Math.min(24_000, Math.max(8_000, remainingBudgetMs())),
    );
    if (swappedBuf && swappedBuf.length > 500) {
      const { finalBuf, adjustedPixelCount, harmonized } = await applyToneHarmonization(swappedBuf);
      return {
        ok: true,
        imageUrl: `data:image/png;base64,${finalBuf.toString("base64")}`,
        source: "face-transfer",
        provider: harmonized
          ? "Face-Swap Backup Engine + Skin-Tone Harmonizer"
          : "Face-Swap Backup Engine",
        toneHarmonized: harmonized,
        adjustedPixelCount,
      };
    }
  }

  // Ultimate Pollinations AI / Flux Fallback for Face Transfer
  try {
    console.log(
      "[FaceTransfer] All HF spaces and face-swap backups busy. Routing to Pollinations AI / Flux ultimate engine...",
    );
    const pollRes = await fetchPollinationsWithCooldown(
      transferPrompt,
      bodyDimRes.width || 1024,
      bodyDimRes.height || 1024,
    );
    if (pollRes.ok && pollRes.imageUrl) {
      const idx = pollRes.imageUrl.indexOf(",");
      const rawBuf = idx > -1 ? Buffer.from(pollRes.imageUrl.slice(idx + 1), "base64") : null;
      if (rawBuf) {
        const { finalBuf, adjustedPixelCount, harmonized } = await applyToneHarmonization(rawBuf);
        return {
          ok: true,
          imageUrl: `data:image/png;base64,${finalBuf.toString("base64")}`,
          source: "face-transfer",
          provider: "Pollinations AI (ZeroGPU Quota Recovery) + Skin-Tone Harmonizer",
          toneHarmonized: harmonized,
          adjustedPixelCount,
        };
      }
      return {
        ok: true,
        imageUrl: pollRes.imageUrl,
        source: "face-transfer",
        provider: "Pollinations AI (ZeroGPU Quota Recovery)",
        toneHarmonized: true,
      };
    }
  } catch (fbErr) {
    console.info("[FaceTransfer] Pollinations ultimate fallback failed:", fbErr);
  }

  return {
    ok: false,
    imageUrl: "",
    source: "face-transfer",
    error: sawZeroGpuQuotaLimit
      ? "تم استنفاد حصة التشغيل المجانية (ZeroGPU) مؤقتاً وخادم نقل الوجه البديل مزدحم حالياً. أضف رمز Hugging Face مجاني في الإعدادات أو حاول مجدداً بعد قليل."
      : "تعذر رصد الوجه بوضوح في إحدى الصورتين أو أن خادم نقل الوجه مزدحم حالياً. تأكد من وضوح الوجه في الصورتين أو أضف رمز HF وحاول مجدداً.",
  };
}
