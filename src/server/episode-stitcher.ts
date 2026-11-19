import { execFile } from "child_process";
import crypto from "crypto";
import fs from "fs";
import os from "os";
import path from "path";
import { promisify } from "util";

const execFileAsync = promisify(execFile);

export interface VideoProbeInfo {
  width: number;
  height: number;
  duration: number;
  hasVideo: boolean;
  hasAudio: boolean;
}

export interface StitchEpisodeResult {
  buffer: Buffer;
  duration: number;
  clipCount: number;
  width: number;
  height: number;
}

export function decodeVideoBase64(raw: string): Buffer {
  const cleaned = raw.trim();
  const commaIdx = cleaned.indexOf(",");
  const base64Part =
    cleaned.startsWith("data:") && commaIdx !== -1 ? cleaned.slice(commaIdx + 1) : cleaned;
  return Buffer.from(base64Part, "base64");
}

export async function probeVideoFile(filePath: string): Promise<VideoProbeInfo> {
  const { stdout } = await execFileAsync("ffprobe", [
    "-v",
    "error",
    "-show_entries",
    "stream=codec_type,width,height,duration",
    "-show_entries",
    "format=duration",
    "-of",
    "json",
    filePath,
  ]);

  const parsed = JSON.parse(stdout) as {
    streams?: Array<{
      codec_type?: string;
      width?: number;
      height?: number;
      duration?: string;
    }>;
    format?: { duration?: string };
  };

  const streams = parsed.streams || [];
  const videoStream = streams.find((s) => s.codec_type === "video");
  const audioStream = streams.find((s) => s.codec_type === "audio");

  const rawDur =
    parseFloat(parsed.format?.duration || "") || parseFloat(videoStream?.duration || "") || 0;

  return {
    width: Number(videoStream?.width) || 720,
    height: Number(videoStream?.height) || 720,
    duration: Number.isFinite(rawDur) && rawDur > 0 ? rawDur : 0,
    hasVideo: Boolean(videoStream),
    hasAudio: Boolean(audioStream),
  };
}

function makeEvenDimension(val: number, fallback: number): number {
  const clamped = Math.max(128, Math.min(1920, Math.round(val || fallback)));
  return clamped % 2 === 0 ? clamped : clamped - 1;
}

export async function stitchEpisodeClips(params: {
  clips: Array<{ videoBase64: string; label?: string }>;
  transition?: "cut" | "fade";
}): Promise<StitchEpisodeResult> {
  if (!Array.isArray(params.clips) || params.clips.length < 2) {
    throw new Error("يجب اختيار مقطعي فيديو على الأقل لربط الحلقة.");
  }
  if (params.clips.length > 12) {
    throw new Error("الحد الأقصى للدمج في المرة الواحدة هو 12 مقطع فيديو.");
  }

  const id = `${Date.now()}_${crypto.randomBytes(4).toString("hex")}`;
  const tmpDir = os.tmpdir();
  const tempFiles: string[] = [];

  try {
    const clipPaths: string[] = [];
    const probes: VideoProbeInfo[] = [];

    for (let i = 0; i < params.clips.length; i++) {
      const clip = params.clips[i];
      if (!clip?.videoBase64) {
        throw new Error(`بيانات المقطع رقم ${i + 1} فارغة أو غير صالحة.`);
      }
      const buf = decodeVideoBase64(clip.videoBase64);
      if (buf.byteLength < 1024) {
        throw new Error(`ملف المقطع رقم ${i + 1} تالف أو أصغر من اللازم.`);
      }
      const clipPath = path.join(tmpDir, `ep_in_${id}_${i}.mp4`);
      fs.writeFileSync(clipPath, buf);
      tempFiles.push(clipPath);

      const info = await probeVideoFile(clipPath);
      if (!info.hasVideo || info.duration <= 0.1) {
        throw new Error(`المقطع رقم ${i + 1} لا يحتوي على مسار فيديو صالح.`);
      }
      clipPaths.push(clipPath);
      probes.push(info);
    }

    const firstProbe = probes[0]!;
    const targetWidth = makeEvenDimension(firstProbe.width, 720);
    const targetHeight = makeEvenDimension(firstProbe.height, 720);
    const useFade =
      params.transition === "fade" && probes.every((p) => p.duration >= 1.1) && probes.length >= 2;
    const fadeDur = 0.35;

    const outPath = path.join(tmpDir, `ep_out_${id}.mp4`);
    tempFiles.push(outPath);

    const ffmpegArgs: string[] = ["-y"];
    for (const p of clipPaths) {
      ffmpegArgs.push("-i", p);
    }

    const filterParts: string[] = [];
    for (let i = 0; i < clipPaths.length; i++) {
      const probeItem = probes[i]!;
      const dur = probeItem.duration.toFixed(3);
      filterParts.push(
        `[${i}:v]scale=${targetWidth}:${targetHeight}:force_original_aspect_ratio=decrease,` +
          `pad=${targetWidth}:${targetHeight}:(ow-iw)/2:(oh-ih)/2,setsar=1,fps=25,format=yuv420p,setpts=PTS-STARTPTS[v${i}]`,
      );
      if (probeItem.hasAudio) {
        filterParts.push(
          `[${i}:a]aresample=44100:async=1,aformat=sample_fmts=fltp:channel_layouts=stereo,` +
            `asetpts=PTS-STARTPTS,atrim=0:${dur}[a${i}]`,
        );
      } else {
        filterParts.push(`anullsrc=r=44100:cl=stereo,atrim=0:${dur},asetpts=PTS-STARTPTS[a${i}]`);
      }
    }

    if (useFade) {
      let currentV = "v0";
      let currentA = "a0";
      let cumulativeOffset = firstProbe.duration - fadeDur;

      for (let i = 1; i < clipPaths.length; i++) {
        const probeItem = probes[i]!;
        const nextV = i === clipPaths.length - 1 ? "outv" : `xv${i}`;
        const nextA = i === clipPaths.length - 1 ? "outa" : `xa${i}`;
        const offsetStr = Math.max(0.1, cumulativeOffset).toFixed(3);
        filterParts.push(
          `[${currentV}][v${i}]xfade=transition=fade:duration=${fadeDur}:offset=${offsetStr}[${nextV}]`,
        );
        filterParts.push(`[${currentA}][a${i}]acrossfade=d=${fadeDur}[${nextA}]`);
        currentV = nextV;
        currentA = nextA;
        cumulativeOffset += probeItem.duration - fadeDur;
      }
    } else {
      const concatInputs = clipPaths.map((_, i) => `[v${i}][a${i}]`).join("");
      filterParts.push(`${concatInputs}concat=n=${clipPaths.length}:v=1:a=1[outv][outa]`);
    }

    ffmpegArgs.push(
      "-filter_complex",
      filterParts.join(";"),
      "-map",
      "[outv]",
      "-map",
      "[outa]",
      "-c:v",
      "libx264",
      "-preset",
      "veryfast",
      "-crf",
      "20",
      "-pix_fmt",
      "yuv420p",
      "-c:a",
      "aac",
      "-b:a",
      "192k",
      "-ar",
      "44100",
      "-ac",
      "2",
      "-movflags",
      "+faststart",
      outPath,
    );

    await execFileAsync("ffmpeg", ffmpegArgs, { maxBuffer: 64 * 1024 * 1024 });

    const outInfo = await probeVideoFile(outPath);
    const buffer = fs.readFileSync(outPath);
    if (!outInfo.hasVideo || buffer.byteLength < 1024) {
      throw new Error("تعذر إنتاج ملف الحلقة المدمجة.");
    }

    console.log(
      `[EpisodeStitcher] Stitched ${clipPaths.length} clips (${useFade ? "fade" : "cut"}) -> ${outInfo.duration.toFixed(2)}s (${buffer.byteLength} bytes)`,
    );

    return {
      buffer,
      duration: outInfo.duration,
      clipCount: clipPaths.length,
      width: outInfo.width,
      height: outInfo.height,
    };
  } finally {
    for (const p of tempFiles) {
      try {
        if (fs.existsSync(p)) fs.unlinkSync(p);
      } catch {
        // ignore
      }
    }
  }
}
