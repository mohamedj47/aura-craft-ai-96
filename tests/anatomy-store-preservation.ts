import {
  getSourceAnatomyImage,
  setSourceAnatomyImage,
  getAppliedEngineImage,
  setAppliedEngineImage,
} from "../src/lib/anatomy-store";

console.log("=== Starting AnatomaArt Studio Preservation & State Separation Tests ===");

// TEST 1: Initial empty source image state (no dummy fallback)
console.log("--- TEST 1: Initial empty source image state in AnatomaArt Studio ---");
const initialSource = getSourceAnatomyImage();
if (initialSource !== "") {
  throw new Error(`FAIL: Initial source anatomy image should be empty, but got: ${initialSource}`);
}
console.log(
  "[PASS] TEST 1: AnatomaArt Studio starts with clean empty source (no fallback portrait)",
);

// TEST 2: Upload/select custom portrait image in AnatomaArt Studio
console.log("--- TEST 2: Uploading custom portrait image updates source anatomy image ---");
const testPortraitDataUrl = "data:image/jpeg;base64,TEST_ANATOMY_PORTRAIT_BYTES_12345";
setSourceAnatomyImage(testPortraitDataUrl);
const updatedSource = getSourceAnatomyImage();
if (updatedSource !== testPortraitDataUrl) {
  throw new Error("FAIL: Source anatomy image did not update to custom portrait");
}
console.log("[PASS] TEST 2: Source anatomy image updated and preserved correctly");

// TEST 3: Click "Apply to Generation Engine" does NOT clear or destroy source anatomy image
console.log(
  "--- TEST 3: Apply to Generation Engine performs COPY/REFERENCE without destroying source ---",
);
setAppliedEngineImage({
  imageUrl: updatedSource,
  symmetryFactor: 85,
  muscleDefinition: 60,
  fingerRefinement: 90,
  appliedAt: Date.now(),
});

// Source must STILL be intact!
const sourceAfterApply = getSourceAnatomyImage();
if (sourceAfterApply !== testPortraitDataUrl) {
  throw new Error("FAIL: Source anatomy image disappeared or was cleared after Apply!");
}
console.log("[PASS] TEST 3: Source anatomy image remains 100% VISIBLE and INTACT after Apply");

// TEST 4: Generation Engine receives the EXACT same image and metadata
console.log(
  "--- TEST 4: Generation Engine receives the referenced image and calibration metrics ---",
);
const appliedToEngine = getAppliedEngineImage();
if (!appliedToEngine) {
  throw new Error("FAIL: Applied data not found in Generation Engine");
}
if (appliedToEngine.imageUrl !== testPortraitDataUrl) {
  throw new Error("FAIL: Generation Engine received different image URL");
}
if (
  appliedToEngine.symmetryFactor !== 85 ||
  appliedToEngine.muscleDefinition !== 60 ||
  appliedToEngine.fingerRefinement !== 90
) {
  throw new Error("FAIL: Calibration metrics not passed correctly");
}
console.log("[PASS] TEST 4: Generation Engine received the exact image and anatomical metrics");

// TEST 5: Apply multiple times does not destroy or mutate the source image
console.log("--- TEST 5: Multiple successive Apply calls preserve AnatomaArt Studio image ---");
setAppliedEngineImage({
  imageUrl: updatedSource,
  symmetryFactor: 95,
  muscleDefinition: 75,
  fingerRefinement: 92,
  appliedAt: Date.now() + 100,
});
const sourceAfterSecondApply = getSourceAnatomyImage();
if (sourceAfterSecondApply !== testPortraitDataUrl) {
  throw new Error("FAIL: Multiple Apply calls corrupted or cleared source anatomy image");
}
console.log("[PASS] TEST 5: Multiple Apply calls maintain source image stability");

// TEST 6: Change image, then Apply updates both cleanly
console.log("--- TEST 6: Change image and re-apply cleanly ---");
const secondPortraitDataUrl = "data:image/jpeg;base64,SECOND_PORTRAIT_BYTES_67890";
setSourceAnatomyImage(secondPortraitDataUrl);
setAppliedEngineImage({
  imageUrl: secondPortraitDataUrl,
  symmetryFactor: 88,
  muscleDefinition: 65,
  fingerRefinement: 85,
  appliedAt: Date.now() + 200,
});
if (getSourceAnatomyImage() !== secondPortraitDataUrl) {
  throw new Error("FAIL: New source image not preserved");
}
if (getAppliedEngineImage()?.imageUrl !== secondPortraitDataUrl) {
  throw new Error("FAIL: Generation Engine did not receive new image");
}
console.log("[PASS] TEST 6: Image change and re-apply flow verified successfully");

console.log("=== ALL 6 ANATOMY PRESERVATION & STATE SEPARATION TESTS PASSED ===");
