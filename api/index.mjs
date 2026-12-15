import path from "node:path";
import fs from "node:fs";
import { pathToFileURL } from "node:url";

let cachedServerEntry = null;
let initError = null;

async function getServerEntry() {
  if (cachedServerEntry) return cachedServerEntry;
  if (initError) throw initError;

  try {
    const SERVER_ENTRY = path.resolve(process.cwd(), "dist", "server", "server.js");
    if (!fs.existsSync(SERVER_ENTRY)) {
      let distContents = "dist not found";
      try {
        distContents = JSON.stringify(fs.readdirSync(path.resolve(process.cwd(), "dist")));
      } catch (e) {
        distContents = String(e);
      }
      throw new Error(
        `[Vercel Adapter] Missing server build artifact at ${SERVER_ENTRY}. CWD: ${process.cwd()}. dist contents: ${distContents}`,
      );
    }

    const serverModule = await import(pathToFileURL(SERVER_ENTRY).href);
    const serverEntry = serverModule.default ?? serverModule;

    if (!serverEntry || typeof serverEntry.fetch !== "function") {
      throw new Error("[Vercel Adapter] dist/server/server.js must export a fetch handler.");
    }

    cachedServerEntry = serverEntry;
    return cachedServerEntry;
  } catch (err) {
    initError = err;
    console.error("[Vercel Adapter Initialization Error]:", err);
    throw err;
  }
}

export default {
  async fetch(request, env, ctx) {
    try {
      const serverEntry = await getServerEntry();
      return await serverEntry.fetch(request, env, ctx);
    } catch (err) {
      console.error("[Vercel Function Execution Error]:", err);
      return new Response(
        JSON.stringify({
          error: "Function Invocation Failed",
          message: err?.message || String(err),
          stack: err?.stack || "",
        }),
        {
          status: 500,
          headers: { "content-type": "application/json; charset=utf-8" },
        },
      );
    }
  },
};
