import path from "node:path";
import fs from "node:fs";
import { pathToFileURL } from "node:url";

const SERVER_ENTRY = path.resolve(process.cwd(), "dist", "server", "server.js");

if (!fs.existsSync(SERVER_ENTRY)) {
  throw new Error(`[Vercel Adapter] Missing server build artifact at ${SERVER_ENTRY}`);
}

const serverModule = await import(pathToFileURL(SERVER_ENTRY).href);
const serverEntry = serverModule.default ?? serverModule;

if (!serverEntry || typeof serverEntry.fetch !== "function") {
  throw new Error("[Vercel Adapter] dist/server/server.js must export a fetch handler.");
}

export default {
  async fetch(request, env, ctx) {
    return serverEntry.fetch(request, env, ctx);
  },
};
