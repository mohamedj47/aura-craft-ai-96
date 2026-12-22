import { useState, type ChangeEvent } from "react";
import {
  ArrowLeftRight,
  Check,
  Download,
  Edit3,
  Image as ImageIcon,
  Images,
  Loader2,
  ScanFace,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { autoSaveGeneratedImage, getGalleryImages, type SavedImage } from "@/lib/gallery-store";
import { isSupportedImageFile, normalizeImageFileToDataUrl } from "@/lib/image-normalize";
import { evaluateLocalContentPolicy } from "@/lib/prompt-policy";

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

export interface FaceTransferCreationPayload {
  id: number;
  url: string;
  prompt: string;
  ratio: "1:1" | "16:9" | "9:16";
}

interface FaceTransferStudioProps {
  sessionCreations?: Array<{ id: number; url: string; prompt: string; ratio: string }>;
  onFaceTransferred?: (item: FaceTransferCreationPayload) => void;
  onEditResult?: (item: FaceTransferCreationPayload) => void;
}

export default function FaceTransferStudio({
  sessionCreations = [],
  onFaceTransferred,
  onEditResult,
}: FaceTransferStudioProps) {
  const [bodyImage, setBodyImage] = useState<string | null>(null);
  const [faceImage, setFaceImage] = useState<string | null>(null);
  const [matchBodyTone, setMatchBodyTone] = useState<boolean>(true);
  const [toneMatchStrength, setToneMatchStrength] = useState<number>(100);
  const [extraNote, setExtraNote] = useState<string>("");

  const [processing, setProcessing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [resultUrl, setResultUrl] = useState<string | null>(null);
  const [resultMeta, setResultMeta] = useState<{
    provider: string;
    toneHarmonized: boolean;
    toneMatchRequested: boolean;
  } | null>(null);
  const [compareBefore, setCompareBefore] = useState<boolean>(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const [pickerSlot, setPickerSlot] = useState<"body" | "face" | null>(null);
  const [pickerLoading, setPickerLoading] = useState<boolean>(false);
  const [pickerItems, setPickerItems] = useState<Array<{ id: string; url: string; label: string }>>(
    [],
  );

  const handleFileUpload = async (slot: "body" | "face", e: ChangeEvent<HTMLInputElement>) => {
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
      if (slot === "body") setBodyImage(normalized.dataUrl);
      else setFaceImage(normalized.dataUrl);
    } catch (err) {
      setError((err as Error)?.message || "تعذر قراءة ملف الصورة.");
    }
  };

  const handleOpenGalleryPicker = async (slot: "body" | "face") => {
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

  const handleSwapSlots = () => {
    setBodyImage(faceImage);
    setFaceImage(bodyImage);
  };

  const handleRunTransfer = async () => {
    if (!bodyImage || !faceImage) {
      setError(
        "يرجى رفع أو اختيار الصورتين: الصورة الأولى (الجسد والمشهد) والصورة الثانية (الوجه).",
      );
      return;
    }

    const cleanNote = extraNote.trim();
    if (cleanNote && !evaluateLocalContentPolicy(cleanNote).allowed) {
      setError("تم حظر الوصف بواسطة فلتر الأمان. يُرجى استخدام أوصاف متوافقة مع السياسات.");
      return;
    }

    setProcessing(true);
    setError(null);
    setSavedNotice(null);
    setCompareBefore(false);

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 58_000);

    try {
      const tokenHeader = getStoredHfTokenHeader();
      let res: Response;
      try {
        res = await fetch("/api/image/face-transfer", {
          method: "POST",
          signal: controller.signal,
          headers: {
            "Content-Type": "application/json",
            ...(tokenHeader ? { "x-hf-token": tokenHeader } : {}),
          },
          body: JSON.stringify({
            bodyImageBase64: bodyImage.startsWith("data:") ? bodyImage : undefined,
            bodyImageUrl: bodyImage.startsWith("data:") ? undefined : bodyImage,
            faceImageBase64: faceImage.startsWith("data:") ? faceImage : undefined,
            faceImageUrl: faceImage.startsWith("data:") ? undefined : faceImage,
            matchBodyTone,
            toneMatchStrength,
            instruction: cleanNote || undefined,
          }),
        });
      } finally {
        clearTimeout(timeoutId);
      }

      const data = (await res.json().catch(() => null)) as {
        ok?: boolean;
        imageUrl?: string;
        provider?: string;
        toneHarmonized?: boolean;
        error?: string;
      } | null;

      if (!res.ok || !data?.ok || !data.imageUrl) {
        setError(
          data?.error ||
            (!res.ok
              ? `تعذر نقل الوجه حالياً (HTTP ${res.status}). يرجى المحاولة مرة أخرى.`
              : "تعذر نقل الوجه وضبط لون البشرة."),
        );
        return;
      }

      setResultUrl(data.imageUrl);
      setResultMeta({
        provider: data.provider || "Face-Transfer Engine",
        toneHarmonized: Boolean(data.toneHarmonized),
        toneMatchRequested: matchBodyTone,
      });

      const newId = Date.now();
      const summaryPrompt = matchBodyTone
        ? `نقل الوجه مع توحيد لون الجسد (${toneMatchStrength}%)`
        : "نقل الوجه إلى الصورة الأولى";

      onFaceTransferred?.({
        id: newId,
        url: data.imageUrl,
        prompt: summaryPrompt,
        ratio: "1:1",
      });

      try {
        await autoSaveGeneratedImage({
          id: `facetransfer_${newId}`,
          image_url: data.imageUrl,
          prompt: summaryPrompt,
          ratio: "1:1",
          width: 1024,
          height: 1024,
          source: "auracraft-face-transfer",
        });
        setSavedNotice("تم حفظ الصورة النهائية في معرض الصور");
      } catch {
        // gallery save is non-fatal
      }
    } catch (err) {
      const isTimeout = err instanceof Error && err.name === "AbortError";
      setError(
        isTimeout
          ? "انتهت مهلة معالجة نقل الوجه (58 ثانية). يرجى المحاولة مرة أخرى أو إضافة رمز Hugging Face للحصول على أولوية أسرع."
          : (err as Error)?.message || "حدث خطأ في الاتصال بالخادم أثناء معالجة الصور.",
      );
    } finally {
      setProcessing(false);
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
      a.download = `auracraft-face-transfer-${Date.now()}.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(href);
    } catch {
      const a = document.createElement("a");
      a.href = resultUrl;
      a.download = `auracraft-face-transfer-${Date.now()}.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
    }
  };

  return (
    <div dir="rtl" className="space-y-8">
      {/* Header */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2.5">
            <ScanFace className="w-5 h-5 text-indigo-400" />
            <h2 className="text-xl font-bold text-white">نسخ الوجه وتوحيد لون الجسد مع الوجه</h2>
          </div>
          <p className="text-sm text-slate-400">
            ارفع الصورة الأولى (الجسد، الملابس، والخلفية) والصورة الثانية (الوجه المطلوب)، ليتم نقل
            الوجه ومواءمة لون بشرة الجسد والرقبة والذراعين مع لون الوجه تلقائياً.
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs text-emerald-300 shrink-0">
          <ShieldCheck className="w-4 h-4 text-emerald-400" />
          <span>وضع النقل الحر وغير المقيد للإبداع الفني</span>
        </div>
      </div>

      {/* Dual Image Upload Slots */}
      <div className="grid grid-cols-1 lg:grid-cols-[1fr_auto_1fr] gap-5 items-stretch">
        {/* Image 1: Body & Scene */}
        <section className="rounded-2xl border border-slate-800 bg-slate-900 p-5 space-y-4 flex flex-col">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-white">1. الصورة الأولى — الجسد والمشهد</h3>
              <p className="text-xs text-slate-400 mt-0.5">
                تحتفظ بوضعية الجسد والملابس والخلفية ويُضبط لون بشرتها
              </p>
            </div>
            {bodyImage && (
              <button
                type="button"
                onClick={() => setBodyImage(null)}
                className="p-2 rounded-lg text-slate-400 hover:text-red-400 hover:bg-slate-800 transition cursor-pointer"
                aria-label="إزالة الصورة الأولى"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
          </div>

          <div className="flex-1 min-h-[260px] rounded-xl border border-dashed border-slate-700 bg-slate-950/70 overflow-hidden flex items-center justify-center">
            {bodyImage ? (
              <img
                src={bodyImage}
                alt="الصورة الأولى - الجسد والمشهد"
                className="max-h-[320px] w-auto object-contain"
              />
            ) : (
              <div className="text-center p-6 space-y-2">
                <ImageIcon className="w-10 h-10 text-slate-600 mx-auto" />
                <p className="text-xs text-slate-400">اختر صورة الجسد والمشهد الأساسية</p>
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <label className="min-h-[42px] px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs font-semibold flex items-center justify-center gap-2 transition cursor-pointer">
              <Upload className="w-4 h-4 text-indigo-400" />
              <span>رفع صورة</span>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={(e) => handleFileUpload("body", e)}
                className="hidden"
              />
            </label>
            <button
              type="button"
              onClick={() => handleOpenGalleryPicker("body")}
              className="min-h-[42px] px-4 py-2 rounded-xl border border-slate-700 bg-slate-950 hover:bg-slate-800 text-slate-200 text-xs font-semibold flex items-center justify-center gap-2 transition cursor-pointer"
            >
              <Images className="w-4 h-4 text-indigo-400" />
              <span>من المعرض</span>
            </button>
          </div>
        </section>

        {/* Center Swap */}
        <div className="flex items-center justify-center">
          <button
            type="button"
            onClick={handleSwapSlots}
            disabled={!bodyImage && !faceImage}
            className="min-h-[44px] px-3.5 py-2.5 rounded-xl border border-slate-700 bg-slate-900 hover:bg-slate-800 disabled:opacity-40 text-slate-200 text-xs font-semibold flex items-center gap-2 transition cursor-pointer"
            title="تبديل الصورتين"
          >
            <ArrowLeftRight className="w-4 h-4 text-indigo-400" />
            <span className="lg:hidden">تبديل الصورتين</span>
          </button>
        </div>

        {/* Image 2: Source Face */}
        <section className="rounded-2xl border border-slate-800 bg-slate-900 p-5 space-y-4 flex flex-col">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-white">2. الصورة الثانية — الوجه المرجعي</h3>
              <p className="text-xs text-slate-400 mt-0.5">
                يُؤخذ منها الوجه ودرجة لون البشرة لتطبيقها على الصورة الأولى
              </p>
            </div>
            {faceImage && (
              <button
                type="button"
                onClick={() => setFaceImage(null)}
                className="p-2 rounded-lg text-slate-400 hover:text-red-400 hover:bg-slate-800 transition cursor-pointer"
                aria-label="إزالة الصورة الثانية"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
          </div>

          <div className="flex-1 min-h-[260px] rounded-xl border border-dashed border-slate-700 bg-slate-950/70 overflow-hidden flex items-center justify-center">
            {faceImage ? (
              <img
                src={faceImage}
                alt="الصورة الثانية - الوجه"
                className="max-h-[320px] w-auto object-contain"
              />
            ) : (
              <div className="text-center p-6 space-y-2">
                <ScanFace className="w-10 h-10 text-slate-600 mx-auto" />
                <p className="text-xs text-slate-400">اختر صورة واضحة للوجه المطلوب نقله</p>
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <label className="min-h-[42px] px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs font-semibold flex items-center justify-center gap-2 transition cursor-pointer">
              <Upload className="w-4 h-4 text-indigo-400" />
              <span>رفع صورة</span>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={(e) => handleFileUpload("face", e)}
                className="hidden"
              />
            </label>
            <button
              type="button"
              onClick={() => handleOpenGalleryPicker("face")}
              className="min-h-[42px] px-4 py-2 rounded-xl border border-slate-700 bg-slate-950 hover:bg-slate-800 text-slate-200 text-xs font-semibold flex items-center justify-center gap-2 transition cursor-pointer"
            >
              <Images className="w-4 h-4 text-indigo-400" />
              <span>من المعرض</span>
            </button>
          </div>
        </section>
      </div>

      {/* Skin-Tone Harmonization Controls */}
      <section className="rounded-2xl border border-slate-800 bg-slate-900 p-6 space-y-5">
        <div className="flex items-center gap-2">
          <SlidersHorizontal className="w-4 h-4 text-indigo-400" />
          <h3 className="text-sm font-bold text-white">إعدادات مواءمة لون البشرة والدمج</h3>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
          <label className="flex items-start justify-between gap-4 rounded-xl border border-slate-800 bg-slate-950 p-4 cursor-pointer">
            <div className="space-y-1">
              <span className="text-sm font-semibold text-white block">
                ضبط لون الجسد على لون الوجه
              </span>
              <span className="text-xs text-slate-400 block">
                توحيد درجة لون الرقبة والكتفين والذراعين واليدين مع درجة بشرة الوجه الثاني مع الحفاظ
                على الملابس والخلفية دون تغيير.
              </span>
            </div>
            <input
              type="checkbox"
              checked={matchBodyTone}
              onChange={(e) => setMatchBodyTone(e.target.checked)}
              className="mt-1 h-4 w-4 accent-indigo-500 cursor-pointer shrink-0"
            />
          </label>

          <div className="rounded-xl border border-slate-800 bg-slate-950 p-4 space-y-3">
            <div className="flex items-center justify-between text-xs">
              <label htmlFor="tone-strength-slider" className="font-semibold text-slate-200">
                شدة مطابقة لون بشرة الجسد
              </label>
              <span className="font-mono text-indigo-300">{toneMatchStrength}%</span>
            </div>
            <input
              id="tone-strength-slider"
              type="range"
              min={0}
              max={100}
              step={5}
              disabled={!matchBodyTone}
              value={toneMatchStrength}
              onChange={(e) => setToneMatchStrength(parseInt(e.target.value, 10))}
              className="w-full accent-indigo-500 cursor-pointer disabled:opacity-40"
            />
            <div className="flex justify-between text-[11px] text-slate-500">
              <span>توازن خفيف</span>
              <span>مطابقة مرجعية كاملة (100%)</span>
              <span>تطابق كامل</span>
            </div>
          </div>
        </div>

        <div className="space-y-2">
          <label
            htmlFor="face-transfer-note"
            className="text-xs font-semibold text-slate-300 block"
          >
            ملاحظة إضافية للإضاءة أو الدمج (اختياري)
          </label>
          <input
            id="face-transfer-note"
            type="text"
            value={extraNote}
            onChange={(e) => setExtraNote(e.target.value)}
            placeholder="مثال: الحفاظ على إضاءة استوديو دافئة ناعمة ومظهر طبيعي للرقبة..."
            className="w-full rounded-xl border border-slate-800 bg-slate-950 px-4 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-indigo-500 focus:outline-none"
          />
        </div>

        {error && (
          <div className="rounded-xl border border-amber-500/40 bg-amber-950/30 px-4 py-3 text-xs text-amber-200">
            {error}
          </div>
        )}

        <div className="flex justify-end">
          <button
            type="button"
            disabled={processing || !bodyImage || !faceImage}
            onClick={handleRunTransfer}
            className="min-h-[44px] px-6 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-45 text-white text-sm font-bold inline-flex items-center gap-2 transition cursor-pointer"
          >
            {processing ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>جاري نقل الوجه ومواءمة لون الجسد...</span>
              </>
            ) : (
              <>
                <ScanFace className="w-4 h-4" />
                <span>تنفيذ نقل الوجه وضبط لون الجسد</span>
              </>
            )}
          </button>
        </div>
      </section>

      {/* Output Viewer */}
      {resultUrl && (
        <section className="rounded-2xl border border-slate-800 bg-slate-900 p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-0.5">
              <h3 className="text-base font-bold text-white">النتيجة النهائية</h3>
              {resultMeta && (
                <p className="text-xs text-slate-400">
                  {resultMeta.provider}
                  {resultMeta.toneHarmonized
                    ? " · تم توحيد لون الجسد مع الوجه المرجعي"
                    : resultMeta.toneMatchRequested
                      ? " · تنبيه: لم يتم تأكيد تعديل لون البشرة؛ راجع النتيجة قبل اعتمادها"
                      : ""}
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {bodyImage && (
                <button
                  type="button"
                  onClick={() => setCompareBefore((v) => !v)}
                  className="min-h-[40px] px-4 py-2 rounded-xl border border-slate-700 bg-slate-950 hover:bg-slate-800 text-xs font-semibold text-slate-200 cursor-pointer"
                >
                  {compareBefore ? "عرض النتيجة المعدّلة" : "مقارنة مع الصورة الأولى"}
                </button>
              )}
              <button
                type="button"
                onClick={handleDownloadResult}
                className="min-h-[40px] px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>تحميل الصورة</span>
              </button>
              {onEditResult && (
                <button
                  type="button"
                  onClick={() =>
                    onEditResult({
                      id: Date.now(),
                      url: resultUrl,
                      prompt: "نتيجة نقل الوجه وتوحيد البشرة",
                      ratio: "1:1",
                    })
                  }
                  className="min-h-[40px] px-4 py-2 rounded-xl border border-slate-700 bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Edit3 className="w-4 h-4" />
                  <span>تعديل إضافي</span>
                </button>
              )}
            </div>
          </div>

          {savedNotice && (
            <div className="flex items-center gap-2 text-xs text-emerald-300">
              <Check className="w-4 h-4" />
              <span>{savedNotice}</span>
            </div>
          )}

          <div className="rounded-xl border border-slate-800 bg-slate-950 p-3 flex items-center justify-center">
            <img
              src={compareBefore && bodyImage ? bodyImage : resultUrl}
              alt={compareBefore ? "الصورة الأولى الأصلية" : "النتيجة بعد نقل الوجه وتوحيد البشرة"}
              className="max-h-[540px] w-auto object-contain rounded-lg"
            />
          </div>
        </section>
      )}

      {/* Gallery Picker Modal */}
      {pickerSlot && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-2xl rounded-2xl border border-slate-800 bg-slate-900 p-5 space-y-4 max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="text-sm font-bold text-white">
                {pickerSlot === "body"
                  ? "اختيار الصورة الأولى (الجسد والمشهد)"
                  : "اختيار الصورة الثانية (الوجه)"}
              </h3>
              <button
                type="button"
                onClick={() => setPickerSlot(null)}
                className="p-1.5 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto">
              {pickerLoading ? (
                <div className="py-12 flex items-center justify-center text-slate-400 gap-2 text-sm">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>جاري تحميل المعرض...</span>
                </div>
              ) : pickerItems.length === 0 ? (
                <p className="py-12 text-center text-xs text-slate-500">
                  لا توجد صور محفوظة بعد في المعرض. يمكنك رفع صورة من جهازك مباشرة.
                </p>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {pickerItems.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        if (pickerSlot === "body") setBodyImage(item.url);
                        else setFaceImage(item.url);
                        setPickerSlot(null);
                      }}
                      className="rounded-xl border border-slate-800 bg-slate-950 overflow-hidden hover:border-indigo-500 transition text-right cursor-pointer"
                    >
                      <img src={item.url} alt={item.label} className="w-full h-32 object-cover" />
                      <p className="p-2 text-[11px] text-slate-300 truncate">{item.label}</p>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
