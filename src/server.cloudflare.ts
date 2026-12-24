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

async function proxyVideoStart(request: Request, url: URL): Promise<Response> {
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

  let input: Record<string, unknown> = {};
  try {
    input = await request.clone().json() as Record<string, unknown>;
  } catch {
    // The backend returns the canonical validation error.
  }

  const backendResponse = await proxyToVercel(request, url);
  if (!backendResponse.ok) return backendResponse;

  try {
    const result = await backendResponse.clone().json() as {
      ok?: boolean;
      operationName?: string;
    };
    if (!result.ok || !result.operationName || !WAN_OPERATION_PATTERN.test(result.operationName)) {
      return backendResponse;
    }

    const sessionHash = result.operationName.split("_").at(-1) || "";
    const hfToken = request.headers.get("x-hf-token") || String(input.hfToken || "");
    const initResponse = await callWanJobStore(
      result.operationName,
      "/init",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          operationName: result.operationName,
          sessionHash,
          hfToken,
        }),
      },
    );

    const payload = { ...result, durableStorage: Boolean(initResponse?.ok) };
    return Response.json(payload, {
      status: backendResponse.status,
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    console.warn("[WanDurableStorage] Could not initialize durable job metadata:", error);
    return backendResponse;
  }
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
  if (contentLength > 0 && contentLength <= 25 * 1024 * 1024) {
    try {
      const bytes = await backendResponse.clone().arrayBuffer();
      if (bytes.byteLength > 0 && bytes.byteLength <= 25 * 1024 * 1024) {
        await callWanJobStore(operationName, "/cache", {
          method: "POST",
          headers: { "Content-Type": "video/mp4" },
          body: bytes,
        });
      }
    } catch (error) {
      console.warn("[WanDurableStorage] Could not cache completed MP4 in R2:", error);
    }
  }

  return backendResponse;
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
