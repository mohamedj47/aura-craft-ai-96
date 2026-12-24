import handler from "@tanstack/react-start/server-entry";
import { env } from "cloudflare:workers";
export { WanVideoJobStore } from "./worker/wan-job-store";

type RuntimeBindings = {
  BACKEND_ORIGIN?: string;
  WAN_JOBS?: DurableObjectNamespace;
  WAN_VIDEO_BUCKET?: R2Bucket;
};

const BACKEND_REQUEST_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);
const SERVER_FUNCTION_PATH = "/_serverFn";
const WAN_OPERATION_PATTERN = /^wan_[A-Za-z0-9_-]{1,120}_[a-z0-9]{8,20}$/;

function bindings(): RuntimeBindings {
  return env as unknown as RuntimeBindings;
}

function shouldProxyToBackend(request: Request, url: URL): boolean {
  const path = url.pathname;
  return (
    BACKEND_REQUEST_METHODS.has(request.method.toUpperCase()) ||
    path === "/api" ||
    path.startsWith("/api/") ||
    path === "/upload" ||
    path.startsWith("/upload/") ||
    path === "/api/upload" ||
    path.startsWith("/api/upload/") ||
    path === SERVER_FUNCTION_PATH ||
    path.startsWith(`${SERVER_FUNCTION_PATH}/`)
  );
}

function getBackendOrigin(): URL | null {
  const configuredOrigin = bindings().BACKEND_ORIGIN;
  if (!configuredOrigin) return null;

  try {
    const origin = new URL(configuredOrigin);
    if (origin.protocol !== "https:" || origin.username || origin.password) return null;
    return origin;
  } catch {
    return null;
  }
}

function getWanJobStub(operationName: string): DurableObjectStub | null {
  const namespace = bindings().WAN_JOBS;
  if (!namespace || !WAN_OPERATION_PATTERN.test(operationName)) return null;
  return namespace.get(namespace.idFromName(operationName));
}

async function callWanJobStore(
  operationName: string,
  path: string,
  init?: RequestInit,
): Promise<Response | null> {
  const stub = getWanJobStub(operationName);
  if (!stub) return null;
  return stub.fetch(new Request(`https://wan-job${path}`, init));
}

async function proxyToVercel(request: Request, incomingUrl: URL): Promise<Response> {
  const backendOrigin = getBackendOrigin();
  if (!backendOrigin) {
    return Response.json(
      { ok: false, error: "backend_not_configured" },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }

  const targetUrl = new URL(
    `${incomingUrl.pathname}${incomingUrl.search}`,
    backendOrigin,
  );
  const headers = new Headers(request.headers);
  headers.delete("host");
  headers.delete("content-length");
  headers.set("x-forwarded-host", incomingUrl.host);
  headers.set("x-forwarded-proto", incomingUrl.protocol.slice(0, -1));

  const requestOrigin = headers.get("origin");
  if (requestOrigin) {
    try {
      if (new URL(requestOrigin).origin === incomingUrl.origin) {
        headers.set("origin", backendOrigin.origin);
      }
    } catch {
      // Preserve malformed/unrelated Origin values for the backend to reject.
    }
  }

  const referer = headers.get("referer");
  if (referer) {
    try {
      const refererUrl = new URL(referer);
      if (refererUrl.origin === incomingUrl.origin) {
        refererUrl.protocol = backendOrigin.protocol;
        refererUrl.host = backendOrigin.host;
        headers.set("referer", refererUrl.toString());
      }
    } catch {
      // Leave an invalid Referer unchanged; it is not used for routing.
    }
  }

  const method = request.method.toUpperCase();
  const upstreamRequest = new Request(targetUrl, {
    method,
    headers,
    redirect: "manual",
    ...(method === "GET" || method === "HEAD" ? {} : { body: request.body }),
  });

  const upstreamResponse = await fetch(upstreamRequest);
  const responseHeaders = new Headers(upstreamResponse.headers);
  const location = responseHeaders.get("location");

  if (location) {
    try {
      const redirectUrl = new URL(location, backendOrigin);
      if (redirectUrl.origin === backendOrigin.origin) {
        responseHeaders.set(
          "location",
          `${incomingUrl.origin}${redirectUrl.pathname}${redirectUrl.search}${redirectUrl.hash}`,
        );
      }
    } catch {
      // Preserve non-URL Location values.
    }
  }

  return new Response(upstreamResponse.body, {
    status: upstreamResponse.status,
    statusText: upstreamResponse.statusText,
    headers: responseHeaders,
  });
}

async function startWanDirect(
  input: Record<string, unknown>,
  tokens: string[],
  incomingUrl: URL,
): Promise<Response> {
  const namespace = bindings().WAN_JOBS;
  if (!namespace || !bindings().WAN_VIDEO_BUCKET) {
    return Response.json(
      { ok: false, error: "durable_storage_unavailable" },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }

  const healthStub = namespace.get(namespace.idFromName("__wan_storage_health_v1__"));
  const health = await healthStub.fetch("https://wan-job/health");
  if (!health.ok) {
    return Response.json(
      { ok: false, error: "durable_storage_unavailable" },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }

  let imageBytes: Uint8Array;
  let mimeType = typeof input.mimeType === "string" ? input.mimeType : "image/jpeg";
  const imageBase64 = typeof input.imageBase64 === "string" ? input.imageBase64.trim() : "";
  const imageUrl = typeof input.imageUrl === "string" ? input.imageUrl.trim() : "";

  try {
    if (imageBase64) {
      let cleanBase64 = imageBase64;
      if (cleanBase64.startsWith("data:")) {
        const comma = cleanBase64.indexOf(",");
        if (comma < 0) throw new Error("Invalid image data URL");
        const header = cleanBase64.slice(0, comma);
        const detectedMime = header.match(/^data:([^;]+)/)?.[1];
        if (detectedMime) mimeType = detectedMime;
        cleanBase64 = cleanBase64.slice(comma + 1);
      }
      const binary = atob(cleanBase64.replace(/\s/g, ""));
      if (binary.length === 0 || binary.length > 20 * 1024 * 1024) {
        return Response.json({ ok: false, error: "image_size_out_of_range" }, { status: 413 });
      }
      imageBytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) imageBytes[i] = binary.charCodeAt(i);
    } else if (imageUrl) {
      const resolvedUrl = new URL(imageUrl, incomingUrl.origin);
      if (resolvedUrl.protocol !== "https:" && resolvedUrl.protocol !== "http:") {
        return Response.json({ ok: false, error: "invalid_image_url" }, { status: 400 });
      }
      const imageResponse = await fetch(resolvedUrl, { redirect: "follow" });
      if (!imageResponse.ok) {
        return Response.json(
          { ok: false, error: "image_fetch_failed", message: `تعذر جلب الصورة المرجعية (HTTP ${imageResponse.status}).` },
          { status: 400 },
        );
      }
      const declaredLength = Number(imageResponse.headers.get("content-length") || 0);
      if (declaredLength > 20 * 1024 * 1024) {
        return Response.json({ ok: false, error: "image_size_out_of_range" }, { status: 413 });
      }
      const bytes = await imageResponse.arrayBuffer();
      if (bytes.byteLength === 0 || bytes.byteLength > 20 * 1024 * 1024) {
        return Response.json({ ok: false, error: "image_size_out_of_range" }, { status: 413 });
      }
      imageBytes = new Uint8Array(bytes);
      mimeType = imageResponse.headers.get("content-type")?.split(";")[0] || mimeType;
    } else {
      return Response.json(
        { ok: false, error: "image_required", message: "يرجى اختيار صورة أولاً قبل بدء توليد الفيديو." },
        { status: 400 },
      );
    }
  } catch (error) {
    return Response.json(
      { ok: false, error: "invalid_image", message: (error as Error)?.message || String(error) },
      { status: 400 },
    );
  }

  const extension = mimeType.includes("png") ? "png" : mimeType.includes("webp") ? "webp" : "jpg";
  const imageBuffer = imageBytes.buffer.slice(
    imageBytes.byteOffset,
    imageBytes.byteOffset + imageBytes.byteLength,
  ) as ArrayBuffer;
  const prompt = typeof input.prompt === "string" ? input.prompt.trim() : "";
  const userPrompt = typeof input.userPrompt === "string" ? input.userPrompt.trim() : "";
  let promptToSend = prompt || "Subtle natural blinking, gentle breathing, and lifelike portrait expression";
  if (userPrompt && !promptToSend.includes(userPrompt)) {
    promptToSend = `User Instruction: "${userPrompt}"\n\n${promptToSend}`;
  }

  const qualityMode = String(input.qualityMode || "hq").toLowerCase();
  const steps = qualityMode === "max" ? 16 : qualityMode === "standard" ? 8 : 12;
  const duration = Math.min(5, Math.max(1, Number(input.durationSeconds || input.duration || 3.5)));
  const negativePrompt =
    typeof input.negativePrompt === "string" && input.negativePrompt.trim()
      ? input.negativePrompt.trim()
      : "blurry, distorted hands, extra fingers, deformed fingers, low quality, motion blur, camera shake, panning, zooming, morphing artifacts, bad anatomy, bad proportions, overexposed, static, low detail, subtitles, painting, extra limbs, fused fingers";

  let lastError = "تعذر بدء توليد الفيديو بواسطة Wan 2.2.";
  let sawQuota = false;
  let sawUnavailable = false;

  for (const token of tokens) {
    const authHeaders = { Authorization: `Bearer ${token}` };
    const form = new FormData();
    form.append(
      "files",
      new Blob([imageBuffer], { type: mimeType }),
      `reference_input.${extension}`,
    );

    let uploadedPath = "";
    try {
      const uploadResponse = await fetch(
        "https://upsampler-wan-2-2-14b-image-to-video.hf.space/gradio_api/upload",
        { method: "POST", headers: authHeaders, body: form },
      );
      if (!uploadResponse.ok) {
        const errorText = await uploadResponse.text();
        lastError = errorText.slice(0, 500) || `Upload failed: HTTP ${uploadResponse.status}`;
        if (/quota|over.?quota|zerogpu.*exhaust/i.test(lastError) || uploadResponse.status === 429) {
          sawQuota = true;
          continue;
        }
        if ([401, 403, 503].includes(uploadResponse.status)) {
          sawUnavailable = uploadResponse.status === 503;
          continue;
        }
        return Response.json({ ok: false, error: "wan_upload_failed", message: lastError }, { status: 502 });
      }
      const uploadData = await uploadResponse.json() as unknown;
      uploadedPath = Array.isArray(uploadData) && typeof uploadData[0] === "string" ? uploadData[0] : "";
      if (!uploadedPath) {
        return Response.json({ ok: false, error: "wan_upload_invalid_response" }, { status: 502 });
      }

      const sessionHash = Math.random().toString(36).slice(2, 13);
      const operationName = `wan_${sessionHash}_${sessionHash}`;
      const jobStub = namespace.get(namespace.idFromName(operationName));
      const initResponse = await jobStub.fetch(
        new Request("https://wan-job/init", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ operationName, sessionHash, hfToken: token }),
        }),
      );
      if (!initResponse.ok) {
        return Response.json({ ok: false, error: "durable_job_init_failed" }, { status: 503 });
      }

      const queuePayload = {
        data: [
          { path: uploadedPath, meta: { _type: "gradio.FileData" } },
          promptToSend,
          steps,
          negativePrompt,
          duration,
          3.5,
          3.5,
          Number.isFinite(Number(input.seed)) ? Number(input.seed) : Math.floor(Math.random() * 1_000_000),
          true,
          null,
        ],
        event_data: null,
        fn_index: 0,
        api_name: "/generate_video",
        session_hash: sessionHash,
        trigger_id: null,
      };

      const queueResponse = await fetch(
        "https://upsampler-wan-2-2-14b-image-to-video.hf.space/gradio_api/queue/join",
        {
          method: "POST",
          headers: { ...authHeaders, "Content-Type": "application/json" },
          body: JSON.stringify(queuePayload),
        },
      );
      if (!queueResponse.ok) {
        const errorText = await queueResponse.text();
        lastError = errorText.slice(0, 500) || `Queue submission failed: HTTP ${queueResponse.status}`;
        const quota = /quota|over.?quota|zerogpu.*exhaust|gpu.*limit/i.test(lastError) || queueResponse.status === 429;
        const unavailable = queueResponse.status === 503;
        await jobStub.fetch(
          new Request("https://wan-job/fail", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              error: quota
                ? "حصة مولد الفيديو المجاني Wan 2.2 مستنفدة حاليًا. حاول مرة أخرى لاحقًا."
                : lastError,
              isQuota: quota,
            }),
          }),
        );
        if (quota) sawQuota = true;
        if (unavailable || [401, 403].includes(queueResponse.status)) sawUnavailable = unavailable;
        if (quota || unavailable || [401, 403].includes(queueResponse.status)) continue;
        return Response.json({ ok: false, error: "wan_queue_failed", message: lastError }, { status: 502 });
      }

      await jobStub.fetch(new Request("https://wan-job/activate", { method: "POST" }));
      return Response.json({
        ok: true,
        operationName,
        engine: "wan2.2",
        durableStorage: true,
      }, { headers: { "Cache-Control": "no-store" } });
    } catch (error) {
      lastError = (error as Error)?.message || String(error);
      return Response.json({ ok: false, error: "wan_start_failed", message: lastError }, { status: 502 });
    }
  }

  if (sawQuota) {
    return Response.json({
      ok: false,
      error: "QUOTA_EXHAUSTED",
      isQuota: true,
      message: "حصة Hugging Face ZeroGPU الحالية غير كافية. جرّب حسابًا آخر أو انتظر إعادة ضبط الحصة.",
    }, { status: 429 });
  }
  return Response.json({
    ok: false,
    error: sawUnavailable ? "ZEROGPU_UNAVAILABLE" : "HF_TOKEN_REJECTED",
    isZeroGpuUnavailable: sawUnavailable,
    message: sawUnavailable
      ? "خدمة Wan 2.2 المجانية غير متاحة حاليًا. حاول مرة أخرى لاحقًا."
      : "تعذر استخدام رموز Hugging Face المقدمة. تحقق من الرمز وحاول مجددًا.",
    detail: lastError,
  }, { status: sawUnavailable ? 503 : 401 });
}

async function proxyVideoStart(request: Request, url: URL): Promise<Response> {
  let input: Record<string, unknown> = {};
  try {
    input = await request.clone().json() as Record<string, unknown>;
  } catch {
    return Response.json({ ok: false, error: "bad_request" }, { status: 400 });
  }

  const tokenHeader = request.headers.get("x-hf-token") || "";
  const suppliedTokens = tokenHeader || String(input.hfToken || "");
  const tokens = [...new Set(suppliedTokens.split(/[\s,;]+/).map((token) => token.trim()).filter((token) => token.length >= 8))];

  if (tokens.length > 0) {
    return startWanDirect(input, tokens, url);
  }

  const backendResponse = await proxyToVercel(request, url);
  if (!backendResponse.ok) return backendResponse;
  try {
    const result = await backendResponse.clone().json() as Record<string, unknown>;
    if (result.ok === true) {
      return Response.json({ ...result, durableStorage: false }, {
        status: backendResponse.status,
        headers: { "Cache-Control": "no-store" },
      });
    }
  } catch {
    // Preserve the backend's response when it is not JSON.
  }
  return backendResponse;
}

async function proxyVideoStatus(request: Request, url: URL): Promise<Response> {
  let operationName = "";
  try {
    const body = await request.clone().json() as { operationName?: unknown };
    operationName = typeof body.operationName === "string" ? body.operationName : "";
  } catch {
    // Let the backend handle malformed JSON.
  }

  const backendResponse = await proxyToVercel(request, url);
  if (!WAN_OPERATION_PATTERN.test(operationName)) return backendResponse;

  try {
    const backendResult = backendResponse.ok
      ? await backendResponse.clone().json() as Record<string, unknown>
      : null;

    if (backendResult?.done === true) {
      await callWanJobStore(operationName, "/mark-done", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ hasAudio: Boolean(backendResult.hasAudio) }),
      });
      return backendResponse;
    }

    const durableResponse = await callWanJobStore(operationName, "/status");
    if (!durableResponse?.ok) return backendResponse;
    const durableResult = await durableResponse.json() as {
      done?: boolean;
      monitorAvailable?: boolean;
      error?: string;
    };

    if (durableResult.done === true) return durableResponse;
    if (durableResult.error) return durableResponse;

    if (
      backendResult?.error === "invalid_operation" &&
      durableResult.monitorAvailable === true
    ) {
      return durableResponse;
    }

    return backendResponse;
  } catch (error) {
    console.warn("[WanDurableStorage] Durable status lookup failed:", error);
    return backendResponse;
  }
}

async function proxyVideoStream(request: Request, url: URL): Promise<Response> {
  const operationName = url.searchParams.get("uri") || url.searchParams.get("jobId") || "";
  if (!WAN_OPERATION_PATTERN.test(operationName)) {
    return proxyToVercel(request, url);
  }

  try {
    const durableVideo = await callWanJobStore(operationName, "/video");
    if (durableVideo && (durableVideo.ok || durableVideo.status === 302)) {
      return durableVideo;
    }
  } catch (error) {
    console.warn("[WanDurableStorage] R2 video lookup failed:", error);
  }

  const backendResponse = await proxyToVercel(request, url);
  if (!backendResponse.ok || !backendResponse.body) return backendResponse;

  const contentLength = Number(backendResponse.headers.get("content-length") || 0);
  let durableVideoStored = false;
  if (contentLength > 0 && contentLength <= 25 * 1024 * 1024) {
    try {
      const bytes = await backendResponse.clone().arrayBuffer();
      if (bytes.byteLength > 0 && bytes.byteLength <= 25 * 1024 * 1024) {
        const cacheResponse = await callWanJobStore(operationName, "/cache", {
          method: "POST",
          headers: { "Content-Type": "video/mp4" },
          body: bytes,
        });
        durableVideoStored = Boolean(cacheResponse?.ok);
      }
    } catch (error) {
      console.warn("[WanDurableStorage] Could not cache completed MP4 in R2:", error);
    }
  }

  const responseHeaders = new Headers(backendResponse.headers);
  responseHeaders.set("x-aura-durable-video", durableVideoStored ? "true" : "false");
  return new Response(backendResponse.body, {
    status: backendResponse.status,
    statusText: backendResponse.statusText,
    headers: responseHeaders,
  });
}

export default {
  async fetch(request: Request): Promise<Response> {
    const incomingUrl = new URL(request.url);

    if (incomingUrl.pathname === "/api/video/storage-health" && request.method === "GET") {
      const namespace = bindings().WAN_JOBS;
      if (!namespace || !bindings().WAN_VIDEO_BUCKET) {
        return Response.json(
          { ok: false, durableObject: Boolean(namespace), r2Bucket: Boolean(bindings().WAN_VIDEO_BUCKET) },
          { status: 503, headers: { "Cache-Control": "no-store" } },
        );
      }
      try {
        const stub = namespace.get(namespace.idFromName("__wan_storage_health_v1__"));
        return await stub.fetch("https://wan-job/health");
      } catch (error) {
        return Response.json(
          { ok: false, error: (error as Error)?.message || String(error) },
          { status: 503, headers: { "Cache-Control": "no-store" } },
        );
      }
    }

    if (incomingUrl.pathname === "/api/video/start" && request.method === "POST") {
      try {
        return await proxyVideoStart(request, incomingUrl);
      } catch (error) {
        console.error("[CloudflareBackendProxy] Video start proxy failed:", error);
        return Response.json({ ok: false, error: "backend_unavailable" }, { status: 502 });
      }
    }

    if (incomingUrl.pathname === "/api/video/status" && request.method === "POST") {
      try {
        return await proxyVideoStatus(request, incomingUrl);
      } catch (error) {
        console.error("[CloudflareBackendProxy] Video status proxy failed:", error);
        return Response.json({ ok: false, error: "backend_unavailable" }, { status: 502 });
      }
    }

    if (incomingUrl.pathname === "/api/video/stream" && request.method === "GET") {
      try {
        return await proxyVideoStream(request, incomingUrl);
      } catch (error) {
        console.error("[CloudflareBackendProxy] Video stream proxy failed:", error);
        return Response.json({ ok: false, error: "backend_unavailable" }, { status: 502 });
      }
    }

    if (shouldProxyToBackend(request, incomingUrl)) {
      try {
        return await proxyToVercel(request, incomingUrl);
      } catch (error) {
        console.error("[CloudflareBackendProxy] Upstream request failed:", error);
        return Response.json(
          { ok: false, error: "backend_unavailable" },
          { status: 502, headers: { "Cache-Control": "no-store" } },
        );
      }
    }

    return handler.fetch(request);
  },
};
