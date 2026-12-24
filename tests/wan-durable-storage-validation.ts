import assert from "node:assert/strict";
import fs from "node:fs";

const store = fs.readFileSync("src/worker/wan-job-store.ts", "utf8");
const worker = fs.readFileSync("src/server.cloudflare.ts", "utf8");
const wan = fs.readFileSync("src/server/wan-video-service.ts", "utf8");
const wrangler = fs.readFileSync("wrangler.toml", "utf8");

assert.ok(store.includes("extends DurableObject<WanStorageEnv>"), "Wan task state must live in a Durable Object");
assert.ok(store.includes('this.ctx.storage.put("job", job)'), "Wan job metadata must be persisted");
assert.ok(store.includes("async alarm()"), "A durable alarm must monitor Wan independently of the Vercel process");
assert.ok(store.includes('url.pathname === "/activate"'), "Durable monitoring must activate only after the Gradio queue accepts the job");
assert.ok(store.includes('url.pathname === "/fail"'), "Rejected queue submissions must close their durable job records");
assert.ok(store.includes("/gradio_api/queue/data?session_hash="), "Durable monitor must resume the existing Gradio session");
assert.ok(store.includes("WAN_VIDEO_BUCKET.put"), "Completed MP4 must be written to R2");
assert.ok(store.includes("WAN_VIDEO_BUCKET.get"), "Stored MP4 must be readable from R2");
assert.ok(store.includes("WAN_VIDEO_BUCKET.delete"), "R2 objects must expire and be cleaned up");
assert.ok(store.includes("MONTHLY_R2_BYTES = 250 * 1024 * 1024"), "R2 writes must have a conservative monthly byte cap");
assert.ok(store.includes("MAX_VIDEO_BYTES = 25 * 1024 * 1024"), "Single-video R2 uploads must be capped");
assert.ok(store.includes("RETENTION_MS = 30 * 24 * 60 * 60 * 1000"), "R2 backups must have bounded retention");
assert.ok(store.includes("job.hfToken = undefined"), "HF credentials must be removed from durable state after completion");
assert.ok(worker.includes('"/api/video/start"'), "Worker must initialize durable jobs after backend dispatch");
assert.ok(worker.includes("async function startWanDirect"), "Worker must submit token-authenticated Wan jobs directly instead of relying on Vercel process memory");
assert.ok(worker.includes("/gradio_api/queue/join"), "Worker must submit Wan queue jobs to Hugging Face");
assert.ok(worker.includes("durableStorage: true"), "Direct Wan dispatch must report successful durable registration");
assert.ok(worker.includes('"/api/video/status"'), "Worker must recover status from durable storage");
assert.ok(worker.includes('"/api/video/stream"'), "Worker must serve R2-backed MP4s");
assert.ok(worker.includes('"/api/video/storage-health"'), "Staging must expose a storage binding smoke test");
assert.ok(worker.includes("durable_storage_unavailable"), "Wan generation must not start when durable storage is unavailable");
assert.ok(store.includes('"health-check"'), "R2 readiness probes must be throttled");
assert.ok(wan.includes('const operationName = `wan_${event_id || "event"}_${sessionHash}`;'), "Wan operation IDs must carry the opaque Gradio session hash");
assert.ok(wrangler.includes('class_name = "WanVideoJobStore"'), "Wrangler must bind the Durable Object class");
assert.ok(wrangler.includes('storage = "sqlite"'), "Durable Object must use SQLite storage");
assert.ok(wrangler.includes('binding = "WAN_VIDEO_BUCKET"'), "Wrangler must bind R2");
assert.ok(wrangler.includes('bucket_name = "aura-craft-ai-96-staging-wan-videos"'), "Staging R2 bucket must have an explicit isolated name");

console.log("[PASS] Wan durable task metadata, recovery monitor, R2 cache, retention and free-tier caps are wired.");
