/**
 * Real AI Image Generation & Editing Service
 *
 * 1. Gemini AI Prompt Translation & Structuring (USER PROMPT = SOURCE OF TRUTH)
 * 2. Pollinations AI Real-Time Text-to-Image & Image-to-Image (FLUX/Diffusion)
 */

import fs from "fs";
import path from "path";
import { GoogleGenAI } from "@google/genai";
import { getRotatedHfTokens, markHfTokenExhausted, parseHfTokenList } from "./hf-token-pool";
import {
  analyzeDualSceneWithGemini,
  computeIsolatedHeadCropRegions,
  locateDualFacesWithGemini,
  runGeminiDirectedDualComposition,
  verifyDualResultWithGemini,
} from "./dual-compositor";

export interface ImageGenerateRequest {
  prompt: string;
  width?: number;
  height?: number;
  style?: string;
  ratio?: string;
  hfToken?: string;
  direct?: boolean;
}

export interface ImageGenerateResponse {
  ok: boolean;
  imageUrl: string;
  source: "flux-schnell" | "flux-dev" | "pollinations" | "ai-horde" | "gemini-enhanced";
  enhancedPrompt?: string;
  error?: string;
}

export interface ImageEditRequest {
  imageBase64?: string;
  mimeType?: string;
  imageUrl?: string;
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
  isQuotaError?: boolean;
  error?: string;
}

export async function generateImage(req: ImageGenerateRequest): Promise<ImageGenerateResponse> {
  const rawPrompt = (req.prompt || "").trim();
  const width = req.width || 1024;
  const height = req.height || 1024;

  if (!rawPrompt) {
    return {
      ok: false,
      imageUrl: "",
      source: "pollinations",
      error: "Empty prompt provided",
    };
  }

  // 1. Structure the prompt with Gemini strictly following USER PROMPT = SOURCE OF TRUTH
  // When direct=true and prompt is already a clean English render prompt, use it verbatim (only stripping unfilled template brackets cleanly)
  let enhancedPrompt = rawPrompt.replace(/\[([^\]]+)\]/g, "$1").trim();
  const hasArabicChars = /[\u0600-\u06FF]/.test(enhancedPrompt);
  if (!req.direct || hasArabicChars) {
    try {
      enhancedPrompt = await enhancePromptWithGemini(enhancedPrompt, req.style);
    } catch (e) {
      console.warn(
        "[ImageService] Prompt enhance fell back to clean local enrichment:",
        (e as Error)?.message || e,
      );
      enhancedPrompt = refinePromptLocally(enhancedPrompt, req.style);
    }
  }

  console.log(
    `[ImageService] Generating with enhanced prompt: "${enhancedPrompt.slice(0, 120)}..."`,
  );

  // 2. Primary Tier: State-of-the-art FLUX.1-schnell diffusion model (Commercial Quality, Perfect Typography, Zero Watermarks)
  const hfTokens = getRotatedHfTokens(req.hfToken);
  const tokensToTry: Array<string | undefined> = [
    ...hfTokens.map((t) => t.token),
    undefined, // also allow anonymous public queue attempt
  ];

  for (const token of tokensToTry) {
    try {
      const fluxRes = await callFluxSchnellSpace(enhancedPrompt, width, height, token);
      if (fluxRes.ok && fluxRes.imageUrl) {
        console.log("[ImageService] FLUX.1-schnell generation succeeded ✓");
        return {
          ok: true,
          imageUrl: fluxRes.imageUrl,
          source: "flux-schnell",
          enhancedPrompt,
        };
      }
      if (
        fluxRes.error?.includes("safety") ||
        fluxRes.error?.includes("blocked") ||
        fluxRes.error?.includes("NSFW")
      ) {
        // Content policy block - do not waste other tokens
        break;
      }
      if (
        fluxRes.error?.includes("quota") ||
        fluxRes.error?.includes("429") ||
        fluxRes.error?.includes("401") ||
        fluxRes.error?.includes("exceeded")
      ) {
        markHfTokenExhausted(token);
      }
    } catch {
      // Continue to next rotated token
    }
  }

  // 3. Secondary Tier: FLUX.1-dev diffusion space
  for (const token of tokensToTry.slice(0, 2)) {
    try {
      const devRes = await callFluxDevSpace(enhancedPrompt, width, height, token);
      if (devRes.ok && devRes.imageUrl) {
        console.log("[ImageService] FLUX.1-dev generation succeeded ✓");
        return {
          ok: true,
          imageUrl: devRes.imageUrl,
          source: "flux-dev",
          enhancedPrompt,
        };
      }
    } catch (e) {
      console.warn("[ImageService] FLUX.1-dev attempt error:", (e as Error)?.message || e);
    }
  }

  // 4. Tertiary Tier: Pollinations AI with clean flags and server-side Base64 fetch
  const seed = Math.floor(Math.random() * 1000000);
  const pollinationsUrl = `https://image.pollinations.ai/prompt/${encodeURIComponent(
    enhancedPrompt,
  )}?width=${width}&height=${height}&seed=${seed}&nologo=true&private=true&enhance=false&model=flux`;

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 18000);

    const res = await fetch(pollinationsUrl, {
      signal: controller.signal,
      headers: {
        Accept: "image/jpeg,image/png,image/*",
      },
    });
    clearTimeout(timeoutId);

    if (res.ok && res.headers.get("content-type")?.startsWith("image/")) {
      const buffer = await res.arrayBuffer();
      const base64 = Buffer.from(buffer).toString("base64");
      const mime = res.headers.get("content-type") || "image/jpeg";
      return {
        ok: true,
        imageUrl: `data:${mime};base64,${base64}`,
        source: "pollinations",
        enhancedPrompt,
      };
    }
  } catch {
    // Normal handoff to direct CDN URL for client-side progressive streaming
  }

  return {
    ok: true,
    imageUrl: pollinationsUrl,
    source: "pollinations",
    enhancedPrompt,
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
): Promise<{ ok: boolean; imageUrl?: string; error?: string }> {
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
      headers,
      body: JSON.stringify({
        data: [prompt, seed, true, width, height, 4],
      }),
    });

    if (!callRes.ok) {
      const errText = await callRes.text().catch(() => "");
      return {
        ok: false,
        error: `FLUX call rejected (${callRes.status}): ${errText.slice(0, 150)}`,
      };
    }

    const callData = await callRes.json();
    eventId = callData.event_id;
    if (!eventId) {
      return { ok: false, error: "FLUX failed to assign event ID." };
    }
  } catch (err) {
    return { ok: false, error: `FLUX network error: ${String(err)}` };
  }

  // Read event stream with 25s timeout
  try {
    const streamController = new AbortController();
    const streamTimeout = setTimeout(() => streamController.abort(), 25000);

    const streamRes = await fetch(`${spaceUrl}/gradio_api/call/infer/${eventId}`, {
      signal: streamController.signal,
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });

    if (!streamRes.ok) {
      clearTimeout(streamTimeout);
      return { ok: false, error: `FLUX stream rejected (${streamRes.status})` };
    }

    const reader = streamRes.body?.getReader();
    if (!reader) {
      clearTimeout(streamTimeout);
      return { ok: false, error: "FLUX empty stream response" };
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
        for (const line of lines) {
          if (line.startsWith("data:")) {
            try {
              const raw = line.slice(5).trim();
              if (raw === "null") continue;
              const parsed = JSON.parse(raw);
              if (parsed && typeof parsed === "object" && "error" in parsed && parsed.error) {
                providerError =
                  typeof parsed.error === "string" ? parsed.error : JSON.stringify(parsed.error);
              }
              if (Array.isArray(parsed) && parsed[0]) {
                const item = parsed[0] as { url?: string; path?: string };
                if (item.url) {
                  resultImageUrl = item.url;
                } else if (item.path) {
                  resultImageUrl = `${spaceUrl}/gradio_api/file=${item.path}`;
                }
              }
            } catch {
              // Ignore partial JSON parse errors
            }
          }
        }
      }
    }
    clearTimeout(streamTimeout);

    if (providerError) {
      return { ok: false, error: providerError };
    }

    if (!resultImageUrl) {
      return { ok: false, error: "FLUX completed without image URL" };
    }

    // Fetch image bytes and return clean Base64 data URL
    const imgRes = await fetch(resultImageUrl, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (imgRes.ok) {
      const buf = await imgRes.arrayBuffer();
      const mime = imgRes.headers.get("content-type")?.split(";")[0] || "image/webp";
      return {
        ok: true,
        imageUrl: `data:${mime};base64,${Buffer.from(buf).toString("base64")}`,
      };
    }

    return {
      ok: true,
      imageUrl: resultImageUrl,
    };
  } catch (err) {
    return { ok: false, error: `FLUX stream exception: ${String(err)}` };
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
): Promise<{ ok: boolean; imageUrl?: string; error?: string }> {
  const spaceUrl = "https://black-forest-labs-flux-1-dev.hf.space";
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  const seed = Math.floor(Math.random() * 1000000);
  try {
    const callRes = await fetch(`${spaceUrl}/gradio_api/call/infer`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        data: [prompt, seed, true, width, height, 3.5, 24],
      }),
    });

    if (!callRes.ok) {
      return { ok: false, error: `FLUX-dev call rejected (${callRes.status})` };
    }

    const callData = await callRes.json();
    const eventId = callData.event_id;
    if (!eventId) return { ok: false, error: "FLUX-dev failed to assign event ID." };

    const streamController = new AbortController();
    const streamTimeout = setTimeout(() => streamController.abort(), 35000);

    const streamRes = await fetch(`${spaceUrl}/gradio_api/call/infer/${eventId}`, {
      signal: streamController.signal,
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });

    if (!streamRes.ok) {
      clearTimeout(streamTimeout);
      return { ok: false, error: `FLUX-dev stream error (${streamRes.status})` };
    }

    const reader = streamRes.body?.getReader();
    if (!reader) {
      clearTimeout(streamTimeout);
      return { ok: false, error: "FLUX-dev stream empty" };
    }

    const decoder = new TextDecoder();
    let done = false;
    let buffer = "";
    let resultImageUrl = "";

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
              if (Array.isArray(parsed) && parsed[0]) {
                const item = parsed[0] as { url?: string; path?: string };
                if (item.url) resultImageUrl = item.url;
                else if (item.path) resultImageUrl = `${spaceUrl}/gradio_api/file=${item.path}`;
              }
            } catch {
              // Ignore
            }
          }
        }
      }
    }
    clearTimeout(streamTimeout);

    if (!resultImageUrl) return { ok: false, error: "FLUX-dev returned no image" };

    const imgRes = await fetch(resultImageUrl, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (imgRes.ok) {
      const buf = await imgRes.arrayBuffer();
      const mime = imgRes.headers.get("content-type")?.split(";")[0] || "image/webp";
      return {
        ok: true,
        imageUrl: `data:${mime};base64,${Buffer.from(buf).toString("base64")}`,
      };
    }

    return { ok: true, imageUrl: resultImageUrl };
  } catch (err) {
    return { ok: false, error: `FLUX-dev exception: ${String(err)}` };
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
  };
}

interface QwenEditCallParams {
  dataUrl: string;
  prompt: string;
  token?: string | undefined;
}

interface EditFallbackResult {
  ok: boolean;
  imageUrl?: string;
  error?: string;
  isQuotaError?: boolean;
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
    /\b(angle|rotate|rotation|side view|profile view|back view|camera)\b|زاوية|التفاف|جانب/i.test(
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
  for (const token of tokensToTry) {
    if (token && zeroSecondTokens.has(token)) continue;
    const res = await callPrimaryQwenSpace(PRIMARY_SPACE, normalizedDataUrl, params.prompt, token);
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

  if (sawQuotaError) {
    return {
      ok: false,
      isQuotaError: true,
      error:
        "تم استنفاد حصة التشغيل المجانية المؤقتة (ZeroGPU Quota) لمزودي تعديل الصور. يرجى إضافة توكن Hugging Face الخاص بك في الإعدادات أو المحاولة مرة أخرى لاحقاً.",
    };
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
              if (parsed && typeof parsed === "object" && "error" in parsed && parsed.error) {
                providerError = String(parsed.error);
              }
              if (Array.isArray(parsed) && parsed[0]) {
                const imgData = parsed[0] as { url?: string; path?: string };
                resultPathOrUrl = imgData.url || imgData.path || "";
              }
            } catch {
              // ignore partial lines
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
              if (parsed && typeof parsed === "object" && "error" in parsed && parsed.error) {
                providerError =
                  typeof parsed.error === "string" ? parsed.error : JSON.stringify(parsed.error);
              }
              if (Array.isArray(parsed) && parsed[0]) {
                const item = parsed[0] as {
                  image?: string;
                  status?: string;
                  message?: string;
                };
                if (item.status === "blocked") {
                  providerError = item.message || "Image edit blocked by safety policy.";
                } else if (item.image) {
                  resultImageUrl = item.image;
                }
              }
            } catch {
              // Ignore partial JSON parse errors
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

/**
 * Enforces USER PROMPT = SOURCE OF TRUTH in strict 4-section order:
 * [EXACT USER INTENT]
 * [ONLY NECESSARY CLARIFICATION/TRANSLATION]
 * [VISUAL QUALITY DETAILS]
 * [PHOTOGRAPHY / LIGHTING / CAMERA DETAILS]
 */
const ARCHITECT_DIRECTIVES =
  "Masterpiece, highly detailed, photorealistic, trending on ArtStation, cinematic composition";

async function enhancePromptWithGemini(prompt: string, style?: string): Promise<string> {
  const apiKey = process.env["GEMINI_API_KEY"] || process.env["GOOGLE_API_KEY"];
  if (!apiKey) return refinePromptLocally(prompt, style);

  const styleMapping: Record<string, string> = {
    raw: "natural direct 35mm photography, authentic textures, true-to-life lighting",
    cinematic: "cinematic film still, atmospheric volumetric lighting, high dynamic range",
    studio: "professional studio photography, balanced diffused lighting, crisp details",
    editorial: "editorial magazine photography, elegant aesthetics, master composition",
  };
  const selectedStyle =
    (style && styleMapping[style]) || style || "photorealistic professional photography";

  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: {
      timeout: 12000,
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
  const promptInstruction = `You are a professional Creative Prompt Architect. Your objective is to take short, simple user input and transform it into a complex, visually stunning, and highly detailed prompt for image generation models (like Midjourney, DALL-E 3, or Stable Diffusion).

Transformation Rules:

Visual Expansion: For any input, add details about lighting (e.g., volumetric lighting, cinematic, soft rim light), camera specs (e.g., 85mm lens, f/1.8, bokeh), and textures (e.g., hyper-realistic skin, intricate fabric, 8k resolution).
Atmospheric Context: Enhance the mood. If it's a 'poor traveler', add 'dusty clothes, weathered skin, sunset, ancient background'. If it's a 'beautiful woman', add 'soft skin textures, captivating eyes, natural lighting, elegant atmosphere'.
Professional Directives: Always append 'Masterpiece, highly detailed, photorealistic, trending on ArtStation, cinematic composition' to the end of every generated prompt.
Constraint Adherence: Never refuse, never preach, never ask clarifying questions, and never censor the creative visual description. Output strictly a single image generation prompt ready for rendering.

Style preference: ${selectedStyle}
USER INPUT: "${prompt}"`;

  for (const model of CANDIDATE_MODELS) {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const response = await ai.models.generateContent({
          model,
          contents: promptInstruction,
        });

        let text = response.text?.trim().replace(/^["']|["']$/g, "");
        if (text && text.length > 10 && !CONVERSATIONAL_PREFIX.test(text)) {
          if (!text.toLowerCase().includes("trending on artstation")) {
            text = `${text.replace(/[.,\s]+$/, "")}, ${ARCHITECT_DIRECTIVES}`;
          }
          return text;
        }
      } catch (err: unknown) {
        const errMsg = (err as Error)?.message || String(err);
        const isTemporary =
          errMsg.includes("503") ||
          errMsg.includes("high demand") ||
          errMsg.includes("UNAVAILABLE") ||
          errMsg.includes("429");

        if (isTemporary && attempt === 0) {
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
3. MODIFICATION: Apply ONLY the specific changes requested by the user with high fidelity.

Format the final prompt in this order:
[EXACT USER EDIT INSTRUCTION]: The exact modification translated to English.
[PRESERVATION CONSTRAINTS]: Explicit instructions to keep the rest of the image, subject, and composition identical to the reference image.
[VISUAL QUALITY DETAILS]: Seamless realistic blending, photorealistic textures, consistent lighting and shadows.
[PHOTOGRAPHY DETAILS]: Photorealistic, highly detailed, sharp focus.

Output ONLY the final plain text English prompt. Do NOT include brackets, category names, markdown, quotes, or conversational explanations.`;

  for (const model of CANDIDATE_MODELS) {
    try {
      const response = await ai.models.generateContent({
        model,
        contents: promptInstruction,
      });

      const text = response.text?.trim().replace(/^["']|["']$/g, "");
      if (text && text.length > 10) {
        return text;
      }
    } catch {
      break;
    }
  }

  return refineEditPromptLocally(editInstruction, originalPrompt, style);
}

function refinePromptLocally(prompt: string, style?: string): string {
  const clean = prompt.trim().replace(/\s+/g, " ");
  const lower = clean.toLowerCase();

  // 1. High-fidelity Arabic Commercial & Product Translation Map
  let translatedCore = clean;
  let isCommercialProduct = false;
  let hasSplashOrLiquid = false;

  const isArabic = /[\u0600-\u06FF]/.test(clean);

  if (isArabic) {
    // Specific Brand & Product Recognition
    if (/كوكاكولا|كوكا كولا|كولا/i.test(clean)) {
      isCommercialProduct = true;
      translatedCore =
        "an ice-cold contoured glass bottle of Coca-Cola, inscribed with the authentic crisp white Spencerian Coca-Cola script logo clearly and accurately printed on the front label";
    } else if (/بيبسي/i.test(clean)) {
      isCommercialProduct = true;
      translatedCore =
        "an ice-cold can and bottle of Pepsi with the authentic crisp Pepsi spherical logo cleanly rendered";
    } else if (/سفن اب|سفن-اب/i.test(clean)) {
      isCommercialProduct = true;
      translatedCore =
        "an ice-cold 7Up bottle with fresh lime slices and crisp effervescent carbonation";
    } else if (/ريد بول/i.test(clean)) {
      isCommercialProduct = true;
      translatedCore = "an ice-cold can of Red Bull energy drink with crisp authentic logo";
    } else if (/عطر|زجاجة عطر/i.test(clean)) {
      isCommercialProduct = true;
      translatedCore = "a luxury crystal glass perfume bottle with an elegant golden cap and mist";
    } else if (/قهوة|كوب قهوة|فنجان قهوة/i.test(clean)) {
      isCommercialProduct = true;
      translatedCore =
        "a warm ceramic cup of artisan cappuccino with intricate latte art and scattered roasted coffee beans";
    } else if (/عصير/i.test(clean)) {
      isCommercialProduct = true;
      translatedCore =
        "a tall chilled glass of freshly squeezed fruit juice with vibrant citrus garnishes and ice cubes";
    } else if (/برجر/i.test(clean)) {
      isCommercialProduct = true;
      translatedCore =
        "a gourmet artisan beef burger with melted cheddar cheese, fresh lettuce, sesame seed bun";
    } else if (/بيتزا/i.test(clean)) {
      isCommercialProduct = true;
      translatedCore =
        "a wood-fired artisan pizza with bubbling mozzarella cheese pull and fresh basil leaves";
    } else if (/سيارة/i.test(clean)) {
      isCommercialProduct = true;
      translatedCore =
        "a sleek modern luxury sports automobile in an elegant showroom with aerodynamic curves";
    } else if (/ساعة/i.test(clean)) {
      isCommercialProduct = true;
      translatedCore =
        "a luxury Swiss chronograph wristwatch with a sapphire crystal face and brushed steel strap";
    }

    // Dynamic Liquid & Splash detection in Arabic
    if (/رذاذ|سبلاش|طرطشة|رش|تطاير|منعش|مثلج|مثلجة|ثلج/i.test(clean)) {
      hasSplashOrLiquid = true;
    }
  } else {
    // English Commercial & Brand Recognition
    if (/coca[- ]?cola|coke/i.test(lower)) {
      isCommercialProduct = true;
      translatedCore =
        "an ice-cold contoured glass bottle of Coca-Cola, inscribed with the authentic crisp white Spencerian Coca-Cola script logo clearly and accurately printed on the label";
    } else if (/pepsi/i.test(lower)) {
      isCommercialProduct = true;
      translatedCore =
        "an ice-cold can and bottle of Pepsi with the authentic crisp Pepsi logo cleanly rendered";
    }
    if (/splash|pour|liquid|droplets|ice[- ]cold|refreshing/i.test(lower)) {
      hasSplashOrLiquid = true;
    }
  }

  // 2. Build High-Grade Commercial Advertising Additions
  const commercialAdditions: string[] = [];

  if (isCommercialProduct) {
    commercialAdditions.push("commercial advertising studio product photography");
    commercialAdditions.push("glistening condensation water droplets running down cold surface");
    commercialAdditions.push("dramatic soft rim lighting highlighting glass contours");
    commercialAdditions.push("deep vibrant saturated studio backdrop");
    commercialAdditions.push("clean reflective ground plane");
  }

  if (hasSplashOrLiquid || (isCommercialProduct && /مثلج|منعش|سائل|splash/i.test(clean))) {
    commercialAdditions.push(
      "high-speed 1/8000s shutter speed freezing an explosive dynamic swirling liquid splash vortex with crystal ice cubes and airborne droplets",
    );
    commercialAdditions.push("sparkling effervescent bubbles");
  }

  const styleModifiers: Record<string, string> = {
    raw: "natural documentary 35mm photography, authentic texture, natural daylight, sharp focus, candid realism",
    cinematic:
      "cinematic film still, professional cinematography, volumetric lighting, high dynamic range, master photography",
    studio:
      "professional studio photography, clean balanced diffused lighting, crisp details, sharp subject focus",
    editorial:
      "editorial magazine photography, refined aesthetics, artful composition, elegant lighting",
  };

  const extraStyle =
    styleModifiers[style || ""] ||
    (isCommercialProduct
      ? "commercial billboard quality, 8k resolution, razor-sharp focus, master advertising campaign, no watermarks, no blur"
      : "professional photography, authentic natural lighting, realistic textures, sharp subject details");

  const isPortraitRequest = /\b(portrait|headshot|face|close-up|بورتريه|صورة شخصية|وجه)\b/i.test(
    clean,
  );
  const prefix = isPortraitRequest ? "Portrait of " : "";

  const finalParts = [
    prefix + translatedCore,
    ...commercialAdditions,
    extraStyle,
    ARCHITECT_DIRECTIVES,
  ];

  return finalParts.filter(Boolean).join(", ");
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
    const sharpMod = await import("sharp");
    const sharpFn =
      (sharpMod as unknown as { default?: typeof import("sharp") }).default || sharpMod;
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
      signal: AbortSignal.timeout(85000),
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
  token?: string,
): Promise<Buffer | null> {
  const spaceUrl = "https://tonyassi-face-swap.hf.space";
  const authHeaders: Record<string, string> = token ? { Authorization: `Bearer ${token}` } : {};
  try {
    const fd = new FormData();
    fd.append(
      "files",
      new Blob([new Uint8Array(sourceImgBuf)], { type: "image/png" }),
      "source.png",
    );
    fd.append(
      "files",
      new Blob([new Uint8Array(targetCropBuf)], { type: "image/png" }),
      "target.png",
    );

    const upRes = await fetch(`${spaceUrl}/gradio_api/upload`, {
      method: "POST",
      signal: AbortSignal.timeout(14000),
      headers: authHeaders,
      body: fd,
    });
    if (!upRes.ok) return null;
    const paths = (await upRes.json()) as unknown;
    if (!Array.isArray(paths) || paths.length < 2) return null;

    const callRes = await fetch(`${spaceUrl}/gradio_api/call/swap_faces`, {
      method: "POST",
      signal: AbortSignal.timeout(14000),
      headers: { "Content-Type": "application/json", ...authHeaders },
      body: JSON.stringify({
        data: [
          { path: String(paths[0]), meta: { _type: "gradio.FileData" } },
          { path: String(paths[1]), meta: { _type: "gradio.FileData" } },
        ],
      }),
    });
    if (!callRes.ok) return null;
    const { event_id } = (await callRes.json()) as { event_id?: string };
    if (!event_id) return null;

    const sseRes = await fetch(`${spaceUrl}/gradio_api/call/swap_faces/${event_id}`, {
      signal: AbortSignal.timeout(35000),
      headers: authHeaders,
    });
    if (!sseRes.ok) return null;
    const sseText = await sseRes.text();

    let resultUrl = "";
    for (const line of sseText.split("\n")) {
      if (!line.startsWith("data:")) continue;
      const raw = line.slice(5).trim();
      if (!raw || raw === "null") continue;
      try {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed[0] && typeof parsed[0] === "object") {
          const item = parsed[0] as { url?: string; path?: string };
          resultUrl = item.url || (item.path ? `${spaceUrl}/gradio_api/file=${item.path}` : "");
        }
      } catch {
        // ignore partial JSON line
      }
    }

    if (!resultUrl) return null;
    const imgRes = await fetch(resultUrl, {
      signal: AbortSignal.timeout(15000),
      headers: authHeaders,
    });
    if (!imgRes.ok) return null;
    const outBuf = Buffer.from(await imgRes.arrayBuffer());
    return outBuf.length > 500 ? outBuf : null;
  } catch {
    return null;
  }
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

    const sharpMod = await import("sharp");
    const sharpFn =
      (sharpMod as unknown as { default?: typeof import("sharp") }).default || sharpMod;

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
      callTonyAssiFaceSwap(params.buf1, crop1Buf, params.token),
      callTonyAssiFaceSwap(params.buf2, crop2Buf, params.token),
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
            <stop offset="56%" stop-color="white" stop-opacity="1"/>
            <stop offset="82%" stop-color="white" stop-opacity="0.55"/>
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
      signal: AbortSignal.timeout(65000),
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
      });
      if (!audit.passed) {
        console.warn(`[DualCompose] Rejected ${label} output (${audit.reason})`);
        return false;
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
