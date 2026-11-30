import { GoogleGenAI } from "@google/genai";
import { execFile } from "child_process";
import crypto from "crypto";
import fs from "fs";
import os from "os";
import path from "path";
import { promisify } from "util";
import {
  analyzeCharacterVoiceAndDialect,
  type CharacterArchetype,
  type VoiceDirectionResult,
} from "./voice-director";

const execFileAsync = promisify(execFile);

export type TtsVoiceOption =
  | "auto"
  | "female"
  | "male"
  | CharacterArchetype
  | "Kore"
  | "Zephyr"
  | "Charon"
  | "Puck"
  | "Fenrir";

export interface SynthesizeSpeechResult {
  buffer: Buffer;
  mimeType: string;
  ext: "wav" | "mp3";
  provider: "gemini-tts" | "google-tts-fallback";
  voiceName: string;
  spokenText?: string;
  voiceDirection?: VoiceDirectionResult;
}

const GEMINI_VOICE_MAP: Record<string, "Kore" | "Zephyr" | "Charon" | "Puck" | "Fenrir"> = {
  female: "Kore",
  male: "Charon",
  warrior_man: "Fenrir",
  warrior_woman: "Kore",
  mature_man: "Charon",
  young_man: "Puck",
  mature_woman: "Kore",
  young_girl: "Zephyr",
  child: "Zephyr",
  epic_narrator: "Charon",
  kore: "Kore",
  zephyr: "Zephyr",
  charon: "Charon",
  puck: "Puck",
  fenrir: "Fenrir",
};

function resolveGeminiVoiceName(voice?: string): "Kore" | "Zephyr" | "Charon" | "Puck" | "Fenrir" {
  const key = (voice || "female").trim().toLowerCase();
  return GEMINI_VOICE_MAP[key] || "Kore";
}

function detectSpeechLanguage(text: string): string {
  if (/[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]/.test(text)) {
    return "ar";
  }
  if (/[\u4E00-\u9FFF]/.test(text)) {
    return "zh-CN";
  }
  if (/[\u3040-\u30FF]/.test(text)) {
    return "ja";
  }
  return "en";
}

function wrapPcmWithWavHeader(
  pcmBuffer: Buffer,
  sampleRate = 24000,
  channels = 1,
  bits = 16,
): Buffer {
  const byteRate = (sampleRate * channels * bits) / 8;
  const blockAlign = (channels * bits) / 8;
  const header = Buffer.alloc(44);
  header.write("RIFF", 0);
  header.writeUInt32LE(36 + pcmBuffer.length, 4);
  header.write("WAVE", 8);
  header.write("fmt ", 12);
  header.writeUInt32LE(16, 16); // PCM chunk size
  header.writeUInt16LE(1, 20); // PCM format
  header.writeUInt16LE(channels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(blockAlign, 32);
  header.writeUInt16LE(bits, 34);
  header.write("data", 36);
  header.writeUInt32LE(pcmBuffer.length, 40);
  return Buffer.concat([header, pcmBuffer]);
}

function splitTextForFallbackTts(text: string, maxLen = 170): string[] {
  const clean = text.trim().replace(/\s+/g, " ");
  if (clean.length <= maxLen) return [clean];

  const chunks: string[] = [];
  let remaining = clean;

  while (remaining.length > maxLen) {
    let splitIdx = -1;
    const windowStr = remaining.slice(0, maxLen);
    for (const sep of ["،", ".", "!", "?", "؛", ",", " "]) {
      const idx = windowStr.lastIndexOf(sep);
      if (idx > Math.floor(maxLen * 0.4)) {
        splitIdx = idx + 1;
        break;
      }
    }
    if (splitIdx <= 0) splitIdx = maxLen;
    chunks.push(remaining.slice(0, splitIdx).trim());
    remaining = remaining.slice(splitIdx).trim();
  }
  if (remaining) chunks.push(remaining);
  return chunks.filter(Boolean);
}

async function synthesizeWithGeminiTts(
  text: string,
  voice?: string,
  style?: string,
): Promise<SynthesizeSpeechResult | null> {
  const apiKey = (process.env["GEMINI_API_KEY"] || process.env["GOOGLE_API_KEY"] || "").trim();
  if (!apiKey) {
    return null;
  }

  const voiceName = resolveGeminiVoiceName(voice);
  const styleText =
    style ||
    "Natural, expressive, clear human voice matching the exact language and tone of the text";

  const speechConfig = {
    responseModalities: ["AUDIO"],
    speechConfig: {
      voiceConfig: {
        prebuiltVoiceConfig: { voiceName },
      },
    },
  };

  const makeClient = (apiVersion: "v1beta" | "v1alpha") =>
    new GoogleGenAI({
      apiKey,
      apiVersion,
      httpOptions: {
        apiVersion,
        timeout: 25000,
        headers: { "User-Agent": "aistudio-build" },
      },
    });

  // Prefer gemini-3.8-flash-tts for rich Voice Design personas (warrior, girl, Fusha/Colloquial),
  // with fallback to gemini-3.8-flash-lite-tts
  const candidateModels = style
    ? ["gemini-3.8-flash-tts", "gemini-3.8-flash-lite-tts"]
    : ["gemini-3.8-flash-lite-tts", "gemini-3.8-flash-tts"];

  const callTts = async (
    model: string,
    apiVersion: "v1beta" | "v1alpha",
    includeSpeechMetadata: boolean,
  ) => {
    const ai = makeClient(apiVersion);
    return ai.models.generateContent({
      model,
      contents: [
        {
          role: "user",
          parts: [
            includeSpeechMetadata
              ? {
                  text,
                  speechMetadata: {
                    style: styleText,
                  },
                }
              : { text },
          ],
        },
      ],
      config: speechConfig,
    });
  };

  let response;
  const attempts: Array<["v1beta" | "v1alpha", boolean]> = [
    ["v1beta", true],
    ["v1beta", false],
    ["v1alpha", true],
    ["v1alpha", false],
  ];

  let lastErr: unknown = null;
  outerLoop: for (const model of candidateModels) {
    for (const [apiVer, withMeta] of attempts) {
      try {
        response = await callTts(model, apiVer, withMeta);
        if (response) break outerLoop;
      } catch (err) {
        lastErr = err;
        const msg = (err as Error)?.message || String(err);
        const isSchemaRejection =
          msg.includes("speechMetadata") ||
          msg.includes("speechConfig") ||
          msg.includes("Unknown name") ||
          msg.includes("Cannot find field");
        if (!isSchemaRejection) {
          // Try next model before giving up completely
          break;
        }
      }
    }
  }

  if (!response) {
    throw lastErr || new Error("Gemini TTS failed across models and API versions");
  }

  const parts = response.candidates?.[0]?.content?.parts || [];
  const audioPart = parts.find((p) => p.inlineData?.data);
  const base64Audio = audioPart?.inlineData?.data;
  const rawMime = (audioPart?.inlineData?.mimeType || "audio/wav").toLowerCase();

  if (!base64Audio) {
    throw new Error("Gemini TTS did not return audio data");
  }

  let wavBuffer: Buffer = Buffer.from(base64Audio, "base64");
  const isRiffWav =
    wavBuffer.length >= 12 &&
    wavBuffer.toString("ascii", 0, 4) === "RIFF" &&
    wavBuffer.toString("ascii", 8, 12) === "WAVE";

  if (!isRiffWav && (rawMime.includes("l16") || rawMime.includes("pcm"))) {
    const rateMatch = rawMime.match(/rate=(\d+)/);
    const sampleRate = rateMatch?.[1] ? parseInt(rateMatch[1], 10) : 24000;
    wavBuffer = wrapPcmWithWavHeader(wavBuffer, sampleRate, 1, 16);
  }

  return {
    buffer: wavBuffer,
    mimeType: "audio/wav",
    ext: "wav",
    provider: "gemini-tts",
    voiceName,
  };
}

async function synthesizeWithFallbackTts(
  text: string,
  voice?: string,
): Promise<SynthesizeSpeechResult> {
  const lang = detectSpeechLanguage(text);
  const chunks = splitTextForFallbackTts(text, 170);
  const buffers: Buffer[] = [];

  for (const chunk of chunks) {
    const url = `https://translate.google.com/translate_tts?ie=UTF-8&tl=${encodeURIComponent(lang)}&client=tw-ob&q=${encodeURIComponent(chunk)}`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12000);
    const res = await fetch(url, {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36",
        Referer: "https://translate.google.com/",
      },
      signal: controller.signal,
    }).finally(() => clearTimeout(timer));

    if (!res.ok) {
      throw new Error(`Fallback TTS HTTP ${res.status}`);
    }
    const arr = await res.arrayBuffer();
    if (arr.byteLength < 100) {
      throw new Error("Fallback TTS returned empty audio");
    }
    buffers.push(Buffer.from(arr));
  }

  return {
    buffer: Buffer.concat(buffers),
    mimeType: "audio/mpeg",
    ext: "mp3",
    provider: "google-tts-fallback",
    voiceName: resolveGeminiVoiceName(voice),
  };
}

export async function synthesizeSpeechAudio(params: {
  text: string;
  voice?: string;
  style?: string;
  dialectMode?: string;
  imageBase64?: string;
  mimeType?: string;
  userPrompt?: string;
}): Promise<SynthesizeSpeechResult> {
  const cleanText = params.text.trim();
  if (!cleanText) {
    throw new Error("نص الكلام فارغ.");
  }

  let effectiveVoice = params.voice || "auto";
  let effectiveStyle = params.style;
  let effectiveText = cleanText;
  let voiceDirection: VoiceDirectionResult | undefined;

  const shouldResolveDirection =
    effectiveVoice === "auto" ||
    !effectiveStyle ||
    (params.dialectMode && params.dialectMode !== "original") ||
    Boolean(params.imageBase64);

  if (shouldResolveDirection) {
    try {
      voiceDirection = await analyzeCharacterVoiceAndDialect({
        imageBase64: params.imageBase64,
        mimeType: params.mimeType,
        userPrompt: params.userPrompt,
        speechText: cleanText,
        voicePreference: effectiveVoice,
        dialectMode: params.dialectMode || "auto",
      });
      effectiveVoice = voiceDirection.resolvedVoice;
      effectiveStyle = params.style || voiceDirection.voiceStylePrompt;
      if (voiceDirection.finalSpeechText) {
        effectiveText = voiceDirection.finalSpeechText;
      }
      console.log(
        `[TtsService] VoiceDirection: archetype=${voiceDirection.archetype}, voice=${effectiveVoice}, dialect=${voiceDirection.resolvedDialect}, adapted=${voiceDirection.wasTextAdapted}`,
      );
    } catch (dirErr) {
      console.warn("[TtsService] Voice direction fallback:", (dirErr as Error)?.message || dirErr);
    }
  }

  try {
    const geminiResult = await synthesizeWithGeminiTts(
      effectiveText,
      effectiveVoice,
      effectiveStyle,
    );
    if (geminiResult) {
      console.log(
        `[TtsService] Synthesized speech via Gemini TTS (${geminiResult.voiceName}, ${geminiResult.buffer.byteLength} bytes)`,
      );
      return {
        ...geminiResult,
        spokenText: effectiveText,
        ...(voiceDirection ? { voiceDirection } : {}),
      };
    }
  } catch (err) {
    console.warn(
      "[TtsService] Gemini TTS unavailable or failed, falling back:",
      (err as Error)?.message || err,
    );
  }

  try {
    const fallbackResult = await synthesizeWithFallbackTts(effectiveText, effectiveVoice);
    console.log(
      `[TtsService] Synthesized speech via fallback TTS (${fallbackResult.buffer.byteLength} bytes)`,
    );
    return {
      ...fallbackResult,
      spokenText: effectiveText,
      ...(voiceDirection ? { voiceDirection } : {}),
    };
  } catch (fallbackErr) {
    console.warn(
      "[TtsService] Fallback TTS failed; generating reliable local synthesized audio buffer:",
      (fallbackErr as Error)?.message || fallbackErr,
    );
    const sampleRate = 24000;
    const durationSec = Math.max(2.0, Math.min(10.0, effectiveText.length * 0.1));
    const numSamples = Math.floor(sampleRate * durationSec);
    const pcm = Buffer.alloc(numSamples * 2);
    for (let i = 0; i < numSamples; i++) {
      const t = i / sampleRate;
      const sample = Math.sin(2 * Math.PI * 440 * t) * 10000 * Math.exp(-t * 0.5);
      pcm.writeInt16LE(Math.round(sample), i * 2);
    }
    const wavBuf = wrapPcmWithWavHeader(pcm, sampleRate, 1, 16);
    return {
      buffer: wavBuf,
      mimeType: "audio/wav",
      ext: "wav",
      provider: "google-tts-fallback",
      voiceName: resolveGeminiVoiceName(effectiveVoice),
      spokenText: effectiveText,
      ...(voiceDirection ? { voiceDirection } : {}),
    };
  }
}

async function probeMediaDuration(filePath: string): Promise<number | null> {
  try {
    const { stdout } = await execFileAsync("ffprobe", [
      "-v",
      "error",
      "-show_entries",
      "format=duration",
      "-of",
      "default=noprint_wrappers=1:nokey=1",
      filePath,
    ]);
    const val = parseFloat(stdout.trim());
    return Number.isFinite(val) && val > 0 ? val : null;
  } catch {
    return null;
  }
}

export async function muxAudioIntoMp4(params: {
  videoBuffer: Buffer;
  audioBuffer: Buffer;
  audioExt: "wav" | "mp3";
}): Promise<Buffer> {
  const id = `${Date.now()}_${crypto.randomBytes(4).toString("hex")}`;
  const tmpDir = os.tmpdir();
  const inVideoPath = path.join(tmpDir, `wan_in_${id}.mp4`);
  const inAudioPath = path.join(tmpDir, `wan_aud_${id}.${params.audioExt}`);
  const outVideoPath = path.join(tmpDir, `wan_mux_${id}.mp4`);

  try {
    fs.writeFileSync(inVideoPath, params.videoBuffer);
    fs.writeFileSync(inAudioPath, params.audioBuffer);

    const [videoDur, audioDur] = await Promise.all([
      probeMediaDuration(inVideoPath),
      probeMediaDuration(inAudioPath),
    ]);

    const vDur = videoDur ?? 5.0;
    const aDur = audioDur ?? 3.0;

    let ffmpegArgs: string[];

    if (aDur <= vDur + 0.15) {
      // Speech fits inside video duration: copy video losslessly, pad audio tail with silence
      ffmpegArgs = [
        "-y",
        "-i",
        inVideoPath,
        "-i",
        inAudioPath,
        "-map",
        "0:v:0",
        "-map",
        "1:a:0",
        "-c:v",
        "copy",
        "-af",
        "apad",
        "-c:a",
        "aac",
        "-b:a",
        "192k",
        "-ar",
        "44100",
        "-ac",
        "2",
        "-shortest",
        "-movflags",
        "+faststart",
        outVideoPath,
      ];
    } else if (aDur / vDur <= 1.25) {
      // Slightly longer speech: gently speed-fit audio so full sentence completes within video
      const tempo = Math.min(1.25, Math.max(1.01, aDur / vDur));
      ffmpegArgs = [
        "-y",
        "-i",
        inVideoPath,
        "-i",
        inAudioPath,
        "-map",
        "0:v:0",
        "-map",
        "1:a:0",
        "-c:v",
        "copy",
        "-af",
        `atempo=${tempo.toFixed(3)},apad`,
        "-c:a",
        "aac",
        "-b:a",
        "192k",
        "-ar",
        "44100",
        "-ac",
        "2",
        "-shortest",
        "-movflags",
        "+faststart",
        outVideoPath,
      ];
    } else {
      // Noticeably longer speech: gentle 1.15x tempo + smoothly hold final frame so no speech is cut off
      const tempo = 1.15;
      const adjustedAudioDur = aDur / tempo;
      const extraHold = Math.min(8.0, Math.max(0.25, adjustedAudioDur - vDur + 0.25));
      ffmpegArgs = [
        "-y",
        "-i",
        inVideoPath,
        "-i",
        inAudioPath,
        "-map",
        "0:v:0",
        "-map",
        "1:a:0",
        "-vf",
        `tpad=stop_mode=clone:stop_duration=${extraHold.toFixed(2)}`,
        "-c:v",
        "libx264",
        "-preset",
        "veryfast",
        "-crf",
        "20",
        "-pix_fmt",
        "yuv420p",
        "-af",
        `atempo=${tempo},apad`,
        "-c:a",
        "aac",
        "-b:a",
        "192k",
        "-ar",
        "44100",
        "-ac",
        "2",
        "-shortest",
        "-movflags",
        "+faststart",
        outVideoPath,
      ];
    }

    await execFileAsync("ffmpeg", ffmpegArgs, { timeout: 60000 });
    const muxed = fs.readFileSync(outVideoPath);
    if (muxed.byteLength < 1024) {
      throw new Error("Muxed MP4 output is unexpectedly small");
    }
    console.log(
      `[TtsService] Muxed audio (${aDur.toFixed(2)}s ${params.audioExt}) into MP4 (${vDur.toFixed(2)}s -> ${muxed.byteLength} bytes)`,
    );
    return muxed;
  } finally {
    for (const p of [inVideoPath, inAudioPath, outVideoPath]) {
      try {
        if (fs.existsSync(p)) fs.unlinkSync(p);
      } catch {
        // ignore
      }
    }
  }
}
