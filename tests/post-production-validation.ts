import assert from "assert";
import { execFile } from "child_process";
import fs from "fs";
import os from "os";
import path from "path";
import { promisify } from "util";
import { generateEpisodePlan } from "../src/server/episode-director";
import { probeVideoFile } from "../src/server/episode-stitcher";
import { postProduceVideo } from "../src/server/post-production";

const execFileAsync = promisify(execFile);

async function run() {
  console.log("=== Starting Post-Production & Episode Director Validation ===");
  const id = `${Date.now()}`;
  const silentClipPath = path.join(os.tmpdir(), `pp_test_silent_${id}.mp4`);
  const spokenClipPath = path.join(os.tmpdir(), `pp_test_spoken_${id}.mp4`);
  const outCase1Path = path.join(os.tmpdir(), `pp_test_out1_${id}.mp4`);
  const outCase2Path = path.join(os.tmpdir(), `pp_test_out2_${id}.mp4`);

  const originalGeminiKey = process.env["GEMINI_API_KEY"];
  const originalGoogleKey = process.env["GOOGLE_API_KEY"];

  try {
    // Generate synthetic silent 512x512 MP4 (1.8s)
    await execFileAsync("ffmpeg", [
      "-y",
      "-f",
      "lavfi",
      "-i",
      "color=c=0x1e293b:s=512x512:d=1.8",
      "-c:v",
      "libx264",
      "-pix_fmt",
      "yuv420p",
      silentClipPath,
    ]);

    // Generate synthetic spoken 512x512 MP4 (2.0s) with voice-like sine audio
    await execFileAsync("ffmpeg", [
      "-y",
      "-f",
      "lavfi",
      "-i",
      "color=c=0x312e81:s=512x512:d=2.0",
      "-f",
      "lavfi",
      "-i",
      "sine=frequency=440:duration=2.0",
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

    // Case 1: Spoken MP4 -> 9:16 + epic music + sidechain ducking + Arabic subtitles + title + watermark
    const res1 = await postProduceVideo({
      videoBase64: spokenB64,
      exportRatio: "9:16",
      speed: 1,
      musicMood: "epic",
      musicVolume: 0.3,
      titleOverlay: "بداية الرحلة",
      watermarkText: "AuraCraft",
      subtitles: [{ startSec: 0, endSec: 1.9, text: "مرحباً بكم في المشهد الأول من الحلقة" }],
    });
    fs.writeFileSync(outCase1Path, res1.buffer);
    const probe1 = await probeVideoFile(outCase1Path);
    assert.strictEqual(probe1.hasVideo, true);
    assert.strictEqual(probe1.hasAudio, true);
    assert.strictEqual(probe1.width, 720);
    assert.strictEqual(probe1.height, 1280);
    assert.ok(
      probe1.duration >= 1.6 && probe1.duration <= 2.4,
      `Unexpected duration: ${probe1.duration}`,
    );
    console.log(
      `[PASS] Case 1 (9:16 + epic sidechain ducking + Arabic ASS subtitles/title/watermark): ${probe1.width}x${probe1.height}, ${probe1.duration.toFixed(2)}s`,
    );

    // Case 2: Silent MP4 + calm music + 0.75x speed ramp
    const res2 = await postProduceVideo({
      videoBase64: silentB64,
      exportRatio: "16:9",
      speed: 0.75,
      musicMood: "calm",
      musicVolume: 0.25,
    });
    fs.writeFileSync(outCase2Path, res2.buffer);
    const probe2 = await probeVideoFile(outCase2Path);
    assert.strictEqual(probe2.hasVideo, true);
    assert.strictEqual(probe2.hasAudio, true);
    assert.strictEqual(probe2.width, 1280);
    assert.strictEqual(probe2.height, 720);
    // 1.8 / 0.75 = 2.4s
    assert.ok(
      probe2.duration >= 2.1 && probe2.duration <= 2.8,
      `Expected ~2.4s at 0.75x, got ${probe2.duration}`,
    );
    console.log(
      `[PASS] Case 2 (16:9 + calm music on silent clip + 0.75x slow-mo): ${probe2.width}x${probe2.height}, ${probe2.duration.toFixed(2)}s`,
    );

    // Case 3: Episode Director input validation & missing API key handling (no external network call)
    const shortRes = await generateEpisodePlan({ idea: "ab" });
    assert.strictEqual(shortRes.ok, false);
    assert.ok(shortRes.error && shortRes.error.length > 0);
    console.log(`[PASS] Case 3a (Rejected too-short idea cleanly): ${shortRes.error}`);

    delete process.env["GEMINI_API_KEY"];
    delete process.env["GOOGLE_API_KEY"];
    const noKeyRes = await generateEpisodePlan({
      idea: "محارب قديم يدخل مدينة ضائعة في الصحراء",
      sceneCount: 3,
    });
    assert.strictEqual(noKeyRes.ok, false);
    assert.ok(noKeyRes.error && noKeyRes.error.includes("GEMINI_API_KEY"));
    console.log(`[PASS] Case 3b (Cleanly handled missing GEMINI_API_KEY without fallback stub)`);

    console.log("=== ALL POST-PRODUCTION & DIRECTOR VALIDATION TESTS PASSED ===");
  } finally {
    if (originalGeminiKey !== undefined) process.env["GEMINI_API_KEY"] = originalGeminiKey;
    if (originalGoogleKey !== undefined) process.env["GOOGLE_API_KEY"] = originalGoogleKey;
    for (const p of [silentClipPath, spokenClipPath, outCase1Path, outCase2Path]) {
      if (fs.existsSync(p)) fs.unlinkSync(p);
    }
  }
}

run().catch((err) => {
  console.error("Post-production validation test failed:", err);
  process.exit(1);
});
