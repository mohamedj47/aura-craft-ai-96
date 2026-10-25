import { supabase } from "@/integrations/supabase/client";

export interface SavedImage {
  id: string;
  image_url: string;
  prompt: string;
  created_at: string;
  user_id?: string | null | undefined;
  source: string;
  ratio?: string | undefined;
  country?: string | undefined;
  width?: number | undefined;
  height?: number | undefined;
  local_data_url?: string | undefined;
}

export interface SavedVideo {
  id: string;
  video_url: string;
  source_image_url?: string | undefined;
  prompt: string;
  created_at: string;
  user_id?: string | null | undefined;
  duration: string;
  camera_motion: string;
  motion_level: string;
  style: string;
  aspect_ratio: string;
  local_data_url?: string | undefined;
  file_size_bytes?: number | undefined;
  source?: string | undefined;
}

const DB_NAME = "auracraft_db";
const STORE_NAME = "generated_images";
const VIDEO_STORE_NAME = "generated_videos";
const DB_VERSION = 2;
const STORAGE_BUCKET = "generated-images";
const LOCAL_STORAGE_KEY = "auracraft_cached_images";
const LOCAL_STORAGE_VIDEOS_KEY = "auracraft_cached_videos";

// Memory deduplication guard to prevent duplicate saves from React re-renders or strict mode
const inFlightSaves = new Map<string, Promise<SavedImage>>();
const recentSavedIdentifiers = new Set<string>();

// Circuit breaker state for cloud sync (Supabase) to avoid repetitive network timeouts and error logs
const supabaseOnline: boolean | null = null;
const lastSupabaseFailureTime = 0;
const SUPABASE_OFFLINE_COOLDOWN_MS = 60000; // 60s cooldown when offline/unreachable

export function isNetworkOrFetchError(err: unknown): boolean {
  if (!err) return false;
  let text = "";
  if (typeof err === "string") {
    text = err;
  } else if (err instanceof Error) {
    text = `${err.name} ${err.message} ${(err as { cause?: unknown })?.cause || ""}`;
  } else if (typeof err === "object") {
    const obj = err as Record<string, unknown>;
    text = `${String(obj["message"] || "")} ${String(obj["details"] || "")} ${String(obj["error"] || "")} ${String(obj["code"] || "")}`;
  }
  text = text.toLowerCase();
  return (
    text.includes("failed to fetch") ||
    text.includes("networkerror") ||
    text.includes("enotfound") ||
    text.includes("econnrefused") ||
    text.includes("err_name_not_resolved") ||
    text.includes("aborterror") ||
    text.includes("network request failed") ||
    text.includes("load failed")
  );
}

// Initialize IndexedDB
function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === "undefined" || !window.indexedDB) {
      reject(new Error("IndexedDB not available"));
      return;
    }

    const request = window.indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = (event) => {
      const db = (event.target as IDBOpenDBRequest).result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: "id" });
        store.createIndex("created_at", "created_at", { unique: false });
        store.createIndex("source", "source", { unique: false });
      }
      if (!db.objectStoreNames.contains(VIDEO_STORE_NAME)) {
        const videoStore = db.createObjectStore(VIDEO_STORE_NAME, { keyPath: "id" });
        videoStore.createIndex("created_at", "created_at", { unique: false });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

// Convert image URL to Blob safely
async function fetchImageBlob(url: string): Promise<Blob | null> {
  try {
    if (url.startsWith("data:")) {
      const parts = url.split(",");
      const mime = parts[0]?.match(/:(.*?);/)?.[1] || "image/jpeg";
      const bstr = atob(parts[1] || "");
      let n = bstr.length;
      const u8arr = new Uint8Array(n);
      while (n--) {
        u8arr[n] = bstr.charCodeAt(n);
      }
      return new Blob([u8arr], { type: mime });
    }

    const response = await fetch(url, { mode: "cors" });
    if (!response.ok) return null;
    return await response.blob();
  } catch {
    return null;
  }
}

// Convert Blob to Data URL
function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(reader.result as string);
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

// Fallback to localStorage for quick sync
function saveToLocalStorage(record: SavedImage) {
  try {
    const existingRaw = localStorage.getItem(LOCAL_STORAGE_KEY);
    const list: SavedImage[] = existingRaw ? JSON.parse(existingRaw) : [];
    // Keep max 50 lightweight entries in localStorage
    const filtered = list.filter((item) => item.id !== record.id);
    const itemToStore = { ...record };
    // Omit heavy data URL in localStorage to avoid quota limits
    delete itemToStore.local_data_url;
    filtered.unshift(itemToStore);
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(filtered.slice(0, 50)));
  } catch (e) {
    console.warn("LocalStorage save error:", e);
  }
}

function getFromLocalStorage(): SavedImage[] {
  try {
    const existingRaw = localStorage.getItem(LOCAL_STORAGE_KEY);
    return existingRaw ? JSON.parse(existingRaw) : [];
  } catch {
    return [];
  }
}

/**
 * Automatically and permanently saves a generated image to:
 * 1. Supabase Storage bucket ("generated-images")
 * 2. Supabase Database table ("generated_images")
 * 3. Local IndexedDB + localStorage caching for instant access and offline resilience
 *
 * Implements strict deduplication to prevent double-saving across React re-renders,
 * StrictMode double invokes, and rapid user clicks.
 */
export async function saveGeneratedImage(params: {
  id?: string | undefined;
  image_url: string;
  prompt: string;
  created_at?: string | undefined;
  user_id?: string | null | undefined;
  source?: string | undefined;
  ratio?: string | undefined;
  country?: string | undefined;
  width?: number | undefined;
  height?: number | undefined;
  blob?: Blob | undefined;
}): Promise<SavedImage> {
  // Generate a reliable deduplication key from the image URL or ID
  const dedupKey = params.id || params.image_url;

  // If already in flight, return existing execution promise to prevent parallel duplicates
  if (inFlightSaves.has(dedupKey)) {
    return inFlightSaves.get(dedupKey)!;
  }

  // If this exact image was saved in this session already, fetch or resolve without re-inserting
  if (recentSavedIdentifiers.has(dedupKey)) {
    console.debug("[AuraCraft Gallery] Duplicate save skipped for:", dedupKey);
    const existingList = getFromLocalStorage();
    const existing = existingList.find(
      (item) => item.id === dedupKey || item.image_url === dedupKey,
    );
    if (existing) return existing;
  }

  const executionPromise = (async () => {
    const id = params.id || `img_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;
    const created_at = params.created_at || new Date().toISOString();
    const source = params.source || "generator";

    // Mark key as seen immediately
    recentSavedIdentifiers.add(dedupKey);
    recentSavedIdentifiers.add(id);

    // Check active user session if available
    let userId = params.user_id || null;
    try {
      const { data: authData } = await supabase.auth.getSession();
      if (authData?.session?.user?.id) {
        userId = authData.session.user.id;
      }
    } catch {
      // Ignore auth fetch failure
    }

    let finalUrl = params.image_url;
    let localDataUrl: string | undefined;

    // Retrieve blob to persist locally and upload to Supabase Storage
    const imageBlob = params.blob || (await fetchImageBlob(params.image_url));

    if (imageBlob) {
      try {
        localDataUrl = await blobToDataUrl(imageBlob);
      } catch {
        // Ignore
      }
    }

    // Supabase Storage Upload & Supabase DB Record
    try {
      if (imageBlob) {
        const ext = imageBlob.type === "image/png" ? "png" : "jpg";
        const fileName = `${id}.${ext}`;
        const filePath = `${userId || "public"}/${fileName}`;

        const { data: uploadData, error: uploadError } = await supabase.storage
          .from(STORAGE_BUCKET)
          .upload(filePath, imageBlob, {
            contentType: imageBlob.type || "image/jpeg",
            upsert: true,
          });

        if (uploadError) {
          console.warn("[AuraCraft Storage] Image upload error to bucket:", uploadError);
        } else if (uploadData?.path) {
          const { data: publicUrlData } = supabase.storage
            .from(STORAGE_BUCKET)
            .getPublicUrl(uploadData.path);
          if (publicUrlData?.publicUrl) {
            finalUrl = publicUrlData.publicUrl;
          }
        }
      }

      // Insert record in Supabase Database table
      const { error: dbError } = await supabase.from("generated_images").upsert({
        id,
        user_id: userId,
        image_url: finalUrl,
        prompt: params.prompt,
        created_at,
        source,
      });

      if (dbError) {
        console.warn("[AuraCraft DB] Image record insert error:", dbError);
      }
    } catch (supabaseError) {
      console.warn(
        "[AuraCraft Gallery] Supabase sync issue (will persist locally):",
        supabaseError,
      );
    }

    const record: SavedImage = {
      id,
      image_url: finalUrl,
      prompt: params.prompt,
      created_at,
      user_id: userId,
      source,
      ratio: params.ratio,
      country: params.country,
      width: params.width,
      height: params.height,
      local_data_url: localDataUrl,
    };

    // 1. Save to IndexedDB (stores full image data for offline durability)
    try {
      const db = await openDatabase();
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, "readwrite");
        const store = tx.objectStore(STORE_NAME);
        const req = store.put(record);
        req.onsuccess = () => resolve();
        req.onerror = () => reject(req.error);
      });
    } catch (idbErr) {
      console.warn("IndexedDB save error, using localStorage fallback:", idbErr);
    }

    // 2. Save metadata to localStorage
    saveToLocalStorage(record);

    // 3. Dispatch broadcast event so Gallery updates in real time without refresh
    if (typeof window !== "undefined") {
      window.dispatchEvent(
        new CustomEvent("auracraft:image-saved", {
          detail: record,
        }),
      );
    }

    return record;
  })();

  inFlightSaves.set(dedupKey, executionPromise);
  try {
    const res = await executionPromise;
    return res;
  } finally {
    inFlightSaves.delete(dedupKey);
  }
}

// Alias for backwards compatibility with existing imports
export const autoSaveGeneratedImage = saveGeneratedImage;

/**
 * Retrieve all saved images from IndexedDB, localStorage, and Supabase.
 */
export async function getGalleryImages(): Promise<SavedImage[]> {
  const imagesMap = new Map<string, SavedImage>();

  // 1. Load from localStorage first (synchronous & instant)
  const localList = getFromLocalStorage();
  for (const item of localList) {
    imagesMap.set(item.id, item);
  }

  // 2. Load from IndexedDB (has full Data URLs)
  try {
    const db = await openDatabase();
    const idbList = await new Promise<SavedImage[]>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readonly");
      const store = tx.objectStore(STORE_NAME);
      const req = store.getAll();
      req.onsuccess = () => resolve((req.result as SavedImage[]) || []);
      req.onerror = () => reject(req.error);
    });

    for (const item of idbList) {
      imagesMap.set(item.id, item);
    }
  } catch (idbErr) {
    console.warn("IndexedDB read error:", idbErr);
  }

  // 3. Load from Supabase if available
  try {
    // Check current user session for multi-user security
    let currentUserId: string | null = null;
    try {
      const { data: authData } = await supabase.auth.getSession();
      currentUserId = authData?.session?.user?.id || null;
    } catch {
      // Offline/unauthenticated
    }

    let query = supabase.from("generated_images").select("*");
    if (currentUserId) {
      query = query.or(`user_id.eq.${currentUserId},user_id.is.null`);
    }
    const { data: dbRows, error } = await query.order("created_at", { ascending: false });

    if (!error && Array.isArray(dbRows)) {
      for (const row of dbRows) {
        const rowId = row.id;
        if (!imagesMap.has(rowId)) {
          imagesMap.set(rowId, {
            id: rowId,
            image_url: row.image_url,
            prompt: row.prompt,
            created_at: row.created_at,
            user_id: row.user_id,
            source: row.source || "database",
          });
        }
      }
    }
  } catch {
    // Supabase optional/offline
  }

  let results = Array.from(imagesMap.values());

  // If user is authenticated, filter out any local items owned by other explicit user IDs
  try {
    const { data: authData } = await supabase.auth.getSession();
    const activeUserId = authData?.session?.user?.id;
    if (activeUserId) {
      results = results.filter((item) => !item.user_id || item.user_id === activeUserId);
    }
  } catch {
    // Ignore
  }

  // Sort descending by created_at
  results.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

  return results;
}

/**
 * Delete an image by ID from local store, Supabase DB table, and Storage bucket.
 */
export async function deleteGalleryImage(id: string): Promise<void> {
  let targetItem: SavedImage | null = null;

  // 1. Remove from localStorage
  try {
    const existingRaw = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (existingRaw) {
      const list: SavedImage[] = JSON.parse(existingRaw);
      targetItem = list.find((i) => i.id === id) || null;
      const filtered = list.filter((i) => i.id !== id);
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(filtered));
    }
  } catch {
    // Ignore
  }

  // 2. Remove from IndexedDB
  try {
    const db = await openDatabase();
    if (!targetItem) {
      const existing = await new Promise<SavedImage | null>((resolve) => {
        const tx = db.transaction(STORE_NAME, "readonly");
        const req = tx.objectStore(STORE_NAME).get(id);
        req.onsuccess = () => resolve(req.result || null);
        req.onerror = () => resolve(null);
      });
      if (existing) targetItem = existing;
    }

    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      const store = tx.objectStore(STORE_NAME);
      const req = store.delete(id);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  } catch {
    // Ignore
  }

  // 3. Remove from Supabase DB table & Storage bucket
  try {
    await supabase.from("generated_images").delete().eq("id", id);
    const userIdFolder = targetItem?.user_id || "public";
    const toRemove = [
      `${userIdFolder}/${id}.png`,
      `${userIdFolder}/${id}.jpg`,
      `${id}.png`,
      `${id}.jpg`,
    ];
    await supabase.storage.from(STORAGE_BUCKET).remove(toRemove);
  } catch {
    // Ignore
  }

  // Notify listeners
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("auracraft:image-deleted", { detail: { id } }));
  }
}

/**
 * Download a generated image with organized filename and preserved high resolution.
 * Example format: generated-image-2026-09-18-001.png
 */
export async function downloadGeneratedImage(
  image: SavedImage,
  customName?: string,
): Promise<void> {
  const src = image.local_data_url || image.image_url;

  // Determine organized file naming
  let fileName = customName;
  if (!fileName) {
    try {
      const datePart = new Date(image.created_at).toISOString().split("T")[0];
      const suffix = image.id.replace(/[^a-zA-Z0-9]/g, "").slice(-4) || "001";
      const isPng = src.startsWith("data:image/png") || image.source === "enhance-4k";
      const ext = isPng ? "png" : "jpg";
      fileName = `generated-image-${datePart}-${suffix}.${ext}`;
    } catch {
      fileName = `generated-image-${Date.now()}.png`;
    }
  }

  try {
    const res = await fetch(src, { mode: "cors" });
    const blob = await res.blob();
    const href = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = href;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(href), 1000);
  } catch (err) {
    console.warn("Direct blob download failed, falling back to window.open", err);
    window.open(src, "_blank", "noopener,noreferrer");
  }
}

// ---------------------------------------------------------------------------
// Video Persistence Engine
// ---------------------------------------------------------------------------

function saveVideoToLocalStorage(record: SavedVideo) {
  try {
    const existingRaw = localStorage.getItem(LOCAL_STORAGE_VIDEOS_KEY);
    const list: SavedVideo[] = existingRaw ? JSON.parse(existingRaw) : [];
    const filtered = list.filter((item) => item.id !== record.id);
    const itemToStore = { ...record };
    // Omit heavy data URL from localStorage to protect quota
    delete itemToStore.local_data_url;
    filtered.unshift(itemToStore);
    localStorage.setItem(LOCAL_STORAGE_VIDEOS_KEY, JSON.stringify(filtered.slice(0, 30)));
  } catch (e) {
    console.warn("LocalStorage video save error:", e);
  }
}

function getVideosFromLocalStorage(): SavedVideo[] {
  try {
    const existingRaw = localStorage.getItem(LOCAL_STORAGE_VIDEOS_KEY);
    return existingRaw ? JSON.parse(existingRaw) : [];
  } catch {
    return [];
  }
}

/**
 * Automatically saves a generated cinematic video to IndexedDB and LocalStorage,
 * with optional Supabase database/bucket sync.
 */
export async function autoSaveGeneratedVideo(params: {
  id?: string | undefined;
  video_url: string;
  source_image_url?: string | undefined;
  prompt: string;
  duration: string;
  camera_motion: string;
  motion_level: string;
  style: string;
  aspect_ratio: string;
  video_blob?: Blob | undefined;
  user_id?: string | null | undefined;
  file_size_bytes?: number | undefined;
}): Promise<SavedVideo> {
  const id = params.id || `vid_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;
  const created_at = new Date().toISOString();

  let localDataUrl: string | undefined;
  if (params.video_blob) {
    try {
      localDataUrl = await blobToDataUrl(params.video_blob);
    } catch {
      // Ignore
    }
  }

  const record: SavedVideo = {
    id,
    video_url: params.video_url,
    source_image_url: params.source_image_url,
    prompt: params.prompt,
    created_at,
    user_id: params.user_id || null,
    duration: params.duration,
    camera_motion: params.camera_motion,
    motion_level: params.motion_level,
    style: params.style,
    aspect_ratio: params.aspect_ratio,
    local_data_url: localDataUrl,
    file_size_bytes: params.file_size_bytes || params.video_blob?.size,
    source: "image-to-video",
  };

  // 1. Save to IndexedDB
  try {
    const db = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(VIDEO_STORE_NAME, "readwrite");
      const store = tx.objectStore(VIDEO_STORE_NAME);
      const req = store.put(record);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  } catch (idbErr) {
    console.warn("IndexedDB video save error:", idbErr);
  }

  // 2. Save metadata to LocalStorage
  saveVideoToLocalStorage(record);

  // 3. Broadcast event
  if (typeof window !== "undefined") {
    window.dispatchEvent(
      new CustomEvent("auracraft:video-saved", {
        detail: record,
      }),
    );
  }

  return record;
}

// Alias for manual or automated gallery video saving
export const saveGeneratedVideo = autoSaveGeneratedVideo;

/**
 * Retrieve all saved videos from IndexedDB and localStorage
 */
export async function getGalleryVideos(): Promise<SavedVideo[]> {
  const videosMap = new Map<string, SavedVideo>();

  // 1. From localStorage
  const localList = getVideosFromLocalStorage();
  for (const item of localList) {
    videosMap.set(item.id, item);
  }

  // 2. From IndexedDB
  try {
    const db = await openDatabase();
    const idbList = await new Promise<SavedVideo[]>((resolve, reject) => {
      const tx = db.transaction(VIDEO_STORE_NAME, "readonly");
      const store = tx.objectStore(VIDEO_STORE_NAME);
      const req = store.getAll();
      req.onsuccess = () => resolve((req.result as SavedVideo[]) || []);
      req.onerror = () => reject(req.error);
    });

    for (const item of idbList) {
      videosMap.set(item.id, item);
    }
  } catch (idbErr) {
    console.warn("IndexedDB video read error:", idbErr);
  }

  const results = Array.from(videosMap.values());
  results.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  return results;
}

/**
 * Delete a video from gallery
 */
export async function deleteGalleryVideo(id: string): Promise<void> {
  // 1. From LocalStorage
  try {
    const existingRaw = localStorage.getItem(LOCAL_STORAGE_VIDEOS_KEY);
    if (existingRaw) {
      const list: SavedVideo[] = JSON.parse(existingRaw);
      const filtered = list.filter((i) => i.id !== id);
      localStorage.setItem(LOCAL_STORAGE_VIDEOS_KEY, JSON.stringify(filtered));
    }
  } catch {
    // Ignore
  }

  // 2. From IndexedDB
  try {
    const db = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(VIDEO_STORE_NAME, "readwrite");
      const store = tx.objectStore(VIDEO_STORE_NAME);
      const req = store.delete(id);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  } catch {
    // Ignore
  }

  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("auracraft:video-deleted", { detail: { id } }));
  }
}

/**
 * Download a generated video with clean organized naming
 */
export async function downloadGeneratedVideo(
  video: SavedVideo,
  customName?: string,
): Promise<void> {
  const src = video.local_data_url || video.video_url;

  let fileName = customName;
  if (!fileName) {
    try {
      const datePart = new Date(video.created_at).toISOString().split("T")[0];
      const suffix = video.id.replace(/[^a-zA-Z0-9]/g, "").slice(-4) || "001";
      const isMp4 = src.includes("mp4") || !src.includes("webm");
      const ext = isMp4 ? "mp4" : "webm";
      fileName = `cinematic-video-${datePart}-${suffix}.${ext}`;
    } catch {
      fileName = `cinematic-video-${Date.now()}.mp4`;
    }
  }

  try {
    const res = await fetch(src);
    const blob = await res.blob();
    const href = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = href;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(href), 1000);
  } catch (err) {
    console.warn("Direct blob download failed, falling back to window.open", err);
    window.open(src, "_blank", "noopener,noreferrer");
  }
}
