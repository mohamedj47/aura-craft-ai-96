import { execFile } from "child_process";
import crypto from "crypto";
import fs from "fs";
import os from "os";
import path from "path";
import { promisify } from "util";
import { decodeVideoBase64, probeVideoFile } from "./episode-stitcher";

const execFileAsync = promisify(execFile);

export type ExportAspectRatio = "original" | "9:16" | "16:9" | "1:1";
export type MusicMood = "none" | "epic" | "calm" | "mystery" | "uploaded";
export type PlaybackSpeed = 0.75 | 1 | 1.25;

export interface SubtitleCue {
  startSec: number;
  endSec: number;
  text: string;
}

export interface PostProduceParams {
  videoBase64: string;
  exportRatio?: ExportAspectRatio;
  speed?: PlaybackSpeed;
  musicMood?: MusicMood;
  customMusicBase64?: string;
  musicVolume?: number;
  subtitles?: SubtitleCue[];
  titleOverlay?: string;
  watermarkText?: string;
}

export interface PostProduceResult {
  buffer: Buffer;
  duration: number;
  width: number;
  height: number;
  hasAudio: boolean;
}

function formatAssTime(seconds: number): string {
  const safe = Math.max(0, seconds);
  const h = Math.floor(safe / 3600);
  const m = Math.floor((safe % 3600) / 60);
  const s = Math.floor(safe % 60);
  const cs = Math.min(99, Math.floor((safe - Math.floor(safe)) * 100));
  return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}.${String(cs).padStart(2, "0")}`;
}

function escapeAssText(text: string): string {
  return text
    .replace(/\\/g, "\\\\")
    .replace(/\{/g, "\\{")
    .replace(/\}/g, "\\}")
    .replace(/\r?\n/g, "\\N");
}

function buildAssContent(params: {
  width: number;
  height: number;
  duration: number;
  subtitles: SubtitleCue[];
  titleOverlay?: string;
  watermarkText?: string;
}): string {
  const subFontSize = Math.max(26, Math.round(params.height * 0.048));
  const titleFontSize = Math.max(32, Math.round(params.height * 0.062));
  const wmFontSize = Math.max(18, Math.round(params.height * 0.026));
  const marginBottom = Math.max(36, Math.round(params.height * 0.075));

  const lines: string[] = [
    "[Script Info]",
    "ScriptType: v4.00+",
    `PlayResX: ${params.width}`,
    `PlayResY: ${params.height}`,
    "WrapStyle: 0",
    "ScaledBorderAndShadow: yes",
    "",
    "[V4+ Styles]",
    "Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding",
    `Style: SubStyle,Noto Naskh Arabic,${subFontSize},&H00FFFFFF,&H000000FF,&H00121218,&HA0000000,-1,0,0,0,100,100,0,0,3,2,1,2,42,42,${marginBottom},1`,
    `Style: TitleStyle,Noto Naskh Arabic,${titleFontSize},&H00F8FAFC,&H000000FF,&H000F172A,&HB8000000,-1,0,0,0,100,100,0,0,1,3,2,5,40,40,40,1`,
    `Style: BrandStyle,Noto Naskh Arabic,${wmFontSize},&H55FFFFFF,&H000000FF,&H60000000,&H00000000,-1,0,0,0,100,100,0,0,1,1,0,9,24,24,20,1`,
    "",
    "[Events]",
    "Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text",
  ];

  if (params.titleOverlay?.trim()) {
    const titleEnd = Math.min(params.duration, 2.8);
    lines.push(
      `Dialogue: 1,0:00:00.00,${formatAssTime(titleEnd)},TitleStyle,,0,0,0,,{\\fad(250,450)}${escapeAssText(params.titleOverlay.trim())}`,
    );
  }

  if (params.watermarkText?.trim()) {
    lines.push(
      `Dialogue: 2,0:00:00.00,${formatAssTime(params.duration)},BrandStyle,,0,0,0,,${escapeAssText(params.watermarkText.trim())}`,
    );
  }

  for (const cue of params.subtitles) {
    const clean = (cue.text || "").trim();
    if (!clean) continue;
    const start = Math.max(0, Number(cue.startSec) || 0);
    const end = Math.max(
      start + 0.4,
      Math.min(params.duration, Number(cue.endSec) || params.duration),
    );
    lines.push(
      `Dialogue: 0,${formatAssTime(start)},${formatAssTime(end)},SubStyle,,0,0,0,,${escapeAssText(clean)}`,
    );
  }

  return lines.join("\n");
}

function getMoodAudioExpr(mood: Exclude<MusicMood, "none" | "uploaded">): string {
  switch (mood) {
    case "epic":
      // Warm cinematic low-brass / fifths drone + rhythmic pulse
      return "aevalsrc=0.18*sin(2*PI*110*t)+0.14*sin(2*PI*165*t)+0.10*sin(2*PI*220*t)+0.06*(0.5+0.5*sin(2*PI*2*t))*sin(2*PI*55*t):s=44100:c=stereo";
    case "mystery":
      // Atmospheric dark minor texture with slow shimmer
      return "aevalsrc=0.14*sin(2*PI*98*t)+0.11*sin(2*PI*116.54*t)+0.08*sin(2*PI*293.66*t)*sin(2*PI*0.35*t):s=44100:c=stereo";
    case "calm":
    default:
      // Gentle warm ambient pad
      return "aevalsrc=0.13*sin(2*PI*130.81*t)+0.11*sin(2*PI*196*t)+0.09*sin(2*PI*261.63*t)*(0.7+0.3*sin(2*PI*0.25*t)):s=44100:c=stereo";
  }
}

function resolveTargetDimensions(
  sourceW: number,
  sourceH: number,
  ratio: ExportAspectRatio,
): { width: number; height: number; changed: boolean } {
  const even = (n: number) => {
    const v = Math.max(256, Math.min(1920, Math.round(n)));
    return v % 2 === 0 ? v : v - 1;
  };
  if (ratio === "9:16") return { width: 720, height: 1280, changed: true };
  if (ratio === "16:9") return { width: 1280, height: 720, changed: true };
  if (ratio === "1:1") return { width: 720, height: 720, changed: true };
  return { width: even(sourceW || 720), height: even(sourceH || 720), changed: false };
}

export async function postProduceVideo(params: PostProduceParams): Promise<PostProduceResult> {
  if (!params.videoBase64?.trim()) {
    throw new Error("ملف الفيديو مطلوب لإجراء المونتاج والتصدير.");
  }

  const rawBuf = decodeVideoBase64(params.videoBase64);
  if (rawBuf.byteLength < 1024) {
    throw new Error("ملف الفيديو المرسل تالف أو غير مكتمل.");
  }

  const id = `${Date.now()}_${crypto.randomBytes(4).toString("hex")}`;
  const tmpDir = os.tmpdir();
  const inMp4 = path.join(tmpDir, `pp_in_${id}.mp4`);
  const inMusic = path.join(tmpDir, `pp_mus_${id}.audio`);
  const assPath = path.join(tmpDir, `pp_sub_${id}.ass`);
  const outMp4 = path.join(tmpDir, `pp_out_${id}.mp4`);
  const tempFiles = [inMp4, inMusic, assPath, outMp4];

  try {
    fs.writeFileSync(inMp4, rawBuf);
    const probe = await probeVideoFile(inMp4);
    if (!probe.hasVideo || probe.duration <= 0.1) {
      throw new Error("ملف الفيديو لا يحتوي على مسار صورة صالح.");
    }

    const speed: PlaybackSpeed = params.speed === 0.75 || params.speed === 1.25 ? params.speed : 1;
    const outputDuration = probe.duration / speed;
    const ratio: ExportAspectRatio = params.exportRatio || "original";
    const target = resolveTargetDimensions(probe.width, probe.height, ratio);
    const musicMood: MusicMood = params.musicMood || "none";
    const musicVol = Math.max(0.05, Math.min(0.85, Number(params.musicVolume ?? 0.25)));

    const subtitles = (params.subtitles || []).filter((s) => s.text?.trim());
    const hasAssOverlay =
      subtitles.length > 0 ||
      Boolean(params.titleOverlay?.trim()) ||
      Boolean(params.watermarkText?.trim());

    if (hasAssOverlay) {
      const assText = buildAssContent({
        width: target.width,
        height: target.height,
        duration: outputDuration,
        subtitles,
        ...(params.titleOverlay !== undefined ? { titleOverlay: params.titleOverlay } : {}),
        ...(params.watermarkText !== undefined ? { watermarkText: params.watermarkText } : {}),
      });
      fs.writeFileSync(assPath, assText, "utf8");
    }

    const ffmpegArgs: string[] = ["-y", "-i", inMp4];
    let hasMusicInput = false;

    if (musicMood === "uploaded" && params.customMusicBase64?.trim()) {
      const musBuf = decodeVideoBase64(params.customMusicBase64);
      if (musBuf.byteLength > 256) {
        fs.writeFileSync(inMusic, musBuf);
        ffmpegArgs.push("-stream_loop", "-1", "-i", inMusic);
        hasMusicInput = true;
      }
    } else if (musicMood === "epic" || musicMood === "calm" || musicMood === "mystery") {
      ffmpegArgs.push("-f", "lavfi", "-i", getMoodAudioExpr(musicMood));
      hasMusicInput = true;
    }

    const filterParts: string[] = [];

    // Video chain: optional speed ramp + blurred aspect reframing + burned ASS subtitles/title/watermark
    let vLabel = "0:v";
    if (speed !== 1) {
      const ptsFactor = (1 / speed).toFixed(4);
      filterParts.push(`[${vLabel}]setpts=${ptsFactor}*PTS[vspeed]`);
      vLabel = "vspeed";
    }

    if (target.changed) {
      filterParts.push(
        `[${vLabel}]split[vbg][vfg];` +
          `[vbg]scale=${target.width}:${target.height}:force_original_aspect_ratio=increase,crop=${target.width}:${target.height},boxblur=20:3[vbgb];` +
          `[vfg]scale=${target.width}:${target.height}:force_original_aspect_ratio=decrease[vfgs];` +
          `[vbgb][vfgs]overlay=(W-w)/2:(H-h)/2,setsar=1,fps=25,format=yuv420p[vaspect]`,
      );
      vLabel = "vaspect";
    } else {
      filterParts.push(
        `[${vLabel}]scale=${target.width}:${target.height},setsar=1,fps=25,format=yuv420p[vnorm]`,
      );
      vLabel = "vnorm";
    }

    if (hasAssOverlay) {
      const escapedAss = assPath.replace(/\\/g, "/").replace(/:/g, "\\:").replace(/'/g, "\\'");
      filterParts.push(`[${vLabel}]ass='${escapedAss}'[vout]`);
      vLabel = "vout";
    }

    // Audio chain: original voice (speed adjusted) + optional music + auto sidechain ducking
    const durStr = outputDuration.toFixed(3);
    let aLabel = "";

    if (probe.hasAudio) {
      const atempoPart = speed !== 1 ? `,atempo=${speed}` : "";
      filterParts.push(
        `[0:a]aresample=44100:async=1,aformat=sample_fmts=fltp:channel_layouts=stereo${atempoPart},asetpts=PTS-STARTPTS,atrim=0:${durStr}[avoice]`,
      );
      aLabel = "avoice";
    }

    if (hasMusicInput) {
      const fadeOutStart = Math.max(0, outputDuration - 0.8).toFixed(3);
      filterParts.push(
        `[1:a]aresample=44100,aformat=sample_fmts=fltp:channel_layouts=stereo,` +
          `atrim=0:${durStr},asetpts=PTS-STARTPTS,afade=t=in:st=0:d=0.45,afade=t=out:st=${fadeOutStart}:d=0.75,volume=${musicVol.toFixed(2)}[amusic]`,
      );

      if (aLabel) {
        // Real sidechain ducking: voice pushes music down smoothly during speech
        filterParts.push(
          `[avoice]asplit=2[vsc][vmix];` +
            `[amusic][vsc]sidechaincompress=threshold=0.025:ratio=6:attack=60:release=420[aducked];` +
            `[vmix][aducked]amix=inputs=2:duration=first:dropout_transition=2:normalize=0[aout]`,
        );
      } else {
        filterParts.push(`[amusic]acopy[aout]`);
      }
      aLabel = "aout";
    } else if (!aLabel) {
      filterParts.push(`anullsrc=r=44100:cl=stereo,atrim=0:${durStr}[aout]`);
      aLabel = "aout";
    }

    ffmpegArgs.push(
      "-filter_complex",
      filterParts.join(";"),
      "-map",
      `[${vLabel}]`,
      "-map",
      `[${aLabel}]`,
      "-c:v",
      "libx264",
      "-preset",
      "veryfast",
      "-crf",
      "19",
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
      outMp4,
    );

    await execFileAsync("ffmpeg", ffmpegArgs, { maxBuffer: 64 * 1024 * 1024 });

    const outInfo = await probeVideoFile(outMp4);
    const buffer = fs.readFileSync(outMp4);
    if (!outInfo.hasVideo || buffer.byteLength < 1024) {
      throw new Error("فشل إخراج الفيديو النهائي بعد المونتاج.");
    }

    console.log(
      `[PostProduction] Processed video (ratio=${ratio}, speed=${speed}, music=${musicMood}, subtitles=${subtitles.length}) -> ${outInfo.duration.toFixed(2)}s (${buffer.byteLength} bytes)`,
    );

    return {
      buffer,
      duration: outInfo.duration,
      width: outInfo.width,
      height: outInfo.height,
      hasAudio: outInfo.hasAudio,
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
