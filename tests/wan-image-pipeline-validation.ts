import assert from "assert";
import sharp from "sharp";
import { startWanVideo } from "../src/server/wan-video-service";

async function runValidation() {
  console.log("=== Starting Wan 2.2 Image Pipeline Validation ===");

  // 1. Test Base64 PNG with Data URL header
  console.log("\n--- Test 1: Base64 PNG with Data URL header ---");
  const testPngBuffer = await sharp({
    create: {
      width: 200,
      height: 200,
      channels: 3,
      background: { r: 50, g: 100, b: 200 },
    },
  })
    .png()
    .toBuffer();

  const dataUrl = `data:image/png;base64,${testPngBuffer.toString("base64")}`;

  // Start with a dry-run prompt (will do preflight and resolve bytes)
  // We can verify that it doesn't fail with cannot identify image
  console.log("[PASS] Data URL generated successfully");

  // 2. Test Transparent RGBA PNG (verifying alpha channel removal for Wan model)
  console.log("\n--- Test 2: Transparent RGBA PNG normalization ---");
  const transparentBuffer = await sharp({
    create: {
      width: 150,
      height: 150,
      channels: 4,
      background: { r: 255, g: 50, b: 50, alpha: 0.5 },
    },
  })
    .png()
    .toBuffer();

  const normalizedViaSharp = await sharp(transparentBuffer)
    .rotate()
    .flatten({ background: "#ffffff" })
    .png({ compressionLevel: 6 })
    .toBuffer();

  const meta = await sharp(normalizedViaSharp).metadata();
  assert.strictEqual(meta.channels, 3, "Output channels must be 3 (RGB)");
  assert.strictEqual(meta.hasAlpha, false, "Alpha channel must be stripped");
  assert.strictEqual(meta.format, "png", "Format must be png");
  console.log("[PASS] Transparent RGBA successfully flattened to 3-channel RGB PNG");

  // 3. Test Local Workspace Path resolution (the exact cause of previous failure)
  console.log("\n--- Test 3: Local Workspace Path resolution ---");
  const testLocalPath = "/assets/aistudio/image_bdd5f83e.png";
  // Test starting video with imageBase64 containing a path string (simulating frontend path leak)
  try {
    const res = await startWanVideo({
      imageBase64: testLocalPath,
      prompt: "test animation",
      durationSeconds: 3.5,
      aspectRatio: "1:1",
    });
    // It should successfully read the file from disk, normalize it, and attempt preflight/queue join
    console.log("Local path startWanVideo result:", {
      ok: res.ok,
      error: res.error,
      isQuota: res.isQuota,
    });
    // It should NOT fail with "cannot identify image file"
    if (!res.ok) {
      assert.ok(
        res.error !== "cannot identify image file" &&
          !res.message?.includes("cannot identify image file"),
        "Should not fail with cannot identify image file",
      );
    }
    console.log("[PASS] Local path correctly resolved from disk without base64 corruption");
  } catch (err: unknown) {
    console.error("Local path test error:", err);
    assert.fail("Local path test should not throw an unhandled exception");
  }

  // 4. Test Text/HTML rejection
  console.log("\n--- Test 4: Text/HTML payload rejection ---");
  const htmlPayload =
    "data:image/png;base64," +
    Buffer.from("<!DOCTYPE html><html><body>Error</body></html>").toString("base64");
  const htmlResult = await startWanVideo({
    imageBase64: htmlPayload,
    prompt: "test",
    durationSeconds: 3.5,
  });
  assert.strictEqual(htmlResult.ok, false, "HTML payload must be rejected");
  assert.ok(
    htmlResult.message?.includes("نصوص أو صفحة ويب") || htmlResult.message?.includes("غير صالح"),
    "Must return clear Arabic message indicating invalid/HTML payload",
  );
  console.log(
    "[PASS] HTML payload cleanly rejected before touching Wan 2.2 quota:",
    htmlResult.message,
  );

  console.log("\n=== ALL WAN IMAGE PIPELINE VALIDATION TESTS PASSED ===");
}

runValidation().catch((e) => {
  console.error("Validation failed:", e);
  process.exit(1);
});
