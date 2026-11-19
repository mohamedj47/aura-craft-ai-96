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

export interface DirectedSceneItem {
  sceneNumber: number;
  titleAr: string;
  motionPromptEn: string;
  cameraMotion: string;
  speechText: string;
  voiceRole: string;
  emotionCue: string;
  durationSeconds: 5 | 10;
}

export interface EpisodePlanData {
  ok: boolean;
  title?: string;
  logline?: string;
  visualStyleSummary?: string;
  scenes?: DirectedSceneItem[];
  error?: string;
}

export async function runEpisodeDirectorRequest(params: {
  idea: string;
  sceneCount: number;
  characterName?: string;
  dialect: "fusha" | "egyptian" | "gulf" | "levantine" | "english";
  tone: "dramatic" | "epic" | "calm" | "interview";
  durationPerScene: 5 | 10;
}): Promise<EpisodePlanData> {
  const response = await fetch("/api/episode/director", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(params),
  });
  const data = (await response.json()) as EpisodePlanData;
  if (!response.ok || !data.ok) {
    throw new Error(data.error || `تعذر تشغيل المخرج الذكي (${response.status})`);
  }
  return data;
}

export async function postProduceVideoRequest(params: {
  source: {
    blob?: Blob;
    localDataUrl?: string;
    videoUrl?: string;
  };
  exportRatio: "original" | "9:16" | "16:9" | "1:1";
  speed: 0.75 | 1 | 1.25;
  musicMood: "none" | "epic" | "calm" | "mystery" | "uploaded";
  customMusicBase64?: string;
  musicVolume: number;
  subtitles: Array<{ startSec: number; endSec: number; text: string }>;
  titleOverlay?: string;
  watermarkText?: string;
}): Promise<{ blob: Blob; url: string; duration: number; width: number; height: number }> {
  const videoBase64 = await videoSourceToBase64(params.source);
  const response = await fetch("/api/episode/post-produce", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      videoBase64,
      exportRatio: params.exportRatio,
      speed: params.speed,
      musicMood: params.musicMood,
      customMusicBase64: params.customMusicBase64,
      musicVolume: params.musicVolume,
      subtitles: params.subtitles,
      titleOverlay: params.titleOverlay,
      watermarkText: params.watermarkText,
    }),
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => "");
    try {
      const parsed = JSON.parse(errText) as { error?: string };
      throw new Error(parsed.error || `تعذر إخراج الفيديو (${response.status})`);
    } catch {
      throw new Error(errText || `تعذر إخراج الفيديو (${response.status})`);
    }
  }

  const duration = parseFloat(response.headers.get("x-produced-duration") || "0");
  const width = parseInt(response.headers.get("x-produced-width") || "0", 10);
  const height = parseInt(response.headers.get("x-produced-height") || "0", 10);
  const blob = await response.blob();
  const url = URL.createObjectURL(blob);

  return {
    blob,
    url,
    duration: Number.isFinite(duration) ? duration : 0,
    width: Number.isFinite(width) ? width : 0,
    height: Number.isFinite(height) ? height : 0,
  };
}

export interface QuotaAccountItem {
  source: string;
  masked: string;
  accountName: string | null;
  isPro: boolean;
  valid: boolean;
  remainingSeconds: number | null;
  baseSeconds: number | null;
  duplicateOfAccount?: boolean;
  error?: string;
}

export interface QuotaSummaryResult {
  remainingSeconds: number | null;
  usableTokens: number;
  tokenPoolSize: number;
  accountCount: number;
  estimated5sScenes: number | null;
  estimated3sScenes: number | null;
  accounts: QuotaAccountItem[];
}

export async function fetchZeroGpuPoolQuotaSummary(
  tokenOverride?: string,
): Promise<QuotaSummaryResult> {
  let clientToken = (tokenOverride || "").trim();
  if (!clientToken && typeof window !== "undefined") {
    try {
      clientToken = (localStorage.getItem("auracraft_hf_token") || "").trim();
    } catch {
      // ignore
    }
  }

  const normalized = clientToken
    ? clientToken
        .split(/[\s,;]+/)
        .map((s) => s.trim())
        .filter((s) => s.length >= 8)
        .join(",")
    : "";

  const res = await fetch("/api/video/quota", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(normalized ? { "x-hf-token": normalized } : {}),
    },
    body: JSON.stringify({ token: normalized }),
  });

  const data = (await res.json()) as {
    remainingSeconds?: number | null;
    usableTokens?: number;
    tokenPoolSize?: number;
    accountCount?: number;
    accounts?: QuotaAccountItem[];
  };
  const rem = typeof data.remainingSeconds === "number" ? data.remainingSeconds : null;
  // Wan 2.2 1:1 5s ≈ 69s GPU, 3s ≈ 48s GPU
  return {
    remainingSeconds: rem,
    usableTokens: Number(data.usableTokens ?? 0),
    tokenPoolSize: Number(data.tokenPoolSize ?? 0),
    accountCount: Number(data.accountCount ?? 0),
    estimated5sScenes: rem !== null ? Math.floor(rem / 69) : null,
    estimated3sScenes: rem !== null ? Math.floor(rem / 48) : null,
    accounts: Array.isArray(data.accounts) ? data.accounts : [],
  };
}

export interface SavedEpisodeDraft {
  id: string;
  idea: string;
  sceneCount: number;
  dialect: "fusha" | "egyptian" | "gulf" | "levantine" | "english";
  tone: "dramatic" | "epic" | "calm" | "interview";
  durationPerScene: 5 | 10;
  selectedCharId: string;
  plan: EpisodePlanData | null;
  launchedSceneNumbers: number[];
  updatedAt: string;
}

const ACTIVE_EPISODE_DRAFT_KEY = "auracraft_active_episode_draft_v1";
const EPISODE_HISTORY_KEY = "auracraft_episode_history_v1";
const EPISODE_SECTION_KEY = "auracraft_episode_studio_section_v1";
const MAX_SAVED_EPISODES = 20;

export function saveActiveEpisodeDraft(draft: SavedEpisodeDraft | null): void {
  if (typeof window === "undefined") return;
  try {
    if (!draft || (!draft.idea.trim() && !draft.plan)) {
      localStorage.removeItem(ACTIVE_EPISODE_DRAFT_KEY);
      return;
    }
    localStorage.setItem(ACTIVE_EPISODE_DRAFT_KEY, JSON.stringify(draft));
  } catch {
    // ignore storage quota limits
  }
}

export function loadActiveEpisodeDraft(): SavedEpisodeDraft | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(ACTIVE_EPISODE_DRAFT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SavedEpisodeDraft>;
    if (!parsed || typeof parsed !== "object") return null;
    return {
      id: parsed.id || `ep_${Date.now()}`,
      idea: typeof parsed.idea === "string" ? parsed.idea : "",
      sceneCount:
        typeof parsed.sceneCount === "number" ? Math.min(6, Math.max(2, parsed.sceneCount)) : 4,
      dialect: parsed.dialect || "egyptian",
      tone: parsed.tone || "dramatic",
      durationPerScene: parsed.durationPerScene === 10 ? 10 : 5,
      selectedCharId: typeof parsed.selectedCharId === "string" ? parsed.selectedCharId : "",
      plan: parsed.plan && parsed.plan.ok ? parsed.plan : null,
      launchedSceneNumbers: Array.isArray(parsed.launchedSceneNumbers)
        ? parsed.launchedSceneNumbers.filter((n) => typeof n === "number")
        : [],
      updatedAt: parsed.updatedAt || new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

export function getEpisodeHistory(): SavedEpisodeDraft[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(EPISODE_HISTORY_KEY);
    if (!raw) return [];
    const list = JSON.parse(raw);
    if (!Array.isArray(list)) return [];
    return list.filter((item) => item && typeof item === "object" && item.plan?.ok);
  } catch {
    return [];
  }
}

export function saveEpisodeToHistory(draft: SavedEpisodeDraft): SavedEpisodeDraft[] {
  if (typeof window === "undefined" || !draft.plan?.ok) return getEpisodeHistory();
  try {
    const current = getEpisodeHistory();
    const updated: SavedEpisodeDraft = {
      ...draft,
      updatedAt: new Date().toISOString(),
    };
    const next = [updated, ...current.filter((item) => item.id !== draft.id)].slice(
      0,
      MAX_SAVED_EPISODES,
    );
    localStorage.setItem(EPISODE_HISTORY_KEY, JSON.stringify(next));
    return next;
  } catch {
    return getEpisodeHistory();
  }
}

export function deleteEpisodeFromHistory(id: string): SavedEpisodeDraft[] {
  if (typeof window === "undefined") return [];
  try {
    const next = getEpisodeHistory().filter((item) => item.id !== id);
    localStorage.setItem(EPISODE_HISTORY_KEY, JSON.stringify(next));
    const active = loadActiveEpisodeDraft();
    if (active?.id === id) {
      localStorage.removeItem(ACTIVE_EPISODE_DRAFT_KEY);
    }
    return next;
  } catch {
    return [];
  }
}

export function saveEpisodeStudioSection(section: "director" | "postprod" | "characters"): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(EPISODE_SECTION_KEY, section);
  } catch {
    // ignore
  }
}

export function loadEpisodeStudioSection(): "director" | "postprod" | "characters" | null {
  if (typeof window === "undefined") return null;
  try {
    const val = localStorage.getItem(EPISODE_SECTION_KEY);
    if (val === "director" || val === "postprod" || val === "characters") return val;
    return null;
  } catch {
    return null;
  }
}
