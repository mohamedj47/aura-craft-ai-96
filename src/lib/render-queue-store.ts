/**
 * Persistent Browser Render Queue (IndexedDB + localStorage fallback)
 * Survives page reloads so Wan 2.2 jobs continue tracking and recovering MP4 streams.
 */

export type RenderJobStatus = "running" | "done" | "failed";

export interface RenderQueueJob {
  operationName: string;
  status: RenderJobStatus;
  progress: number;
  prompt: string;
  userPrompt: string;
  cameraMotion: string;
  motionLevel: string;
  style: string;
  duration: string;
  aspectRatio: "16:9" | "9:16" | "1:1";
  sourceImagePreview?: string | undefined;
  characterId?: string | undefined;
  characterName?: string | undefined;
  videoUri?: string | undefined;
  error?: string | undefined;
  savedToGallery?: boolean | undefined;
  createdAt: string;
  updatedAt: string;
}

const QUEUE_DB_NAME = "auracraft_render_queue_db";
const QUEUE_STORE = "render_jobs";
const QUEUE_LOCAL_KEY = "auracraft_render_queue_v1";
const MAX_QUEUE_JOBS = 25;

function openQueueDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === "undefined" || !window.indexedDB) {
      reject(new Error("IndexedDB unavailable"));
      return;
    }
    const req = window.indexedDB.open(QUEUE_DB_NAME, 1);
    req.onupgradeneeded = (ev) => {
      const db = (ev.target as IDBOpenDBRequest).result;
      if (!db.objectStoreNames.contains(QUEUE_STORE)) {
        const store = db.createObjectStore(QUEUE_STORE, { keyPath: "operationName" });
        store.createIndex("createdAt", "createdAt", { unique: false });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function readLocalQueueFallback(): RenderQueueJob[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(QUEUE_LOCAL_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as RenderQueueJob[]) : [];
  } catch {
    return [];
  }
}

function writeLocalQueueFallback(jobs: RenderQueueJob[]): void {
  if (typeof window === "undefined") return;
  try {
    const slim = jobs.slice(0, MAX_QUEUE_JOBS).map((j) => ({
      ...j,
      sourceImagePreview:
        j.sourceImagePreview && j.sourceImagePreview.length < 48_000
          ? j.sourceImagePreview
          : undefined,
    }));
    localStorage.setItem(QUEUE_LOCAL_KEY, JSON.stringify(slim));
  } catch {
    // ignore storage quota errors
  }
}

export async function getRenderJobs(): Promise<RenderQueueJob[]> {
  try {
    const db = await openQueueDb();
    const list = await new Promise<RenderQueueJob[]>((resolve, reject) => {
      const tx = db.transaction(QUEUE_STORE, "readonly");
      const req = tx.objectStore(QUEUE_STORE).getAll();
      req.onsuccess = () => resolve((req.result as RenderQueueJob[]) || []);
      req.onerror = () => reject(req.error);
    });
    return list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  } catch {
    return readLocalQueueFallback().sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    );
  }
}

export async function upsertRenderJob(job: RenderQueueJob): Promise<RenderQueueJob[]> {
  const stamped: RenderQueueJob = {
    ...job,
    updatedAt: new Date().toISOString(),
  };

  try {
    const db = await openQueueDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(QUEUE_STORE, "readwrite");
      const req = tx.objectStore(QUEUE_STORE).put(stamped);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  } catch {
    const current = readLocalQueueFallback();
    const next = [
      stamped,
      ...current.filter((item) => item.operationName !== stamped.operationName),
    ];
    writeLocalQueueFallback(next);
  }

  return getRenderJobs();
}

export async function deleteRenderJob(operationName: string): Promise<RenderQueueJob[]> {
  try {
    const db = await openQueueDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(QUEUE_STORE, "readwrite");
      const req = tx.objectStore(QUEUE_STORE).delete(operationName);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  } catch {
    // ignore
  }
  const localNext = readLocalQueueFallback().filter((j) => j.operationName !== operationName);
  writeLocalQueueFallback(localNext);
  return getRenderJobs();
}

export async function clearFinishedRenderJobs(): Promise<RenderQueueJob[]> {
  const all = await getRenderJobs();
  const toDelete = all.filter((j) => j.status !== "running");
  for (const job of toDelete) {
    await deleteRenderJob(job.operationName);
  }
  return getRenderJobs();
}
