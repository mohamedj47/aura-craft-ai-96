import assert from "assert";
import { execFile } from "child_process";
import fs from "fs";
import os from "os";
import path from "path";
import { promisify } from "util";
import { probeVideoFile, stitchEpisodeClips } from "../src/server/episode-stitcher";

const execFileAsync = promisify(execFile);

async function run() {
  console.log("=== Starting Episode Stitcher FFmpeg Validation ===");
  const id = `${Date.now()}`;
  const silentClipPath = path.join(os.tmpdir(), `ep_test_silent_${id}.mp4`);
  const spokenClipPath = path.join(os.tmpdir(), `ep_test_spoken_${id}.mp4`);
  const stitchedCutPath = path.join(os.tmpdir(), `ep_test_cut_${id}.mp4`);
  const stitchedFadePath = path.join(os.tmpdir(), `ep_test_fade_${id}.mp4`);

  try {
    // 1. Silent 512x512 clip (1.2s)
    await execFileAsync("ffmpeg", [
      "-y",
      "-f",
      "lavfi",
      "-i",
      "color=c=0x1e293b:s=512x512:d=1.2",
      "-c:v",
      "libx264",
      "-pix_fmt",
      "yuv420p",
      silentClipPath,
    ]);

    // 2. Spoken 768x432 clip (1.5s) with audio track
    await execFileAsync("ffmpeg", [
      "-y",
      "-f",
      "lavfi",
      "-i",
      "color=c=0x312e81:s=768x432:d=1.5",
      "-f",
      "lavfi",
      "-i",
      "sine=frequency=520:duration=1.5",
      "-c:v",
      "libx264",
      "-pix_fmt",
      "yuv420p",
      "-c:a",
      "aac",
      "-shortest",
      spokenClipPath,
    ]);

    const silentB64 = fs.readFileSync(silentClipPath).toString("base64");
    const spokenB64 = `data:video/mp4;base64,${fs.readFileSync(spokenClipPath).toString("base64")}`;

    // Test 1: Cut transition mixing silent clip + spoken clip of different dimensions
    const cutRes = await stitchEpisodeClips({
      clips: [{ videoBase64: silentB64 }, { videoBase64: spokenB64 }],
      transition: "cut",
    });
    fs.writeFileSync(stitchedCutPath, cutRes.buffer);
    const cutProbe = await probeVideoFile(stitchedCutPath);
    assert.strictEqual(cutProbe.hasVideo, true);
    assert.strictEqual(cutProbe.hasAudio, true);
    assert.ok(
      cutProbe.duration >= 2.4 && cutProbe.duration <= 3.1,
      `Unexpected cut duration: ${cutProbe.duration}`,
    );
    assert.strictEqual(cutProbe.width, 512);
    assert.strictEqual(cutProbe.height, 512);
    console.log(
      `[PASS] Cut stitch merged silent+spoken & mixed resolutions (${cutProbe.duration.toFixed(2)}s, ${cutProbe.width}x${cutProbe.height})`,
    );

    // Test 2: Fade transition (crossfade)
    const fadeRes = await stitchEpisodeClips({
      clips: [{ videoBase64: spokenB64 }, { videoBase64: silentB64 }],
      transition: "fade",
    });
    fs.writeFileSync(stitchedFadePath, fadeRes.buffer);
    const fadeProbe = await probeVideoFile(stitchedFadePath);
    assert.strictEqual(fadeProbe.hasVideo, true);
    assert.strictEqual(fadeProbe.hasAudio, true);
    assert.ok(
      fadeProbe.duration >= 2.0 && fadeProbe.duration <= 2.7,
      `Unexpected fade duration: ${fadeProbe.duration}`,
    );
    console.log(
      `[PASS] Fade stitch merged clips with smooth crossfade (${fadeProbe.duration.toFixed(2)}s, ${fadeProbe.width}x${fadeProbe.height})`,
    );

    // Test 3: Reject < 2 clips
    await assert.rejects(
      () => stitchEpisodeClips({ clips: [{ videoBase64: silentB64 }], transition: "cut" }),
      /مقطعي فيديو/,
    );
    console.log("[PASS] Rejected single-clip stitch cleanly");

    console.log("=== ALL EPISODE STITCHER TESTS PASSED ===");
  } finally {
    for (const p of [silentClipPath, spokenClipPath, stitchedCutPath, stitchedFadePath]) {
      if (fs.existsSync(p)) fs.unlinkSync(p);
    }
  }
}

run().catch((err) => {
  console.error("Episode stitcher test failed:", err);
  process.exit(1);
});
