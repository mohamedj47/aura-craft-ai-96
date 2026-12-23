import handler from "@tanstack/react-start/server-entry";
import { env } from "cloudflare:workers";

type RuntimeBindings = {
  BACKEND_ORIGIN?: string;
};

const BACKEND_REQUEST_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);
const SERVER_FUNCTION_PATH = "/_serverFn";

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
  const configuredOrigin = (env as unknown as RuntimeBindings).BACKEND_ORIGIN;
  if (!configuredOrigin) return null;

  try {
    const origin = new URL(configuredOrigin);
    if (origin.protocol !== "https:" || origin.username || origin.password) return null;
    return origin;
  } catch {
    return null;
  }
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

  // The Worker is the public origin. Remove hop-by-hop host metadata and
  // forward the public host separately for backend logging and URL handling.
  headers.delete("host");
  headers.delete("content-length");
  headers.set("x-forwarded-host", incomingUrl.host);
  headers.set("x-forwarded-proto", incomingUrl.protocol.slice(0, -1));

  // TanStack's CSRF middleware validates same-origin server-function calls.
  // The request is now an internal Worker-to-Vercel hop, so translate only
  // this request's public same-origin headers to the trusted backend origin.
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

  // Keep redirects on the public Worker hostname rather than leaking the
  // internal Vercel origin to the browser.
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

  // Passing the response body through unchanged preserves streaming MP4/SSE
  // responses and avoids buffering large generated media in the Worker.
  return new Response(upstreamResponse.body, {
    status: upstreamResponse.status,
    statusText: upstreamResponse.statusText,
    headers: responseHeaders,
  });
}

export default {
  async fetch(request: Request): Promise<Response> {
    const incomingUrl = new URL(request.url);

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
