import "./lib/error-capture";

import { consumeLastCapturedError } from "./lib/error-capture";
import { renderErrorPage } from "./lib/error-page";

type ServerEntry = {
  fetch: (request: Request, env: unknown, ctx: unknown) => Promise<Response> | Response;
};

let serverEntryPromise: Promise<ServerEntry> | undefined;

async function getServerEntry(): Promise<ServerEntry> {
  if (!serverEntryPromise) {
    serverEntryPromise = import("@tanstack/react-start/server-entry").then(
      (m) => (m.default ?? m) as ServerEntry,
    );
  }
  return serverEntryPromise;
}

// h3 swallows in-handler throws into a normal 500 Response with body
// {"unhandled":true,"message":"HTTPError"} — try/catch alone never fires for those.
async function normalizeCatastrophicSsrResponse(response: Response): Promise<Response> {
  if (response.status < 500) return response;
  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.includes("application/json")) return response;

  const body = await response.clone().text();
  if (!isH3SwallowedErrorBody(body)) return response;

  console.error(consumeLastCapturedError() ?? new Error(`h3 swallowed SSR error: ${body}`));
  return new Response(renderErrorPage(), {
    status: 500,
    headers: { "content-type": "text/html; charset=utf-8" },
  });
}

function isH3SwallowedErrorBody(body: string): boolean {
  try {
    const payload = JSON.parse(body) as { unhandled?: unknown; message?: unknown };
    return payload.unhandled === true && payload.message === "HTTPError";
  } catch {
    return false;
  }
}

import {
  startVideoGeneration,
  checkVideoStatus,
  streamVideoFromUri,
  analyzeImageForVideo,
} from "./server/video-service";
import {
  analyzeDualCharactersFromRequest,
  composeDualSceneImage,
  editImage,
  generateImage,
  transferFaceAndMatchBodyTone,
  turnaroundImage,
} from "./server/image-service";
import { compileVisualSynthesisTokens } from "./server/visual-synthesis";
import { parseHfTokenList } from "./server/hf-token-pool";
import { diagnoseZeroGpuPoolSummary, CACHE_DIR } from "./server/wan-video-service";
import { synthesizeSpeechAudio } from "./server/tts-service";
import { analyzeCharacterVoiceAndDialect } from "./server/voice-director";
import {
  handleUploadRequest,
  createVideoSseStream,
  WanVideoRequestSchema,
} from "./server/wan-contracts";
import {
  reserveCredits,
  commitCredits,
  refundCredits,
  getUserCredits,
} from "./server/credit-manager";
import { architectPrompt } from "./server/prompt-architect";
import { suggestCompliantAlternative } from "./server/compliant-alternative";
import { stitchEpisodeClips } from "./server/episode-stitcher";
import { generateEpisodePlan } from "./server/episode-director";
import { postProduceVideo } from "./server/post-production";
import { createGeminiClient } from "./server/gemini-client";
import path from "path";
import fs from "fs";

export default {
  async fetch(request: Request, env: unknown, ctx: unknown) {
    try {
      const url = new URL(request.url);

      // Upload Endpoints (/upload and /api/upload)
      if (
        (url.pathname === "/upload" || url.pathname === "/api/upload") &&
        request.method === "POST"
      ) {
        return await handleUploadRequest(request);
      }

      // Serve uploaded images (/api/upload/:file or /upload/:file)
      if (
        (url.pathname.startsWith("/api/upload/") || url.pathname.startsWith("/upload/")) &&
        request.method === "GET"
      ) {
        const filename = path.basename(url.pathname);
        const filePath = path.join(CACHE_DIR, "uploads", filename);
        if (fs.existsSync(filePath)) {
          const buffer = fs.readFileSync(filePath);
          const ext = path.extname(filename).toLowerCase();
          const mime = ext === ".png" ? "image/png" : ext === ".webp" ? "image/webp" : "image/jpeg";
          return new Response(buffer, {
            status: 200,
            headers: {
              "Content-Type": mime,
              "Cache-Control": "public, max-age=86400",
            },
          });
        }
        return new Response("Uploaded file not found", { status: 404 });
      }

      // Supabase Configuration Endpoint
      if (url.pathname === "/api/supabase/config" && request.method === "GET") {
        const supabaseUrl =
          process.env["SUPABASE_URL"] ||
          process.env["VITE_SUPABASE_URL"] ||
          "https://ais-dev-kwpkip6scddyoyioafxtzx.supabase.co (Implicit Default)";
        const hasPublishableKey = Boolean(
          process.env["SUPABASE_PUBLISHABLE_KEY"] || process.env["VITE_SUPABASE_PUBLISHABLE_KEY"],
        );
        return new Response(
          JSON.stringify({
            ok: true,
            supabaseUrl,
            hasPublishableKey,
          }),
          {
            status: 200,
            headers: { "Content-Type": "application/json" },
          },
        );
      }

      // User Credits Endpoint
      if (url.pathname === "/api/credits" && request.method === "GET") {
        const userId = url.searchParams.get("userId") || "guest_user";
        return new Response(
          JSON.stringify({
            success: true,
            credits: getUserCredits(userId),
          }),
          {
            status: 200,
            headers: { "Content-Type": "application/json" },
          },
        );
      }

      // Creative Prompt Architect Endpoint
      if (url.pathname === "/api/prompt/architect" && request.method === "POST") {
        try {
          const body = await request.json();
          const result = await architectPrompt(body);
          return new Response(JSON.stringify(result), {
            status: result.ok ? 200 : 400,
            headers: { "Content-Type": "application/json" },
          });
        } catch (e) {
          return new Response(
            JSON.stringify({ ok: false, error: "Prompt architecture failed: " + String(e) }),
            {
              status: 500,
              headers: { "Content-Type": "application/json" },
            },
          );
        }
      }

      // Gemini Visual Synthesis Token Compiler Endpoint
      if (url.pathname === "/api/synthesis/tokens" && request.method === "POST") {
        try {
          const body = await request.json();
          const { status, body: payload } = await compileVisualSynthesisTokens(body);
          return new Response(JSON.stringify(payload), {
            status,
            headers: { "Content-Type": "application/json" },
          });
        } catch (e) {
          return new Response(
            JSON.stringify({
              ok: false,
              errorCategory: "upstream",
              error: "Visual synthesis compilation failed: " + String(e),
            }),
            {
              status: 500,
              headers: { "Content-Type": "application/json" },
            },
          );
        }
      }

      // Compliant Alternative Prompt Suggestion Endpoint
      if (url.pathname === "/api/prompt/compliant-alternative" && request.method === "POST") {
        try {
          const body = await request.json();
          const result = await suggestCompliantAlternative(body);
          return new Response(JSON.stringify(result), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          });
        } catch (e) {
          return new Response(
            JSON.stringify({
              ok: false,
              status: "invalid_input",
              error: "Failed to build compliant alternative: " + String(e),
            }),
            {
              status: 500,
              headers: { "Content-Type": "application/json" },
            },
          );
        }
      }

      // Fine-Art Anatomical Prompt Engineer Endpoint (/api/generate-prompt)
      if (url.pathname === "/api/generate-prompt" && request.method === "POST") {
        try {
          const body = (await request.json()) as {
            userPrompt?: string;
            prompt?: string;
            input?: string;
          };
          const promptText = (body.userPrompt || body.prompt || body.input || "").trim();
          if (!promptText) {
            return new Response(
              JSON.stringify({ success: false, error: "userPrompt is required" }),
              { status: 400, headers: { "Content-Type": "application/json" } },
            );
          }
          const result = await architectPrompt({ input: promptText });
          return new Response(
            JSON.stringify({
              success: result.ok,
              finalPrompt: result.architectedPrompt,
              breakdown: result.breakdown,
              modelVariants: result.modelVariants,
            }),
            {
              status: result.ok ? 200 : 400,
              headers: { "Content-Type": "application/json" },
            },
          );
        } catch (e) {
          return new Response(
            JSON.stringify({
              success: false,
              error: (e as Error)?.message || String(e),
            }),
            { status: 500, headers: { "Content-Type": "application/json" } },
          );
        }
      }

      // Image Generation Endpoint
      if (url.pathname === "/api/image/generate" && request.method === "POST") {
        try {
          const body = await request.json();
          const clientToken = request.headers.get("x-hf-token") || body.hfToken;
          const result = await generateImage({
            ...body,
            hfToken: clientToken?.trim() || undefined,
          });

          let httpStatus = 200;
          if (!result.ok) {
            const cat = result.errorCategory;
            if (cat === "validation_error") {
              httpStatus = 400;
            } else if (cat === "safety_block") {
              httpStatus = 422;
            } else if (cat === "quota_rate_limit") {
              httpStatus = 429;
            } else if (cat === "auth_error") {
              httpStatus = 502; // General server-side upstream provider credential error (avoiding 401 login confusion)
            } else if (cat === "timeout_network") {
              httpStatus = 504;
            } else if (
              cat === "unsupported_model" ||
              cat === "empty_response" ||
              cat === "provider_error"
            ) {
              httpStatus = 503;
            } else {
              httpStatus = 500;
            }
          }

          return new Response(JSON.stringify(result), {
            status: httpStatus,
            headers: { "Content-Type": "application/json" },
          });
        } catch (e) {
          return new Response(
            JSON.stringify({ ok: false, error: "generation_failed", message: String(e) }),
            {
              status: 500,
              headers: { "Content-Type": "application/json" },
            },
          );
        }
      }

      // Fal.ai / Self-Hosted Media Generation Proxy Endpoint
      if (url.pathname === "/api/media/generate" && request.method === "POST") {
        try {
          const body = await request.json();
          const prompt =
            body.prompt ||
            `A minimalist professional espresso machine crafted from brushed aluminum, set on a beige textured travertine stone countertop. Centered on the front panel, the word 'MONOLITH' is clearly engraved or printed in a clean, sans-serif minimalist font. Soft, diffused natural morning light streams from a side window, casting gentle, elongated architectural shadows across the machine and counter. Cinematic photography, 50mm lens, f/2.8, hyper-realistic, high-end product design, 8k resolution.`;
          const aspectRatio = body.aspectRatio || "1:1";
          const width = aspectRatio === "16:9" ? 1280 : 1024;
          const height = aspectRatio === "16:9" ? 720 : 1024;

          const clientFalKey = request.headers.get("x-fal-key") || body.falKey;
          const result = await generateImage({
            prompt,
            width,
            height,
            ratio: aspectRatio,
            direct: true,
          });

          return new Response(JSON.stringify(result), {
            status: result.ok ? 200 : 400,
            headers: { "Content-Type": "application/json" },
          });
        } catch (e) {
          return new Response(
            JSON.stringify({
              ok: false,
              error: `Media generation proxy failed: ${String(e)}`,
            }),
            {
              status: 500,
              headers: { "Content-Type": "application/json" },
            },
          );
        }
      }

      // Real AI Image-to-Image Editing Endpoint
      if (url.pathname === "/api/image/edit" && request.method === "POST") {
        try {
          const body = await request.json();
          const clientToken = request.headers.get("x-hf-token") || body.hfToken;
          const result = await editImage({
            ...body,
            hfToken: clientToken?.trim() || undefined,
          });
          return new Response(JSON.stringify(result), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          });
        } catch (e) {
          return new Response(
            JSON.stringify({
              ok: false,
              imageUrl: "",
              source: "qwen-image-edit",
              error: `Image edit failed: ${String(e)}`,
            }),
            {
              status: 500,
              headers: { "Content-Type": "application/json" },
            },
          );
        }
      }

      // Real AI Inpainting Endpoint
      if (url.pathname === "/api/image/inpainting" && request.method === "POST") {
        try {
          const body = await request.json();
          const clientToken = request.headers.get("x-hf-token") || body.hfToken;
          const result = await editImage({
            ...body,
            hfToken: clientToken?.trim() || undefined,
          });
          return new Response(JSON.stringify(result), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          });
        } catch (e) {
          return new Response(
            JSON.stringify({
              ok: false,
              imageUrl: "",
              source: "qwen-image-edit",
              error: `Inpainting failed: ${String(e)}`,
            }),
            {
              status: 500,
              headers: { "Content-Type": "application/json" },
            },
          );
        }
      }

      // 360-Degree Multi-Angle Character Turnaround Endpoint (Front Face, Right, Left, Back View)
      if (url.pathname === "/api/image/turnaround" && request.method === "POST") {
        try {
          const body = await request.json();
          const clientToken = request.headers.get("x-hf-token") || body.hfToken;
          const result = await turnaroundImage({
            ...body,
            hfToken: clientToken?.trim() || undefined,
          });
          return new Response(JSON.stringify(result), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          });
        } catch (e) {
          return new Response(
            JSON.stringify({
              ok: false,
              imageUrl: "",
              angleId: "front_face",
              degrees: 0,
              labelAr: "",
              source: "qwen-image-edit",
              error: `Turnaround generation failed: ${String(e)}`,
            }),
            {
              status: 500,
              headers: { "Content-Type": "application/json" },
            },
          );
        }
      }

      // Dual-Image Multi-Subject Scene Composer Endpoint (Gemini Vision + Multi-Image Diffusion + Compositor fallback)
      if (url.pathname === "/api/image/compose-dual" && request.method === "POST") {
        try {
          const body = await request.json();
          const clientToken = request.headers.get("x-hf-token") || body.hfToken;
          const result = await composeDualSceneImage({
            ...body,
            hfToken: clientToken?.trim() || undefined,
          });
          return new Response(JSON.stringify(result), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          });
        } catch (e) {
          return new Response(
            JSON.stringify({
              ok: false,
              imageUrl: "",
              source: "gemini-dual-compose",
              error: `Dual scene composition failed: ${String(e)}`,
            }),
            {
              status: 500,
              headers: { "Content-Type": "application/json" },
            },
          );
        }
      }

      // Auto-Detect Character Type (رجل / امرأة / فتاة / شاب) & Prompt Specifications
      if (url.pathname === "/api/image/analyze-characters" && request.method === "POST") {
        try {
          const body = await request.json();
          const result = await analyzeDualCharactersFromRequest(body);
          return new Response(JSON.stringify(result), {
            status: result.ok ? 200 : 400,
            headers: { "Content-Type": "application/json" },
          });
        } catch (e) {
          return new Response(
            JSON.stringify({
              ok: false,
              error: `Character analysis failed: ${String(e)}`,
            }),
            {
              status: 500,
              headers: { "Content-Type": "application/json" },
            },
          );
        }
      }

      // Face Transfer & Body Skin-Tone Harmonization Endpoint (Face from Image 2 onto Body in Image 1)
      if (url.pathname === "/api/image/face-transfer" && request.method === "POST") {
        try {
          const body = await request.json();
          const clientToken = request.headers.get("x-hf-token") || body.hfToken;
          const result = await transferFaceAndMatchBodyTone({
            ...body,
            hfToken: clientToken?.trim() || undefined,
          });
          return new Response(JSON.stringify(result), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          });
        } catch (e) {
          return new Response(
            JSON.stringify({
              ok: false,
              imageUrl: "",
              source: "face-transfer",
              error: `Face transfer failed: ${String(e)}`,
            }),
            {
              status: 500,
              headers: { "Content-Type": "application/json" },
            },
          );
        }
      }

      // Hugging Face Token Verification Endpoint (supports single or multiple tokens)
      if (url.pathname === "/api/hf/verify" && request.method === "POST") {
        try {
          const body = await request.json();
          const rawToken = (body.token || request.headers.get("x-hf-token") || "").trim();
          const tokenList = parseHfTokenList(rawToken);
          if (tokenList.length === 0) {
            return new Response(JSON.stringify({ ok: false, error: "Token is required" }), {
              status: 400,
              headers: { "Content-Type": "application/json" },
            });
          }

          const results = await Promise.all(
            tokenList.map(async (tok, idx) => {
              const masked = tok.length > 8 ? `${tok.slice(0, 4)}...${tok.slice(-4)}` : "***";
              try {
                const hfRes = await fetch("https://huggingface.co/api/whoami-v2", {
                  headers: { Authorization: `Bearer ${tok}` },
                });
                if (!hfRes.ok) {
                  return {
                    index: idx + 1,
                    masked,
                    ok: false,
                    error: "Invalid token",
                  };
                }
                const hfData = (await hfRes.json()) as {
                  name?: string;
                  isPro?: boolean;
                  type?: string;
                };
                return {
                  index: idx + 1,
                  masked,
                  ok: true,
                  name: hfData.name || "User",
                  isPro: Boolean(hfData.isPro),
                  type: hfData.type,
                };
              } catch {
                return {
                  index: idx + 1,
                  masked,
                  ok: false,
                  error: "Verification request failed",
                };
              }
            }),
          );

          const validResults = results.filter((r) => r.ok);
          const firstValid = validResults[0];
          const distinctAccounts = new Set(
            validResults.map((r) => (r.name || "").trim().toLowerCase()).filter(Boolean),
          );

          if (validResults.length === 0) {
            return new Response(
              JSON.stringify({
                ok: false,
                error: "Invalid Hugging Face Token",
                totalCount: tokenList.length,
                validCount: 0,
                accountCount: 0,
                results,
              }),
              {
                status: 200,
                headers: { "Content-Type": "application/json" },
              },
            );
          }

          return new Response(
            JSON.stringify({
              ok: true,
              name: firstValid?.name || "User",
              isPro: validResults.some((r) => Boolean(r.isPro)),
              type: firstValid?.type,
              totalCount: tokenList.length,
              validCount: validResults.length,
              accountCount: distinctAccounts.size || validResults.length,
              results,
            }),
            {
              status: 200,
              headers: { "Content-Type": "application/json" },
            },
          );
        } catch (e) {
          return new Response(
            JSON.stringify({ ok: false, error: "Verification failed", message: String(e) }),
            {
              status: 500,
              headers: { "Content-Type": "application/json" },
            },
          );
        }
      }

      // Video Generation Endpoints
      if (url.pathname === "/api/video/analyze" && request.method === "POST") {
        try {
          const body = await request.json();
          const analysis = await analyzeImageForVideo(body.imageBase64, body.mimeType);
          return new Response(JSON.stringify({ ok: true, analysis }), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          });
        } catch (e) {
          return new Response(
            JSON.stringify({ ok: false, error: "analysis_failed", message: String(e) }),
            {
              status: 500,
              headers: { "Content-Type": "application/json" },
            },
          );
        }
      }

      // Character Voice & Arabic Dialect Detection Endpoint
      if (url.pathname === "/api/tts/analyze-character" && request.method === "POST") {
        try {
          const body = (await request.json()) as {
            imageBase64?: string;
            mimeType?: string;
            userPrompt?: string;
            speechText?: string;
            voice?: string;
            dialectMode?: string;
          };
          const direction = await analyzeCharacterVoiceAndDialect({
            imageBase64: body.imageBase64,
            mimeType: body.mimeType,
            userPrompt: body.userPrompt,
            speechText: body.speechText,
            voicePreference: body.voice || "auto",
            dialectMode: body.dialectMode || "auto",
          });
          return new Response(
            JSON.stringify({
              ok: true,
              direction,
            }),
            {
              status: 200,
              headers: { "Content-Type": "application/json" },
            },
          );
        } catch (e) {
          return new Response(
            JSON.stringify({
              ok: false,
              error: (e as Error)?.message || "تعذر تحليل الشخصية والصوت من الصورة",
            }),
            {
              status: 500,
              headers: { "Content-Type": "application/json" },
            },
          );
        }
      }

      // TTS Speech Preview Endpoint
      if (url.pathname === "/api/tts/preview" && request.method === "POST") {
        try {
          const body = (await request.json()) as {
            text?: string;
            voice?: string;
            style?: string;
            dialectMode?: string;
            imageBase64?: string;
            mimeType?: string;
            userPrompt?: string;
          };
          const text = (body.text || "").trim();
          if (!text) {
            return new Response(
              JSON.stringify({ ok: false, error: "يرجى إدخال نص الكلام أولاً" }),
              {
                status: 400,
                headers: { "Content-Type": "application/json" },
              },
            );
          }
          const audio = await synthesizeSpeechAudio({
            text: text.slice(0, 220),
            voice: body.voice || "auto",
            dialectMode: body.dialectMode || "auto",
            ...(body.style !== undefined ? { style: body.style } : {}),
            ...(body.imageBase64 !== undefined ? { imageBase64: body.imageBase64 } : {}),
            ...(body.mimeType !== undefined ? { mimeType: body.mimeType } : {}),
            ...(body.userPrompt !== undefined ? { userPrompt: body.userPrompt } : {}),
          });
          return new Response(
            JSON.stringify({
              ok: true,
              mimeType: audio.mimeType,
              provider: audio.provider,
              voiceName: audio.voiceName,
              spokenText: audio.spokenText,
              voiceDirection: audio.voiceDirection,
              audioBase64: audio.buffer.toString("base64"),
            }),
            {
              status: 200,
              headers: { "Content-Type": "application/json" },
            },
          );
        } catch (e) {
          return new Response(
            JSON.stringify({
              ok: false,
              error: (e as Error)?.message || "تعذر توليد معاينة الصوت",
            }),
            {
              status: 500,
              headers: { "Content-Type": "application/json" },
            },
          );
        }
      }

      // ZeroGPU Quota Diagnostic Endpoint (supports GET + POST with client multi-token inspection)
      if (
        url.pathname === "/api/video/quota" &&
        (request.method === "GET" || request.method === "POST")
      ) {
        try {
          let bodyToken: string | undefined;
          if (request.method === "POST") {
            const body = (await request.json().catch(() => ({}))) as {
              token?: string;
              hfToken?: string;
            };
            bodyToken = body.token || body.hfToken;
          }
          const clientToken = bodyToken || request.headers.get("x-hf-token") || undefined;
          const diag = await diagnoseZeroGpuPoolSummary(clientToken);
          return new Response(JSON.stringify(diag), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          });
        } catch (e) {
          return new Response(
            JSON.stringify({ ok: false, error: "diagnostic_failed", message: String(e) }),
            {
              status: 500,
              headers: { "Content-Type": "application/json" },
            },
          );
        }
      }

      if (url.pathname === "/api/ad/strategy" && request.method === "POST") {
        try {
          const contentLength = Number(request.headers.get("content-length") || "0");
          if (contentLength > 10 * 1024) {
            return new Response(
              JSON.stringify({ ok: false, error: "Payload too large (max 10KB allowed)." }),
              { status: 413, headers: { "Content-Type": "application/json" } },
            );
          }

          const rawTextBody = await request.text();
          if (rawTextBody.length > 12 * 1024) {
            return new Response(JSON.stringify({ ok: false, error: "Payload too large." }), {
              status: 413,
              headers: { "Content-Type": "application/json" },
            });
          }

          let body: Record<string, unknown>;
          try {
            body = JSON.parse(rawTextBody);
          } catch {
            return new Response(
              JSON.stringify({ ok: false, error: "Invalid JSON request body." }),
              { status: 400, headers: { "Content-Type": "application/json" } },
            );
          }

          if (!body || typeof body !== "object" || Array.isArray(body)) {
            return new Response(
              JSON.stringify({ ok: false, error: "Invalid request body structure." }),
              { status: 400, headers: { "Content-Type": "application/json" } },
            );
          }

          const brandName = typeof body.brandName === "string" ? body.brandName.trim() : "";
          const offer = typeof body.offer === "string" ? body.offer.trim() : "";
          const category = typeof body.category === "string" ? body.category.trim() : "general";
          const targetAudience =
            typeof body.targetAudience === "string" ? body.targetAudience.trim() : "";
          const location = typeof body.location === "string" ? body.location.trim() : "";
          const objective = typeof body.objective === "string" ? body.objective.trim() : "";
          const primaryLang = body.primaryLang;

          if (primaryLang !== "ar" && primaryLang !== "en") {
            return new Response(
              JSON.stringify({
                ok: false,
                error: "Invalid or unsupported primaryLang (must be 'ar' or 'en').",
              }),
              { status: 400, headers: { "Content-Type": "application/json" } },
            );
          }

          if (!brandName || !offer || brandName.length > 300 || offer.length > 300) {
            return new Response(
              JSON.stringify({
                ok: false,
                error:
                  "Invalid or missing required advertising parameters (brandName and offer are required, max 300 chars).",
              }),
              { status: 400, headers: { "Content-Type": "application/json" } },
            );
          }

          if (
            (category && category.length > 100) ||
            (targetAudience && targetAudience.length > 300) ||
            (location && location.length > 150) ||
            (objective && objective.length > 150)
          ) {
            return new Response(
              JSON.stringify({
                ok: false,
                error: "One or more advertising parameters exceeded maximum length limits.",
              }),
              { status: 400, headers: { "Content-Type": "application/json" } },
            );
          }

          const ai = createGeminiClient();
          if (!ai) {
            return new Response(
              JSON.stringify({
                ok: false,
                error: "AI service configuration is unavailable on the server.",
              }),
              { status: 503, headers: { "Content-Type": "application/json" } },
            );
          }

          const prompt = `You are a professional senior advertising strategist and copywriter.
Create a powerful, persuasive commercial advertising campaign in ${primaryLang === "en" ? "English" : "Arabic"} for:
- Brand Name: "${brandName}"
- Category: "${category}"
- Main Offer / Advantage: "${offer}"
- Target Audience: "${targetAudience}"
- Location: "${location}"
- Objective: "${objective}"

Return JSON matching this exact schema with non-empty string values:
{
  "concept": "...",
  "angle": "...",
  "hook": "...",
  "headline": "...",
  "subheadline": "...",
  "bodyCopy": "...",
  "visualDirection": "..."
}`;

          const response = await ai.models.generateContent({
            model: "gemini-3.1-flash-lite",
            contents: prompt,
            config: { responseMimeType: "application/json" },
          });

          const resText = (response.text || "").trim();
          if (!resText) {
            throw new Error("Empty response from Gemini AI");
          }

          const parsed = JSON.parse(resText) as Record<string, unknown>;
          const requiredKeys = [
            "concept",
            "angle",
            "hook",
            "headline",
            "subheadline",
            "bodyCopy",
            "visualDirection",
          ];
          for (const key of requiredKeys) {
            if (typeof parsed[key] !== "string" || !String(parsed[key]).trim()) {
              throw new Error(`Missing or invalid field: ${key}`);
            }
          }

          return new Response(JSON.stringify({ ok: true, strategy: parsed }), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          });
        } catch (e) {
          console.error("[AdStrategyServerApiError]:", {
            message: (e as Error)?.message || String(e),
          });
          return new Response(
            JSON.stringify({
              ok: false,
              error: "Failed to generate advertising strategy. Please try again later.",
            }),
            { status: 502, headers: { "Content-Type": "application/json" } },
          );
        }
      }

      if (url.pathname === "/api/video/start" && request.method === "POST") {
        try {
          const body = await request.json();
          const clientToken = request.headers.get("x-hf-token") || body.hfToken;
          const result = await startVideoGeneration({
            ...body,
            hfToken: clientToken?.trim() || undefined,
          });
          return new Response(JSON.stringify(result), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          });
        } catch (e) {
          return new Response(
            JSON.stringify({ ok: false, error: "bad_request", message: String(e) }),
            {
              status: 200,
              headers: { "Content-Type": "application/json" },
            },
          );
        }
      }

      if (url.pathname === "/api/video/status" && request.method === "POST") {
        try {
          const body = await request.json();
          const result = await checkVideoStatus(body.operationName);
          return new Response(JSON.stringify(result), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          });
        } catch (e) {
          return new Response(
            JSON.stringify({ ok: false, error: "bad_request", message: String(e) }),
            {
              status: 400,
              headers: { "Content-Type": "application/json" },
            },
          );
        }
      }

      if (url.pathname === "/api/video/stream") {
        let videoUri = url.searchParams.get("uri") || url.searchParams.get("jobId");
        if (!videoUri && request.method === "POST") {
          try {
            const body = await request.json();
            videoUri = body.uri || body.jobId;
          } catch {
            // ignore
          }
        }
        if (!videoUri) {
          return new Response("Missing video uri parameter", { status: 400 });
        }
        return await streamVideoFromUri(videoUri);
      }

      if (url.pathname === "/api/episode/stitch" && request.method === "POST") {
        try {
          const body = (await request.json()) as {
            clips?: Array<{ videoBase64: string; label?: string }>;
            transition?: "cut" | "fade";
          };
          const stitched = await stitchEpisodeClips({
            clips: body.clips || [],
            transition: body.transition === "fade" ? "fade" : "cut",
          });
          return new Response(new Uint8Array(stitched.buffer), {
            status: 200,
            headers: {
              "Content-Type": "video/mp4",
              "Content-Length": String(stitched.buffer.byteLength),
              "X-Episode-Duration": stitched.duration.toFixed(2),
              "X-Episode-Clips": String(stitched.clipCount),
              "Cache-Control": "no-store",
            },
          });
        } catch (e) {
          return new Response(
            JSON.stringify({
              ok: false,
              error: (e as Error)?.message || "تعذر دمج مقاطع الحلقة.",
            }),
            {
              status: 400,
              headers: { "Content-Type": "application/json" },
            },
          );
        }
      }

      if (url.pathname === "/api/episode/director" && request.method === "POST") {
        try {
          const body = await request.json();
          const result = await generateEpisodePlan(body);
          return new Response(JSON.stringify(result), {
            status: result.ok ? 200 : 400,
            headers: { "Content-Type": "application/json" },
          });
        } catch (e) {
          return new Response(
            JSON.stringify({
              ok: false,
              error: (e as Error)?.message || "تعذر تشغيل مخرج الحلقات الذكي.",
            }),
            {
              status: 500,
              headers: { "Content-Type": "application/json" },
            },
          );
        }
      }

      if (url.pathname === "/api/episode/post-produce" && request.method === "POST") {
        try {
          const body = await request.json();
          const result = await postProduceVideo(body);
          return new Response(new Uint8Array(result.buffer), {
            status: 200,
            headers: {
              "Content-Type": "video/mp4",
              "Content-Length": String(result.buffer.byteLength),
              "X-Produced-Duration": result.duration.toFixed(2),
              "X-Produced-Width": String(result.width),
              "X-Produced-Height": String(result.height),
              "Cache-Control": "no-store",
            },
          });
        } catch (e) {
          return new Response(
            JSON.stringify({
              ok: false,
              error: (e as Error)?.message || "تعذر تنفيذ المونتاج والتصدير.",
            }),
            {
              status: 400,
              headers: { "Content-Type": "application/json" },
            },
          );
        }
      }

      const handler = await getServerEntry();
      const response = await handler.fetch(request, env, ctx);
      return await normalizeCatastrophicSsrResponse(response);
    } catch (error) {
      console.error(error);
      return new Response(renderErrorPage(), {
        status: 500,
        headers: { "content-type": "text/html; charset=utf-8" },
      });
    }
  },
};
