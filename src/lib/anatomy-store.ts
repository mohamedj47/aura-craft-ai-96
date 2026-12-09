export interface AnatomyData {
  imageUrl: string;
  symmetryFactor: number;
  muscleDefinition: number;
  fingerRefinement: number;
  appliedAt: number;
  characterId?: string;
  profileName?: string;
}

const ANATOMY_SOURCE_KEY = "auracraft_anatomy_source_image";
const ANATOMY_APPLIED_KEY = "auracraft_anatomy_applied_engine_image";
const CHARACTER_PROFILES_KEY = "auracraft_persistent_character_profiles";

// In-memory state cache for instant, synchronous cross-component reference
let memorySourceImage: string = "";
let memoryAppliedData: AnatomyData | null = null;

/**
 * Validates whether a given string is a usable, non-broken image source
 */
export function isValidImageSource(src: string | null | undefined): boolean {
  if (!src || typeof src !== "string") return false;
  const trimmed = src.trim();
  if (trimmed.length === 0) return false;
  if (trimmed === "undefined" || trimmed === "null" || trimmed === "[object Object]") {
    return false;
  }
  // Data URLs (base64 image data)
  if (trimmed.startsWith("data:image/")) return true;
  // Blob URLs
  if (trimmed.startsWith("blob:")) return true;
  // HTTP / HTTPS URLs
  if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) return true;
  // Static paths starting with /
  if (trimmed.startsWith("/")) {
    return true;
  }
  return false;
}

/**
 * Returns the currently active source image in AnatomaArt Studio.
 * Returns empty string if no valid source image has been selected yet.
 */
export function getSourceAnatomyImage(): string {
  if (typeof window !== "undefined") {
    try {
      const stored =
        sessionStorage.getItem(ANATOMY_SOURCE_KEY) || localStorage.getItem(ANATOMY_SOURCE_KEY);
      if (stored) {
        if (isValidImageSource(stored)) {
          memorySourceImage = stored;
          return stored;
        } else {
          // Clean up invalid or corrupted entries from storage
          try {
            sessionStorage.removeItem(ANATOMY_SOURCE_KEY);
            localStorage.removeItem(ANATOMY_SOURCE_KEY);
          } catch {
            // ignore
          }
        }
      }
    } catch {
      // ignore storage access errors
    }
  }
  return isValidImageSource(memorySourceImage) ? memorySourceImage : "";
}

/**
 * Saves the active AnatomaArt Studio source image without touching the Generation Engine.
 */
export function setSourceAnatomyImage(imageUrl: string): void {
  if (!isValidImageSource(imageUrl)) {
    if (!imageUrl) {
      memorySourceImage = "";
      if (typeof window !== "undefined") {
        try {
          sessionStorage.removeItem(ANATOMY_SOURCE_KEY);
          localStorage.removeItem(ANATOMY_SOURCE_KEY);
        } catch {
          // ignore
        }
      }
    }
    return;
  }

  memorySourceImage = imageUrl;
  if (typeof window !== "undefined") {
    try {
      sessionStorage.setItem(ANATOMY_SOURCE_KEY, imageUrl);
    } catch {
      // In-memory cache still holds the value if storage quota is constrained
    }
    try {
      localStorage.setItem(ANATOMY_SOURCE_KEY, imageUrl);
    } catch {
      // In-memory cache still holds the value if storage quota is constrained
    }
  }
}

/**
 * Retrieves the image and calibration data applied to the Generation Engine.
 */
export function getAppliedEngineImage(): AnatomyData | null {
  if (memoryAppliedData) return memoryAppliedData;
  if (typeof window !== "undefined") {
    try {
      const raw =
        sessionStorage.getItem(ANATOMY_APPLIED_KEY) || localStorage.getItem(ANATOMY_APPLIED_KEY);
      if (raw) {
        memoryAppliedData = JSON.parse(raw);
        return memoryAppliedData;
      }
    } catch {
      // ignore
    }
  }
  return null;
}

/**
 * Copies/references the AnatomaArt Studio image to the Generation Engine input.
 * CRITICAL: This is a COPY/REFERENCE operation and must NEVER clear or reset the source image.
 */
export function setAppliedEngineImage(data: AnatomyData): void {
  memoryAppliedData = data;
  if (typeof window !== "undefined") {
    try {
      const serialized = JSON.stringify(data);
      sessionStorage.setItem(ANATOMY_APPLIED_KEY, serialized);
      localStorage.setItem(ANATOMY_APPLIED_KEY, serialized);
    } catch {
      // ignore
    }
    // Broadcast event so Generation Engine on "/" catches it in real time
    window.dispatchEvent(new CustomEvent("auracraft:anatomy-applied", { detail: data }));
  }
}

/**
 * Export current character profile and reference image data as a downloadable JSON backup.
 */
export function exportCharacterProfileAsJson(
  profileName = "auracraft-character-profile.json",
): void {
  if (typeof window === "undefined") return;
  const sourceImage = getSourceAnatomyImage();
  const appliedData = getAppliedEngineImage();

  const backupPayload = {
    version: "3.3",
    exportedAt: new Date().toISOString(),
    sourceImage,
    appliedData,
    metadata: {
      client: "AuraCraft.ai Studio",
      schema: "persistent-character-profile",
    },
  };

  const jsonStr = JSON.stringify(backupPayload, null, 2);
  const blob = new Blob([jsonStr], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = profileName;
  anchor.click();
  URL.revokeObjectURL(url);
}

/**
 * Import and restore character profile and reference image data from a JSON backup string.
 */
export function importCharacterProfileFromJson(jsonString: string): boolean {
  if (typeof window === "undefined") return false;
  try {
    const parsed = JSON.parse(jsonString) as {
      sourceImage?: string;
      appliedData?: AnatomyData;
    };
    if (parsed.sourceImage && isValidImageSource(parsed.sourceImage)) {
      setSourceAnatomyImage(parsed.sourceImage);
    }
    if (parsed.appliedData) {
      setAppliedEngineImage(parsed.appliedData);
    }
    return true;
  } catch (err) {
    console.error("[AnatomyStore] Failed to import character profile JSON:", err);
    return false;
  }
}
