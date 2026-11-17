export interface ExtractedFrameResult {
  dataUrl: string;
  width: number;
  height: number;
  timestamp: number;
}

export async function extractLastFrameFromVideo(
  source: Blob | string,
): Promise<ExtractedFrameResult> {
  if (typeof document === "undefined") {
    throw new Error("Last-frame extraction requires a browser environment.");
  }

  let objectUrl: string | null = null;
  const videoSrc =
    source instanceof Blob
      ? (objectUrl = URL.createObjectURL(source))
      : String(source || "").trim();

  if (!videoSrc) {
    throw new Error("لا يوجد مصدر فيديو لاستخراج آخر فريم منه.");
  }

  const video = document.createElement("video");
  video.muted = true;
  video.playsInline = true;
  video.preload = "auto";
  if (!videoSrc.startsWith("blob:") && !videoSrc.startsWith("data:")) {
    video.crossOrigin = "anonymous";
  }

  try {
    await new Promise<void>((resolve, reject) => {
      const timer = window.setTimeout(
        () => reject(new Error("انتهت مهلة تحميل الفيديو لاستخراج الفريم.")),
        15000,
      );
      const cleanup = () => {
        window.clearTimeout(timer);
        video.onloadeddata = null;
        video.onerror = null;
      };
      video.onloadeddata = () => {
        cleanup();
        resolve();
      };
      video.onerror = () => {
        cleanup();
        reject(new Error("تعذر فك تشفير الفيديو لاستخراج آخر فريم."));
      };
      video.src = videoSrc;
      video.load();
    });

    const duration = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 0;
    const targetTime = Math.max(0, duration > 0.08 ? duration - 0.05 : duration * 0.95);

    if (targetTime > 0) {
      await new Promise<void>((resolve, reject) => {
        const timer = window.setTimeout(
          () => reject(new Error("انتهت مهلة الانتقال إلى آخر فريم.")),
          10000,
        );
        const cleanup = () => {
          window.clearTimeout(timer);
          video.onseeked = null;
        };
        video.onseeked = () => {
          cleanup();
          resolve();
        };
        video.currentTime = targetTime;
      });
    }

    const width = video.videoWidth || 720;
    const height = video.videoHeight || 720;
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("تعذر تهيئة Canvas لاستخراج الفريم.");
    }
    ctx.drawImage(video, 0, 0, width, height);
    const dataUrl = canvas.toDataURL("image/png");

    return {
      dataUrl,
      width,
      height,
      timestamp: targetTime,
    };
  } finally {
    video.removeAttribute("src");
    video.load();
    if (objectUrl) {
      URL.revokeObjectURL(objectUrl);
    }
  }
}

export async function videoSourceToBase64(params: {
  blob?: Blob;
  localDataUrl?: string;
  videoUrl?: string;
}): Promise<string> {
  let blob = params.blob;
  if (!blob && params.localDataUrl?.startsWith("data:")) {
    const commaIdx = params.localDataUrl.indexOf(",");
    if (commaIdx !== -1) {
      return params.localDataUrl.slice(commaIdx + 1);
    }
  }
  if (!blob && params.videoUrl) {
    const res = await fetch(params.videoUrl);
    if (!res.ok) {
      throw new Error("تعذر قراءة ملف الفيديو المحدد.");
    }
    blob = await res.blob();
  }
  if (!blob) {
    throw new Error("ملف الفيديو غير متوفر للدمج.");
  }

  return await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const res = String(reader.result || "");
      const idx = res.indexOf(",");
      resolve(idx !== -1 ? res.slice(idx + 1) : res);
    };
    reader.onerror = () => reject(new Error("تعذر تحويل الفيديو إلى بيانات للدمج."));
    reader.readAsDataURL(blob);
  });
}

export async function stitchEpisodeClipsRequest(params: {
  clips: Array<{
    blob?: Blob;
    localDataUrl?: string;
    videoUrl?: string;
    label?: string;
  }>;
  transition: "cut" | "fade";
}): Promise<{ blob: Blob; url: string; duration: number; clipCount: number }> {
  const encodedClips = await Promise.all(
    params.clips.map(async (c, idx) => ({
      videoBase64: await videoSourceToBase64(c),
      label: c.label || `Scene ${idx + 1}`,
    })),
  );

  const response = await fetch("/api/episode/stitch", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      clips: encodedClips,
      transition: params.transition,
    }),
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => "");
    try {
      const parsed = JSON.parse(errText) as { error?: string };
      throw new Error(parsed.error || `فشل دمج الحلقة (${response.status})`);
    } catch {
      throw new Error(errText || `فشل دمج الحلقة (${response.status})`);
    }
  }

  const durationHeader = parseFloat(response.headers.get("x-episode-duration") || "0");
  const countHeader = parseInt(response.headers.get("x-episode-clips") || "0", 10);
  const blob = await response.blob();
  const url = URL.createObjectURL(blob);

  return {
    blob,
    url,
    duration: Number.isFinite(durationHeader) ? durationHeader : 0,
    clipCount: countHeader || params.clips.length,
  };
}
