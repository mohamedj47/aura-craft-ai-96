import { useState, useMemo } from "react";
import {
  Film,
  Plus,
  ArrowUp,
  ArrowDown,
  Trash2,
  Download,
  Loader2,
  CheckCircle2,
  Camera,
  Sparkles,
} from "lucide-react";
import { autoSaveGeneratedVideo, type SavedVideo } from "@/lib/gallery-store";
import { extractLastFrameFromVideo, stitchEpisodeClipsRequest } from "@/lib/episode-helpers";

interface EpisodeStitcherPanelProps {
  videos: SavedVideo[];
  onRefreshGallery?: () => Promise<void> | void;
}

export default function EpisodeStitcherPanel({
  videos,
  onRefreshGallery,
}: EpisodeStitcherPanelProps) {
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [transition, setTransition] = useState<"cut" | "fade">("cut");
  const [stitching, setStitching] = useState(false);
  const [stitchError, setStitchError] = useState<string | null>(null);
  const [stitchedUrl, setStitchedUrl] = useState<string | null>(null);
  const [stitchedBlob, setStitchedBlob] = useState<Blob | null>(null);
  const [stitchedDuration, setStitchedDuration] = useState<number>(0);
  const [savedEpisode, setSavedEpisode] = useState(false);
  const [savingEpisode, setSavingEpisode] = useState(false);
  const [extractingId, setExtractingId] = useState<string | null>(null);

  const videoById = useMemo(() => {
    const map = new Map<string, SavedVideo>();
    for (const v of videos) {
      map.set(v.id, v);
    }
    return map;
  }, [videos]);

  const orderedClips = useMemo(
    () => selectedIds.map((id) => videoById.get(id)).filter((v): v is SavedVideo => Boolean(v)),
    [selectedIds, videoById],
  );

  const addClip = (id: string) => {
    setStitchError(null);
    setSelectedIds((prev) => {
      if (prev.length >= 12) return prev;
      return [...prev, id];
    });
  };

  const removeClipAt = (index: number) => {
    setSelectedIds((prev) => prev.filter((_, i) => i !== index));
  };

  const moveClip = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= selectedIds.length) return;
    setSelectedIds((prev) => {
      const next = [...prev];
      const item = next[index];
      next[index] = next[target];
      next[target] = item;
      return next;
    });
  };

  const handleDownloadLastFrame = async (vid: SavedVideo) => {
    setExtractingId(vid.id);
    setStitchError(null);
    try {
      const src = vid.video_blob || vid.local_data_url || vid.video_url;
      if (!src) throw new Error("ملف الفيديو غير متاح لاستخراج الفريم.");
      const frame = await extractLastFrameFromVideo(src);
      const a = document.createElement("a");
      a.href = frame.dataUrl;
      a.download = `last-frame-${vid.id.slice(-6)}.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
    } catch (err) {
      setStitchError((err as Error)?.message || "تعذر استخراج آخر فريم.");
    } finally {
      setExtractingId(null);
    }
  };

  const handleStitchEpisode = async () => {
    if (orderedClips.length < 2 || stitching) return;
    setStitching(true);
    setStitchError(null);
    setSavedEpisode(false);
    if (stitchedUrl) {
      URL.revokeObjectURL(stitchedUrl);
      setStitchedUrl(null);
    }
    setStitchedBlob(null);

    try {
      const res = await stitchEpisodeClipsRequest({
        clips: orderedClips.map((clip, i) => ({
          blob: clip.video_blob,
          localDataUrl: clip.local_data_url,
          videoUrl: clip.video_url,
          label: `Scene ${i + 1}`,
        })),
        transition,
      });
      setStitchedUrl(res.url);
      setStitchedBlob(res.blob);
      setStitchedDuration(res.duration);
    } catch (err) {
      setStitchError((err as Error)?.message || "تعذر دمج مقاطع الحلقة.");
    } finally {
      setStitching(false);
    }
  };

  const handleSaveEpisodeToGallery = async () => {
    if (!stitchedBlob || !stitchedUrl || savingEpisode || savedEpisode) return;
    setSavingEpisode(true);
    try {
      const combinedPrompt = orderedClips
        .map((c, idx) => `${idx + 1}. ${c.prompt || "مشهد"}`)
        .join(" | ")
        .slice(0, 260);

      await autoSaveGeneratedVideo({
        video_url: stitchedUrl,
        source_image_url: orderedClips[0]?.source_image_url,
        prompt: `حلقة مدمجة (${orderedClips.length} مشاهد): ${combinedPrompt}`,
        duration: `${Math.max(1, Math.round(stitchedDuration))}s`,
        camera_motion: "Episode Sequence",
        motion_level: orderedClips[0]?.motion_level || "medium",
        style: orderedClips[0]?.style || "cinematic",
        aspect_ratio: orderedClips[0]?.aspect_ratio || "1:1",
        video_blob: stitchedBlob,
      });
      setSavedEpisode(true);
      await onRefreshGallery?.();
    } catch (err) {
      setStitchError((err as Error)?.message || "تعذر حفظ الحلقة في المعرض.");
    } finally {
      setSavingEpisode(false);
    }
  };

  if (videos.length === 0) {
    return (
      <div className="text-center py-20 rounded-2xl border border-dashed border-slate-800 bg-slate-900/30 p-8 space-y-3">
        <Film className="w-8 h-8 text-slate-500 mx-auto" />
        <h3 className="text-base font-bold text-white">لا توجد مقاطع فيديو جاهزة للدمج بعد</h3>
        <p className="text-xs text-slate-400 max-w-md mx-auto leading-relaxed">
          أنشئ مشهدين أو أكثر عبر Wan 2.2، وسيظهران هنا تلقائياً لتتمكن من ترتيبهما ودمجهما في حلقة
          MP4 واحدة.
        </p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left: Available Gallery Clips */}
      <div className="lg:col-span-7 space-y-4">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div>
            <h2 className="text-sm font-bold text-white">1. اختر المشاهد بالترتيب من المعرض</h2>
            <p className="text-xs text-slate-400 mt-0.5">
              يمكنك إضافة نفس المقطع أو مشاهد مختلفة (حتى 12 مقطعاً في الحلقة الواحدة)
            </p>
          </div>
          <span className="text-xs font-mono tabular-nums text-slate-400">
            {videos.length} مقطع متاح
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {videos.map((vid) => {
            const mediaSrc = vid.local_data_url || vid.video_url || undefined;
            const addedCount = selectedIds.filter((id) => id === vid.id).length;
            return (
              <div
                key={vid.id}
                className="rounded-xl border border-slate-800 bg-slate-900 overflow-hidden flex flex-col"
              >
                <div className="relative aspect-video bg-black">
                  {mediaSrc ? (
                    <video
                      src={mediaSrc}
                      className="w-full h-full object-cover"
                      muted
                      loop
                      playsInline
                      onMouseEnter={(e) => e.currentTarget.play()}
                      onMouseLeave={(e) => {
                        e.currentTarget.pause();
                        e.currentTarget.currentTime = 0;
                      }}
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-slate-600">
                      <Film className="w-6 h-6" />
                    </div>
                  )}
                </div>

                <div className="p-3 space-y-2.5 flex-1 flex flex-col justify-between">
                  <div className="space-y-1">
                    <p className="text-xs text-slate-200 font-medium line-clamp-2 leading-relaxed">
                      {vid.prompt || "مشهد فيديو"}
                    </p>
                    <div className="flex items-center gap-2 text-[11px] text-slate-400 font-mono tabular-nums">
                      <span>{vid.duration}</span>
                      <span aria-hidden="true">·</span>
                      <span>{vid.aspect_ratio || "1:1"}</span>
                      {addedCount > 0 && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-indigo-400">مضاف ({addedCount})</span>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => addClip(vid.id)}
                      disabled={selectedIds.length >= 12}
                      className="flex-1 py-2 px-3 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 text-white text-xs font-bold flex items-center justify-center gap-1.5 transition whitespace-nowrap shrink-0"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>إضافة للحلقة</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDownloadLastFrame(vid)}
                      disabled={extractingId === vid.id}
                      title="تنزيل آخر فريم كصورة PNG لبدء المشهد التالي"
                      className="py-2 px-3 rounded-lg border border-slate-700 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium flex items-center justify-center gap-1.5 transition whitespace-nowrap shrink-0"
                    >
                      {extractingId === vid.id ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Camera className="w-3.5 h-3.5" />
                      )}
                      <span>آخر فريم</span>
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Right: Episode Sequence & Stitcher Output */}
      <div className="lg:col-span-5 space-y-5 rounded-2xl border border-slate-800 bg-slate-900 p-5 sticky top-24">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div>
            <h2 className="text-sm font-bold text-white">2. تسلسل الحلقة ودمجها</h2>
            <p className="text-xs text-slate-400 mt-0.5">
              رتّب المشاهد واضغط دمج لإنتاج ملف MP4 واحد متصل
            </p>
          </div>
          {orderedClips.length > 0 && (
            <button
              type="button"
              onClick={() => setSelectedIds([])}
              className="text-xs text-slate-400 hover:text-rose-400 transition whitespace-nowrap shrink-0"
            >
              مسح القائمة
            </button>
          )}
        </div>

        {orderedClips.length === 0 ? (
          <div className="py-10 px-4 rounded-xl border border-dashed border-slate-800 text-center space-y-2">
            <p className="text-xs font-medium text-slate-300">قائمة الحلقة فارغة حالياً</p>
            <p className="text-[11px] text-slate-500">
              اضغط &quot;إضافة للحلقة&quot; على أي مشهدين أو أكثر من القائمة المقابلة.
            </p>
          </div>
        ) : (
          <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
            {orderedClips.map((clip, idx) => (
              <div
                key={`${clip.id}_${idx}`}
                className="flex items-center gap-3 p-2.5 rounded-lg border border-slate-800 bg-slate-950/60"
              >
                <span className="w-6 text-center text-xs font-mono tabular-nums text-indigo-400 font-bold shrink-0">
                  {String(idx + 1).padStart(2, "0")}
                </span>
                <div className="flex-1 min-w-0">
                  <p className="text-xs text-slate-200 font-medium truncate">
                    {clip.prompt || "مشهد فيديو"}
                  </p>
                  <span className="text-[11px] text-slate-500 font-mono tabular-nums">
                    {clip.duration} · {clip.style}
                  </span>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => moveClip(idx, -1)}
                    disabled={idx === 0}
                    className="p-1.5 rounded bg-slate-800 hover:bg-slate-700 disabled:opacity-30 text-slate-300"
                    title="تحريك لأعلى"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => moveClip(idx, 1)}
                    disabled={idx === orderedClips.length - 1}
                    className="p-1.5 rounded bg-slate-800 hover:bg-slate-700 disabled:opacity-30 text-slate-300"
                    title="تحريك لأسفل"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => removeClipAt(idx)}
                    className="p-1.5 rounded bg-slate-800 hover:bg-rose-600/80 text-slate-300 hover:text-white"
                    title="إزالة من الحلقة"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Transition selector */}
        <div className="space-y-1.5">
          <label className="text-xs font-medium text-slate-300 block">
            طريقة الانتقال بين المشاهد
          </label>
          <div className="grid grid-cols-2 gap-1.5 p-1 rounded-lg bg-slate-950 border border-slate-800">
            <button
              type="button"
              onClick={() => setTransition("cut")}
              className={`py-2 px-3 rounded-md text-xs font-bold transition whitespace-nowrap ${
                transition === "cut"
                  ? "bg-indigo-600 text-white"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              قطع مباشر (Cut)
            </button>
            <button
              type="button"
              onClick={() => setTransition("fade")}
              className={`py-2 px-3 rounded-md text-xs font-bold transition whitespace-nowrap ${
                transition === "fade"
                  ? "bg-indigo-600 text-white"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              انتقال ناعم (Fade)
            </button>
          </div>
        </div>

        {stitchError && (
          <div className="p-3 rounded-lg border border-rose-500/40 bg-rose-950/30 text-xs text-rose-200">
            {stitchError}
          </div>
        )}

        <button
          type="button"
          onClick={handleStitchEpisode}
          disabled={orderedClips.length < 2 || stitching}
          className="w-full py-3 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 text-white text-xs font-bold flex items-center justify-center gap-2 transition whitespace-nowrap"
        >
          {stitching ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>جاري توحيد ودمج الحلقة...</span>
            </>
          ) : (
            <>
              <Film className="w-4 h-4" />
              <span>دمج وإخراج الحلقة ({orderedClips.length} مشاهد)</span>
            </>
          )}
        </button>

        {/* Stitched Episode Player */}
        {stitchedUrl && (
          <div className="pt-4 border-t border-slate-800 space-y-3">
            <div className="flex items-center justify-between text-xs text-slate-300">
              <span className="font-bold">الحلقة النهائية جاهزة</span>
              <span className="font-mono tabular-nums text-emerald-400">
                {stitchedDuration > 0 ? `${stitchedDuration.toFixed(1)}s` : ""}
              </span>
            </div>
            <video
              src={stitchedUrl}
              controls
              playsInline
              className="w-full rounded-xl border border-slate-800 bg-black aspect-video object-contain"
            />
            <div className="grid grid-cols-2 gap-2">
              <a
                href={stitchedUrl}
                download={`auracraft-episode-${Date.now()}.mp4`}
                className="py-2.5 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center justify-center gap-1.5 transition whitespace-nowrap"
              >
                <Download className="w-4 h-4" />
                <span>تحميل MP4</span>
              </a>
              <button
                type="button"
                onClick={handleSaveEpisodeToGallery}
                disabled={savingEpisode || savedEpisode}
                className="py-2.5 px-3 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-60 text-white text-xs font-bold border border-slate-700 flex items-center justify-center gap-1.5 transition whitespace-nowrap"
              >
                {savingEpisode ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : savedEpisode ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                ) : (
                  <Sparkles className="w-4 h-4 text-indigo-400" />
                )}
                <span>{savedEpisode ? "تم الحفظ ✓" : "حفظ في المعرض"}</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
