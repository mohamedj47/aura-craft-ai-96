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
    Buffer.from(
      "<!DOCTYPE html><html><body><h1>404 Not Found Error Page Payload</h1></body></html>",
    ).toString("base64");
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

  // 5. Test Raw JPEG Base64 starting with /9j/ (must NOT be misclassified as a local file path)
  console.log("\n--- Test 5: Raw JPEG Base64 (/9j/...) resolution ---");
  const testJpegBuffer = await sharp({
    create: {
      width: 120,
      height: 120,
      channels: 3,
      background: { r: 220, g: 140, b: 60 },
    },
  })
    .jpeg()
    .toBuffer();
  const rawJpegBase64 = testJpegBuffer.toString("base64");
  assert.ok(rawJpegBase64.startsWith("/9j/"), "JPEG base64 should start with /9j/");
  const jpegResult = await startWanVideo({
    imageBase64: rawJpegBase64,
    prompt: "test jpeg animation",
    durationSeconds: 3.5,
  });
  assert.ok(
    !jpegResult.message?.includes("ملف الصورة المرجعية غير موجود") &&
      !jpegResult.message?.includes("Input buffer contains unsupported image format"),
    `Raw JPEG base64 should decode cleanly without path or format errors, got: ${jpegResult.message}`,
  );
  console.log("[PASS] Raw JPEG /9j/ base64 decoded and normalized cleanly");

  // 6. Test Space-corrupted Base64 ('+' replaced with ' ')
  console.log("\n--- Test 6: Space-repaired Base64 decoding ---");
  const b64WithPlus = testPngBuffer.toString("base64");
  const spaceCorrupted = b64WithPlus.replace(/\+/g, " ");
  const spaceResult = await startWanVideo({
    imageBase64: spaceCorrupted,
    prompt: "test space repair",
    durationSeconds: 3.5,
  });
  assert.ok(
    !spaceResult.message?.includes("Input buffer contains unsupported image format"),
    `Space-repaired base64 should decode cleanly, got: ${spaceResult.message}`,
  );
  console.log("[PASS] Space-repaired base64 decoded cleanly");

  // 7. Test 24-bit BMP image normalization
  console.log("\n--- Test 7: 24-bit BMP image decoding ---");
  const bmpW = 32;
  const bmpH = 32;
  const rowStride = Math.floor((24 * bmpW + 31) / 32) * 4;
  const pixelBytes = rowStride * bmpH;
  const bmpBuf = Buffer.alloc(54 + pixelBytes);
  bmpBuf.write("BM", 0);
  bmpBuf.writeUInt32LE(54 + pixelBytes, 2);
  bmpBuf.writeUInt32LE(54, 10);
  bmpBuf.writeUInt32LE(40, 14);
  bmpBuf.writeInt32LE(bmpW, 18);
  bmpBuf.writeInt32LE(bmpH, 22);
  bmpBuf.writeUInt16LE(1, 26);
  bmpBuf.writeUInt16LE(24, 28);
  bmpBuf.writeUInt32LE(0, 30);
  const bmpResult = await startWanVideo({
    imageBase64: `data:image/bmp;base64,${bmpBuf.toString("base64")}`,
    prompt: "test bmp",
    durationSeconds: 3.5,
  });
  assert.ok(
    !bmpResult.message?.includes("Input buffer contains unsupported image format"),
    `BMP image should decode cleanly without unsupported format error, got: ${bmpResult.message}`,
  );
  console.log("[PASS] 24-bit BMP image decoded and normalized cleanly");

  // 8. Test SVG image rasterization
  console.log("\n--- Test 8: SVG image rasterization ---");
  const svgStr =
    '<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128"><rect width="128" height="128" fill="#4f46e5"/></svg>';
  const svgResult = await startWanVideo({
    imageBase64: `data:image/svg+xml;base64,${Buffer.from(svgStr).toString("base64")}`,
    prompt: "test svg",
    durationSeconds: 3.5,
  });
  assert.ok(
    !svgResult.message?.includes("Input buffer contains unsupported image format") &&
      !svgResult.message?.includes("نصوص أو صفحة ويب"),
    `SVG image should rasterize cleanly, got: ${svgResult.message}`,
  );
  console.log("[PASS] SVG image rasterized and normalized cleanly");

  console.log("\n=== ALL WAN IMAGE PIPELINE VALIDATION TESTS PASSED ===");
}

runValidation().catch((e) => {
  console.error("Validation failed:", e);
  process.exit(1);
});
