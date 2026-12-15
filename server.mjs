import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { Readable } from "node:stream";
import { fileURLToPath, pathToFileURL } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CLIENT_DIR = path.resolve(__dirname, "dist", "client");
const SERVER_ENTRY = path.resolve(__dirname, "dist", "server", "server.js");

const PORT = Number(process.env.PORT) || 3000;
const HOST = process.env.HOST || "0.0.0.0";

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".ico": "image/x-icon",
  ".txt": "text/plain; charset=utf-8",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".ttf": "font/ttf",
  ".mp4": "video/mp4",
  ".webm": "video/webm",
  ".mp3": "audio/mpeg",
  ".wav": "audio/wav",
};

import { execSync } from "node:child_process";

if (!fs.existsSync(SERVER_ENTRY)) {
  console.log(
    `[Server] Missing server build artifact at ${SERVER_ENTRY}. Running "npm run build" automatically...`,
  );
  try {
    execSync("npm run build", { stdio: "inherit" });
  } catch (err) {
    console.error(`[Server] Automatic build failed:`, err);
    process.exit(1);
  }
}

const serverModule = await import(pathToFileURL(SERVER_ENTRY).href);
const serverEntry = serverModule.default ?? serverModule;

function resolveStaticFile(pathname) {
  let decoded;
  try {
    decoded = decodeURIComponent(pathname);
  } catch {
    return null;
  }
  const relative = decoded.replace(/^\/+/, "");
  if (!relative) return null;
  const candidate = path.resolve(CLIENT_DIR, relative);
  if (!candidate.startsWith(CLIENT_DIR + path.sep)) {
    return null;
  }
  try {
    const stat = fs.statSync(candidate);
    if (stat.isFile()) {
      return { filePath: candidate, size: stat.size };
    }
  } catch {
    // not a static file
  }
  return null;
}

async function readRequestBody(req) {
  const chunks = [];
  for await (const chunk of req) {
    chunks.push(typeof chunk === "string" ? Buffer.from(chunk) : chunk);
  }
  return Buffer.concat(chunks);
}

const server = http.createServer(async (req, res) => {
  try {
    const method = req.method || "GET";
    const host = req.headers.host || `localhost:${PORT}`;
    const protoHeader = req.headers["x-forwarded-proto"];
    const protocol = typeof protoHeader === "string" ? protoHeader.split(",")[0].trim() : "http";
    const url = new URL(req.url || "/", `${protocol}://${host}`);

    if (method === "GET" || method === "HEAD") {
      const staticMatch = resolveStaticFile(url.pathname);
      if (staticMatch) {
        const ext = path.extname(staticMatch.filePath).toLowerCase();
        const contentType = MIME_TYPES[ext] || "application/octet-stream";
        const headers = {
          "Content-Type": contentType,
          "Content-Length": String(staticMatch.size),
        };
        if (url.pathname.startsWith("/assets/")) {
          headers["Cache-Control"] = "public, max-age=31536000, immutable";
        }
        res.writeHead(200, headers);
        if (method === "HEAD") {
          res.end();
          return;
        }
        fs.createReadStream(staticMatch.filePath).pipe(res);
        return;
      }
    }

    const headers = new Headers();
    for (const [key, value] of Object.entries(req.headers)) {
      if (value === undefined) continue;
      if (Array.isArray(value)) {
        for (const item of value) headers.append(key, item);
      } else {
        headers.set(key, value);
      }
    }

    const hasBody = method !== "GET" && method !== "HEAD";
    const body = hasBody ? await readRequestBody(req) : undefined;
    const webRequest = new Request(url.toString(), {
      method,
      headers,
      body: hasBody && body && body.length > 0 ? body : undefined,
    });

    const webResponse = await serverEntry.fetch(webRequest, {}, {});

    const setCookies =
      typeof webResponse.headers.getSetCookie === "function"
        ? webResponse.headers.getSetCookie()
        : [];
    const outHeaders = {};
    webResponse.headers.forEach((value, key) => {
      if (key.toLowerCase() === "set-cookie") return;
      outHeaders[key] = value;
    });
    if (setCookies.length > 0) {
      outHeaders["set-cookie"] = setCookies;
    }

    res.writeHead(webResponse.status, webResponse.statusText, outHeaders);

    if (method === "HEAD" || !webResponse.body) {
      res.end();
      return;
    }

    const nodeStream = Readable.fromWeb(webResponse.body);
    nodeStream.on("error", (err) => {
      console.error("[Server] Response stream error:", err);
      if (!res.writableEnded) res.end();
    });
    nodeStream.pipe(res);
  } catch (err) {
    console.error("[Server] Unhandled request error:", err);
    if (!res.headersSent) {
      res.writeHead(500, { "Content-Type": "text/plain; charset=utf-8" });
    }
    if (!res.writableEnded) {
      res.end("Internal Server Error");
    }
  }
});

if (!serverEntry || typeof serverEntry.fetch !== "function") {
  throw new Error(
    "Cloudflare Worker startup failed: dist/server/server.js must export a fetch handler.",
  );
}

const isMain =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isMain) {
  server.listen(PORT, HOST, () => {
    console.log(`Server listening on http://${HOST}:${PORT}`);
  });
}

export default {
  async fetch(request, env, ctx) {
    return serverEntry.fetch(request, env, ctx);
  },
};
