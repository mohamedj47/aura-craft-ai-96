import { useEffect, useRef, useState, useCallback, type ChangeEvent } from "react";
import {
  Crop,
  Download,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  Upload,
  CheckCircle2,
  Printer,
  Film,
  Image as ImageIcon,
} from "lucide-react";
import { autoSaveGeneratedImage, type SavedImage } from "@/lib/gallery-store";
import { isSupportedImageFile, normalizeImageFileToDataUrl } from "@/lib/image-normalize";

type CropRatioKey = "original" | "4:5" | "1:1" | "16:9" | "9:16";

interface ImageRepairLabProps {
  galleryImages: SavedImage[];
  initialImage?: SavedImage | null;
  onSavedToGallery?: () => void;
  onSendToVideoStudio?: (dataUrl: string, label: string) => void;
}

const CROP_RATIOS: Array<{ key: CropRatioKey; label: string; ratio: number | null }> = [
  { key: "4:5", label: "4:5 Editorial", ratio: 4 / 5 },
  { key: "original", label: "Original", ratio: null },
  { key: "1:1", label: "1:1 Square", ratio: 1 },
  { key: "16:9", label: "16:9 Cinema", ratio: 16 / 9 },
  { key: "9:16", label: "9:16 Vertical", ratio: 9 / 16 },
];

export default function ImageRepairLab({
  galleryImages,
  initialImage,
  onSavedToGallery,
  onSendToVideoStudio,
}: ImageRepairLabProps) {
  const previewCanvasRef = useRef<HTMLCanvasElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const loadedImageRef = useRef<HTMLImageElement | null>(null);

  const [sourceUrl, setSourceUrl] = useState<string | null>(null);
  const [sourceLabel, setSourceLabel] = useState<string>("Editorial Print");
  const [naturalSize, setNaturalSize] = useState<{ width: number; height: number } | null>(null);

  // Interactive Repair Sliders
  const [cropRatio, setCropRatio] = useState<CropRatioKey>("4:5");
  const [zoom, setZoom] = useState<number>(1);
  const [panX, setPanX] = useState<number>(0);
  const [panY, setPanY] = useState<number>(0);
  const [contrast, setContrast] = useState<number>(108);
  const [brightness, setBrightness] = useState<number>(100);
  const [saturation, setSaturation] = useState<number>(92);
  const [sepiaIntensity, setSepiaIntensity] = useState<number>(28);
  const [filmGrain, setFilmGrain] = useState<number>(12);

  const [saving, setSaving] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Load initial image when passed or when gallery has an image
  useEffect(() => {
    if (initialImage) {
      const url = initialImage.local_data_url || initialImage.image_url;
      if (url) {
        setSourceUrl(url);
        setSourceLabel(initialImage.prompt || "Editorial Asset");
      }
    } else if (!sourceUrl && galleryImages.length > 0) {
      const first = galleryImages[0];
      const url = first?.local_data_url || first?.image_url;
      if (url) {
        setSourceUrl(url);
        setSourceLabel(first?.prompt || "Editorial Asset");
      }
    }
  }, [initialImage, galleryImages, sourceUrl]);

  const drawProcessedCanvas = useCallback(
    (targetCanvas: HTMLCanvasElement, img: HTMLImageElement, maxDim: number) => {
      const natW = img.naturalWidth || 1024;
      const natH = img.naturalHeight || 1024;

      const selectedRatioObj = CROP_RATIOS.find((r) => r.key === cropRatio);
      const targetAspect = selectedRatioObj?.ratio ?? natW / natH;

      // Compute crop rectangle inside natural image coordinates
      let cropW = natW;
      let cropH = natH;
      if (natW / natH > targetAspect) {
        cropH = natH;
        cropW = natH * targetAspect;
      } else {
        cropW = natW;
        cropH = natW / targetAspect;
      }

      cropW = cropW / Math.max(1, zoom);
      cropH = cropH / Math.max(1, zoom);

      const maxOffsetX = Math.max(0, (natW - cropW) / 2);
      const maxOffsetY = Math.max(0, (natH - cropH) / 2);
      const sx = Math.max(0, Math.min(natW - cropW, (natW - cropW) / 2 + (panX / 50) * maxOffsetX));
      const sy = Math.max(0, Math.min(natH - cropH, (natH - cropH) / 2 + (panY / 50) * maxOffsetY));

      let outW = Math.round(cropW);
      let outH = Math.round(cropH);
      if (maxDim > 0 && Math.max(outW, outH) > maxDim) {
        const scale = maxDim / Math.max(outW, outH);
        outW = Math.max(1, Math.round(outW * scale));
        outH = Math.max(1, Math.round(outH * scale));
      }

      targetCanvas.width = outW;
      targetCanvas.height = outH;

      const ctx = targetCanvas.getContext("2d");
      if (!ctx) return;

      ctx.clearRect(0, 0, outW, outH);
      ctx.filter = `contrast(${contrast}%) brightness(${brightness}%) saturate(${saturation}%) sepia(${sepiaIntensity}%)`;
      ctx.drawImage(img, sx, sy, cropW, cropH, 0, 0, outW, outH);
      ctx.filter = "none";

      // Subtle deterministic film grain overlay when enabled
      if (filmGrain > 0) {
        const imgData = ctx.getImageData(0, 0, outW, outH);
        const data = imgData.data;
        const amplitude = filmGrain * 1.15;
        let seed = 1337;
        for (let i = 0; i < data.length; i += 4) {
          seed = (seed * 1664525 + 1013904223) >>> 0;
          const noise = ((seed & 0xff) / 255 - 0.5) * amplitude;
          data[i] = Math.max(0, Math.min(255, (data[i] ?? 0) + noise));
          data[i + 1] = Math.max(0, Math.min(255, (data[i + 1] ?? 0) + noise));
          data[i + 2] = Math.max(0, Math.min(255, (data[i + 2] ?? 0) + noise));
        }
        ctx.putImageData(imgData, 0, 0);
      }
    },
    [cropRatio, zoom, panX, panY, contrast, brightness, saturation, sepiaIntensity, filmGrain],
  );

  // Load image into memory whenever sourceUrl changes
  useEffect(() => {
    if (!sourceUrl) {
      loadedImageRef.current = null;
      setNaturalSize(null);
      return;
    }

    let cancelled = false;
    setLoadError(null);
    const img = new Image();
    if (!sourceUrl.startsWith("data:") && !sourceUrl.startsWith("blob:")) {
      img.crossOrigin = "anonymous";
    }
    img.onload = () => {
      if (cancelled) return;
      loadedImageRef.current = img;
      setNaturalSize({ width: img.naturalWidth, height: img.naturalHeight });
      if (previewCanvasRef.current) {
        drawProcessedCanvas(previewCanvasRef.current, img, 960);
      }
    };
    img.onerror = () => {
      if (cancelled) return;
      setLoadError("تعذر تحميل الصورة داخل المختبر. جرّب رفع الملف محلياً أو اختيار صورة أخرى.");
    };
    img.src = sourceUrl;

    return () => {
      cancelled = true;
    };
  }, [sourceUrl, drawProcessedCanvas]);

  // Redraw preview when sliders move
  useEffect(() => {
    const canvas = previewCanvasRef.current;
    const img = loadedImageRef.current;
    if (canvas && img) {
      drawProcessedCanvas(canvas, img, 960);
    }
  }, [drawProcessedCanvas]);

  const handleUploadFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!isSupportedImageFile(file)) {
      setLoadError("يرجى اختيار صورة صالحة (JPG, PNG, WEBP)");
      return;
    }
    try {
      const normalized = await normalizeImageFileToDataUrl(file);
      setSourceUrl(normalized.dataUrl);
      setSourceLabel(file.name.replace(/\.[^.]+$/, ""));
      setStatusMessage(null);
    } catch (err) {
      setLoadError((err as Error)?.message || "تعذر قراءة ملف الصورة.");
    }
  };

  const handleResetSliders = () => {
    setCropRatio("4:5");
    setZoom(1);
    setPanX(0);
    setPanY(0);
    setContrast(108);
    setBrightness(100);
    setSaturation(92);
    setSepiaIntensity(28);
    setFilmGrain(12);
    setStatusMessage(null);
  };

  const exportFullResDataUrl = (): { dataUrl: string; width: number; height: number } | null => {
    const img = loadedImageRef.current;
    if (!img) return null;
    const offscreen = document.createElement("canvas");
    drawProcessedCanvas(offscreen, img, 2048);
    try {
      return {
        dataUrl: offscreen.toDataURL("image/jpeg", 0.95),
        width: offscreen.width,
        height: offscreen.height,
      };
    } catch {
      return null;
    }
  };

  const handleSaveOutput = async (asProfessionalPrint: boolean) => {
    const rendered = exportFullResDataUrl();
    if (!rendered) {
      setLoadError("تعذر تصدير اللوحة. تأكد من تحميل صورة صالحة أولاً.");
      return;
    }

    setSaving(true);
    setStatusMessage(null);
    try {
      const ratioTag = cropRatio === "original" ? "Editorial" : cropRatio;
      const printLabel = asProfessionalPrint
        ? `[Professional Print · ${ratioTag} · Sepia ${sepiaIntensity}%] ${sourceLabel}`
        : `[Image Repair Lab · ${ratioTag}] ${sourceLabel}`;

      await autoSaveGeneratedImage({
        id: `repair_${Date.now()}`,
        image_url: rendered.dataUrl,
        prompt: printLabel,
        ratio: ratioTag,
        width: rendered.width,
        height: rendered.height,
        source: asProfessionalPrint ? "professional-print" : "image-repair-lab",
      });

      if (asProfessionalPrint) {
        const a = document.createElement("a");
        a.href = rendered.dataUrl;
        a.download = `auracraft-professional-print-${Date.now()}.jpg`;
        document.body.appendChild(a);
        a.click();
        a.remove();
      }

      onSavedToGallery?.();
      setStatusMessage(
        asProfessionalPrint
          ? "تم حفظ وتنزيل الطبعة الاحترافية (Professional Print) في المعرض ✓"
          : "تم حفظ الصورة المعدّلة في معرض المحرر بنجاح ✓",
      );
    } catch (err) {
      setLoadError((err as Error)?.message || "تعذر حفظ الصورة في المعرض.");
    } finally {
      setSaving(false);
    }
  };

  const handleDownloadOnly = () => {
    const rendered = exportFullResDataUrl();
    if (!rendered) return;
    const a = document.createElement("a");
    a.href = rendered.dataUrl;
    a.download = `auracraft-repaired-${Date.now()}.jpg`;
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  return (
    <section
      className="rounded-2xl border border-[#443B34] bg-[#2C2621] p-6 md:p-8 text-[#EAEAEA] shadow-2xl space-y-6"
      dir="rtl"
    >
      {/* Lab Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[#443B34] pb-5">
        <div className="space-y-1">
          <p className="text-xs font-medium text-[#D4AF37]">
            Editorial Darkroom & Canvas Calibration
          </p>
          <h2 className="text-xl md:text-2xl font-bold text-[#EAEAEA] tracking-tight">
            مختبر إصلاح ومعالجة الصور (Image Repair Lab)
          </h2>
          <p className="text-xs text-[#C8BFB6]">
            اقتصاص مجلات 4:5، توازن التباين، وتدرج السيبيا الدافئ وحبيبات الفيلم بدقة طباعة.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/jpg"
            onChange={handleUploadFile}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="px-4 py-2 rounded-lg border border-[#52473E] bg-[#231E1A] hover:border-[#D4AF37] text-[#EAEAEA] text-xs font-semibold flex items-center gap-2 transition whitespace-nowrap cursor-pointer"
          >
            <Upload className="w-4 h-4 text-[#D4AF37]" />
            <span>رفع صورة من الجهاز</span>
          </button>
          <button
            type="button"
            onClick={handleResetSliders}
            className="px-4 py-2 rounded-lg border border-[#52473E] bg-[#231E1A] hover:bg-[#362F29] text-[#EAEAEA] text-xs font-semibold flex items-center gap-2 transition whitespace-nowrap cursor-pointer"
          >
            <RotateCcw className="w-4 h-4 text-[#D4AF37]" />
            <span>إعادة ضبط القيم</span>
          </button>
        </div>
      </div>

      {/* Main Split Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Interactive Canvas Viewport (7 cols) */}
        <div className="lg:col-span-7 space-y-4">
          <div className="rounded-xl border border-[#443B34] bg-[#1F1A16] p-4 min-h-[420px] flex flex-col items-center justify-center relative">
            {sourceUrl ? (
              <canvas
                ref={previewCanvasRef}
                className="max-h-[540px] max-w-full w-auto h-auto rounded-lg border border-[#3E352E] shadow-lg object-contain"
              />
            ) : (
              <div className="text-center space-y-3 py-16">
                <ImageIcon className="w-10 h-10 text-[#D4AF37]/70 mx-auto" />
                <p className="text-sm font-semibold text-[#EAEAEA]">
                  اختر صورة من المعرض بالأسفل أو ارفع صورة لبدء المعالجة
                </p>
              </div>
            )}
          </div>

          {naturalSize && (
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#C8BFB6] font-mono tabular-nums px-1">
              <span>
                المصدر: {naturalSize.width} × {naturalSize.height}px
              </span>
              <span>
                القص: {cropRatio} · تباين {contrast}% · سيبيا {sepiaIntensity}% · فيلم {filmGrain}%
              </span>
            </div>
          )}

          {/* Quick Gallery Asset Picker Strip */}
          {galleryImages.length > 0 && (
            <div className="space-y-2 pt-2">
              <p className="text-xs font-semibold text-[#D4AF37]">
                اختر سريعاً من صور المعرض ({Math.min(galleryImages.length, 10)})
              </p>
              <div className="flex items-center gap-2.5 overflow-x-auto pb-2">
                {galleryImages.slice(0, 10).map((img) => {
                  const thumb = img.local_data_url || img.image_url;
                  if (!thumb) return null;
                  const active = sourceUrl === thumb;
                  return (
                    <button
                      key={img.id}
                      type="button"
                      onClick={() => {
                        setSourceUrl(thumb);
                        setSourceLabel(img.prompt || "Gallery Image");
                        setStatusMessage(null);
                      }}
                      className={`w-16 h-16 rounded-lg overflow-hidden border-2 shrink-0 transition cursor-pointer ${
                        active ? "border-[#D4AF37]" : "border-[#443B34] hover:border-[#D4AF37]/60"
                      }`}
                      title={img.prompt}
                    >
                      <img
                        src={thumb}
                        alt={img.prompt}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Sliders & Export Panel (5 cols) */}
        <aside className="lg:col-span-5 rounded-xl border border-[#443B34] bg-[#231E1A] p-5 space-y-5">
          {/* Cropping Controls */}
          <div className="space-y-3 border-b border-[#443B34] pb-4">
            <div className="flex items-center gap-2 text-xs font-bold text-[#D4AF37]">
              <Crop className="w-4 h-4" />
              <span>الاقتصاص والتأطير (Cropping & Frame)</span>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {CROP_RATIOS.map((r) => (
                <button
                  key={r.key}
                  type="button"
                  onClick={() => setCropRatio(r.key)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition cursor-pointer whitespace-nowrap ${
                    cropRatio === r.key
                      ? "bg-[#D4AF37] border-[#D4AF37] text-[#1F1A16]"
                      : "bg-[#2C2621] border-[#4A4038] text-[#EAEAEA] hover:border-[#D4AF37]/60"
                  }`}
                >
                  {r.label}
                </button>
              ))}
            </div>

            <div className="space-y-2.5 pt-1">
              <label className="block text-xs text-[#EAEAEA]">
                <span className="flex justify-between mb-1">
                  <span>تكبير الاقتصاص (Zoom)</span>
                  <span className="font-mono tabular-nums text-[#D4AF37]">{zoom.toFixed(2)}x</span>
                </span>
                <input
                  type="range"
                  min={1}
                  max={2.5}
                  step={0.05}
                  value={zoom}
                  onChange={(e) => setZoom(parseFloat(e.target.value))}
                  className="w-full accent-[#D4AF37]"
                />
              </label>

              <div className="grid grid-cols-2 gap-3">
                <label className="block text-xs text-[#EAEAEA]">
                  <span className="flex justify-between mb-1">
                    <span>إزاحة أفقية</span>
                    <span className="font-mono tabular-nums text-[#C8BFB6]">{panX}%</span>
                  </span>
                  <input
                    type="range"
                    min={-50}
                    max={50}
                    step={1}
                    value={panX}
                    onChange={(e) => setPanX(parseInt(e.target.value, 10))}
                    className="w-full accent-[#D4AF37]"
                  />
                </label>

                <label className="block text-xs text-[#EAEAEA]">
                  <span className="flex justify-between mb-1">
                    <span>إزاحة رأسية</span>
                    <span className="font-mono tabular-nums text-[#C8BFB6]">{panY}%</span>
                  </span>
                  <input
                    type="range"
                    min={-50}
                    max={50}
                    step={1}
                    value={panY}
                    onChange={(e) => setPanY(parseInt(e.target.value, 10))}
                    className="w-full accent-[#D4AF37]"
                  />
                </label>
              </div>
            </div>
          </div>

          {/* Contrast & Tone Balancing */}
          <div className="space-y-3 border-b border-[#443B34] pb-4">
            <div className="flex items-center gap-2 text-xs font-bold text-[#D4AF37]">
              <SlidersHorizontal className="w-4 h-4" />
              <span>توازن التباين والإضاءة (Contrast Balance)</span>
            </div>

            <label className="block text-xs text-[#EAEAEA]">
              <span className="flex justify-between mb-1">
                <span>التباين (Contrast)</span>
                <span className="font-mono tabular-nums text-[#D4AF37]">{contrast}%</span>
              </span>
              <input
                type="range"
                min={50}
                max={180}
                step={1}
                value={contrast}
                onChange={(e) => setContrast(parseInt(e.target.value, 10))}
                className="w-full accent-[#D4AF37]"
              />
            </label>

            <label className="block text-xs text-[#EAEAEA]">
              <span className="flex justify-between mb-1">
                <span>السطوع (Exposure)</span>
                <span className="font-mono tabular-nums text-[#D4AF37]">{brightness}%</span>
              </span>
              <input
                type="range"
                min={60}
                max={150}
                step={1}
                value={brightness}
                onChange={(e) => setBrightness(parseInt(e.target.value, 10))}
                className="w-full accent-[#D4AF37]"
              />
            </label>

            <label className="block text-xs text-[#EAEAEA]">
              <span className="flex justify-between mb-1">
                <span>تشبع الألوان (Saturation)</span>
                <span className="font-mono tabular-nums text-[#D4AF37]">{saturation}%</span>
              </span>
              <input
                type="range"
                min={0}
                max={150}
                step={1}
                value={saturation}
                onChange={(e) => setSaturation(parseInt(e.target.value, 10))}
                className="w-full accent-[#D4AF37]"
              />
            </label>
          </div>

          {/* Sepia Intensity & Film Grain */}
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-xs font-bold text-[#D4AF37]">
              <Sparkles className="w-4 h-4" />
              <span>تدرج السيبيا وحبيبات الفيلم (Sepia & Grain)</span>
            </div>

            <label className="block text-xs text-[#EAEAEA]">
              <span className="flex justify-between mb-1">
                <span>شدة فلتر السيبيا (Sepia Intensity)</span>
                <span className="font-mono tabular-nums text-[#D4AF37]">{sepiaIntensity}%</span>
              </span>
              <input
                type="range"
                min={0}
                max={100}
                step={1}
                value={sepiaIntensity}
                onChange={(e) => setSepiaIntensity(parseInt(e.target.value, 10))}
                className="w-full accent-[#D4AF37]"
              />
            </label>

            <label className="block text-xs text-[#EAEAEA]">
              <span className="flex justify-between mb-1">
                <span>حبيبات الفيلم (Film Grain)</span>
                <span className="font-mono tabular-nums text-[#D4AF37]">{filmGrain}%</span>
              </span>
              <input
                type="range"
                min={0}
                max={40}
                step={1}
                value={filmGrain}
                onChange={(e) => setFilmGrain(parseInt(e.target.value, 10))}
                className="w-full accent-[#D4AF37]"
              />
            </label>
          </div>

          {loadError && (
            <div className="p-3 rounded-lg border border-rose-500/40 bg-rose-950/30 text-xs text-rose-200">
              {loadError}
            </div>
          )}

          {statusMessage && (
            <div className="p-3 rounded-lg border border-[#D4AF37]/50 bg-[#D4AF37]/10 text-xs text-[#EAEAEA] flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#D4AF37] shrink-0" />
              <span>{statusMessage}</span>
            </div>
          )}

          {/* Export Actions */}
          <div className="space-y-2.5 pt-2">
            <button
              type="button"
              disabled={!sourceUrl || saving}
              onClick={() => void handleSaveOutput(true)}
              className="w-full py-2.5 px-4 rounded-lg bg-[#D4AF37] hover:bg-[#E0BE4A] disabled:opacity-40 text-[#1F1A16] text-xs font-bold flex items-center justify-center gap-2 transition cursor-pointer whitespace-nowrap"
            >
              <Printer className="w-4 h-4" />
              <span>حفظ وتنزيل كـ Professional Print</span>
            </button>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={!sourceUrl || saving}
                onClick={() => void handleSaveOutput(false)}
                className="py-2 px-3 rounded-lg border border-[#52473E] bg-[#2C2621] hover:border-[#D4AF37] disabled:opacity-40 text-[#EAEAEA] text-xs font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer whitespace-nowrap"
              >
                <CheckCircle2 className="w-3.5 h-3.5 text-[#D4AF37]" />
                <span>حفظ بالمعرض</span>
              </button>

              <button
                type="button"
                disabled={!sourceUrl}
                onClick={handleDownloadOnly}
                className="py-2 px-3 rounded-lg border border-[#52473E] bg-[#2C2621] hover:border-[#D4AF37] disabled:opacity-40 text-[#EAEAEA] text-xs font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5 text-[#D4AF37]" />
                <span>تنزيل JPEG</span>
              </button>
            </div>

            {onSendToVideoStudio && (
              <button
                type="button"
                disabled={!sourceUrl}
                onClick={() => {
                  const rendered = exportFullResDataUrl();
                  if (rendered) {
                    onSendToVideoStudio(rendered.dataUrl, sourceLabel);
                  }
                }}
                className="w-full py-2 px-3 rounded-lg border border-[#52473E] bg-[#1F1A16] hover:border-[#D4AF37] disabled:opacity-40 text-[#D4AF37] text-xs font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer whitespace-nowrap"
              >
                <Film className="w-3.5 h-3.5" />
                <span>إرسال إلى استوديو الفيديو (Wan 2.2)</span>
              </button>
            )}
          </div>
        </aside>
      </div>
    </section>
  );
}
