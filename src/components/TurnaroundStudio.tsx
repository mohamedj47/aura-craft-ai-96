import { useEffect, useMemo, useRef, useState, type ChangeEvent } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Download,
  Film,
  Images,
  Loader2,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  Sparkles,
  Upload,
  User,
  Video,
} from "lucide-react";
import { autoSaveGeneratedImage, getGalleryImages, type SavedImage } from "@/lib/gallery-store";
import { isSupportedImageFile, normalizeImageFileToDataUrl } from "@/lib/image-normalize";
import { stagePendingStudioScene } from "@/lib/character-bible";
import {
  buildTurnaroundVideoDirection,
  CORE_TURNAROUND_SEQUENCE,
  getNextAngleLeftToRight,
  getNextAngleRightToLeft,
  getTurnaroundPreset,
  TURNAROUND_ANGLES,
  type TurnaroundAngleId,
} from "@/lib/turnaround-angles";

export interface TurnaroundGeneratedPayload {
  id: number;
  url: string;
  prompt: string;
  ratio: "1:1" | "16:9" | "9:16";
}

interface TurnaroundStudioProps {
  initialSource?: {
    url: string;
    prompt: string;
    ratio?: "1:1" | "16:9" | "9:16";
  } | null;
  sessionCreations?: Array<{ id: number; url: string; prompt: string; ratio: string }>;
  onAngleGenerated?: (item: TurnaroundGeneratedPayload) => void;
  onTokenDeducted?: (cost: number) => void;
}

function getStoredHfTokenHeader(): string {
  if (typeof window === "undefined") return "";
  try {
    const raw = (localStorage.getItem("auracraft_hf_token") || "").trim();
    if (!raw) return "";
    return raw
      .split(/[\s,;]+/)
      .map((s) => s.trim())
      .filter((s) => s.length >= 8)
      .join(",");
  } catch {
    return "";
  }
}

export default function TurnaroundStudio({
  initialSource,
  sessionCreations = [],
  onAngleGenerated,
  onTokenDeducted,
}: TurnaroundStudioProps) {
  const [sourceUrl, setSourceUrl] = useState<string>(initialSource?.url || "");
  const [sourcePrompt, setSourcePrompt] = useState<string>(initialSource?.prompt || "");
  const [sourceRatio, setSourceRatio] = useState<"1:1" | "16:9" | "9:16">(
    initialSource?.ratio || "1:1",
  );
  const [customNote, setCustomNote] = useState<string>("");

  const [activeAngleId, setActiveAngleId] = useState<TurnaroundAngleId>("front_face");
  const [renderedViews, setRenderedViews] = useState<Partial<Record<TurnaroundAngleId, string>>>(
    {},
  );
  const [generatingAngle, setGeneratingAngle] = useState<TurnaroundAngleId | null>(null);
  const [batchProgress, setBatchProgress] = useState<{
    current: number;
    total: number;
    labelAr: string;
  } | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Playback state for Right-to-Left / Left-to-Right smooth turntable scrubbing
  const [playDirection, setPlayDirection] = useState<"rtl" | "ltr" | null>(null);
  const [playSpeedMs, setPlaySpeedMs] = useState<number>(850);

  // Gallery picker modal/drawer state
  const [showGalleryPicker, setShowGalleryPicker] = useState(false);
  const [galleryItems, setGalleryItems] = useState<SavedImage[]>([]);
  const batchCancelRef = useRef(false);

  // Sync incoming initialSource when user clicks "تدوير 360°" on a card
  useEffect(() => {
    if (initialSource?.url) {
      setSourceUrl(initialSource.url);
      setSourcePrompt(initialSource.prompt || "");
      setSourceRatio(initialSource.ratio || "1:1");
      setRenderedViews({});
      setActiveAngleId("front_face");
      setErrorMessage(null);
      setStatusMessage(null);
      setPlayDirection(null);
    }
  }, [initialSource]);

  const activePreset = useMemo(() => getTurnaroundPreset(activeAngleId), [activeAngleId]);
  const activeDisplayUrl = renderedViews[activeAngleId] || sourceUrl;
  const isShowingRenderedView = Boolean(renderedViews[activeAngleId]);

  const renderedCount = useMemo(
    () => TURNAROUND_ANGLES.filter((a) => Boolean(renderedViews[a.id])).length,
    [renderedViews],
  );

  // Smooth directional turntable playback across rendered views (or full angle order if desired)
  useEffect(() => {
    if (!playDirection || !sourceUrl) return;
    const timer = window.setInterval(() => {
      setActiveAngleId((prev) => {
        const available = TURNAROUND_ANGLES.filter(
          (a) => Boolean(renderedViews[a.id]) || a.id === "front_face",
        ).map((a) => a.id);

        if (available.length <= 1) {
          return playDirection === "rtl"
            ? getNextAngleRightToLeft(prev)
            : getNextAngleLeftToRight(prev);
        }

        let next = prev;
        for (let step = 0; step < TURNAROUND_ANGLES.length; step++) {
          next =
            playDirection === "rtl" ? getNextAngleRightToLeft(next) : getNextAngleLeftToRight(next);
          if (available.includes(next)) {
            return next;
          }
        }
        return prev;
      });
    }, playSpeedMs);

    return () => window.clearInterval(timer);
  }, [playDirection, playSpeedMs, renderedViews, sourceUrl]);

  const handleUploadSource = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!isSupportedImageFile(file)) {
      setErrorMessage("يرجى اختيار ملف صورة صالح (PNG أو JPG أو WebP).");
      return;
    }
    try {
      const normalized = await normalizeImageFileToDataUrl(file);
      setSourceUrl(normalized.dataUrl);
      setSourcePrompt(file.name.replace(/\.[^.]+$/, ""));
      setRenderedViews({});
      setActiveAngleId("front_face");
      setErrorMessage(null);
      setStatusMessage("تم تحميل الصورة بنجاح — اختر زاوية أو اتجاه الدوران للبدء.");
      setPlayDirection(null);
    } catch (err) {
      setErrorMessage((err as Error)?.message || "تعذر قراءة الصورة.");
    }
  };

  const handleSelectSessionOrGallery = (url: string, promptText: string, ratioText?: string) => {
    const safeRatio = ratioText === "16:9" || ratioText === "9:16" ? ratioText : "1:1";
    setSourceUrl(url);
    setSourcePrompt(promptText);
    setSourceRatio(safeRatio);
    setRenderedViews({});
    setActiveAngleId("front_face");
    setErrorMessage(null);
    setShowGalleryPicker(false);
    setPlayDirection(null);
  };

  const generateSingleAngle = async (targetAngleId: TurnaroundAngleId): Promise<boolean> => {
    if (!sourceUrl) {
      setErrorMessage("يرجى رفع صورة أو اختيار صورة من المعرض أولاً.");
      return false;
    }

    const preset = getTurnaroundPreset(targetAngleId);
    setActiveAngleId(targetAngleId);
    setGeneratingAngle(targetAngleId);
    setErrorMessage(null);
    setStatusMessage(`جاري توليد زاوية: ${preset.labelAr}...`);

    const hfHeader = getStoredHfTokenHeader();

    try {
      const payload: Record<string, unknown> = {
        angleId: targetAngleId,
        customNote: customNote.trim() || undefined,
      };
      if (sourceUrl.startsWith("data:image/")) {
        payload.imageBase64 = sourceUrl;
      } else {
        payload.imageUrl = sourceUrl;
      }
      if (hfHeader) {
        payload.hfToken = hfHeader;
      }

      const res = await fetch("/api/image/turnaround", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(hfHeader ? { "x-hf-token": hfHeader } : {}),
        },
        body: JSON.stringify(payload),
      });

      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok || !data?.imageUrl) {
        setErrorMessage(
          data?.error ||
            `تعذر توليد زاوية "${preset.labelAr}". تأكد من توفر الرصيد أو المحاولة لاحقاً.`,
        );
        setStatusMessage(null);
        return false;
      }

      const nextUrl: string = data.imageUrl;
      setRenderedViews((prev) => ({
        ...prev,
        [targetAngleId]: nextUrl,
      }));
      onTokenDeducted?.(5);
      setStatusMessage(`تم توليد ${preset.labelAr} وحفظها بنجاح.`);

      const creationId = Date.now() + Math.floor(Math.random() * 500);
      const labelPrompt = `${sourcePrompt ? `${sourcePrompt} — ` : ""}[${preset.labelAr}]`;

      onAngleGenerated?.({
        id: creationId,
        url: nextUrl,
        prompt: labelPrompt,
        ratio: sourceRatio,
      });

      try {
        await autoSaveGeneratedImage({
          id: `turn_${creationId}`,
          image_url: nextUrl,
          prompt: labelPrompt,
          ratio: sourceRatio,
          width: 1024,
          height: 1024,
          source: "auracraft-turnaround",
        });
      } catch (saveErr) {
        console.warn("[TurnaroundStudio] Auto-save warning:", saveErr);
      }
      return true;
    } catch (err) {
      setErrorMessage((err as Error)?.message || "حدث خطأ في الاتصال أثناء توليد الزاوية.");
      setStatusMessage(null);
      return false;
    } finally {
      setGeneratingAngle(null);
    }
  };

  const handleGenerateFullTurnaround = async () => {
    if (!sourceUrl || generatingAngle || batchProgress) return;
    batchCancelRef.current = false;
    setErrorMessage(null);

    for (let i = 0; i < CORE_TURNAROUND_SEQUENCE.length; i++) {
      if (batchCancelRef.current) break;
      const angleId = CORE_TURNAROUND_SEQUENCE[i]!;
      if (renderedViews[angleId]) continue;
      const preset = getTurnaroundPreset(angleId);
      setBatchProgress({
        current: i + 1,
        total: CORE_TURNAROUND_SEQUENCE.length,
        labelAr: preset.labelAr,
      });
      const ok = await generateSingleAngle(angleId);
      if (!ok) break;
    }

    setBatchProgress(null);
  };

  const handleStepDirection = (direction: "rtl" | "ltr", autoGenerateMissing: boolean) => {
    if (!sourceUrl) {
      setErrorMessage("يرجى اختيار صورة أولاً.");
      return;
    }
    setPlayDirection(null);
    const nextId =
      direction === "rtl"
        ? getNextAngleRightToLeft(activeAngleId)
        : getNextAngleLeftToRight(activeAngleId);
    setActiveAngleId(nextId);

    if (autoGenerateMissing && !renderedViews[nextId] && !generatingAngle) {
      void generateSingleAngle(nextId);
    }
  };

  const handleSpotlightView = (angleId: "front_face" | "back_view") => {
    if (!sourceUrl) {
      setErrorMessage("يرجى اختيار صورة أولاً.");
      return;
    }
    setPlayDirection(null);
    setActiveAngleId(angleId);
    if (!renderedViews[angleId] && !generatingAngle) {
      void generateSingleAngle(angleId);
    }
  };

  const handleSendToVideoOrbit = (mode: "rtl" | "ltr" | "back" | "face") => {
    if (!activeDisplayUrl) return;
    const dir = buildTurnaroundVideoDirection(mode);
    stagePendingStudioScene({
      portraitDataUrl: activeDisplayUrl,
      userPrompt: dir.prompt,
      speechText: "",
      cameraMotion: dir.cameraMotion,
      voice: "auto",
      dialectMode: "original",
      duration: 5,
      style: "cinematic",
      aspectRatio: sourceRatio,
      sceneLabel: dir.labelAr,
    });
    window.dispatchEvent(new CustomEvent("auracraft:studio-scene-staged"));
    const target = document.getElementById("living-portrait-engine");
    if (target) {
      target.scrollIntoView({ behavior: "smooth", block: "start" });
    }
    setStatusMessage(`تم إرسال الصورة إلى محرك الفيديو Wan 2.2 بوضع: ${dir.labelAr}`);
  };

  const handleDownloadActive = () => {
    if (!activeDisplayUrl) return;
    const link = document.createElement("a");
    link.href = activeDisplayUrl;
    link.download = `auracraft-turnaround-${activePreset.id}-${activePreset.degrees}deg.png`;
    document.body.appendChild(link);
    link.click();
    link.remove();
  };

  const openGallery = async () => {
    setShowGalleryPicker((prev) => !prev);
    try {
      const items = await getGalleryImages();
      setGalleryItems(items.slice(0, 12));
    } catch {
      setGalleryItems([]);
    }
  };

  return (
    <section
      className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start"
      dir="rtl"
      aria-label="استوديو تدوير الشخصية 360 درجة وإظهار الخلفية والوجه"
    >
      {/* Controls Column */}
      <aside className="lg:col-span-5 p-6 rounded-2xl bg-slate-900 border border-slate-800 space-y-5">
        <div className="space-y-1">
          <h3 className="text-lg font-bold text-white flex items-center gap-2">
            <RotateCw className="w-5 h-5 text-indigo-400" />
            <span>تدوير الشخصية 360° وزوايا الرؤية</span>
          </h3>
          <p className="text-xs text-slate-400 leading-relaxed">
            أدر الشخصية من اليمين إلى اليسار والعكس، وأظهر خلفية وظهر الشخصية (180°) أو الوجه
            الأمامي (0°) مع الحفاظ على الملامح والملابس.
          </p>
        </div>

        {/* Source Selector */}
        <div className="space-y-2 pt-2 border-t border-slate-800">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-300">الصورة المرجعية للشخصية</span>
            <div className="flex items-center gap-2">
              <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-700 text-xs font-medium text-slate-200 transition cursor-pointer whitespace-nowrap shrink-0">
                <Upload className="w-3.5 h-3.5 text-indigo-400" />
                <span>رفع صورة</span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  onChange={handleUploadSource}
                />
              </label>
              <button
                type="button"
                onClick={openGallery}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-700 text-xs font-medium text-slate-200 transition whitespace-nowrap shrink-0"
              >
                <Images className="w-3.5 h-3.5 text-indigo-400" />
                <span>من المعرض</span>
              </button>
            </div>
          </div>

          {sessionCreations.length > 0 && (
            <div className="flex items-center gap-2 overflow-x-auto py-1">
              {sessionCreations.slice(0, 8).map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => handleSelectSessionOrGallery(c.url, c.prompt, c.ratio)}
                  className={`relative w-12 h-12 rounded-lg overflow-hidden border shrink-0 transition ${
                    sourceUrl === c.url
                      ? "border-indigo-500 ring-2 ring-indigo-500/40"
                      : "border-slate-700 opacity-75 hover:opacity-100"
                  }`}
                  title={c.prompt}
                >
                  <img
                    src={c.url}
                    alt={c.prompt}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </button>
              ))}
            </div>
          )}

          {showGalleryPicker && (
            <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-2">
              <div className="flex items-center justify-between text-xs text-slate-300">
                <span>اختر صورة من المعرض المحفوظ</span>
                <button
                  type="button"
                  onClick={() => setShowGalleryPicker(false)}
                  className="text-slate-400 hover:text-white"
                >
                  إغلاق
                </button>
              </div>
              {galleryItems.length === 0 ? (
                <p className="text-[11px] text-slate-500">لا توجد صور محفوظة في المعرض بعد.</p>
              ) : (
                <div className="grid grid-cols-4 gap-2 max-h-40 overflow-y-auto">
                  {galleryItems.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() =>
                        handleSelectSessionOrGallery(item.image_url, item.prompt, item.ratio)
                      }
                      className="aspect-square rounded-lg overflow-hidden border border-slate-800 hover:border-indigo-500 transition"
                    >
                      <img
                        src={item.image_url}
                        alt={item.prompt}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Direct Spotlight Controls: Front Face + Back View + Right<->Left */}
        <div className="space-y-2.5 pt-2 border-t border-slate-800">
          <span className="block text-xs font-semibold text-slate-300">
            أوامر التدوير السريعة (الوجه، الخلفية، يمين ↔ يسار)
          </span>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={!sourceUrl || Boolean(generatingAngle)}
              onClick={() => handleSpotlightView("front_face")}
              className="py-2.5 px-3 rounded-xl bg-slate-950 hover:bg-indigo-600/20 border border-slate-700 hover:border-indigo-500/60 text-xs font-semibold text-white flex items-center justify-center gap-1.5 transition disabled:opacity-40 whitespace-nowrap shrink-0"
            >
              <User className="w-3.5 h-3.5 text-indigo-400" />
              <span>إظهار الوجه (0°)</span>
            </button>
            <button
              type="button"
              disabled={!sourceUrl || Boolean(generatingAngle)}
              onClick={() => handleSpotlightView("back_view")}
              className="py-2.5 px-3 rounded-xl bg-slate-950 hover:bg-indigo-600/20 border border-slate-700 hover:border-indigo-500/60 text-xs font-semibold text-white flex items-center justify-center gap-1.5 transition disabled:opacity-40 whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5 text-indigo-400" />
              <span>إظهار خلفية الشخصية (180°)</span>
            </button>
            <button
              type="button"
              disabled={!sourceUrl || Boolean(generatingAngle)}
              onClick={() => handleStepDirection("rtl", true)}
              className="py-2.5 px-3 rounded-xl bg-slate-950 hover:bg-indigo-600/20 border border-slate-700 hover:border-indigo-500/60 text-xs font-semibold text-slate-100 flex items-center justify-center gap-1.5 transition disabled:opacity-40 whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5 text-amber-400" />
              <span>تلتف يمين ← يسار</span>
            </button>
            <button
              type="button"
              disabled={!sourceUrl || Boolean(generatingAngle)}
              onClick={() => handleStepDirection("ltr", true)}
              className="py-2.5 px-3 rounded-xl bg-slate-950 hover:bg-indigo-600/20 border border-slate-700 hover:border-indigo-500/60 text-xs font-semibold text-slate-100 flex items-center justify-center gap-1.5 transition disabled:opacity-40 whitespace-nowrap shrink-0"
            >
              <span>تلتف يسار ← يمين</span>
              <ArrowRight className="w-3.5 h-3.5 text-amber-400" />
            </button>
          </div>
        </div>

        {/* 6-Angle Selection Grid */}
        <div className="space-y-2 pt-2 border-t border-slate-800">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-slate-300">زوايا الدوران الدقيقة</span>
            <span className="font-mono tabular-nums text-slate-400">
              {renderedCount}/{TURNAROUND_ANGLES.length} مولّدة
            </span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {TURNAROUND_ANGLES.map((angle) => {
              const isSelected = activeAngleId === angle.id;
              const isRendered = Boolean(renderedViews[angle.id]);
              return (
                <button
                  key={angle.id}
                  type="button"
                  onClick={() => {
                    setPlayDirection(null);
                    setActiveAngleId(angle.id);
                  }}
                  className={`px-2.5 py-2 rounded-xl border text-right transition ${
                    isSelected
                      ? "bg-indigo-600/20 border-indigo-500 text-white"
                      : "bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-700"
                  }`}
                >
                  <div className="flex items-center justify-between gap-1 text-[11px] font-semibold">
                    <span className="truncate">{angle.shortLabelAr}</span>
                    <span className="font-mono tabular-nums text-[10px] text-slate-400">
                      {angle.degrees}°
                    </span>
                  </div>
                  <div className="mt-0.5 text-[10px] text-slate-400">
                    {isRendered ? "جاهزة للعرض" : "بانتظار التوليد"}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Optional Fine-Tuning Note */}
        <div className="space-y-1.5">
          <label className="block text-xs font-semibold text-slate-300">
            ملاحظة إضافية للزاوية (اختياري)
          </label>
          <input
            type="text"
            value={customNote}
            onChange={(e) => setCustomNote(e.target.value)}
            placeholder="مثال: إظهار تفاصيل تسريحة الشعر من الخلف أو إضاءة سينمائية..."
            className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
          />
        </div>

        {/* Primary Action Buttons */}
        <div className="space-y-2 pt-1">
          <button
            type="button"
            disabled={!sourceUrl || Boolean(generatingAngle) || Boolean(batchProgress)}
            onClick={() => void generateSingleAngle(activeAngleId)}
            className="w-full py-2.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 text-xs font-bold text-white flex items-center justify-center gap-2 transition whitespace-nowrap"
          >
            {generatingAngle === activeAngleId ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>جاري توليد {activePreset.labelAr}...</span>
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" />
                <span>توليد زاوية: {activePreset.shortLabelAr} — 5 ⚡</span>
              </>
            )}
          </button>

          <button
            type="button"
            disabled={!sourceUrl || Boolean(generatingAngle) || Boolean(batchProgress)}
            onClick={() => void handleGenerateFullTurnaround()}
            className="w-full py-2 px-4 rounded-xl bg-slate-950 hover:bg-slate-800 border border-slate-700 disabled:opacity-40 text-xs font-semibold text-indigo-300 flex items-center justify-center gap-2 transition whitespace-nowrap"
          >
            {batchProgress ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span className="tabular-nums">
                  توليد الزاوية {batchProgress.current}/{batchProgress.total}:{" "}
                  {batchProgress.labelAr}
                </span>
              </>
            ) : (
              <>
                <RotateCw className="w-4 h-4" />
                <span>توليد الدورة الكاملة (الوجه + يمين + الخلفية + يسار)</span>
              </>
            )}
          </button>
        </div>

        {statusMessage && (
          <p className="text-xs text-emerald-300 leading-relaxed">{statusMessage}</p>
        )}
        {errorMessage && (
          <div className="p-3 rounded-xl bg-rose-950/50 border border-rose-500/40 text-xs text-rose-200 leading-relaxed">
            {errorMessage}
          </div>
        )}
      </aside>

      {/* Main 360° Interactive Viewport Column */}
      <div className="lg:col-span-7 p-6 rounded-2xl bg-slate-900 border border-slate-800 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
          <div>
            <h4 className="text-base font-bold text-white">{activePreset.labelAr}</h4>
            <p className="text-xs text-slate-400">{activePreset.descriptionAr}</p>
          </div>
          <div className="flex items-center gap-3 text-xs font-mono tabular-nums text-slate-300">
            <span>{activePreset.degrees}°</span>
            <span aria-hidden="true">·</span>
            <span>{isShowingRenderedView ? "زاوية مولّدة" : "الصورة المرجعية"}</span>
          </div>
        </div>

        {/* Stage Frame */}
        <div className="relative rounded-xl bg-slate-950 border border-slate-800 overflow-hidden min-h-[380px] flex items-center justify-center">
          {activeDisplayUrl ? (
            <img
              src={activeDisplayUrl}
              alt={`${activePreset.labelAr} — ${sourcePrompt || "عرض الشخصية"}`}
              referrerPolicy="no-referrer"
              className="max-h-[460px] w-auto object-contain transition-opacity duration-200"
            />
          ) : (
            <div className="text-center space-y-2 px-6 py-12">
              <RotateCw className="w-8 h-8 text-slate-600 mx-auto" />
              <p className="text-sm font-semibold text-slate-300">
                اختر أو ارفع صورة لبدء التدوير 360°
              </p>
              <p className="text-xs text-slate-500 max-w-md">
                يمكنك تدوير أي صورة من اليمين إلى اليسار والعكس وإظهار خلفية الشخصية والوجه بضغطة
                واحدة.
              </p>
            </div>
          )}

          {generatingAngle && (
            <div className="absolute inset-0 bg-slate-950/75 backdrop-blur-sm flex flex-col items-center justify-center gap-2 text-xs text-indigo-200">
              <Loader2 className="w-7 h-7 animate-spin text-indigo-400" />
              <span>جاري بناء زاوية: {getTurnaroundPreset(generatingAngle).labelAr}</span>
            </div>
          )}
        </div>

        {/* Continuous Right<->Left Turntable Playback & Manual Angle Slider */}
        <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                disabled={!sourceUrl}
                onClick={() => handleStepDirection("rtl", false)}
                className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs text-slate-200 flex items-center gap-1 disabled:opacity-40 whitespace-nowrap shrink-0"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>خطوة يمين ← يسار</span>
              </button>
              <button
                type="button"
                disabled={!sourceUrl}
                onClick={() => setPlayDirection((prev) => (prev === "rtl" ? null : "rtl"))}
                className={`px-3 py-1.5 rounded-lg border text-xs font-semibold flex items-center gap-1.5 disabled:opacity-40 whitespace-nowrap shrink-0 transition ${
                  playDirection === "rtl"
                    ? "bg-indigo-600 border-indigo-500 text-white"
                    : "bg-slate-900 border-slate-700 text-slate-200 hover:bg-slate-800"
                }`}
              >
                {playDirection === "rtl" ? (
                  <Pause className="w-3.5 h-3.5" />
                ) : (
                  <Play className="w-3.5 h-3.5" />
                )}
                <span>دوران مستمر يمين ← يسار</span>
              </button>
              <button
                type="button"
                disabled={!sourceUrl}
                onClick={() => setPlayDirection((prev) => (prev === "ltr" ? null : "ltr"))}
                className={`px-3 py-1.5 rounded-lg border text-xs font-semibold flex items-center gap-1.5 disabled:opacity-40 whitespace-nowrap shrink-0 transition ${
                  playDirection === "ltr"
                    ? "bg-indigo-600 border-indigo-500 text-white"
                    : "bg-slate-900 border-slate-700 text-slate-200 hover:bg-slate-800"
                }`}
              >
                {playDirection === "ltr" ? (
                  <Pause className="w-3.5 h-3.5" />
                ) : (
                  <Play className="w-3.5 h-3.5" />
                )}
                <span>دوران مستمر يسار ← يمين</span>
              </button>
              <button
                type="button"
                disabled={!sourceUrl}
                onClick={() => handleStepDirection("ltr", false)}
                className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs text-slate-200 flex items-center gap-1 disabled:opacity-40 whitespace-nowrap shrink-0"
              >
                <span>خطوة يسار ← يمين</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {activeDisplayUrl && (
              <button
                type="button"
                onClick={handleDownloadActive}
                className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-xs font-semibold text-white flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <Download className="w-3.5 h-3.5" />
                <span>تحميل هذه الزاوية</span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-3">
            <span className="text-[11px] font-mono tabular-nums text-slate-400">0°</span>
            <input
              type="range"
              min={0}
              max={TURNAROUND_ANGLES.length - 1}
              step={1}
              value={Math.max(
                0,
                TURNAROUND_ANGLES.findIndex((a) => a.id === activeAngleId),
              )}
              onChange={(e) => {
                setPlayDirection(null);
                const idx = Number(e.target.value);
                const target = TURNAROUND_ANGLES[idx];
                if (target) setActiveAngleId(target.id);
              }}
              aria-label="شريط تمرير زاوية الدوران 360 درجة"
              className="flex-1 accent-indigo-500"
            />
            <span className="text-[11px] font-mono tabular-nums text-slate-400">315°</span>
            <select
              value={playSpeedMs}
              onChange={(e) => setPlaySpeedMs(Number(e.target.value))}
              aria-label="سرعة الدوران"
              className="px-2 py-1 rounded-lg bg-slate-900 border border-slate-700 text-[11px] text-slate-300"
            >
              <option value={1300}>بطيء</option>
              <option value={850}>متوسط</option>
              <option value={450}>سريع</option>
            </select>
          </div>
        </div>

        {/* Rendered Thumbnails Strip */}
        {renderedCount > 0 && (
          <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
            {TURNAROUND_ANGLES.map((angle) => {
              const url = renderedViews[angle.id];
              return (
                <button
                  key={angle.id}
                  type="button"
                  onClick={() => {
                    setPlayDirection(null);
                    setActiveAngleId(angle.id);
                  }}
                  className={`rounded-lg overflow-hidden border text-right transition ${
                    activeAngleId === angle.id
                      ? "border-indigo-500 ring-2 ring-indigo-500/30"
                      : "border-slate-800 hover:border-slate-700"
                  }`}
                >
                  <div className="aspect-square bg-slate-950 flex items-center justify-center">
                    {url ? (
                      <img
                        src={url}
                        alt={angle.labelAr}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <span className="text-[10px] font-mono tabular-nums text-slate-600">
                        {angle.degrees}°
                      </span>
                    )}
                  </div>
                  <div className="px-1.5 py-1 bg-slate-950 text-[10px] text-slate-300 truncate">
                    {angle.shortLabelAr}
                  </div>
                </button>
              );
            })}
          </div>
        )}

        {/* Direct One-Click Wan 2.2 Video Orbit Actions */}
        <div className="pt-3 border-t border-slate-800 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-slate-200 flex items-center gap-1.5">
              <Video className="w-4 h-4 text-indigo-400" />
              <span>تحويل الحركة إلى فيديو دوران حقيقي (Wan 2.2)</span>
            </span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {(
              [
                { mode: "rtl", label: "فيديو: يمين ← يسار" },
                { mode: "ltr", label: "فيديو: يسار ← يمين" },
                { mode: "back", label: "فيديو: إظهار الخلفية" },
                { mode: "face", label: "فيديو: إظهار الوجه" },
              ] as const
            ).map((btn) => (
              <button
                key={btn.mode}
                type="button"
                disabled={!activeDisplayUrl}
                onClick={() => handleSendToVideoOrbit(btn.mode)}
                className="py-2 px-2.5 rounded-lg bg-slate-950 hover:bg-indigo-600/20 border border-slate-800 hover:border-indigo-500/50 text-[11px] font-semibold text-slate-200 flex items-center justify-center gap-1 transition disabled:opacity-40 whitespace-nowrap"
              >
                <Film className="w-3 h-3 text-indigo-400 shrink-0" />
                <span className="truncate">{btn.label}</span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
