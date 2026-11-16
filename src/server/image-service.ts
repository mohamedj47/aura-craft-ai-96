/**
 * Real AI Image Generation & Editing Service
 *
 * 1. Gemini AI Prompt Translation & Structuring (USER PROMPT = SOURCE OF TRUTH)
 * 2. Pollinations AI Real-Time Text-to-Image & Image-to-Image (FLUX/Diffusion)
 */

import fs from "fs";
import path from "path";
import { GoogleGenAI } from "@google/genai";
import { getRotatedHfTokens, markHfTokenExhausted } from "./hf-token-pool";

export interface ImageGenerateRequest {
  prompt: string;
  width?: number;
  height?: number;
  style?: string;
  ratio?: string;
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

  if (hasExplicitContent(rawPrompt)) {
    return {
      ok: false,
      imageUrl: "",
      source: "pollinations",
      error:
        "لا يمكن توليد صور تحتوي على عُري أو محتوى جنسي صريح وفق سياسات السلامة. للدراسات العلمية والتشريحية، يمكنك استخدام وصف طبي أو فني مثل: (رسم تشريحي علمي لعضلات جسم الإنسان، نموذج إيكورشي طبي، هيكل عظمي تشريحي، أو تمثال رخامي كلاسيكي للنسب التشريحية).",
    };
  }

  // 1. In direct (literal) mode, preserve English verbatim or translate Arabic 1:1 without creative additions
  let enhancedPrompt = rawPrompt;
  try {
    enhancedPrompt = req.direct
      ? await translateLiteralPrompt(rawPrompt)
      : await enhancePromptWithGemini(rawPrompt, req.style);
  } catch (e) {
    if (e instanceof SafetyPolicyError) {
      return {
        ok: false,
        imageUrl: "",
        source: "pollinations",
        error: e.message,
      };
    }
    console.warn(
      "[ImageService] Prompt enhance fell back to clean local translation:",
      (e as Error)?.message || e,
    );
    enhancedPrompt = req.direct
      ? translateArabicLiterally(rawPrompt)
      : refinePromptLocally(rawPrompt, req.style);
  }

  console.log(
    `[ImageService] Generating (${req.direct ? "LITERAL" : "ENHANCED"}) with prompt: "${enhancedPrompt.slice(0, 140)}..."`,
  );

  // 2. Primary Tier: State-of-the-art FLUX.1-schnell diffusion model (Commercial Quality, Perfect Typography, Zero Watermarks)
  const hfTokens = getRotatedHfTokens();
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
      const match = raw.match(/^data:(image\/[a-zA-Z0-9.-]+);base64,(.+)$/s);
      if (match && match[1] && match[2]) {
        mimeType = match[1];
        cleanBase64 = match[2].replace(/[\r\n\t\s]/g, "");
      } else {
        const parts = raw.split("base64,");
        cleanBase64 = (parts[1] || "").replace(/[\r\n\t\s]/g, "");
        const m = raw.split(";")[0]?.replace("data:", "");
        if (m) mimeType = m;
      }
    } else {
      cleanBase64 = raw.replace(/[\r\n\t\s]/g, "");
    }
  } else if (req.imageUrl && req.imageUrl.trim().length > 0) {
    const rawUrl = req.imageUrl.trim();
    if (rawUrl.startsWith("data:image/")) {
      const match = rawUrl.match(/^data:(image\/[a-zA-Z0-9.-]+);base64,(.+)$/s);
      if (match && match[1] && match[2]) {
        mimeType = match[1];
        cleanBase64 = match[2].replace(/[\r\n\t\s]/g, "");
      } else {
        const parts = rawUrl.split("base64,");
        cleanBase64 = (parts[1] || "").replace(/[\r\n\t\s]/g, "");
        const m = rawUrl.split(";")[0]?.replace("data:", "");
        if (m) mimeType = m;
      }
    } else if (
      rawUrl.startsWith("/9j/") ||
      rawUrl.startsWith("iVBORw") ||
      rawUrl.startsWith("UklGR")
    ) {
      cleanBase64 = rawUrl.replace(/[\r\n\t\s]/g, "");
    } else if (rawUrl.startsWith("/")) {
      const cleanPath = rawUrl.slice(1);
      const candidates = [
        path.join(process.cwd(), "public", cleanPath),
        path.join(process.cwd(), cleanPath),
        rawUrl,
      ];
      for (const p of candidates) {
        if (fs.existsSync(p)) {
          try {
            cleanBase64 = fs.readFileSync(p).toString("base64");
            break;
          } catch {
            // continue
          }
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

  // Infer MIME from base64 magic prefix if omitted
  if (!mimeType && cleanBase64) {
    if (cleanBase64.startsWith("/9j/")) mimeType = "image/jpeg";
    else if (cleanBase64.startsWith("UklGR")) mimeType = "image/webp";
    else mimeType = "image/png";
  }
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
    console.warn("[ImageEdit] Provider edit unsuccessful:", editResult.error);
    return {
      ok: false,
      imageUrl: "",
      source: "qwen-image-edit",
      error: editResult.error || "Real image editing provider failed to generate image.",
    };
  }

  console.log(`[ImageEdit] Result: SUCCESS (${editResult.provider || "qwen-image-edit"})`);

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
  provider?: string;
}

function isEditQuotaOrAuthError(errMsg: string): boolean {
  const lower = errMsg.toLowerCase();
  return (
    lower.includes("quota") ||
    lower.includes("runs limit") ||
    lower.includes("zerogpu") ||
    lower.includes("exceeded") ||
    lower.includes("401") ||
    lower.includes("403") ||
    lower.includes("429")
  );
}

async function uploadDataUrlToGradio(
  spaceUrl: string,
  dataUrl: string,
  token?: string,
): Promise<string | null> {
  const commaIdx = dataUrl.indexOf(",");
  if (commaIdx === -1) return null;
  const metaPart = dataUrl.substring(0, commaIdx);
  const base64Data = dataUrl.substring(commaIdx + 1);
  const mimeMatch = metaPart.match(/:(.*?);/);
  const mimeType = mimeMatch && mimeMatch[1] ? mimeMatch[1] : "image/png";
  const ext =
    mimeType.includes("jpeg") || mimeType.includes("jpg")
      ? "jpg"
      : mimeType.includes("webp")
        ? "webp"
        : "png";

  const buffer = Buffer.from(base64Data, "base64");
  const blob = new Blob([buffer], { type: mimeType });
  const formData = new FormData();
  formData.append("files", blob, `source_image.${ext}`);

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 15000);
  try {
    const upRes = await fetch(`${spaceUrl}/gradio_api/upload`, {
      method: "POST",
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      body: formData,
      signal: controller.signal,
    });
    if (!upRes.ok) return null;
    const upData = await upRes.json();
    return Array.isArray(upData) && typeof upData[0] === "string" ? upData[0] : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timeoutId);
  }
}

async function callHfRouterImageEdit(
  modelPath: string,
  dataUrl: string,
  prompt: string,
  token: string,
): Promise<{ ok: boolean; imageUrl?: string; error?: string }> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 30000);
  try {
    const res = await fetch(`https://router.huggingface.co/fal-ai/${modelPath}`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      signal: controller.signal,
      body: JSON.stringify({
        image_url: dataUrl,
        prompt,
      }),
    });

    if (!res.ok) {
      const txt = await res.text().catch(() => "");
      return { ok: false, error: `HF Router (${res.status}): ${txt.slice(0, 120)}` };
    }

    const cType = res.headers.get("content-type") || "";
    if (cType.startsWith("image/")) {
      const buf = await res.arrayBuffer();
      return {
        ok: true,
        imageUrl: `data:${cType.split(";")[0]};base64,${Buffer.from(buf).toString("base64")}`,
      };
    }

    const json = (await res.json()) as {
      images?: Array<{ url?: string }>;
      image?: { url?: string };
      url?: string;
      error?: string;
    };
    const imgUrl = json.images?.[0]?.url || json.image?.url || json.url || "";
    if (!imgUrl) {
      return { ok: false, error: json.error || "HF Router returned no image." };
    }
    if (imgUrl.startsWith("data:image/")) {
      return { ok: true, imageUrl: imgUrl };
    }
    const fRes = await fetch(imgUrl);
    if (fRes.ok) {
      const buf = await fRes.arrayBuffer();
      const mime = fRes.headers.get("content-type")?.split(";")[0] || "image/png";
      return {
        ok: true,
        imageUrl: `data:${mime};base64,${Buffer.from(buf).toString("base64")}`,
      };
    }
    return { ok: true, imageUrl: imgUrl };
  } catch (err) {
    return { ok: false, error: `HF Router exception: ${String(err)}` };
  } finally {
    clearTimeout(timeoutId);
  }
}

async function callQwenImageEditWithFallback(
  params: QwenEditCallParams,
): Promise<EditFallbackResult> {
  const PRIMARY_SPACE = "https://prithivmlmods-qwen-image-edit-2511-loras-fast.hf.space";
  const SECONDARY_SPACE = "https://qwen-qwen-image-edit.hf.space";
  const KONTEXT_SPACE = "https://black-forest-labs-flux-1-kontext-dev.hf.space";

  const rotatedPool = getRotatedHfTokens().map((t) => t.token);
  const tokensToTry: Array<string | undefined> = [params.token, ...rotatedPool, undefined].filter(
    (t, idx, arr) =>
      t === undefined ? arr.indexOf(undefined) === idx : Boolean(t) && arr.indexOf(t) === idx,
  );

  const attemptErrors: string[] = [];
  const exhaustedZeroGpuTokens = new Set<string>();

  // 0. HuggingFace Inference Providers (fal-ai router) when authenticated tokens exist
  const authTokens = tokensToTry.filter((t): t is string => Boolean(t));
  if (authTokens.length > 0) {
    for (const token of authTokens) {
      for (const routerModel of ["fal-ai/flux-kontext/dev", "fal-ai/qwen-image-edit"]) {
        const res = await callHfRouterImageEdit(routerModel, params.dataUrl, params.prompt, token);
        if (res.ok && res.imageUrl) {
          return { ...res, provider: routerModel };
        }
        if (res.error && !res.error.includes("HF Router (402)")) {
          attemptErrors.push(`${routerModel}: ${res.error}`);
        }
      }
    }
  }

  // 1. Primary ZeroGPU: FLUX.1-Kontext-dev
  console.log("[ImageEdit] Trying Image-to-Image provider: FLUX.1-Kontext-dev...");
  for (const token of tokensToTry) {
    if (token && exhaustedZeroGpuTokens.has(token)) continue;
    const res = await callFluxKontextEditSpace(KONTEXT_SPACE, params.dataUrl, params.prompt, token);
    if (res.ok && res.imageUrl) {
      return { ...res, provider: "black-forest-labs/FLUX.1-Kontext-dev" };
    }
    const err = res.error || "Unknown error";
    if (token) attemptErrors.push(`FLUX.1-Kontext: ${err}`);
    if (isEditQuotaOrAuthError(err)) {
      if (token) exhaustedZeroGpuTokens.add(token);
      markHfTokenExhausted(token);
      continue;
    }
    if (err.includes("safety") || err.includes("blocked")) {
      return { ok: false, error: err };
    }
  }

  // 2. Secondary ZeroGPU: Official Qwen/Qwen-Image-Edit (via Gradio upload)
  console.log("[ImageEdit] Trying secondary Image-to-Image provider: Qwen/Qwen-Image-Edit...");
  for (const token of tokensToTry) {
    if (token && exhaustedZeroGpuTokens.has(token)) continue;
    const res = await callSecondaryQwenSpace(SECONDARY_SPACE, params.dataUrl, params.prompt, token);
    if (res.ok && res.imageUrl) {
      return { ...res, provider: "Qwen/Qwen-Image-Edit" };
    }
    const err = res.error || "Unknown error";
    if (token) attemptErrors.push(`Qwen-Image-Edit: ${err}`);
    if (isEditQuotaOrAuthError(err)) {
      if (token) exhaustedZeroGpuTokens.add(token);
      markHfTokenExhausted(token);
      continue;
    }
  }

  // 3. Tertiary ZeroGPU: prithivMLmods/Qwen-Image-Edit-2511-LoRAs-Fast
  console.log("[ImageEdit] Trying tertiary Image-to-Image provider: Qwen-Image-Edit-2511...");
  for (const token of tokensToTry) {
    if (token && exhaustedZeroGpuTokens.has(token)) continue;
    const res = await callPrimaryQwenSpace(PRIMARY_SPACE, params.dataUrl, params.prompt, token);
    if (res.ok && res.imageUrl) {
      return { ...res, provider: "prithivMLmods/Qwen-Image-Edit-2511-LoRAs-Fast" };
    }
    const err = res.error || "Unknown error";
    if (token) attemptErrors.push(`Qwen-2511: ${err}`);
    if (isEditQuotaOrAuthError(err)) {
      if (token) exhaustedZeroGpuTokens.add(token);
      markHfTokenExhausted(token);
      continue;
    }
  }

  // 4. Quaternary ZeroGPU: timbrooks/instruct-pix2pix
  console.log("[ImageEdit] Trying fallback Image-to-Image provider: timbrooks/instruct-pix2pix...");
  for (const token of tokensToTry) {
    if (token && exhaustedZeroGpuTokens.has(token)) continue;
    const res = await callInstructPix2PixSpace(params.dataUrl, params.prompt, token);
    if (res.ok && res.imageUrl) {
      return { ...res, provider: "timbrooks/instruct-pix2pix" };
    }
    const err = res.error || "Unknown error";
    if (token) attemptErrors.push(`InstructPix2Pix: ${err}`);
    if (isEditQuotaOrAuthError(err)) {
      if (token) exhaustedZeroGpuTokens.add(token);
      markHfTokenExhausted(token);
      continue;
    }
  }

  return {
    ok: false,
    error:
      attemptErrors[0] ||
      "تم استنفاد حصة خوادم تعديل الصور المجانية (ZeroGPU) حاليًا. يرجى المحاولة لاحقًا أو استخدام توكن Hugging Face بحصة متاحة.",
  };
}

async function callFluxKontextEditSpace(
  spaceUrl: string,
  dataUrl: string,
  prompt: string,
  token?: string,
): Promise<{ ok: boolean; imageUrl?: string; error?: string }> {
  const authHeaders: Record<string, string> = token ? { Authorization: `Bearer ${token}` } : {};
  try {
    const uploadedPath = await uploadDataUrlToGradio(spaceUrl, dataUrl, token);
    if (!uploadedPath) {
      return { ok: false, error: "FLUX.1-Kontext upload failed." };
    }

    const callController = new AbortController();
    const callTimeout = setTimeout(() => callController.abort(), 15000);
    const callRes = await fetch(`${spaceUrl}/gradio_api/call/infer`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...authHeaders },
      signal: callController.signal,
      body: JSON.stringify({
        data: [
          { path: uploadedPath, meta: { _type: "gradio.FileData" } },
          prompt,
          Math.floor(Math.random() * 1000000),
          true,
          2.5,
          24,
        ],
      }),
    }).finally(() => clearTimeout(callTimeout));

    if (!callRes.ok) {
      const errText = await callRes.text().catch(() => "");
      return {
        ok: false,
        error: `FLUX.1-Kontext rejected (${callRes.status}): ${errText.slice(0, 120)}`,
      };
    }

    const { event_id } = await callRes.json();
    if (!event_id) return { ok: false, error: "FLUX.1-Kontext returned no event ID." };

    const streamController = new AbortController();
    const streamTimeout = setTimeout(() => streamController.abort(), 25000);
    const streamRes = await fetch(`${spaceUrl}/gradio_api/call/infer/${event_id}`, {
      headers: authHeaders,
      signal: streamController.signal,
    });

    if (!streamRes.ok) {
      clearTimeout(streamTimeout);
      return { ok: false, error: `FLUX.1-Kontext stream rejected (${streamRes.status})` };
    }

    const reader = streamRes.body?.getReader();
    if (!reader) {
      clearTimeout(streamTimeout);
      return { ok: false, error: "FLUX.1-Kontext empty stream." };
    }

    const decoder = new TextDecoder();
    let done = false;
    let buffer = "";
    let currentEvent = "";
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
          if (line.startsWith("event:")) {
            currentEvent = line.slice(6).trim();
          } else if (line.startsWith("data:")) {
            const raw = line.slice(5).trim();
            if (currentEvent === "error") {
              if (raw === "null" || !raw) {
                providerError = providerError || "FLUX.1-Kontext ZeroGPU quota or runtime error.";
              } else {
                try {
                  const p = JSON.parse(raw);
                  providerError = p?.error || p?.message || raw;
                } catch {
                  providerError = raw;
                }
              }
              continue;
            }
            if (raw === "null") continue;
            try {
              const parsed = JSON.parse(raw);
              if (parsed && typeof parsed === "object" && "error" in parsed && parsed.error) {
                providerError = String(parsed.error);
              }
              if (Array.isArray(parsed) && parsed[0] && typeof parsed[0] === "object") {
                const item = parsed[0] as { url?: string; path?: string };
                resultPathOrUrl = item.url || item.path || "";
              }
            } catch {
              // ignore partial lines
            }
          }
        }
      }
    }
    clearTimeout(streamTimeout);

    if (providerError) return { ok: false, error: providerError };
    if (!resultPathOrUrl) return { ok: false, error: "FLUX.1-Kontext completed without image." };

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
  } catch (err) {
    return { ok: false, error: `FLUX.1-Kontext exception: ${String(err)}` };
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
    const callController = new AbortController();
    const callTimeout = setTimeout(() => callController.abort(), 15000);
    const callRes = await fetch(`${spaceUrl}/gradio_api/call/edit_image`, {
      method: "POST",
      headers,
      signal: callController.signal,
      body: JSON.stringify({
        data: [JSON.stringify([dataUrl]), prompt, "Multiple-Angles", seed, true, 1.5, 4],
      }),
    }).finally(() => clearTimeout(callTimeout));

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
    const streamController = new AbortController();
    const streamTimeout = setTimeout(() => streamController.abort(), 25000);
    const streamRes = await fetch(`${spaceUrl}/gradio_api/call/edit_image/${eventId}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      signal: streamController.signal,
    });

    if (!streamRes.ok) {
      clearTimeout(streamTimeout);
      return { ok: false, error: `Provider stream rejected (${streamRes.status})` };
    }

    const reader = streamRes.body?.getReader();
    if (!reader) {
      clearTimeout(streamTimeout);
      return { ok: false, error: "Provider returned empty response stream." };
    }

    const decoder = new TextDecoder();
    let done = false;
    let buffer = "";
    let currentEvent = "";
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
          if (line.startsWith("event:")) {
            currentEvent = line.slice(6).trim();
          } else if (line.startsWith("data:")) {
            const raw = line.slice(5).trim();
            if (currentEvent === "error") {
              if (raw === "null" || !raw) {
                providerError = providerError || "Primary Qwen ZeroGPU quota or runtime error.";
              } else {
                try {
                  const p = JSON.parse(raw);
                  providerError = p?.error || p?.message || raw;
                } catch {
                  providerError = raw;
                }
              }
              continue;
            }
            if (raw === "null") continue;
            try {
              const parsed = JSON.parse(raw);
              if (parsed && typeof parsed === "object" && "error" in parsed && parsed.error) {
                providerError =
                  typeof parsed.error === "string" ? parsed.error : JSON.stringify(parsed.error);
              }
              if (Array.isArray(parsed) && parsed[0]) {
                const first = parsed[0];
                if (typeof first === "string") {
                  resultImageUrl = first;
                } else if (typeof first === "object") {
                  const item = first as {
                    image?: string;
                    url?: string;
                    path?: string;
                    status?: string;
                    message?: string;
                  };
                  if (item.status === "blocked") {
                    providerError = item.message || "Image edit blocked by safety policy.";
                  } else if (item.image || item.url || item.path) {
                    resultImageUrl = item.image || item.url || item.path || "";
                  }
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
      return { ok: false, error: "Provider completed without returning an edited image." };
    }

    // Convert to direct data URL if remote path returned
    let finalDataUrl = resultImageUrl;
    if (!resultImageUrl.startsWith("data:image/")) {
      const fullUrl = resultImageUrl.startsWith("http")
        ? resultImageUrl
        : `${spaceUrl}/gradio_api/file=${resultImageUrl}`;
      const fRes = await fetch(fullUrl, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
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

  try {
    const uploadedPath = await uploadDataUrlToGradio(spaceUrl, dataUrl, token);
    const imageInput = uploadedPath
      ? { path: uploadedPath, meta: { _type: "gradio.FileData" } }
      : { url: dataUrl };

    const callController = new AbortController();
    const callTimeout = setTimeout(() => callController.abort(), 15000);
    const callRes = await fetch(`${spaceUrl}/gradio_api/call/infer`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...authHeaders },
      signal: callController.signal,
      body: JSON.stringify({
        data: [imageInput, prompt, Math.floor(Math.random() * 1000000), true, 4.0, 20, false],
      }),
    }).finally(() => clearTimeout(callTimeout));

    if (!callRes.ok) {
      return { ok: false, error: `Secondary provider rejected (${callRes.status})` };
    }

    const { event_id } = await callRes.json();
    if (!event_id) return { ok: false, error: "No event ID from secondary provider." };

    const streamController = new AbortController();
    const streamTimeout = setTimeout(() => streamController.abort(), 25000);
    const streamRes = await fetch(`${spaceUrl}/gradio_api/call/infer/${event_id}`, {
      headers: authHeaders,
      signal: streamController.signal,
    });

    if (!streamRes.ok) {
      clearTimeout(streamTimeout);
      return { ok: false, error: `Secondary provider stream error (${streamRes.status}).` };
    }

    const reader = streamRes.body?.getReader();
    if (!reader) {
      clearTimeout(streamTimeout);
      return { ok: false, error: "Secondary stream empty." };
    }

    const decoder = new TextDecoder();
    let done = false;
    let buffer = "";
    let currentEvent = "";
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
          if (line.startsWith("event:")) {
            currentEvent = line.slice(6).trim();
          } else if (line.startsWith("data:")) {
            const raw = line.slice(5).trim();
            if (currentEvent === "error") {
              if (raw === "null" || !raw) {
                providerError = providerError || "Qwen-Image-Edit ZeroGPU quota or runtime error.";
              } else {
                try {
                  const p = JSON.parse(raw);
                  providerError = p?.error || p?.message || raw;
                } catch {
                  providerError = raw;
                }
              }
              continue;
            }
            if (raw === "null") continue;
            try {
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
    clearTimeout(streamTimeout);

    if (providerError) return { ok: false, error: providerError };
    if (!resultPathOrUrl) return { ok: false, error: "Secondary provider returned no image." };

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
    const filePath = await uploadDataUrlToGradio(SPACE_URL, dataUrl, token);
    if (!filePath) {
      return { ok: false, error: "Failed to upload source image to InstructPix2Pix" };
    }

    // 2. Call /generate endpoint
    const seed = Math.floor(Math.random() * 100000);
    const callController = new AbortController();
    const callTimeout = setTimeout(() => callController.abort(), 15000);
    const callRes = await fetch(`${SPACE_URL}/gradio_api/call/generate`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...authHeaders,
      },
      signal: callController.signal,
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
    }).finally(() => clearTimeout(callTimeout));

    if (!callRes.ok) {
      return { ok: false, error: `InstructPix2Pix call rejected (${callRes.status})` };
    }

    const { event_id } = await callRes.json();
    if (!event_id) {
      return { ok: false, error: "InstructPix2Pix returned no event ID." };
    }

    // 3. Read stream
    const streamController = new AbortController();
    const streamTimeout = setTimeout(() => streamController.abort(), 45000);
    const streamRes = await fetch(`${SPACE_URL}/gradio_api/call/generate/${event_id}`, {
      headers: authHeaders,
      signal: streamController.signal,
    });

    if (!streamRes.ok) {
      clearTimeout(streamTimeout);
      return { ok: false, error: `InstructPix2Pix stream error (${streamRes.status})` };
    }

    const reader = streamRes.body?.getReader();
    if (!reader) {
      clearTimeout(streamTimeout);
      return { ok: false, error: "InstructPix2Pix stream empty." };
    }

    const decoder = new TextDecoder();
    let done = false;
    let bufferStr = "";
    let currentEvent = "";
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
          if (line.startsWith("event:")) {
            currentEvent = line.slice(6).trim();
          } else if (line.startsWith("data:")) {
            const raw = line.slice(5).trim();
            if (currentEvent === "error") {
              if (raw === "null" || !raw) {
                providerError = providerError || "InstructPix2Pix ZeroGPU quota or runtime error.";
              } else {
                try {
                  const p = JSON.parse(raw);
                  providerError = p?.error || p?.message || raw;
                } catch {
                  providerError = raw;
                }
              }
              continue;
            }
            if (raw === "null") continue;
            try {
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
    clearTimeout(streamTimeout);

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

async function translateAndPreserveEditPrompt(editInstruction: string): Promise<string> {
  const clean = editInstruction.trim();
  if (!/[\u0600-\u06FF]/.test(clean)) {
    // Exact user English request = SOURCE OF TRUTH
    return clean;
  }

  const apiKey = process.env["GEMINI_API_KEY"] || process.env["GOOGLE_API_KEY"];
  if (apiKey) {
    try {
      const ai = new GoogleGenAI({
        apiKey,
        apiVersion: "v1beta",
        httpOptions: {
          apiVersion: "v1beta",
          timeout: 12000,
          headers: { "User-Agent": "aistudio-build" },
        },
      });
      const prompt = `You are a direct translation engine for an Image-to-Image editing model.
USER EDIT REQUEST (Arabic): "${clean}"

Translate this Arabic image editing instruction into a direct, clear English instruction for an Image-to-Image diffusion model (e.g., "Change the dress color to red", "Replace the background with a beach at sunset", "Add sunglasses", "Remove the chair next to the person", "Add a smile").

CRITICAL RULES:
1. USER EDIT REQUEST = SOURCE OF TRUTH.
2. Do NOT add any extra descriptions, stylistic buzzwords, composition changes, or alterations that were not in the Arabic instruction.
3. Preserve the exact user intent.
4. Output ONLY the plain English translation, with no quotation marks, no markdown, and no explanation.`;

      for (const model of CANDIDATE_MODELS) {
        try {
          const res = await ai.models.generateContent({
            model,
            contents: prompt,
          });
          const text = res.text?.trim().replace(/^["']|["']$/g, "");
          if (text && text.length > 2) {
            return text;
          }
        } catch {
          continue;
        }
      }
    } catch {
      // Fall through to local translator
    }
  }

  return translateArabicEditLocally(clean);
}

function translateArabicEditLocally(text: string): string {
  const clean = text.trim();
  if (!/[\u0600-\u06FF]/.test(clean)) return clean;

  const colorMap: Record<string, string> = {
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
    فضي: "silver",
  };

  const itemMap: Record<string, string> = {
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
    السيارة: "car",
  };

  // Pattern: Change color (e.g. غير لون الفستان إلى أحمر)
  let m = clean.match(/(?:غيّر|غير|بدل)\s+لون\s+([^\s]+)\s+(?:إلى|الى|لـ|ل)\s+([^\s]+)/i);
  if (m && m[1] && m[2]) {
    const rawItem = m[1];
    const rawColor = m[2];
    const item = itemMap[rawItem] || rawItem;
    const color = colorMap[rawColor] || rawColor;
    return `Change the ${item} color to ${color}`;
  }

  // Pattern: Replace background (e.g. استبدل الخلفية بشاطئ عند الغروب)
  m = clean.match(/(?:استبدل|غيّر|غير|بدل)\s+(?:الخلفية|خلفية)\s+(?:بـ|ب|إلى|الى)\s+(.+)/i);
  if (m && m[1]) {
    const target = m[1].trim();
    if (target.includes("شاطئ") && target.includes("غروب"))
      return "Replace the background with a beach at sunset";
    if (target.includes("شاطئ") || target.includes("بحر"))
      return "Replace the background with a beach";
    return `Replace the background with ${target}`;
  }

  // Pattern: Add item (e.g. أضف نظارة شمسية / أضف ابتسامة)
  m = clean.match(/(?:أضف|اضف|حط|ضع)\s+(.+)/i);
  if (m && m[1]) {
    const target = m[1].trim();
    if (target.includes("نظار")) return "Add sunglasses";
    if (target.includes("ابتسام")) return "Add a smile";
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

  // Pattern: Adjust hair or smile
  if (clean.includes("ابتسام") || clean.includes("مبتسم")) return "Add a gentle natural smile";
  if (clean.includes("شعر أطول") || clean.includes("شعر طويل")) return "Make the hairstyle longer";
  if (clean.includes("شعر أقصر") || clean.includes("شعر قصير")) return "Make the hairstyle shorter";

  return clean;
}

const CANDIDATE_MODELS = ["gemini-flash-latest", "gemini-3.1-flash-lite"];

function hasExplicitContent(text: string): boolean {
  const normalized = text.replace(/[\u064B-\u065F\u0670]/g, "");
  return (
    /(?:^|[\s،,.;:!?"'()[\]])(مومس|عاهرة|بائعة هوى|شرموطة|عاري|عارية|عاريه|نود|شهواني|شهوانية|شهوانيه)(?=$|[\s،,.;:!?"'()[\]])/i.test(
      normalized,
    ) || /\b(nude|naked|nsfw|porn|pornography|erotic|prostitute)\b/i.test(normalized)
  );
}

class SafetyPolicyError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SafetyPolicyError";
  }
}

function isGeminiSafetyBlock(err: unknown, finishReason?: string): boolean {
  if (
    finishReason &&
    ["SAFETY", "PROHIBITED_CONTENT", "BLOCKLIST", "SEXUALLY_EXPLICIT"].includes(
      finishReason.toUpperCase(),
    )
  ) {
    return true;
  }
  const msg = ((err as Error)?.message || String(err || "")).toLowerCase();
  return (
    msg.includes("prohibited_content") ||
    msg.includes("safety") ||
    msg.includes("sexually_explicit") ||
    msg.includes("blocked")
  );
}

/**
 * Literal 1:1 translator for Direct Mode:
 * - English prompts are passed 100% verbatim.
 * - Arabic prompts are translated faithfully word-for-word without portrait/bokeh bias or added fluff.
 */
async function translateLiteralPrompt(prompt: string): Promise<string> {
  const clean = prompt.trim();
  if (!/[\u0600-\u06FF]/.test(clean)) {
    return clean;
  }

  const apiKey = process.env["GEMINI_API_KEY"] || process.env["GOOGLE_API_KEY"];
  if (!apiKey) {
    return translateArabicLiterally(clean);
  }

  const ai = new GoogleGenAI({
    apiKey,
    apiVersion: "v1beta",
    httpOptions: {
      apiVersion: "v1beta",
      timeout: 8000,
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });

  const instruction = `You are a strict literal translator for an AI image generator.
Translate the Arabic scene description into clear, natural English literally and faithfully.

CRITICAL RULES:
1. Translate EVERY element accurately: subject, pose, posture, action (e.g. sleeping, lying, sitting, standing, walking), clothing, objects, setting/location (e.g. on her bed, in a bedroom, on a street), lighting, and framing.
2. Do NOT add unrequested details such as close-up portrait framing, "85mm lens", "bokeh", "looking at camera", "trending on ArtStation", or extra body/hand descriptions.
3. Keep the exact scene, pose, and composition specified by the user.
4. Output ONLY the plain English translation with no quotes or explanation.

USER INPUT: "${clean}"`;

  for (const model of CANDIDATE_MODELS) {
    try {
      const response = await ai.models.generateContent({
        model,
        contents: instruction,
      });

      const finishReason = response.candidates?.[0]?.finishReason;
      if (isGeminiSafetyBlock(null, finishReason)) {
        throw new SafetyPolicyError(
          "يتضمن الوصف محتوى يخالف سياسات السلامة ولا يمكن تنفيذه. يرجى تعديل الوصف ليكون آمناً.",
        );
      }

      const text = response.text?.trim().replace(/^["']|["']$/g, "");
      if (text && text.length > 2) {
        return text;
      }
    } catch (err) {
      if (err instanceof SafetyPolicyError) throw err;
      if (isGeminiSafetyBlock(err)) {
        throw new SafetyPolicyError(
          "يتضمن الوصف محتوى يخالف سياسات السلامة ولا يمكن تنفيذه. يرجى تعديل الوصف ليكون آمناً.",
        );
      }
    }
  }

  return translateArabicLiterally(clean);
}

/**
 * Deterministic literal Arabic-to-English fallback translator when cloud Gemini is unreachable.
 */
function translateArabicLiterally(text: string): string {
  const clean = text
    .replace(/[\u064B-\u065F\u0670]/g, "")
    .trim()
    .replace(/\s+/g, " ");
  if (!/[\u0600-\u06FF]/.test(clean)) return clean;

  // Reject explicit sexual/nudity terms locally so unsafe prompts never degrade into random faces
  if (hasExplicitContent(clean)) {
    throw new SafetyPolicyError(
      "لا يمكن توليد صور تحتوي على عُري أو محتوى جنسي صريح وفق سياسات السلامة. للدراسات العلمية والتشريحية، يمكنك استخدام وصف طبي أو فني مثل: (رسم تشريحي علمي لعضلات جسم الإنسان، نموذج إيكورشي طبي، هيكل عظمي تشريحي، أو تمثال رخامي كلاسيكي).",
    );
  }

  const phraseReplacements: Array<[RegExp, string]> = [
    [/جسم الإنسان/g, "human body"],
    [/جسم الانسان/g, "human body"],
    [/هيكل عظمي/g, "human skeleton"],
    [/الجهاز العضلي/g, "muscular system"],
    [/الجهاز الهيكلي/g, "skeletal system"],
    [/رسم تشريحي/g, "anatomical illustration"],
    [/نموذج تشريحي/g, "anatomical model"],
    [/أطلس تشريحي/g, "anatomical atlas diagram"],
    [/اطلس تشريحي/g, "anatomical atlas diagram"],
    [/تمثال رخامي/g, "marble sculpture"],
    [/نسب تشريحية/g, "anatomical proportions"],
    [/على سريرها/g, "on her bed"],
    [/على سريره/g, "on his bed"],
    [/على السرير/g, "on the bed"],
    [/في السرير/g, "in bed"],
    [/في غرفة نومها/g, "in her bedroom"],
    [/في غرفة نومه/g, "in his bedroom"],
    [/في غرفة النوم/g, "in the bedroom"],
    [/في غرفة/g, "in a room"],
    [/في الغرفة/g, "in the room"],
    [/في الشارع/g, "on the street"],
    [/في الغابة/g, "in the forest"],
    [/في الصحراء/g, "in the desert"],
    [/على الشاطئ/g, "on the beach"],
    [/في مقهى قديم/g, "in an old cafe"],
    [/في مقهى/g, "in a cafe"],
    [/في حديقة/g, "in a garden"],
    [/تحت المطر/g, "in the rain"],
    [/عند الغروب/g, "at sunset"],
    [/في الليل/g, "at night"],
    [/في الصباح/g, "in the morning"],
    [/من الخلف/g, "from behind"],
    [/على وجهها/g, "face-down"],
    [/بجانب النافذة/g, "next to the window"],
    [/تنظر للكاميرا/g, "looking at the camera"],
    [/ينظر للكاميرا/g, "looking at the camera"],
    [/ضوء القمر/g, "moonlight"],
    [/أشعة الشمس/g, "sunlight"],
    [/اشعة الشمس/g, "sunlight"],
  ];

  const wordMap: Record<string, string> = {
    امرأة: "a woman",
    امراه: "a woman",
    سيدة: "a woman",
    سيده: "a woman",
    فتاة: "a young woman",
    فتاه: "a young woman",
    بنت: "a young woman",
    رجل: "a man",
    شاب: "a young man",
    طفل: "a child",
    طفلة: "a child",
    طفله: "a child",
    عجوز: "an elderly person",
    نائمة: "sleeping",
    نائمه: "sleeping",
    نائم: "sleeping",
    مستلقية: "lying down",
    مستلقيه: "lying down",
    مستلقي: "lying down",
    جالسة: "sitting",
    جالسه: "sitting",
    جالس: "sitting",
    واقفة: "standing",
    واقفه: "standing",
    واقف: "standing",
    تمشي: "walking",
    يمشي: "walking",
    تجري: "running",
    يجري: "running",
    تقرأ: "reading",
    يقرأ: "reading",
    تقرا: "reading",
    يقرا: "reading",
    تشرب: "drinking",
    يشرب: "drinking",
    تبتسم: "smiling",
    يبتسم: "smiling",
    ترتدي: "wearing",
    يرتدي: "wearing",
    فستان: "dress",
    أحمر: "red",
    احمر: "red",
    حمراء: "red",
    أزرق: "blue",
    ازرق: "blue",
    زرقاء: "blue",
    أبيض: "white",
    ابيض: "white",
    بيضاء: "white",
    أسود: "black",
    اسود: "black",
    سوداء: "black",
    أخضر: "green",
    اخضر: "green",
    خضراء: "green",
    ذهبي: "golden",
    ذهبية: "golden",
    ذهبيه: "golden",
    جميلة: "beautiful",
    جميله: "beautiful",
    جميل: "handsome",
    هادئة: "quiet",
    هادئه: "quiet",
    هادئ: "quiet",
    مظلمة: "dark",
    مظلمه: "dark",
    مظلم: "dark",
    مضيئة: "brightly lit",
    مضيئه: "brightly lit",
    دافئة: "warm",
    دافئه: "warm",
    دافئ: "warm",
    ناعمة: "soft",
    ناعمه: "soft",
    ناعم: "soft",
    قديمة: "old",
    قديمه: "old",
    قديم: "old",
    حديثة: "modern",
    حديثه: "modern",
    حديث: "modern",
    أنيقة: "elegant",
    انيقه: "elegant",
    أنيق: "elegant",
    انيق: "elegant",
    سعيدة: "happy",
    سعيده: "happy",
    حزينة: "sad",
    حزينه: "sad",
    سرير: "bed",
    وسادة: "pillow",
    وساده: "pillow",
    بطانية: "blanket",
    بطانيه: "blanket",
    غرفة: "room",
    غرفه: "room",
    نافذة: "window",
    نافذه: "window",
    باب: "door",
    مكتب: "desk",
    كرسي: "chair",
    طاولة: "table",
    طاوله: "table",
    كتاب: "book",
    جريدة: "newspaper",
    جريده: "newspaper",
    قهوة: "coffee",
    قهوه: "coffee",
    شاي: "tea",
    زهور: "flowers",
    ورود: "roses",
    شجرة: "tree",
    شجره: "tree",
    أشجار: "trees",
    اشجار: "trees",
    بحر: "sea",
    جبل: "mountain",
    سماء: "sky",
    شمس: "sun",
    قمر: "moon",
    مطر: "rain",
    ثلج: "snow",
    سيارة: "car",
    سياره: "car",
    منزل: "house",
    بيت: "house",
    مدينة: "city",
    مدينه: "city",
    قطة: "cat",
    قطه: "cat",
    كلب: "dog",
    حصان: "horse",
    تشريح: "anatomy",
    تشريحي: "anatomical",
    تشريحية: "anatomical",
    تشريحيه: "anatomical",
    علمي: "scientific",
    علمية: "scientific",
    علميه: "scientific",
    طبي: "medical",
    طبية: "medical",
    طبيه: "medical",
    عضلات: "muscles",
    العضلات: "muscles",
    لعضلات: "of the muscles",
    لجسم: "of the body",
    للهيكل: "of the skeleton",
    لدراسة: "for the study of",
    عظام: "bones",
    العظام: "bones",
    تمثال: "sculpture",
    كلاسيكي: "classical",
    كلاسيكية: "classical",
    كلاسيكيه: "classical",
    دراسة: "study",
    دراسه: "study",
    نسب: "proportions",
    إنسان: "human",
    انسان: "human",
    بالغ: "adult",
    للبالغين: "adult",
    إيكورشي: "ecorche",
    ايكورشي: "ecorche",
    رسم: "illustration",
    على: "on",
    في: "in",
    مع: "with",
    بجانب: "beside",
    تحت: "under",
    فوق: "above",
    و: "and",
    ل: "for",
  };

  let translated = clean;
  for (const [pattern, replacement] of phraseReplacements) {
    translated = translated.replace(pattern, ` ${replacement} `);
  }

  const tokens = translated.split(/\s+/).map((tok) => wordMap[tok] || tok);
  return tokens.join(" ").replace(/\s+/g, " ").trim();
}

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
    apiVersion: "v1beta",
    httpOptions: {
      apiVersion: "v1beta",
      timeout: 12000,
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
  const promptInstruction = `You are a professional Creative Prompt Architect. Your objective is to translate and enrich user input into a clear, detailed English prompt for image generation models while STRICTLY preserving every literal detail of the user's request.

Transformation Rules:
1. Literal Fidelity First: Preserve the EXACT subject, pose, posture, action (e.g., sleeping, lying down, sitting, standing, walking), clothing, objects, setting/location (e.g., on a bed, in a bedroom, on a street), and camera framing. NEVER convert a full-scene, sleeping, or action description into a close-up face portrait unless the user explicitly asks for a portrait or face close-up.
2. Visual Expansion: Add complementary details about lighting, environment, and material textures that naturally fit the user's requested scene.
3. Professional Directives: Append 'Masterpiece, highly detailed, photorealistic, trending on ArtStation, cinematic composition' to the end of the generated prompt.
4. Output strictly in English as a ready-to-use image generation prompt with no quotes or explanations.

Style preference: ${selectedStyle}
USER INPUT: "${prompt}"`;

  for (const model of CANDIDATE_MODELS) {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const response = await ai.models.generateContent({
          model,
          contents: promptInstruction,
        });

        const finishReason = response.candidates?.[0]?.finishReason;
        if (isGeminiSafetyBlock(null, finishReason)) {
          throw new SafetyPolicyError(
            "يتضمن الوصف محتوى يخالف سياسات السلامة ولا يمكن توليده. يرجى استخدام وصف آمن.",
          );
        }

        let text = response.text?.trim().replace(/^["']|["']$/g, "");
        if (text && text.length > 10) {
          if (!text.toLowerCase().includes("trending on artstation")) {
            text = `${text.replace(/[.,\s]+$/, "")}, ${ARCHITECT_DIRECTIVES}`;
          }
          return text;
        }
      } catch (err: unknown) {
        if (err instanceof SafetyPolicyError) throw err;
        if (isGeminiSafetyBlock(err)) {
          throw new SafetyPolicyError(
            "يتضمن الوصف محتوى يخالف سياسات السلامة ولا يمكن توليده. يرجى استخدام وصف آمن.",
          );
        }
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
    apiVersion: "v1beta",
    httpOptions: {
      apiVersion: "v1beta",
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

  if (isArabic && !isCommercialProduct) {
    translatedCore = translateArabicLiterally(clean);
  }

  const finalParts = [translatedCore, ...commercialAdditions, extraStyle, ARCHITECT_DIRECTIVES];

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
