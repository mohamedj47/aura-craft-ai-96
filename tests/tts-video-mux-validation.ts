import assert from "assert";
import { execFile } from "child_process";
import fs from "fs";
import os from "os";
import path from "path";
import { promisify } from "util";
import { muxAudioIntoMp4, synthesizeSpeechAudio } from "../src/server/tts-service";
import { analyzeCharacterVoiceAndDialect } from "../src/server/voice-director";

const execFileAsync = promisify(execFile);

async function createSilentTestMp4(durationSec: number): Promise<Buffer> {
  const outPath = path.join(os.tmpdir(), `test_silent_${Date.now()}_${durationSec}.mp4`);
  try {
    await execFileAsync("ffmpeg", [
      "-y",
      "-f",
      "lavfi",
      "-i",
      `color=c=0x1e293b:s=320x320:d=${durationSec}`,
      "-c:v",
      "libx264",
      "-pix_fmt",
      "yuv420p",
      outPath,
    ]);
    return fs.readFileSync(outPath);
  } finally {
    if (fs.existsSync(outPath)) fs.unlinkSync(outPath);
  }
}

async function probeStreams(mp4Buffer: Buffer): Promise<string[]> {
  const tmpPath = path.join(os.tmpdir(), `probe_${Date.now()}.mp4`);
  try {
    fs.writeFileSync(tmpPath, mp4Buffer);
    const { stdout } = await execFileAsync("ffprobe", [
      "-v",
      "error",
      "-show_entries",
      "stream=codec_type",
      "-of",
      "default=noprint_wrappers=1:nokey=1",
      tmpPath,
    ]);
    return stdout
      .split(/\r?\n/)
      .map((s) => s.trim())
      .filter(Boolean);
  } finally {
    if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath);
  }
}

async function run() {
  console.log("=== Starting TTS + MP4 Audio Muxing + VoiceDirector Validation ===");

  // 0. VoiceDirector: Warrior Man -> Fenrir + Fusha
  const warriorDir = await analyzeCharacterVoiceAndDialect({
    userPrompt: "محارب قديم يرفع سيفه في ساحة المعركة",
    speechText: "يلا بينا نحارب دلوقتي",
    voicePreference: "auto",
    dialectMode: "auto",
  });
  assert.strictEqual(warriorDir.archetype, "warrior_man");
  assert.strictEqual(warriorDir.resolvedVoice, "Fenrir");
  assert.strictEqual(warriorDir.resolvedDialect, "fusha");
  assert.ok(warriorDir.voiceStylePrompt.toLowerCase().includes("warrior"));
  console.log(
    `[PASS] Warrior detection: ${warriorDir.characterLabelAr} -> ${warriorDir.resolvedVoice} (${warriorDir.dialectLabelAr}), text="${warriorDir.finalSpeechText}"`,
  );

  // 0b. VoiceDirector: Young Girl -> Zephyr + Egyptian Colloquial
  const girlDir = await analyzeCharacterVoiceAndDialect({
    userPrompt: "فتاة شابة تبتسم في الكافيه",
    speechText: "أهلاً بكم، أنا سعيدة جداً بلقائكم اليوم",
    voicePreference: "auto",
    dialectMode: "auto",
  });
  assert.strictEqual(girlDir.archetype, "young_girl");
  assert.strictEqual(girlDir.resolvedVoice, "Zephyr");
  assert.strictEqual(girlDir.resolvedDialect, "egyptian");
  assert.ok(girlDir.finalSpeechText.includes("أهلاً بيكم"));
  console.log(
    `[PASS] Girl detection + Egyptian adaptation: ${girlDir.characterLabelAr} -> ${girlDir.resolvedVoice} (${girlDir.dialectLabelAr}), text="${girlDir.finalSpeechText}"`,
  );

  // 0c. VoiceDirector: Mature Woman -> Kore + explicit Fusha override
  const womanDir = await analyzeCharacterVoiceAndDialect({
    userPrompt: "امرأة أنيقة تتحدث بثقة",
    speechText: "ازيكم يا جماعة",
    voicePreference: "auto",
    dialectMode: "fusha",
  });
  assert.strictEqual(womanDir.archetype, "mature_woman");
  assert.strictEqual(womanDir.resolvedVoice, "Kore");
  assert.strictEqual(womanDir.resolvedDialect, "fusha");
  assert.ok(womanDir.finalSpeechText.includes("كيف حالكم"));
  console.log(
    `[PASS] Woman detection + Fusha adaptation: ${womanDir.characterLabelAr} -> ${womanDir.resolvedVoice}, text="${womanDir.finalSpeechText}"`,
  );

  // 0d. VoiceDirector: dialectMode "original" preserves literal user speech text
  const literalText = "أهلاً بيكم، أنا مبسوطة أوي النهاردة";
  const literalDir = await analyzeCharacterVoiceAndDialect({
    userPrompt: "امرأة في قاعة سينمائية",
    speechText: literalText,
    voicePreference: "auto",
    dialectMode: "original",
  });
  assert.strictEqual(
    literalDir.finalSpeechText,
    literalText,
    "dialectMode='original' must preserve speechText verbatim",
  );
  assert.strictEqual(literalDir.wasTextAdapted, false);
  console.log(`[PASS] Literal 'original' mode preserved speechText verbatim`);

  // 1. Synthesize real speech audio
  const speech = await synthesizeSpeechAudio({
    text: "أهلاً بكم في استوديو أوراكرافت",
    voice: "Kore",
  });
  assert.ok(speech.buffer.byteLength > 500, "Synthesized audio buffer must be non-empty");
  console.log(
    `[PASS] TTS synthesized (${speech.provider}, ${speech.ext}, ${speech.buffer.byteLength} bytes)`,
  );

  // 2. Mux into 5s silent MP4
  const silent5s = await createSilentTestMp4(5);
  const muxed5s = await muxAudioIntoMp4({
    videoBuffer: silent5s,
    audioBuffer: speech.buffer,
    audioExt: speech.ext,
  });
  const streams5s = await probeStreams(muxed5s);
  assert.ok(streams5s.includes("video"), "Muxed 5s MP4 must contain video stream");
  assert.ok(streams5s.includes("audio"), "Muxed 5s MP4 must contain audio stream");
  console.log(`[PASS] 5s MP4 muxed cleanly with streams: ${streams5s.join(", ")}`);

  // 3. Mux longer speech into shorter 1s MP4 (tpad + atempo branch)
  const longSpeech = await synthesizeSpeechAudio({
    text: "مرحباً بكم جميعاً في تجربة توليد الفيديو المتحدث بالذكاء الاصطناعي مع دمج الصوت الحقيقي بالكامل",
    voice: "Charon",
  });
  const silent1s = await createSilentTestMp4(1);
  const muxedExtended = await muxAudioIntoMp4({
    videoBuffer: silent1s,
    audioBuffer: longSpeech.buffer,
    audioExt: longSpeech.ext,
  });
  const streamsExt = await probeStreams(muxedExtended);
  assert.ok(streamsExt.includes("video"), "Extended MP4 must contain video stream");
  assert.ok(streamsExt.includes("audio"), "Extended MP4 must contain audio stream");
  console.log(`[PASS] Short MP4 extended cleanly for longer speech: ${streamsExt.join(", ")}`);

  console.log("=== ALL TTS + MP4 MUXING + VOICE DIRECTOR TESTS PASSED ===");
}

run().catch((err) => {
  console.error("TTS validation failed:", err);
  process.exit(1);
});
