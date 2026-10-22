import { z } from "zod";
import fs from "fs";
import path from "path";
import crypto from "crypto";
import { getWanJob, CACHE_DIR } from "./wan-video-service";

/* =========================================================
 * 1. Zod Request & Response Schemas
 * ========================================================= */

export const WanVideoRequestSchema = z.object({
  prompt: z.string().min(1, "الوصف النصي (Prompt) مطلوب لبدء توليد الفيديو"),
  image: z.string().optional(),
  imageBase64: z.string().optional(),
  imageUrl: z.string().optional(),
  uploadPath: z.string().optional(),
  mimeType: z.string().optional(),
  duration: z.number().min(1).max(10).optional(),
  durationSeconds: z.number().min(1).max(10).optional(),
  aspectRatio: z.enum(["16:9", "9:16", "1:1"]).optional().default("16:9"),
  cameraMotion: z.string().optional(),
  motionLevel: z.enum(["low", "medium", "high"]).optional().default("medium"),
  style: z.string().optional(),
  seed: z.number().int().optional(),
  guidanceScale: z.number().min(0).max(10).optional(),
  negativePrompt: z.string().optional(),
  hfToken: z.string().optional(),
  userId: z.string().optional().default("guest_user"),
});

export type WanVideoRequest = z.infer<typeof WanVideoRequestSchema>;

export interface WanVideoError {
  code:
    | "INVALID_REQUEST"
    | "UPLOAD_FAILED"
    | "AUTH_REQUIRED"
    | "INSUFFICIENT_CREDITS"
    | "PROVIDER_AUTH_ERROR"
    | "PROVIDER_PERMISSION_ERROR"
    | "PROVIDER_RATE_LIMIT"
    | "PROVIDER_TIMEOUT"
    | "PROVIDER_ERROR"
    | "QUOTA_EXHAUSTED"
    | "ZEROGPU_UNAVAILABLE"
    | "GENERATION_FAILED"
    | "GENERATION_CANCELLED";
  message: string;
  details?: unknown;
}

export interface WanVideoResponse {
  success: boolean;
  taskId?: string;
  operationName?: string;
  status?: "queued" | "processing" | "completed" | "failed";
  videoUrl?: string;
  progress?: number;
  error?: WanVideoError;
  // Backward compatibility fields for existing UI components
  ok?: boolean;
  isQuota?: boolean;
  isZeroGpuUnavailable?: boolean;
  fallbackAvailable?: boolean;
  requestedDuration?: number;
  requestedGpuSeconds?: number;
  availableGpuSeconds?: number;
  fallbackDuration?: number;
  fallbackGpuSeconds?: number;
  message?: string;
}

export interface WanVideoJobStatus {
  success: boolean;
  jobId: string;
  status: "queued" | "processing" | "completed" | "failed";
  progress: number;
  videoUrl?: string | null;
  error?: WanVideoError | null;
}

/* =========================================================
 * 2. Upload Endpoint Logic & Validation
 * ========================================================= */

const UPLOADS_DIR = path.join(CACHE_DIR, "uploads");

try {
  if (!fs.existsSync(UPLOADS_DIR)) {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  }
} catch {
  // ignore
}

// Clean up uploads older than 2 hours to prevent disk leak
export function cleanupOldUploads() {
  try {
    if (!fs.existsSync(UPLOADS_DIR)) return;
    const now = Date.now();
    const maxAge = 2 * 60 * 60 * 1000;
    const files = fs.readdirSync(UPLOADS_DIR);
    for (const f of files) {
      const full = path.join(UPLOADS_DIR, f);
      const stat = fs.statSync(full);
      if (now - stat.mtimeMs > maxAge) {
        fs.unlinkSync(full);
      }
    }
  } catch {
    // cleanup non-critical
  }
}

export async function handleUploadRequest(request: Request): Promise<Response> {
  try {
    cleanupOldUploads();
    const contentType = request.headers.get("content-type") || "";

    if (!contentType.includes("multipart/form-data")) {
      return new Response(
        JSON.stringify({
          success: false,
          error: {
            code: "INVALID_REQUEST",
            message: "طلب الرفع يجب أن يكون من نوع multipart/form-data",
          },
        }),
        { status: 400, headers: { "Content-Type": "application/json" } },
      );
    }

    const formData = await request.formData();
    const file = formData.get("file") || formData.get("image");

    if (!file || !(file instanceof Blob)) {
      return new Response(
        JSON.stringify({
          success: false,
          error: {
            code: "UPLOAD_FAILED",
            message: "لم يتم العثور على ملف صالح في حقل 'file' أو 'image'",
          },
        }),
        { status: 400, headers: { "Content-Type": "application/json" } },
      );
    }

    // 1. File Size Validation (max 15MB)
    const MAX_SIZE = 15 * 1024 * 1024;
    if (file.size > MAX_SIZE) {
      return new Response(
        JSON.stringify({
          success: false,
          error: {
            code: "UPLOAD_FAILED",
            message: "حجم الصورة يتجاوز الحد الأقصى المسموح به (15 ميغابايت)",
          },
        }),
        { status: 400, headers: { "Content-Type": "application/json" } },
      );
    }

    // 2. MIME Validation (JPEG, PNG, WebP)
    const allowedMimes = ["image/jpeg", "image/png", "image/webp", "image/jpg"];
    const mime = file.type?.toLowerCase() || "image/jpeg";
    if (!allowedMimes.includes(mime)) {
      return new Response(
        JSON.stringify({
          success: false,
          error: {
            code: "UPLOAD_FAILED",
            message: "نوع الصورة غير مدعوم. الصيغ المدعومة هي JPEG و PNG و WebP فقط",
          },
        }),
        { status: 400, headers: { "Content-Type": "application/json" } },
      );
    }

    // 3. Save to disk
    const ext = mime.includes("png") ? "png" : mime.includes("webp") ? "webp" : "jpg";
    const uploadId = `upl_${Date.now()}_${crypto.randomBytes(4).toString("hex")}`;
    const filename = `${uploadId}.${ext}`;
    const filePath = path.join(UPLOADS_DIR, filename);

    const arrayBuf = await file.arrayBuffer();
    fs.writeFileSync(filePath, Buffer.from(arrayBuf));

    return new Response(
      JSON.stringify({
        success: true,
        uploadId,
        path: `/api/upload/${filename}`,
        serverPath: filePath,
        mimeType: mime,
        size: file.size,
      }),
      { status: 200, headers: { "Content-Type": "application/json" } },
    );
  } catch (err) {
    return new Response(
      JSON.stringify({
        success: false,
        error: {
          code: "UPLOAD_FAILED",
          message: `فشل رفع الصورة: ${(err as Error)?.message || String(err)}`,
        },
      }),
      { status: 500, headers: { "Content-Type": "application/json" } },
    );
  }
}

/* =========================================================
 * 3. SSE Stream Generator for Video Monitoring
 * ========================================================= */

export function createVideoSseStream(jobId: string, signal?: AbortSignal): Response {
  let isClosed = false;
  let pollInterval: NodeJS.Timeout | null = null;

  const stream = new ReadableStream({
    start(controller) {
      const encoder = new TextEncoder();

      const sendEvent = (event: string, data: Record<string, unknown>) => {
        if (isClosed) return;
        try {
          controller.enqueue(encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`));
        } catch {
          // stream might be closed by browser
          cleanup();
        }
      };

      const cleanup = () => {
        if (isClosed) return;
        isClosed = true;
        if (pollInterval) {
          clearInterval(pollInterval);
          pollInterval = null;
        }
        try {
          controller.close();
        } catch {
          // ignore
        }
      };

      if (signal) {
        signal.addEventListener("abort", () => {
          cleanup();
        });
      }

      // 1. Initial connection event
      sendEvent("connected", {
        jobId,
        status: "connected",
        timestamp: Date.now(),
      });

      // 2. Poll job status every 800ms
      let lastProgress = -1;
      let lastStatus = "";

      const checkStatus = () => {
        if (isClosed) return;
        const job = getWanJob(jobId);

        if (!job) {
          // Check if video file exists on disk cache
          const diskPath = path.join(CACHE_DIR, `${path.basename(jobId)}.mp4`);
          if (fs.existsSync(diskPath) && fs.statSync(diskPath).size > 0) {
            sendEvent("completed", {
              status: "completed",
              progress: 100,
              videoUrl: `/api/video/stream?uri=${encodeURIComponent(jobId)}`,
            });
            cleanup();
            return;
          }

          sendEvent("failed", {
            code: "INVALID_REQUEST",
            message: `معرّف العملية ${jobId} غير موجود أو انتهت صلاحيته`,
          });
          cleanup();
          return;
        }

        if (job.status === "running") {
          const currentStatus = job.progress > 30 ? "processing" : "queued";
          if (currentStatus !== lastStatus || job.progress !== lastProgress) {
            lastStatus = currentStatus;
            lastProgress = job.progress;
            sendEvent(currentStatus, {
              status: currentStatus,
              progress: job.progress,
            });
            sendEvent("progress", {
              progress: job.progress,
            });
          }
        } else if (job.status === "done") {
          sendEvent("completed", {
            status: "completed",
            progress: 100,
            videoUrl: `/api/video/stream?uri=${encodeURIComponent(jobId)}`,
          });
          cleanup();
        } else if (job.status === "failed") {
          sendEvent("failed", {
            code: job.errorCode || (job.isQuota ? "QUOTA_EXHAUSTED" : "PROVIDER_ERROR"),
            message: job.error || "فشل توليد الفيديو بواسطة Wan 2.2",
            details: job.isQuota ? { isQuota: true } : undefined,
          });
          cleanup();
        }
      };

      // Initial check immediately
      checkStatus();
      pollInterval = setInterval(checkStatus, 800);
    },
    cancel() {
      if (pollInterval) {
        clearInterval(pollInterval);
        pollInterval = null;
      }
      isClosed = true;
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
