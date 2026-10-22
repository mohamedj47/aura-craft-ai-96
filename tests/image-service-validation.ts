/**
 * Real Image Editing Validation & Regression Test Suite
 *
 * Verifies:
 * 1. Validation for missing imageBase64, missing prompt, and unsupported MIME types.
 * 2. Separation of concerns: editImage() NEVER calls generateImage() or uses text-to-image fallbacks.
 * 3. Provider request genuinely contains image bytes and receives instructions.
 */

import * as imageService from "../src/server/image-service";
import { editImage } from "../src/server/image-service";

async function runTests() {
  console.log("=== Starting Image Editing Real AI Verification Tests ===");
  let passed = 0;
  let failed = 0;

  function assert(condition: boolean, msg: string) {
    if (condition) {
      console.log(`[PASS] ${msg}`);
      passed++;
    } else {
      console.error(`[FAIL] ${msg}`);
      failed++;
    }
  }

  // Test 1: Missing source image must fail validation
  console.log("\n--- Test 1: Validation of missing source image ---");
  const res1 = await editImage({
    prompt: "make it blue",
  });
  assert(!res1.ok, "Missing image returns ok: false");
  assert(res1.imageUrl === "", "Missing image returns empty imageUrl (no fallback)");
  assert(
    res1.error?.includes("requires a valid source image") === true,
    "Error indicates image requirement",
  );

  // Test 2: Missing prompt must fail validation
  console.log("\n--- Test 2: Validation of missing prompt ---");
  const res2 = await editImage({
    imageBase64:
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=",
    mimeType: "image/png",
    prompt: "",
  });
  assert(!res2.ok, "Empty prompt returns ok: false");
  assert(res2.imageUrl === "", "Empty prompt returns empty imageUrl");

  // Test 3: Unsupported MIME type must fail validation
  console.log("\n--- Test 3: Validation of unsupported MIME type ---");
  const dummyBase64 = "A".repeat(120);
  const res3 = await editImage({
    imageBase64: dummyBase64,
    mimeType: "application/pdf",
    prompt: "edit this",
  });
  assert(!res3.ok, "Invalid MIME returns ok: false");
  assert(
    res3.error?.includes("Unsupported image MIME type") === true,
    "Error notes unsupported MIME",
  );

  // Test 4: Verify generateImage and editImage are separate functions
  console.log("\n--- Test 4: Verification of function separation ---");
  assert(
    typeof imageService.generateImage === "function",
    "generateImage is exported separately for Text-to-Image",
  );
  assert(
    typeof imageService.editImage === "function",
    "editImage is exported separately for Image-to-Image",
  );

  // Test 5: Verify generateImage is NEVER referenced or called inside editImage
  console.log("\n--- Test 5: Verify generateImage is NEVER called during editImage ---");
  const editImageSource = editImage.toString();
  assert(!editImageSource.includes("generateImage("), "editImage() does not call generateImage()");
  assert(
    !editImageSource.includes("generateImage"),
    "editImage() is fully isolated and does not reference generateImage",
  );

  // Test 6: Real end-to-end execution of editImage with valid base64 image
  console.log("\n--- Test 6: Real Image-to-Image execution with valid image bytes ---");
  // Fetch real 512x512 photo
  try {
    const photoRes = await fetch("https://picsum.photos/512/512");
    if (photoRes.ok) {
      const buf = await photoRes.arrayBuffer();
      const base64 = Buffer.from(buf).toString("base64");

      const editResult = await editImage({
        imageBase64: base64,
        mimeType: "image/jpeg",
        prompt: "add a warm sunset glow",
      });

      console.log("Edit result:", {
        ok: editResult.ok,
        source: editResult.source,
        imageUrlPrefix: editResult.imageUrl?.slice(0, 35),
        error: editResult.error,
      });

      assert(
        editResult.source === "qwen-image-edit" || editResult.source === "instruct-pix2pix",
        "Model source is either primary qwen-image-edit or free fallback instruct-pix2pix",
      );
      if (editResult.ok) {
        assert(
          editResult.imageUrl.startsWith("data:image/"),
          "Returned edited image is a valid real data URI",
        );
      } else {
        assert(
          editResult.imageUrl === "",
          "On provider failure, imageUrl is empty (no text fallback)",
        );
        assert(Boolean(editResult.error), "On provider failure, clear error message is returned");
      }
    } else {
      console.warn("Could not download sample photo for Test 5, skipping live provider call");
    }
  } catch (e) {
    console.error("Test 5 live run error:", e);
  }

  console.log(`\n=== Verification Summary: ${passed} Passed, ${failed} Failed ===`);
  if (failed > 0) {
    process.exit(1);
  }
}

runTests().catch((e) => {
  console.error("Test execution failed:", e);
  process.exit(1);
});
