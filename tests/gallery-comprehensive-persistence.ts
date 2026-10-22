import assert from "assert";
import {
  saveGeneratedImage,
  autoSaveGeneratedImage,
  saveImage,
  addToGallery,
  addGalleryItem,
  getGalleryImages,
  saveGeneratedVideo,
  autoSaveGeneratedVideo,
  saveVideoToGallery,
  addVideoToGallery,
  getGalleryVideos,
} from "../src/lib/gallery-store";

// Mock localStorage if running in Node environment
if (typeof globalThis.localStorage === "undefined") {
  const store = new Map<string, string>();
  globalThis.localStorage = {
    getItem: (key: string) => store.get(key) || null,
    setItem: (key: string, val: string) => {
      store.set(key, val);
    },
    removeItem: (key: string) => {
      store.delete(key);
    },
    clear: () => store.clear(),
    key: (idx: number) => Array.from(store.keys())[idx] || null,
    length: 0,
  } as Storage;
}

// Mock window event dispatching if running in Node environment
if (typeof globalThis.window === "undefined") {
  (globalThis as unknown as { window: unknown }).window = {
    dispatchEvent: () => true,
    addEventListener: () => {},
    removeEventListener: () => {},
  };
}

async function runComprehensiveGalleryTests() {
  console.log("=== Starting Gallery Comprehensive Persistence Tests ===");

  // TEST 1: Alias exports verification
  console.log("--- TEST 1: Image & Video function aliases ---");
  assert.strictEqual(typeof saveGeneratedImage, "function");
  assert.strictEqual(saveGeneratedImage, autoSaveGeneratedImage);
  assert.strictEqual(saveGeneratedImage, saveImage);
  assert.strictEqual(saveGeneratedImage, addToGallery);
  assert.strictEqual(saveGeneratedImage, addGalleryItem);

  assert.strictEqual(typeof saveGeneratedVideo, "function");
  assert.strictEqual(saveGeneratedVideo, autoSaveGeneratedVideo);
  assert.strictEqual(saveGeneratedVideo, saveVideoToGallery);
  assert.strictEqual(saveGeneratedVideo, addVideoToGallery);
  console.log("[PASS] TEST 1: All alias exports match canonical handlers");

  // TEST 2: Image persistence with Data URL
  console.log("--- TEST 2: Image save with Data URL ---");
  const imgId = `img_test_${Date.now()}`;
  const mockDataUrl = "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAAU=";
  const savedImg = await autoSaveGeneratedImage({
    id: imgId,
    image_url: mockDataUrl,
    prompt: "A futuristic cyberpunk explorer",
    ratio: "1:1",
    country: "Japan",
    source: "auracraft-studio",
  });

  assert.strictEqual(savedImg.id, imgId);
  assert.strictEqual(savedImg.prompt, "A futuristic cyberpunk explorer");

  const images = await getGalleryImages();
  const retrievedImg = images.find((i) => i.id === imgId);
  assert.ok(retrievedImg, "Image must be retrievable from getGalleryImages()");
  assert.strictEqual(retrievedImg.prompt, "A futuristic cyberpunk explorer");
  console.log("[PASS] TEST 2: Image saved and retrieved successfully");

  // TEST 3: Video persistence with autoSave and manual save
  console.log("--- TEST 3: Video save and gallery retrieval ---");
  const vidId = `vid_test_${Date.now()}`;
  const savedVid = await saveGeneratedVideo({
    id: vidId,
    video_url: "blob:http://localhost:3000/test-video-uuid",
    source_image_url: mockDataUrl,
    prompt: "Living Portrait character cinematic gaze",
    duration: "5s",
    camera_motion: "pan_right",
    motion_level: "high",
    style: "cinematic",
    aspect_ratio: "16:9",
  });

  assert.strictEqual(savedVid.id, vidId);
  assert.strictEqual(savedVid.duration, "5s");

  const videos = await getGalleryVideos();
  const retrievedVid = videos.find((v) => v.id === vidId);
  assert.ok(retrievedVid, "Video must be present in getGalleryVideos()");
  assert.strictEqual(retrievedVid.prompt, "Living Portrait character cinematic gaze");
  console.log("[PASS] TEST 3: Video saved and retrieved successfully");

  // TEST 4: Idempotent image and video saves
  console.log("--- TEST 4: Idempotent save verification ---");
  await autoSaveGeneratedImage({
    id: imgId,
    image_url: mockDataUrl,
    prompt: "A futuristic cyberpunk explorer",
    ratio: "1:1",
    source: "auracraft-studio",
  });
  const updatedImgs = await getGalleryImages();
  const countImgs = updatedImgs.filter((i) => i.id === imgId).length;
  assert.strictEqual(countImgs, 1, "Duplicate image ID must not duplicate entries");

  await saveGeneratedVideo({
    id: vidId,
    video_url: "blob:http://localhost:3000/test-video-uuid",
    prompt: "Living Portrait character cinematic gaze",
    duration: "5s",
    camera_motion: "pan_right",
    motion_level: "high",
    style: "cinematic",
    aspect_ratio: "16:9",
  });
  const updatedVids = await getGalleryVideos();
  const countVids = updatedVids.filter((v) => v.id === vidId).length;
  assert.strictEqual(countVids, 1, "Duplicate video ID must not duplicate entries");
  console.log("[PASS] TEST 4: Idempotence preserved for images and videos");

  // TEST 5: LocalStorage quota resilience (heavy base64 stripped from localStorage)
  console.log("--- TEST 5: LocalStorage quota safety check ---");
  const rawLocalImages = localStorage.getItem("auracraft_cached_images");
  assert.ok(rawLocalImages, "localStorage cache must exist");
  const parsedLocalImages = JSON.parse(rawLocalImages);
  const localTargetImg = parsedLocalImages.find((item: { id: string }) => item.id === imgId);
  assert.ok(localTargetImg, "Image metadata must exist in localStorage");
  assert.strictEqual(
    localTargetImg.image_url,
    "",
    "Heavy data URL must be omitted from localStorage to protect 5MB quota",
  );
  console.log("[PASS] TEST 5: LocalStorage quota protected from heavy base64 strings");

  console.log("=== ALL GALLERY COMPREHENSIVE PERSISTENCE TESTS PASSED ===");
}

runComprehensiveGalleryTests().catch((err) => {
  console.error("Test error:", err);
  process.exit(1);
});
