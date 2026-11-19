export interface CharacterPreset {
  id: string;
  name: string;
  portraitDataUrl: string;
  voice: string;
  dialectMode: string;
  style: string;
  aspectRatio: "1:1" | "16:9" | "9:16";
  notes?: string;
  createdAt: string;
}

export interface PendingStudioScenePayload {
  userPrompt: string;
  speechText: string;
  cameraMotion: string;
  voice: string;
  dialectMode: string;
  duration: number;
  style?: string;
  aspectRatio?: "1:1" | "16:9" | "9:16";
  portraitDataUrl?: string;
  characterName?: string;
  sceneLabel?: string;
}

const CHAR_DB_NAME = "auracraft_characters_db";
const CHAR_STORE = "characters";
const CHAR_LOCAL_KEY = "auracraft_character_bible_v1";
const PENDING_SCENE_KEY = "auracraft_pending_studio_scene";

function openCharDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === "undefined" || !window.indexedDB) {
      reject(new Error("IndexedDB unavailable"));
      return;
    }
    const req = window.indexedDB.open(CHAR_DB_NAME, 1);
    req.onupgradeneeded = (ev) => {
      const db = (ev.target as IDBOpenDBRequest).result;
      if (!db.objectStoreNames.contains(CHAR_STORE)) {
        db.createObjectStore(CHAR_STORE, { keyPath: "id" });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function saveCharacterPreset(
  preset: Omit<CharacterPreset, "id" | "createdAt"> & { id?: string },
): Promise<CharacterPreset> {
  const full: CharacterPreset = {
    id: preset.id || `char_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    name: preset.name.trim() || "شخصية بدون اسم",
    portraitDataUrl: preset.portraitDataUrl,
    voice: preset.voice || "auto",
    dialectMode: preset.dialectMode || "auto",
    style: preset.style || "cinematic",
    aspectRatio: preset.aspectRatio || "1:1",
    notes: preset.notes?.trim() || "",
    createdAt: new Date().toISOString(),
  };

  try {
    const db = await openCharDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(CHAR_STORE, "readwrite");
      const req = tx.objectStore(CHAR_STORE).put(full);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  } catch {
    try {
      const existing = await getCharacterPresets();
      const next = [full, ...existing.filter((c) => c.id !== full.id)].slice(0, 12);
      localStorage.setItem(CHAR_LOCAL_KEY, JSON.stringify(next));
    } catch {
      // ignore quota limits
    }
  }

  return full;
}

export async function getCharacterPresets(): Promise<CharacterPreset[]> {
  try {
    const db = await openCharDb();
    const list = await new Promise<CharacterPreset[]>((resolve, reject) => {
      const tx = db.transaction(CHAR_STORE, "readonly");
      const req = tx.objectStore(CHAR_STORE).getAll();
      req.onsuccess = () => resolve((req.result as CharacterPreset[]) || []);
      req.onerror = () => reject(req.error);
    });
    return list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  } catch {
    try {
      const raw = localStorage.getItem(CHAR_LOCAL_KEY);
      return raw ? (JSON.parse(raw) as CharacterPreset[]) : [];
    } catch {
      return [];
    }
  }
}

export async function deleteCharacterPreset(id: string): Promise<void> {
  try {
    const db = await openCharDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(CHAR_STORE, "readwrite");
      const req = tx.objectStore(CHAR_STORE).delete(id);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  } catch {
    // ignore
  }
  try {
    const raw = localStorage.getItem(CHAR_LOCAL_KEY);
    if (raw) {
      const list = (JSON.parse(raw) as CharacterPreset[]).filter((c) => c.id !== id);
      localStorage.setItem(CHAR_LOCAL_KEY, JSON.stringify(list));
    }
  } catch {
    // ignore
  }
}

export function stagePendingStudioScene(payload: PendingStudioScenePayload): void {
  if (typeof window === "undefined") return;
  try {
    sessionStorage.setItem(PENDING_SCENE_KEY, JSON.stringify(payload));
  } catch {
    // Fallback if portraitDataUrl is very large: store without heavy image payload
    try {
      const slim = { ...payload, portraitDataUrl: undefined };
      sessionStorage.setItem(PENDING_SCENE_KEY, JSON.stringify(slim));
    } catch {
      // ignore
    }
  }
}

export function consumePendingStudioScene(): PendingStudioScenePayload | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = sessionStorage.getItem(PENDING_SCENE_KEY);
    if (!raw) return null;
    sessionStorage.removeItem(PENDING_SCENE_KEY);
    return JSON.parse(raw) as PendingStudioScenePayload;
  } catch {
    return null;
  }
}
