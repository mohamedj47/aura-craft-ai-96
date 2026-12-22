import handler from "@tanstack/react-start/server-entry";

interface CloudflareEnv {
  VERCEL_BACKEND_URL?: string;
}

function jsonError(status: number, error: string): Response {
  return new Response(JSON.stringify({ ok: false, error }), {
    status,
    headers: { "content-type": "application/json; charset=utf-8" },
  });
}

function shouldForwardToVercel(request: Request, pathname: string): boolean {
  const isApiPath = pathname === "/api" || pathname.startsWith("/api/");
  const isUploadPath =
    pathname === "/upload" ||
    pathname.startsWith("/upload/");

  // All API routes (including GET status/quota and cached MP4 reads) and
  // all non-safe methods (TanStack serverFn RPCs) stay on the Node.js backend.
  return (
    isApiPath ||
    isUploadPath ||
    (request.method !== "GET" && request.method !== "HEAD")
  );
}

async function forwardToVercel(
  request: Request,
  env: CloudflareEnv,
): Promise<Response> {
  const configuredBackend = env.VERCEL_BACKEND_URL?.trim();
  if (!configuredBackend) {
    return jsonError(
      503,
      "Cloudflare backend proxy is not configured. Set the VERCEL_BACKEND_URL Worker secret.",
    );
  }

  let backend: URL;
  try {
    backend = new URL(configuredBackend);
  } catch {
    return jsonError(500, "VERCEL_BACKEND_URL must be a valid HTTPS URL.");
  }

  if (backend.protocol !== "https:" || backend.username || backend.password) {
    return jsonError(500, "VERCEL_BACKEND_URL must be an HTTPS origin without credentials.");
  }

  const incomingUrl = new URL(request.url);
  const incomingOrigin = request.headers.get("Origin");

  // Reject cross-origin browser writes before forwarding them. TanStack's
  // server-function CSRF check then sees the trusted backend origin.
  if (incomingOrigin && incomingOrigin !== incomingUrl.origin) {
    return jsonError(403, "Cross-origin request blocked by the Cloudflare proxy.");
  }

  const targetUrl = new URL(incomingUrl.pathname + incomingUrl.search, backend.origin);
  const headers = new Headers(request.headers);
  headers.delete("host");
  headers.set("x-forwarded-host", incomingUrl.host);
  headers.set("x-forwarded-proto", incomingUrl.protocol.slice(0, -1));

  if (incomingOrigin) {
    headers.set("x-forwarded-origin", incomingOrigin);
    headers.set("Origin", backend.origin);
  }

  const method = request.method.toUpperCase();
  const body = method === "GET" || method === "HEAD" ? undefined : request.body;

  try {
    const upstream = await fetch(
      new Request(targetUrl.toString(), {
        method,
        headers,
        body,
        redirect: "manual",
      }),
    );

    // Preserve status, streaming body, content headers, and Set-Cookie headers.
    return new Response(upstream.body, {
      status: upstream.status,
      statusText: upstream.statusText,
      headers: upstream.headers,
    });
  } catch (error) {
    console.error("[CloudflareProxy] Vercel request failed:", error);
    return jsonError(502, "The Vercel backend could not be reached.");
  }
}

export default {
  async fetch(
    request: Request,
    env: CloudflareEnv,
    ctx: ExecutionContext,
  ): Promise<Response> {
    const pathname = new URL(request.url).pathname;

    if (shouldForwardToVercel(request, pathname)) {
      return forwardToVercel(request, env);
    }

    return handler.fetch(request, env, ctx);
  },
};
