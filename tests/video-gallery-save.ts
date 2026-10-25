import assert from "assert";
import {
  saveGeneratedVideo,
  autoSaveGeneratedVideo,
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

async function runVideoGalleryTests() {
  console.log("=== Starting Video Gallery Manual Save Regression Tests ===");

  // Test 1: saveGeneratedVideo is an identical canonical export of autoSaveGeneratedVideo
  console.log("--- Test 1: Function export & alias verification ---");
  assert.strictEqual(
    typeof saveGeneratedVideo,
    "function",
    "saveGeneratedVideo should be exported as a function",
  );
  assert.strictEqual(
    saveGeneratedVideo,
    autoSaveGeneratedVideo,
    "saveGeneratedVideo should alias autoSaveGeneratedVideo",
  );
  console.log("[PASS] Test 1: saveGeneratedVideo is correctly exported");

  // Test 2: Manual video saving persists video record
  console.log("--- Test 2: Manual video save persistence ---");
  const testId = `vid_test_${Date.now()}`;
  const testRecord = await saveGeneratedVideo({
    id: testId,
    video_url: "blob:http://localhost:3000/mock-video-uuid-12345",
    source_image_url: "data:image/jpeg;base64,sample-portrait-bytes",
    prompt: "Cinematic portrait with soft volumetric lighting",
    duration: "5s",
    camera_motion: "zoom_in",
    motion_level: "medium",
    style: "cinematic",
    aspect_ratio: "16:9",
  });

  assert.strictEqual(testRecord.id, testId, "Record ID should match");
  assert.strictEqual(testRecord.duration, "5s", "Duration should match");
  assert.strictEqual(testRecord.camera_motion, "zoom_in", "Camera motion should match");
  assert.strictEqual(testRecord.motion_level, "medium", "Motion level should match");
  assert.strictEqual(testRecord.style, "cinematic", "Style should match");
  assert.strictEqual(testRecord.aspect_ratio, "16:9", "Aspect ratio should match");
  assert.strictEqual(testRecord.source, "image-to-video", "Source should be image-to-video");
  console.log("[PASS] Test 2: Video record created and validated successfully");

  // Test 3: getGalleryVideos retrieves the saved video
  console.log("--- Test 3: Gallery retrieval of saved video ---");
  const allVideos = await getGalleryVideos();
  const retrieved = allVideos.find((v) => v.id === testId);
  assert.ok(retrieved, "Saved video must be present in getGalleryVideos()");
  assert.strictEqual(retrieved.duration, "5s");
  assert.strictEqual(retrieved.prompt, "Cinematic portrait with soft volumetric lighting");
  console.log("[PASS] Test 3: Video successfully retrieved from gallery store");

  // Test 4: Prevent duplicate save with identical ID
  console.log("--- Test 4: Idempotent save verification ---");
  await saveGeneratedVideo({
    id: testId,
    video_url: "blob:http://localhost:3000/mock-video-uuid-12345",
    prompt: "Cinematic portrait with soft volumetric lighting",
    duration: "5s",
    camera_motion: "zoom_in",
    motion_level: "medium",
    style: "cinematic",
    aspect_ratio: "16:9",
  });
  const updatedVideos = await getGalleryVideos();
  const matching = updatedVideos.filter((v) => v.id === testId);
  assert.strictEqual(matching.length, 1, "Duplicate ID must not create multiple records");
  console.log("[PASS] Test 4: Duplicate ID handled cleanly");

  console.log("=== ALL VIDEO GALLERY MANUAL SAVE TESTS PASSED ===");
}

runVideoGalleryTests().catch((err) => {
  console.error("Test failed:", err);
  process.exit(1);
});
