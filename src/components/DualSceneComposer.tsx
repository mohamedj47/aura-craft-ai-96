import { useState, type ChangeEvent } from "react";
import {
  ArrowLeftRight,
  Check,
  Download,
  Edit3,
  Film,
  Image as ImageIcon,
  Images,
  Layers,
  Loader2,
  Sparkles,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { autoSaveGeneratedImage, getGalleryImages, type SavedImage } from "@/lib/gallery-store";
import { isSupportedImageFile, normalizeImageFileToDataUrl } from "@/lib/image-normalize";
import { stagePendingStudioScene } from "@/lib/character-bible";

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

export type DualBackgroundMode = "custom" | "from_image1" | "from_image2";
export type DualRatio = "1:1" | "16:9" | "9:16";

export interface DualComposerCreationPayload {
  id: number;
  url: string;
  prompt: string;
  ratio: DualRatio;
}

interface DualSceneComposerProps {
  sessionCreations?: Array<{ id: number; url: string; prompt: string; ratio: string }>;
  onSceneComposed?: (item: DualComposerCreationPayload) => void;
  onEditResult?: (item: DualComposerCreationPayload) => void;
}

interface InteractionPresetOption {
  id: string;
  label: string;
  p1: string;
  p2: string;
  sceneHint?: string;
}

const INTERACTION_PRESETS: InteractionPresetOption[] = [
  {
    id: "standing_together",
    label: "وقوف معاً للكاميرا",
    p1: "واقف بثقة وابتسامة طبيعية ينظر نحو الكاميرا",
    p2: "واقف بجانبه بابتسامة ودودة ينظر نحو الكاميرا",
  },
  {
    id: "handshake",
    label: "مصافحة وترحيب",
    p1: "يمد يده اليمنى لمصافحة الشخص الثاني بابتسامة ترحيبية",
    p2: "يلتفت نحوه ويصافحه بودّ مع تواصل بصري دافئ",
  },
  {
    id: "talking",
    label: "حوار وجهاً لوجه",
    p1: "يتحدث بحماس وإيماءة يد طبيعية متجهاً نحو الشخص الثاني",
    p2: "ينصت باهتمام ويبتسم متفاعلاً في الحوار",
  },
  {
    id: "walking_together",
    label: "سير جنباً إلى جنب",
    p1: "يمشي للأمام بخطوة طبيعية مريحة بجانب رفيقه",
    p2: "يسير معه بنفس الإيقاع في تناغم طبيعي",
  },
  {
    id: "sitting_cafe",
    label: "جلسة على طاولة",
    p1: "جالس باسترخاء على طاولة مقهى ويتحدث بود",
    p2: "جالس أمامه على نفس الطاولة بابتسامة طبيعية",
    sceneHint: "طاولة مقهى دافئ بإضاءة ناعمة",
  },
  {
    id: "dramatic_duo",
    label: "لقطة سينمائية مشتركة",
    p1: "وقفة ثقة طبيعية بنظرة مباشرة للكاميرا وإطلالة واضحة",
    p2: "وقفة متناغمة بجانبه مع نظرة طبيعية واضحة للكاميرا",
  },
];

export default function DualSceneComposer({
  sessionCreations = [],
  onSceneComposed,
  onEditResult,
}: DualSceneComposerProps) {
  const [image1, setImage1] = useState<string | null>(null);
  const [image2, setImage2] = useState<string | null>(null);
  const [person1Pose, setPerson1Pose] = useState<string>(INTERACTION_PRESETS[0]!.p1);
  const [person2Pose, setPerson2Pose] = useState<string>(INTERACTION_PRESETS[0]!.p2);
  const [interactionPreset, setInteractionPreset] = useState<string>("standing_together");
  const [backgroundMode, setBackgroundMode] = useState<DualBackgroundMode>("custom");
  const [scenePrompt, setScenePrompt] = useState<string>("");
  const [aspectRatio, setAspectRatio] = useState<DualRatio>("1:1");
  const [strictIdentityLock, setStrictIdentityLock] = useState<boolean>(true);

  const [composing, setComposing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const [resultUrl, setResultUrl] = useState<string | null>(null);
  const [resultProvider, setResultProvider] = useState<string | null>(null);
  const [suggestedVideoPrompt, setSuggestedVideoPrompt] = useState<string>("");
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  // Gallery Picker modal state (for slot 1 or 2)
  const [pickerSlot, setPickerSlot] = useState<1 | 2 | null>(null);
  const [pickerLoading, setPickerLoading] = useState<boolean>(false);
  const [pickerItems, setPickerItems] = useState<Array<{ id: string; url: string; label: string }>>(
    [],
  );

  const handleFileUpload = async (slot: 1 | 2, e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!isSupportedImageFile(file)) {
      setError("يرجى اختيار ملف صورة صالح (PNG أو JPG أو WebP).");
      return;
    }
    setError(null);
    try {
      const normalized = await normalizeImageFileToDataUrl(file);
      if (slot === 1) setImage1(normalized.dataUrl);
      else setImage2(normalized.dataUrl);
    } catch (err) {
      setError((err as Error)?.message || "تعذر قراءة ملف الصورة.");
    }
  };

  const handleOpenGalleryPicker = async (slot: 1 | 2) => {
    setPickerSlot(slot);
    setPickerLoading(true);
    try {
      const saved: SavedImage[] = await getGalleryImages();
      const combined: Array<{ id: string; url: string; label: string }> = [];
      const seenUrls = new Set<string>();

      for (const s of saved) {
        const u = s.local_data_url || s.image_url;
        if (u && !seenUrls.has(u)) {
          seenUrls.add(u);
          combined.push({ id: s.id, url: u, label: s.prompt || "صورة محفوظة" });
        }
      }
      for (const c of sessionCreations) {
        if (c.url && !seenUrls.has(c.url)) {
          seenUrls.add(c.url);
          combined.push({ id: String(c.id), url: c.url, label: c.prompt || "صورة الجلسة" });
        }
      }
      setPickerItems(combined);
    } catch {
      setPickerItems(
        sessionCreations.map((c) => ({
          id: String(c.id),
          url: c.url,
          label: c.prompt || "صورة الجلسة",
        })),
      );
    } finally {
      setPickerLoading(false);
    }
  };

  const handleApplyPreset = (preset: InteractionPresetOption) => {
    setInteractionPreset(preset.id);
    setPerson1Pose(preset.p1);
    setPerson2Pose(preset.p2);
    if (preset.sceneHint && !scenePrompt.trim() && backgroundMode === "custom") {
      setScenePrompt(preset.sceneHint);
    }
  };

  const handleSwapImages = () => {
    setImage1(image2);
    setImage2(image1);
    setPerson1Pose(person2Pose);
    setPerson2Pose(person1Pose);
  };

  const handleCompose = async () => {
    if (!image1 || !image2) {
      setError("يرجى رفع أو اختيار الصورتين (الشخص الأول والشخص الثاني) أولاً.");
      return;
    }

    setComposing(true);
    setError(null);
    setSavedNotice(null);

    try {
      const tokenHeader = getStoredHfTokenHeader();
      const res = await fetch("/api/image/compose-dual", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(tokenHeader ? { "x-hf-token": tokenHeader } : {}),
        },
        body: JSON.stringify({
          image1Base64: image1.startsWith("data:") ? image1 : undefined,
          image1Url: image1.startsWith("data:") ? undefined : image1,
          image2Base64: image2.startsWith("data:") ? image2 : undefined,
          image2Url: image2.startsWith("data:") ? undefined : image2,
          person1Pose: person1Pose.trim(),
          person2Pose: person2Pose.trim(),
          interactionPreset,
          backgroundMode,
          scenePrompt: scenePrompt.trim(),
          aspectRatio,
          strictIdentityLock,
        }),
      });

      const data = (await res.json()) as {
        ok?: boolean;
        imageUrl?: string;
        provider?: string;
        suggestedVideoPrompt?: string;
        error?: string;
      };

      if (!res.ok || !data.ok || !data.imageUrl) {
        setError(data.error || "تعذر دمج الصورتين في مشهد واحد.");
        return;
      }

      setResultUrl(data.imageUrl);
      setResultProvider(data.provider || "Gemini Vision Director");
      const fallbackVideoDir = [
        person1Pose.trim() ? `الشخص الأول: ${person1Pose.trim()}` : "",
        person2Pose.trim() ? `الشخص الثاني: ${person2Pose.trim()}` : "",
        scenePrompt.trim() ? `المشهد: ${scenePrompt.trim()}` : "",
      ]
        .filter(Boolean)
        .join(" — ");
      setSuggestedVideoPrompt(
        data.suggestedVideoPrompt ||
          fallbackVideoDir ||
          "حركة طبيعية واقعية لكلا الشخصين معاً مع تواصل بصري وتعبيرات حية",
      );

      const newId = Date.now();
      const summaryPrompt =
        `دمج مشهد مشترك: ${[person1Pose.trim(), person2Pose.trim(), scenePrompt.trim()].filter(Boolean).join(" | ") || "شخصان في مشهد واحد"}`.slice(
          0,
          180,
        );

      onSceneComposed?.({
        id: newId,
        url: data.imageUrl,
        prompt: summaryPrompt,
        ratio: aspectRatio,
      });

      try {
        await autoSaveGeneratedImage({
          id: `dual_${newId}`,
          image_url: data.imageUrl,
          prompt: summaryPrompt,
          ratio: aspectRatio,
          source: "dual-scene-composer",
        });
        setSavedNotice("تم دمج المشهد وحفظه تلقائياً في معرض الصور");
      } catch {
        // non-blocking
      }
    } catch (err) {
      setError(`حدث خطأ أثناء الاتصال بالخادم: ${(err as Error)?.message || String(err)}`);
    } finally {
      setComposing(false);
    }
  };

  const handleSendToVideoStudio = () => {
    if (!resultUrl) return;
    stagePendingStudioScene({
      portraitDataUrl: resultUrl,
      userPrompt:
        suggestedVideoPrompt.trim() ||
        `${person1Pose.trim()} | ${person2Pose.trim()}`.trim() ||
        "حركة طبيعية متناغمة للشخصين معاً في نفس المشهد",
      speechText: "",
      cameraMotion: "none",
      voice: "auto",
      dialectMode: "auto",
      duration: 5,
      style: "cinematic",
      aspectRatio,
      sceneLabel: "المشهد المدمج للشخصين",
    });
    window.dispatchEvent(new CustomEvent("auracraft:studio-scene-staged"));
    const el = document.getElementById("living-portrait");
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  const handleDownloadResult = async () => {
    if (!resultUrl) return;
    try {
      const res = await fetch(resultUrl);
      const blob = await res.blob();
      const href = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = href;
      a.download = `merged-scene-${new Date().toISOString().split("T")[0]}.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(href);
    } catch {
      const a = document.createElement("a");
      a.href = resultUrl;
      a.download = "merged-scene.png";
      a.click();
    }
  };

  const renderSlot = (slot: 1 | 2, imgUrl: string | null, title: string, hint: string) => (
    <div className="rounded-xl border border-slate-800 bg-slate-950/80 p-4 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h4 className="text-sm font-bold text-white">{title}</h4>
          <p className="text-[11px] text-slate-400">{hint}</p>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => void handleOpenGalleryPicker(slot)}
            className="px-2.5 py-1.5 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 text-[11px] font-semibold text-slate-200 transition flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Images className="w-3.5 h-3.5 text-indigo-400" />
            <span>من المعرض</span>
          </button>
          {imgUrl && (
            <button
              type="button"
              onClick={() => (slot === 1 ? setImage1(null) : setImage2(null))}
              title="إزالة الصورة"
              className="p-1.5 rounded-lg border border-slate-800 bg-slate-900 hover:bg-rose-950/60 hover:border-rose-500/40 text-slate-400 hover:text-rose-300 transition cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {imgUrl ? (
        <div className="relative rounded-xl overflow-hidden border border-slate-800 bg-slate-900 aspect-[4/3] group">
          <img src={imgUrl} alt={title} className="w-full h-full object-cover" />
          <label className="absolute bottom-2 left-2 px-2.5 py-1 rounded-lg bg-slate-950/90 border border-slate-700 hover:border-indigo-500 text-[11px] font-semibold text-white cursor-pointer flex items-center gap-1 transition">
            <Upload className="w-3 h-3 text-indigo-400" />
            <span>تغيير الصورة</span>
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="hidden"
              onChange={(e) => void handleFileUpload(slot, e)}
            />
          </label>
        </div>
      ) : (
        <label className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-700 hover:border-indigo-500/70 bg-slate-900/50 hover:bg-slate-900 transition aspect-[4/3] cursor-pointer p-4 text-center gap-2">
          <div className="w-10 h-10 rounded-xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center">
            <Upload className="w-5 h-5 text-indigo-400" />
          </div>
          <div className="space-y-0.5">
            <p className="text-xs font-semibold text-slate-200">اضغط لرفع صورة {title}</p>
            <p className="text-[11px] text-slate-500">PNG · JPG · WebP</p>
          </div>
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="hidden"
            onChange={(e) => void handleFileUpload(slot, e)}
          />
        </label>
      )}
    </div>
  );

  return (
    <section
      dir="rtl"
      className="rounded-2xl bg-slate-900 border border-slate-800 p-6 space-y-6 text-right"
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-indigo-600/20 border border-indigo-500/30 flex items-center justify-center shrink-0">
            <Layers className="w-5 h-5 text-indigo-400" />
          </div>
          <div>
            <h3 className="text-lg font-bold text-white">
              دمج صورتين بمشهد واحد + قفل الملامح والجسد 1:1
            </h3>
            <p className="text-xs text-slate-400">
              يديره محرك{" "}
              <span className="text-indigo-300 font-semibold">
                Gemini Vision + Qwen-2511 + Face-Lock 1:1
              </span>{" "}
              — يحافظ على ملامح الوجهين والجسد والملابس الأصلية بدقة متناهية مع إمكانية التحريك
              بالفيديو.
            </p>
          </div>
        </div>

        {(image1 || image2) && (
          <button
            type="button"
            onClick={handleSwapImages}
            className="px-3 py-1.5 rounded-xl border border-slate-700 bg-slate-950 hover:bg-slate-800 text-xs font-semibold text-slate-200 transition flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ArrowLeftRight className="w-3.5 h-3.5 text-indigo-400" />
            <span>تبديل اليمين واليسار</span>
          </button>
        )}
      </div>

      {/* Main Split Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Controls Column */}
        <div className="lg:col-span-7 space-y-5">
          {/* Step 1: Dual Reference Images */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {renderSlot(1, image1, "الصورة الأولى (الشخص 1)", "يظهر غالباً في الجهة اليسرى")}
            {renderSlot(2, image2, "الصورة الثانية (الشخص 2)", "يظهر غالباً في الجهة اليمنى")}
          </div>

          {/* Step 2: Interaction Presets */}
          <div className="space-y-2">
            <label className="block text-xs font-semibold text-slate-300">
              قوالب التفاعل والحركة المشتركة
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {INTERACTION_PRESETS.map((preset) => {
                const active = interactionPreset === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => handleApplyPreset(preset)}
                    className={`px-3 py-2 rounded-xl border text-xs font-semibold transition text-right whitespace-nowrap truncate cursor-pointer ${
                      active
                        ? "bg-indigo-600/20 border-indigo-500 text-indigo-200"
                        : "bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-700 hover:text-white"
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Step 3: Individual Pose Control */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-300">
                حركة / وضعية الشخص الأول
              </label>
              <textarea
                rows={3}
                value={person1Pose}
                onChange={(e) => {
                  setPerson1Pose(e.target.value);
                  setInteractionPreset("custom");
                }}
                placeholder="مثال: واقف يبتسم ويمد يده للمصافحة"
                className="w-full px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500 leading-relaxed resize-none"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-300">
                حركة / وضعية الشخص الثاني
              </label>
              <textarea
                rows={3}
                value={person2Pose}
                onChange={(e) => {
                  setPerson2Pose(e.target.value);
                  setInteractionPreset("custom");
                }}
                placeholder="مثال: يقف بجانبه وينظر إليه متفاعلاً بابتسامة"
                className="w-full px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500 leading-relaxed resize-none"
              />
            </div>
          </div>

          {/* Step 4: Unified Background & Aspect Ratio */}
          <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="text-xs font-semibold text-slate-300">إعداد الخلفية والمكان</label>
              <div className="flex items-center gap-1.5">
                {(
                  [
                    { id: "custom", label: "خلفية جديدة" },
                    { id: "from_image1", label: "خلفية الصورة 1" },
                    { id: "from_image2", label: "خلفية الصورة 2" },
                  ] as const
                ).map((mode) => (
                  <button
                    key={mode.id}
                    type="button"
                    onClick={() => setBackgroundMode(mode.id)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition whitespace-nowrap shrink-0 cursor-pointer ${
                      backgroundMode === mode.id
                        ? "bg-indigo-600 border-indigo-500 text-white"
                        : "bg-slate-900 border-slate-800 text-slate-400 hover:text-white"
                    }`}
                  >
                    {mode.label}
                  </button>
                ))}
              </div>
            </div>

            <textarea
              rows={2}
              value={scenePrompt}
              onChange={(e) => setScenePrompt(e.target.value)}
              placeholder={
                backgroundMode === "custom"
                  ? "اكتب وصف المكان والإضاءة (مثال: شارع هادئ وقت الغروب بإضاءة سينمائية دافئة)"
                  : "تفاصيل إضافية للمشهد أو الإضاءة (اختياري)"
              }
              className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500 leading-relaxed resize-none"
            />

            <label className="flex items-center justify-between gap-3 rounded-lg border border-indigo-500/30 bg-indigo-950/30 px-3 py-2 cursor-pointer">
              <div className="space-y-0.5">
                <span className="block text-xs font-semibold text-indigo-200">
                  قفل 100% للملامح والوجهين والجسد والملابس الأصلية (Identity-Lock 1:1)
                </span>
                <span className="block text-[10px] text-slate-400">
                  يمنع تغيير الملابس إلى بدل رسمية أو تنحيف الجسد، ويُثبّت ملامح الوجهين مباشرة بعد
                  الدمج.
                </span>
              </div>
              <input
                type="checkbox"
                checked={strictIdentityLock}
                onChange={(e) => setStrictIdentityLock(e.target.checked)}
                className="w-4 h-4 accent-indigo-500 rounded cursor-pointer shrink-0"
              />
            </label>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="flex items-center gap-2">
                <span className="text-xs text-slate-400">أبعاد اللقطة:</span>
                {(["1:1", "16:9", "9:16"] as const).map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setAspectRatio(r)}
                    className={`px-3 py-1 rounded-lg text-xs font-bold border transition cursor-pointer ${
                      aspectRatio === r
                        ? "bg-indigo-600 border-indigo-500 text-white"
                        : "bg-slate-900 border-slate-800 text-slate-300 hover:bg-slate-800"
                    }`}
                  >
                    {r}
                  </button>
                ))}
              </div>

              <button
                type="button"
                disabled={composing || !image1 || !image2}
                onClick={() => void handleCompose()}
                className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-xs font-bold text-white transition flex items-center gap-2 shadow-lg shadow-indigo-600/20 whitespace-nowrap shrink-0 cursor-pointer"
              >
                {composing ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>جاري الدمج وتثبيت الملامح 1:1...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" />
                    <span>دمج الصورتين في مشهد واحد</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {error && (
            <div className="p-3.5 rounded-xl bg-rose-950/50 border border-rose-500/30 text-rose-200 text-xs">
              <p className="leading-relaxed">{error}</p>
            </div>
          )}
        </div>

        {/* Result Preview & Motion Handoff Column */}
        <div className="lg:col-span-5 rounded-xl border border-slate-800 bg-slate-950 p-4 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <h4 className="text-sm font-bold text-white flex items-center gap-2">
              <ImageIcon className="w-4 h-4 text-indigo-400" />
              <span>نتيجة المشهد الموحد</span>
            </h4>
            {resultProvider && (
              <span className="text-[11px] font-mono text-slate-400">{resultProvider}</span>
            )}
          </div>

          {resultUrl ? (
            <div className="space-y-4">
              <div className="rounded-xl overflow-hidden border border-slate-800 bg-slate-900 flex items-center justify-center">
                <img
                  src={resultUrl}
                  alt="المشهد المدمج للشخصين"
                  className="w-full h-auto max-h-[420px] object-contain"
                />
              </div>

              {savedNotice && (
                <p className="text-xs text-emerald-400 flex items-center gap-1.5">
                  <Check className="w-4 h-4 shrink-0" />
                  <span>{savedNotice}</span>
                </p>
              )}

              <div className="space-y-1.5">
                <label className="block text-[11px] font-semibold text-slate-400">
                  توجيه الحركة الجاهز للفيديو (يمكنك تعديله قبل التحريك):
                </label>
                <textarea
                  rows={2}
                  value={suggestedVideoPrompt}
                  onChange={(e) => setSuggestedVideoPrompt(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-xs text-slate-100 focus:outline-none focus:border-indigo-500 leading-relaxed resize-none"
                />
              </div>

              <button
                type="button"
                onClick={handleSendToVideoStudio}
                className="w-full py-2.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs transition flex items-center justify-center gap-2 shadow-lg shadow-indigo-600/20 cursor-pointer"
              >
                <Film className="w-4 h-4" />
                <span>تحريك الشخصين معاً بالفيديو (Wan 2.2)</span>
              </button>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => void handleDownloadResult()}
                  className="py-2 px-3 rounded-xl border border-slate-700 bg-slate-900 hover:bg-slate-800 text-xs font-semibold text-slate-200 transition flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>تحميل الصورة</span>
                </button>
                {onEditResult && (
                  <button
                    type="button"
                    onClick={() =>
                      onEditResult({
                        id: Date.now(),
                        url: resultUrl,
                        prompt: suggestedVideoPrompt || "مشهد مدمج",
                        ratio: aspectRatio,
                      })
                    }
                    className="py-2 px-3 rounded-xl border border-slate-700 bg-slate-900 hover:bg-slate-800 text-xs font-semibold text-slate-200 transition flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5 text-indigo-400" />
                    <span>تعديل إضافي</span>
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="rounded-xl border border-slate-800/80 bg-slate-900/40 min-h-[320px] flex flex-col items-center justify-center p-6 text-center space-y-2.5">
              {composing ? (
                <>
                  <Loader2 className="w-8 h-8 text-indigo-400 animate-spin" />
                  <p className="text-xs font-semibold text-slate-200">
                    جاري دمج الشخصين وتوحيد الإضاءة والخلفية...
                  </p>
                  <p className="text-[11px] text-slate-500">
                    يتم الحفاظ على ملامح الوجهين من الصورتين وتطبيق الوضعيات المطلوبة.
                  </p>
                </>
              ) : (
                <>
                  <Layers className="w-8 h-8 text-slate-600" />
                  <p className="text-xs font-semibold text-slate-300">
                    ارفع الصورتين واضبط حركة كل شخص ثم اضغط دمج
                  </p>
                  <p className="text-[11px] text-slate-500 max-w-xs leading-relaxed">
                    ستظهر هنا الصورة المدمجة جاهزة للتحميل أو للتحويل المباشر إلى فيديو يتحرك فيه
                    الشخصان معاً.
                  </p>
                </>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Gallery Image Picker Modal */}
      {pickerSlot !== null && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-md"
        >
          <div className="w-full max-w-2xl rounded-2xl bg-slate-900 border border-slate-800 p-5 space-y-4 max-h-[80vh] flex flex-col">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h4 className="text-sm font-bold text-white">
                اختيار {pickerSlot === 1 ? "الشخص الأول (الصورة 1)" : "الشخص الثاني (الصورة 2)"} من
                المعرض
              </h4>
              <button
                type="button"
                onClick={() => setPickerSlot(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition cursor-pointer"
                aria-label="إغلاق"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="overflow-y-auto flex-1">
              {pickerLoading ? (
                <div className="py-12 flex items-center justify-center">
                  <Loader2 className="w-6 h-6 text-indigo-400 animate-spin" />
                </div>
              ) : pickerItems.length === 0 ? (
                <p className="py-10 text-center text-xs text-slate-400">
                  لا توجد صور محفوظة في المعرض حالياً — يمكنك رفع صورة مباشرة من جهازك.
                </p>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {pickerItems.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        if (pickerSlot === 1) setImage1(item.url);
                        else setImage2(item.url);
                        setPickerSlot(null);
                      }}
                      className="group relative rounded-xl overflow-hidden border border-slate-800 hover:border-indigo-500 aspect-square bg-slate-950 transition cursor-pointer text-right"
                    >
                      <img
                        src={item.url}
                        alt={item.label}
                        className="w-full h-full object-cover group-hover:scale-105 transition"
                      />
                      <div className="absolute inset-x-0 bottom-0 p-2 bg-slate-950/80 text-[10px] text-slate-200 line-clamp-1">
                        {item.label}
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
