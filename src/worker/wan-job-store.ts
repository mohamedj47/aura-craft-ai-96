import { DurableObject } from "cloudflare:workers";

interface WanStorageEnv {
  WAN_JOBS: DurableObjectNamespace;
  WAN_VIDEO_BUCKET: R2Bucket;
}

interface DurableWanJob {
  operationName: string;
  sessionHash: string;
  status: "running" | "done" | "failed";
  progress: number;
  createdAt: number;
  hasAudio: boolean;
  hfToken?: string;
  monitorError?: string;
  error?: string;
  isQuota?: boolean;
  videoKey?: string;
  remoteVideoUrl?: string;
  deleteAt?: number;
}

const GRADIO_BASE = "https://upsampler-wan-2-2-14b-image-to-video.hf.space";
const MAX_VIDEO_BYTES = 25 * 1024 * 1024;
const MONTHLY_R2_BYTES = 250 * 1024 * 1024;
const MONTHLY_R2_OBJECTS = 1_000;
const RETENTION_MS = 30 * 24 * 60 * 60 * 1000;
const MAX_SSE_WALL_MS = 14 * 60 * 1000;

function json(data: unknown, status = 200): Response {
  return Response.json(data, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

function isSafeOperationName(value: unknown): value is string {
  return typeof value === "string" && /^wan_[A-Za-z0-9_-]{1,120}_[a-z0-9]{8,20}$/.test(value);
}

function isQuotaError(value: string): boolean {
  return /quota|over.?quota|zerogpu.*exhaust|gpu.*limit/i.test(value);
}

function getVideoUrl(payload: any): string | null {
  const data = payload?.output?.data;
  const first = Array.isArray(data) ? data[0] : null;
  const candidate =
    first?.url ||
    (first?.path ? `${GRADIO_BASE}/gradio_api/file=${first.path}` : null) ||
    (typeof first === "string" ? first : null);
  if (typeof candidate !== "string" || !candidate.trim()) return null;
  return candidate.startsWith("http")
    ? candidate
    : `${GRADIO_BASE}${candidate.startsWith("/") ? "" : "/"}${candidate}`;
}

export class WanVideoJobStore extends DurableObject<WanStorageEnv> {
  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === "/health" && request.method === "GET") {
      const cachedHealth = await this.ctx.storage.get<{ checkedAt: number; ok: boolean }>("health-check");
      if (cachedHealth && Date.now() - cachedHealth.checkedAt < 60_000) {
        return json({
          ok: cachedHealth.ok,
          durableObject: true,
          r2Readable: cachedHealth.ok,
          cached: true,
        }, cachedHealth.ok ? 200 : 503);
      }
      try {
        const probeKey = "health/wan-storage-probe.txt";
        await this.env.WAN_VIDEO_BUCKET.put(probeKey, "aura-wan-storage-ok");
        const probe = await this.env.WAN_VIDEO_BUCKET.get(probeKey);
        const body = probe ? await probe.text() : "";
        await this.env.WAN_VIDEO_BUCKET.delete(probeKey);
        const healthy = body === "aura-wan-storage-ok";
        await this.ctx.storage.put("health-check", { checkedAt: Date.now(), ok: healthy });
        return json({
          ok: healthy,
          durableObject: true,
          r2Readable: body === "aura-wan-storage-ok",
        }, body === "aura-wan-storage-ok" ? 200 : 503);
      } catch (error) {
        await this.ctx.storage.put("health-check", { checkedAt: Date.now(), ok: false });
        return json({
          ok: false,
          durableObject: true,
          r2Readable: false,
          error: (error as Error)?.message || String(error),
        }, 503);
      }
    }

    if (url.pathname === "/reserve" && request.method === "POST") {
      return this.reserveR2Budget(request);
    }

    if (url.pathname === "/init" && request.method === "POST") {
      const input = await request.json() as {
        operationName?: unknown;
        sessionHash?: unknown;
        hfToken?: unknown;
      };
      if (
        !isSafeOperationName(input.operationName) ||
        typeof input.sessionHash !== "string" ||
        !/^[a-z0-9]{8,20}$/.test(input.sessionHash)
      ) {
        return json({ ok: false, error: "invalid_job_identity" }, 400);
      }

      const existing = await this.ctx.storage.get<DurableWanJob>("job");
      if (!existing) {
        const tokens = typeof input.hfToken === "string"
          ? input.hfToken.split(/[\s,;]+/).filter((token) => token.length >= 8)
          : [];
        const job: DurableWanJob = {
          operationName: input.operationName,
          sessionHash: input.sessionHash,
          status: "running",
          progress: 10,
          createdAt: Date.now(),
          hasAudio: false,
          ...(tokens[0] ? { hfToken: tokens[0] } : {}),
        };
        await this.ctx.storage.put("job", job);
        await this.ctx.storage.setAlarm(Date.now() + 10_000);
      }
      return json({ ok: true, durable: true });
    }

    if (url.pathname === "/activate" && request.method === "POST") {
      const job = await this.ctx.storage.get<DurableWanJob>("job");
      if (!job || job.status !== "running") return json({ ok: false, error: "job_not_running" }, 409);
      await this.ctx.storage.setAlarm(Date.now() + 1_000);
      return json({ ok: true, activated: true });
    }

    if (url.pathname === "/fail" && request.method === "POST") {
      const input = await request.json() as { error?: string; isQuota?: boolean };
      const job = await this.ctx.storage.get<DurableWanJob>("job");
      if (!job) return json({ ok: false, error: "job_not_found" }, 404);
      job.status = "failed";
      job.error = String(input.error || "Wan 2.2 queue submission failed").slice(0, 500);
      job.isQuota = Boolean(input.isQuota);
      job.hfToken = undefined;
      job.deleteAt = Date.now() + 24 * 60 * 60 * 1000;
      await this.ctx.storage.put("job", job);
      await this.ctx.storage.setAlarm(job.deleteAt);
      return json({ ok: true });
    }

    if (url.pathname === "/status" && request.method === "GET") {
      const job = await this.ctx.storage.get<DurableWanJob>("job");
      if (!job) return json({ ok: false, error: "job_not_found" }, 404);
      if (job.status === "done") {
        return json({
          ok: true,
          done: true,
          progress: 100,
          hasAudio: job.hasAudio,
          videoUri: `/api/video/stream?uri=${encodeURIComponent(job.operationName)}`,
          durable: Boolean(job.videoKey),
        });
      }
      if (job.status === "failed") {
        return json({
          ok: true,
          done: false,
          error: job.error || "Wan 2.2 processing failed",
          isQuota: Boolean(job.isQuota),
          errorCode: job.isQuota ? "QUOTA_EXHAUSTED" : "WAN_PROCESSING_FAILED",
          durable: true,
        });
      }
      return json({
        ok: true,
        done: false,
        progress: job.progress,
        durable: true,
        monitorAvailable: !job.monitorError,
        ...(job.monitorError ? { monitorError: job.monitorError } : {}),
      });
    }

    if (url.pathname === "/mark-done" && request.method === "POST") {
      const input = await request.json() as { hasAudio?: boolean };
      const job = await this.ctx.storage.get<DurableWanJob>("job");
      if (!job) return json({ ok: false, error: "job_not_found" }, 404);
      job.status = "done";
      job.progress = 100;
      job.hasAudio = Boolean(input.hasAudio);
      job.hfToken = undefined;
      job.deleteAt = Date.now() + RETENTION_MS;
      await this.ctx.storage.put("job", job);
      await this.ctx.storage.setAlarm(job.deleteAt);
      return json({ ok: true });
    }

    if (url.pathname === "/video" && request.method === "GET") {
      const job = await this.ctx.storage.get<DurableWanJob>("job");
      if (!job || job.status !== "done") return json({ ok: false, error: "video_not_ready" }, 404);
      if (job.videoKey) {
        const object = await this.env.WAN_VIDEO_BUCKET.get(job.videoKey);
        if (object) {
          return new Response(object.body, {
            status: 200,
            headers: {
              "Content-Type": object.httpMetadata?.contentType || "video/mp4",
              "Content-Length": String(object.size),
              "Cache-Control": "private, max-age=3600",
              "x-aura-durable-video": "true",
              ETag: object.httpEtag,
            },
          });
        }
      }
      if (job.remoteVideoUrl) {
        return new Response(null, {
          status: 302,
          headers: {
            Location: job.remoteVideoUrl,
            "Cache-Control": "no-store",
            "x-aura-durable-video": "false",
          },
        });
      }
      return json({ ok: false, error: "video_not_cached" }, 404);
    }

    if (url.pathname === "/cache" && request.method === "POST") {
      return this.cacheVideo(request);
    }

    return json({ ok: false, error: "not_found" }, 404);
  }

  private async reserveR2Budget(request: Request): Promise<Response> {
    const input = await request.json() as { bytes?: number };
    const bytes = Number(input.bytes);
    if (!Number.isSafeInteger(bytes) || bytes <= 0 || bytes > MAX_VIDEO_BYTES) {
      return json({ ok: false, error: "video_size_out_of_range" }, 400);
    }

    const month = new Date().toISOString().slice(0, 7);
    const usage = await this.ctx.storage.get<{ month: string; bytes: number; objects: number }>("r2-budget");
    const current = usage?.month === month ? usage : { month, bytes: 0, objects: 0 };
    if (current.bytes + bytes > MONTHLY_R2_BYTES || current.objects + 1 > MONTHLY_R2_OBJECTS) {
      return json({ ok: false, error: "free_storage_budget_reached" }, 429);
    }
    current.bytes += bytes;
    current.objects += 1;
    await this.ctx.storage.put("r2-budget", current);
    return json({ ok: true, remainingBytes: MONTHLY_R2_BYTES - current.bytes });
  }

  private async cacheVideo(request: Request): Promise<Response> {
    const job = await this.ctx.storage.get<DurableWanJob>("job");
    if (!job) return json({ ok: false, error: "job_not_found" }, 404);
    if (job.videoKey) return json({ ok: true, cached: true, existing: true });

    const bytes = await request.arrayBuffer();
    if (bytes.byteLength === 0 || bytes.byteLength > MAX_VIDEO_BYTES) {
      return json({ ok: false, error: "video_size_out_of_range" }, 413);
    }

    const budgetId = this.env.WAN_JOBS.idFromName("__wan_r2_budget_v1__");
    const budgetStub = this.env.WAN_JOBS.get(budgetId);
    const budgetResponse = await budgetStub.fetch(
      new Request("https://wan-job/reserve", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bytes: bytes.byteLength }),
      }),
    );
    if (!budgetResponse.ok) {
      return json({ ok: false, error: "free_storage_budget_reached" }, 429);
    }

    const key = `videos/${encodeURIComponent(job.operationName)}.mp4`;
    await this.env.WAN_VIDEO_BUCKET.put(key, bytes, {
      httpMetadata: { contentType: "video/mp4", cacheControl: "private, max-age=3600" },
      customMetadata: {
        operationName: job.operationName,
        createdAt: new Date().toISOString(),
      },
    });
    job.videoKey = key;
    job.status = "done";
    job.progress = 100;
    job.hfToken = undefined;
    job.deleteAt = Date.now() + RETENTION_MS;
    await this.ctx.storage.put("job", job);
    await this.ctx.storage.setAlarm(job.deleteAt);
    return json({ ok: true, cached: true, bytes: bytes.byteLength });
  }

  async alarm(): Promise<void> {
    const job = await this.ctx.storage.get<DurableWanJob>("job");
    if (!job) return;

    if (job.status === "done" || job.status === "failed") {
      if (job.deleteAt && job.deleteAt <= Date.now()) {
        if (job.videoKey) await this.env.WAN_VIDEO_BUCKET.delete(job.videoKey);
        await this.ctx.storage.deleteAll();
      }
      return;
    }

    if (Date.now() - job.createdAt > 30 * 60 * 1000) {
      job.status = "failed";
      job.error = "انتهت مهلة مهمة Wan 2.2 دون استلام نتيجة من Hugging Face.";
      job.hfToken = undefined;
      job.deleteAt = Date.now() + 24 * 60 * 60 * 1000;
      await this.ctx.storage.put("job", job);
      await this.ctx.storage.setAlarm(job.deleteAt);
      return;
    }

    const headers = new Headers({ Accept: "text/event-stream" });
    if (job.hfToken) headers.set("Authorization", `Bearer ${job.hfToken}`);
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), MAX_SSE_WALL_MS);

    try {
      const response = await fetch(
        `${GRADIO_BASE}/gradio_api/queue/data?session_hash=${encodeURIComponent(job.sessionHash)}`,
        { headers, signal: controller.signal },
      );
      if (!response.ok || !response.body) {
        job.monitorError = `Hugging Face queue stream returned HTTP ${response.status}`;
        await this.ctx.storage.put("job", job);
        await this.ctx.storage.setAlarm(Date.now() + 30_000);
        return;
      }

      job.monitorError = undefined;
      await this.ctx.storage.put("job", job);
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let completed = false;

      while (!completed) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() || "";

        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed.startsWith("data:")) continue;
          const jsonText = trimmed.replace(/^data:\s*/, "");
          if (!jsonText || jsonText === "null") continue;

          let payload: any;
          try { payload = JSON.parse(jsonText); } catch { continue; }
          const message = payload?.msg;

          if (message === "estimation") job.progress = Math.min(job.progress + 5, 30);
          else if (message === "process_starts") job.progress = 40;
          else if (message === "progress") {
            job.progress = Math.min(50 + Math.floor((Number(payload.progress) || 0) * 40), 90);
          } else if (message === "process_completed") {
            completed = true;
            if (!payload.success || payload.output?.error) {
              const reason = String(payload.output?.error || payload.title || "Wan processing failed");
              job.status = "failed";
              job.isQuota = isQuotaError(reason);
              job.error = job.isQuota
                ? "حصة مولد الفيديو المجاني Wan 2.2 مستنفدة حاليًا. حاول مرة أخرى لاحقًا."
                : `فشل معالجة الفيديو في نموذج Wan 2.2: ${reason}`;
              job.hfToken = undefined;
              job.deleteAt = Date.now() + 24 * 60 * 60 * 1000;
              break;
            }

            const remoteVideoUrl = getVideoUrl(payload);
            if (!remoteVideoUrl) {
              job.status = "failed";
              job.error = "اكتمل Wan 2.2 دون إرجاع رابط فيديو صالح.";
              job.hfToken = undefined;
              job.deleteAt = Date.now() + 24 * 60 * 60 * 1000;
              break;
            }

            job.remoteVideoUrl = remoteVideoUrl;
            const videoResponse = await fetch(remoteVideoUrl, {
              headers: job.hfToken ? { Authorization: `Bearer ${job.hfToken}` } : {},
            });
            if (!videoResponse.ok) {
              job.status = "failed";
              job.error = `تعذر تنزيل الفيديو النهائي من Hugging Face (HTTP ${videoResponse.status}).`;
              job.hfToken = undefined;
              job.deleteAt = Date.now() + 24 * 60 * 60 * 1000;
              break;
            }

            const videoBytes = await videoResponse.arrayBuffer();
            if (videoBytes.byteLength > 0 && videoBytes.byteLength <= MAX_VIDEO_BYTES) {
              const budgetId = this.env.WAN_JOBS.idFromName("__wan_r2_budget_v1__");
              const budgetStub = this.env.WAN_JOBS.get(budgetId);
              const budgetResponse = await budgetStub.fetch(
                new Request("https://wan-job/reserve", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ bytes: videoBytes.byteLength }),
                }),
              );
              if (budgetResponse.ok) {
                const key = `videos/${encodeURIComponent(job.operationName)}.mp4`;
                await this.env.WAN_VIDEO_BUCKET.put(key, videoBytes, {
                  httpMetadata: { contentType: "video/mp4", cacheControl: "private, max-age=3600" },
                  customMetadata: { operationName: job.operationName, createdAt: new Date().toISOString() },
                });
                job.videoKey = key;
              }
            }

            job.status = "done";
            job.progress = 100;
            job.hfToken = undefined;
            job.deleteAt = Date.now() + RETENTION_MS;
          } else if (message === "close_stream") {
            completed = true;
          }
        }

        if (job.progress % 10 === 0) await this.ctx.storage.put("job", job);
      }

      await reader.cancel().catch(() => undefined);
      await this.ctx.storage.put("job", job);
      if (job.status === "done" || job.status === "failed") {
        await this.ctx.storage.setAlarm(job.deleteAt || Date.now() + RETENTION_MS);
      } else {
        await this.ctx.storage.setAlarm(Date.now() + 5_000);
      }
    } catch (error) {
      job.monitorError = (error as Error)?.message || String(error);
      await this.ctx.storage.put("job", job);
      await this.ctx.storage.setAlarm(Date.now() + 15_000);
    } finally {
      clearTimeout(timeout);
    }
  }
}
