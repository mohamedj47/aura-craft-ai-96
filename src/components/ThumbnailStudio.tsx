import { useState, useEffect, useRef } from "react";
import {
  Youtube,
  Upload,
  Download,
  Sparkles,
  Type,
  Image as ImageIcon,
  Layers,
  CheckCircle2,
  Wand2,
  Flame,
  Zap,
  TrendingUp,
} from "lucide-react";
import { autoSaveGeneratedImage, getGalleryImages, type SavedImage } from "@/lib/gallery-store";
import { ShareButton } from "@/components/ShareButton";

const THUMBNAIL_PRESETS = [
  {
    id: "shock",
    nameAr: "صدمة وتوثيق (Shocking)",
    title: "لن تصدق ما حدث في هذه التجربة!",
    subtitle: "النتيجة ستغير تفكيرك تماماً 😱",
    badge: "صدمة 🔥",
    accent: "#fcd34d",
  },
  {
    id: "finance",
    nameAr: "أرباح ومال (Finance)",
    title: "كيف تكسب أول 10,000 دولار من منزلك؟",
    subtitle: "خطوات حقيقية بدون تجارب 💰",
    badge: "ربح 100%",
    accent: "#34d399",
  },
  {
    id: "gaming",
    nameAr: "ألعاب وتحديات (Gaming)",
    title: "أصعب تحدي في تاريخ الجيمنج!",
    subtitle: "انهزمت في النهاية ولكن... ⚡",
    badge: "مستحيل 🏆",
    accent: "#f43f5e",
  },
  {
    id: "tech",
    nameAr: "تقنية ومراجعات (Tech)",
    title: "لا تشتري هذا الجهاز قبل مشاهدة هذا الفيديو!",
    subtitle: "العيوب التي أخفاها الجميع ⚠️",
    badge: "مراجعة شاملة",
    accent: "#38bdf8",
  },
];

export default function ThumbnailStudio() {
  const [titleText, setTitleText] = useState("أفضل طريقة لتحقيق مليون مشاهدة!");
  const [subtitleText, subtitleSetText] = useState("سر نجاح الكبار 🚀");
  const [badgeText, setBadgeText] = useState("حصرياً 🔥");
  const [textColor, setTextColor] = useState("#ffffff");
  const [accentColor, setAccentColor] = useState("#fcd34d"); // yellow/amber
  const [bgBlur, setBgBlur] = useState<number>(0);
  const [bgBrightness, setBgBrightness] = useState<number>(85); // percentage
  const [bgImage, setBgImage] = useState<string | null>(null);
  const [galleryImages, setGalleryImages] = useState<SavedImage[]>([]);
  const [showGalleryPicker, setShowGalleryPicker] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [exportUrl, setExportUrl] = useState<string | null>(null);

  useEffect(() => {
    getGalleryImages()
      .then(setGalleryImages)
      .catch(() => {});
  }, []);

  const handleApplyPreset = (preset: (typeof THUMBNAIL_PRESETS)[0]) => {
    setTitleText(preset.title);
    subtitleSetText(preset.subtitle);
    setBadgeText(preset.badge);
    setAccentColor(preset.accent);
  };

  const generateThumbnailCanvas = async (): Promise<string> => {
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas context unavailable");

    const width = 1280;
    const height = 720;
    canvas.width = width;
    canvas.height = height;

    // Draw background image or gradient fallback
    if (bgImage) {
      const img = new Image();
      img.crossOrigin = "anonymous";
      await new Promise((resolve, reject) => {
        img.onload = resolve;
        img.onerror = reject;
        img.src = bgImage;
      });

      ctx.save();
      // Apply brightness filter approximation
      ctx.filter = `brightness(${bgBrightness}%) blur(${bgBlur}px)`;

      const imgRatio = img.width / img.height;
      const canvasRatio = width / height;
      let dw = width;
      let dh = height;
      if (imgRatio > canvasRatio) {
        dh = width / imgRatio;
      } else {
        dw = height * imgRatio;
      }
      const dx = (width - dw) / 2;
      const dy = (height - dh) / 2;
      ctx.drawImage(img, dx, dy, dw, dh);
      ctx.restore();
    } else {
      const grad = ctx.createLinearGradient(0, 0, width, height);
      grad.addColorStop(0, "#1e1b4b");
      grad.addColorStop(0.5, "#312e81");
      grad.addColorStop(1, "#0f172a");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, width, height);
    }

    // Professional cinematic vignette & shadow overlay for high CTR readability
    const overlay = ctx.createRadialGradient(
      width / 2,
      height / 2,
      150,
      width / 2,
      height / 2,
      750,
    );
    overlay.addColorStop(0, "rgba(0, 0, 0, 0.15)");
    overlay.addColorStop(1, "rgba(0, 0, 0, 0.88)");
    ctx.fillStyle = overlay;
    ctx.fillRect(0, 0, width, height);

    ctx.save();
    ctx.direction = "rtl";

    // Badge / Tag with gorgeous pill shape
    if (badgeText.trim()) {
      ctx.font = "bold 38px sans-serif";
      ctx.fillStyle = "#dc2626"; // vibrant red
      const badgeW = ctx.measureText(badgeText).width + 60;
      ctx.beginPath();
      ctx.roundRect(80, 70, badgeW, 68, 18);
      ctx.fill();

      // Badge border glow
      ctx.strokeStyle = "rgba(255, 255, 255, 0.4)";
      ctx.lineWidth = 3;
      ctx.stroke();

      ctx.fillStyle = "#ffffff";
      ctx.textAlign = "center";
      ctx.fillText(badgeText, 80 + badgeW / 2, 116);
    }

    // Title Text with heavy stroke/outline (YouTube Thumbnails standard)
    ctx.textAlign = "right";
    ctx.font = "bold 76px sans-serif";
    ctx.lineWidth = 14;
    ctx.strokeStyle = "rgba(0, 0, 0, 0.95)";
    ctx.fillStyle = textColor;
    ctx.shadowColor = "rgba(0, 0, 0, 0.9)";
    ctx.shadowBlur = 24;

    const titleX = width - 100;
    const titleY = 250;
    ctx.strokeText(titleText, titleX, titleY);
    ctx.fillText(titleText, titleX, titleY);

    // Subtitle Text with accent color & stroke
    ctx.font = "bold 60px sans-serif";
    ctx.lineWidth = 12;
    ctx.strokeStyle = "rgba(0, 0, 0, 0.95)";
    ctx.fillStyle = accentColor;
    const subY = 370;
    ctx.strokeText(subtitleText, titleX, subY);
    ctx.fillText(subtitleText, titleX, subY);

    ctx.restore();

    return canvas.toDataURL("image/png", 0.95);
  };

  const handleExport = async () => {
    const dataUrl = await generateThumbnailCanvas();
    setExportUrl(dataUrl);
    const a = document.createElement("a");
    a.href = dataUrl;
    a.download = `youtube-thumbnail-${Date.now()}.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  const handleSaveToGallery = async () => {
    const dataUrl = await generateThumbnailCanvas();
    setExportUrl(dataUrl);
    await autoSaveGeneratedImage({
      id: `thumb_${Date.now()}`,
      image_url: dataUrl,
      prompt: `صورة مصغرة يوتيوب: ${titleText}`,
      ratio: "16:9",
      width: 1280,
      height: 720,
      source: "youtube-thumbnail-studio",
    });
    setSavedNotice("تم حفظ الصورة المصغرة بنجاح في المعرض الفني!");
    setTimeout(() => setSavedNotice(null), 3000);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-8" dir="rtl">
      {/* Header Banner */}
      <div className="relative rounded-3xl border border-rose-500/30 bg-gradient-to-r from-rose-950/80 via-slate-900 to-slate-950 p-6 sm:p-8 overflow-hidden shadow-2xl">
        <div className="absolute top-0 right-0 -mt-10 -mr-10 w-72 h-72 bg-rose-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="relative z-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-rose-500/20 border border-rose-500/40 text-rose-300 text-xs font-semibold">
              <Youtube className="w-3.5 h-3.5" />
              <span>YouTube Thumbnail Studio — صانع الصور المصغرة الاحترافي عالي المشاهدات</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
              صمم صور مصغرة تنافس كبار اليوتيوبرز وتضمن أعلى معدل نقر (CTR)
            </h1>
            <p className="text-sm text-slate-300 max-w-2xl">
              تضاهي أقوى أدوات تصميم الصور المصغرة العالمية مع خطوط عريضة، تأثيرات سينمائية، شارات
              جذب الانتباه، وقوالب جاهزة.
            </p>
          </div>
        </div>
      </div>

      {savedNotice && (
        <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs font-semibold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{savedNotice}</span>
        </div>
      )}

      {/* Professional Presets Bar */}
      <div className="space-y-3">
        <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider flex items-center gap-2">
          <Wand2 className="w-4 h-4 text-rose-400" />
          <span>قوالب جاهزة سريعة (جاهزة للاستخدام الفوري)</span>
        </h3>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {THUMBNAIL_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => handleApplyPreset(preset)}
              className="p-3.5 rounded-2xl border border-slate-800 bg-slate-900/90 hover:border-rose-500 hover:bg-slate-800/80 transition text-right space-y-1 cursor-pointer shadow-lg"
            >
              <div className="text-xs font-bold text-white flex items-center justify-between">
                <span>{preset.nameAr}</span>
                <Flame className="w-3.5 h-3.5 text-rose-400" />
              </div>
              <p className="text-[11px] text-slate-400 line-clamp-1">{preset.title}</p>
            </button>
          ))}
        </div>
      </div>

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Controls Column */}
        <div className="space-y-6">
          <div className="rounded-3xl border border-slate-800 bg-slate-900/90 p-6 space-y-5">
            <h2 className="text-sm font-bold text-white flex items-center gap-2">
              <Type className="w-4 h-4 text-rose-400" />
              <span>نصوص الصورة المصغرة وعناصر الجذب</span>
            </h2>

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  العنوان الرئيسي (كبير وعريض)
                </label>
                <input
                  type="text"
                  value={titleText}
                  onChange={(e) => setTitleText(e.target.value)}
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-2.5 text-sm text-white focus:border-rose-500 focus:outline-none"
                  placeholder="مثال: سر حقق لي مليون مشاهدة!"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  العنوان الفرعي الملون
                </label>
                <input
                  type="text"
                  value={subtitleText}
                  onChange={(e) => subtitleSetText(e.target.value)}
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-2.5 text-sm text-white focus:border-rose-500 focus:outline-none"
                  placeholder="مثال: النتيجة ستصدمك 🚀"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  الشارة العلوية (Badge)
                </label>
                <input
                  type="text"
                  value={badgeText}
                  onChange={(e) => setBadgeText(e.target.value)}
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-2.5 text-sm text-white focus:border-rose-500 focus:outline-none"
                  placeholder="مثال: حصرياً 🔥"
                />
              </div>

              <div className="grid grid-cols-2 gap-3 pt-2">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    لون النص الفرعي
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={accentColor}
                      onChange={(e) => setAccentColor(e.target.value)}
                      className="w-10 h-10 rounded-xl border border-slate-700 bg-slate-950 cursor-pointer p-1"
                    />
                    <span className="text-xs font-mono text-slate-400">{accentColor}</span>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    لون النص الأساسي
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={textColor}
                      onChange={(e) => setTextColor(e.target.value)}
                      className="w-10 h-10 rounded-xl border border-slate-700 bg-slate-950 cursor-pointer p-1"
                    />
                    <span className="text-xs font-mono text-slate-400">{textColor}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="rounded-3xl border border-slate-800 bg-slate-900/90 p-6 space-y-5">
            <h2 className="text-sm font-bold text-white flex items-center gap-2">
              <ImageIcon className="w-4 h-4 text-rose-400" />
              <span>إعدادات خلفية الصورة</span>
            </h2>

            <div className="space-y-4">
              <div
                onClick={() => fileInputRef.current?.click()}
                className="border-2 border-dashed border-slate-700 hover:border-rose-500 rounded-2xl p-4 text-center cursor-pointer transition bg-slate-950/60 flex items-center justify-center gap-2 text-xs text-slate-300"
              >
                <Upload className="w-4 h-4 text-rose-400" />
                <span>رفع صورة من الجهاز (16:9)</span>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      const reader = new FileReader();
                      reader.onload = (evt) => setBgImage(evt.target?.result as string);
                      reader.readAsDataURL(file);
                    }
                  }}
                  className="hidden"
                />
              </div>

              {galleryImages.length > 0 && (
                <div>
                  <button
                    type="button"
                    onClick={() => setShowGalleryPicker(!showGalleryPicker)}
                    className="w-full py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold transition flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Layers className="w-4 h-4 text-rose-400" />
                    <span>اختر من المعرض الفني ({galleryImages.length})</span>
                  </button>

                  {showGalleryPicker && (
                    <div className="grid grid-cols-3 gap-2 mt-3 max-h-48 overflow-y-auto p-2 bg-slate-950 rounded-xl border border-slate-800">
                      {galleryImages.map((img) => (
                        <div
                          key={img.id}
                          onClick={() => {
                            setBgImage(img.local_data_url || img.image_url || null);
                            setShowGalleryPicker(false);
                          }}
                          className="aspect-video rounded-lg overflow-hidden border border-slate-700 hover:border-rose-500 cursor-pointer relative group"
                        >
                          <img
                            src={img.local_data_url || img.image_url || undefined}
                            alt=""
                            className="w-full h-full object-cover"
                          />
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              <div className="space-y-3 pt-2">
                <div>
                  <div className="flex justify-between text-xs text-slate-400 mb-1">
                    <span>سطوع الخلفية: {bgBrightness}%</span>
                  </div>
                  <input
                    type="range"
                    min="40"
                    max="130"
                    value={bgBrightness}
                    onChange={(e) => setBgBrightness(parseInt(e.target.value))}
                    className="w-full accent-rose-500 cursor-pointer"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-xs text-slate-400 mb-1">
                    <span>تغبيش الخلفية (Blur): {bgBlur}px</span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="15"
                    value={bgBlur}
                    onChange={(e) => setBgBlur(parseInt(e.target.value))}
                    className="w-full accent-rose-500 cursor-pointer"
                  />
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Preview & Export Column */}
        <div className="lg:col-span-2 space-y-6">
          <div className="rounded-3xl border border-slate-800 bg-slate-900/90 p-6 sm:p-8 space-y-6">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-white flex items-center gap-2">
                <Youtube className="w-4 h-4 text-rose-500" />
                <span>معاينة الصورة المصغرة (1280x720) — قياسي يوتيوب</span>
              </h2>
            </div>

            {/* Live Preview Box */}
            <div className="relative w-full rounded-2xl overflow-hidden border border-slate-800 bg-black aspect-video flex items-center justify-center group shadow-2xl">
              {bgImage ? (
                <img
                  src={bgImage}
                  alt="Thumbnail BG"
                  style={{
                    filter: `brightness(${bgBrightness}%) blur(${bgBlur}px)`,
                  }}
                  className="w-full h-full object-cover transition-all"
                />
              ) : (
                <div className="absolute inset-0 bg-gradient-to-br from-indigo-950 via-slate-900 to-slate-950 flex items-center justify-center">
                  <span className="text-xs text-slate-500 font-mono">خلفية افتراضية سينمائية</span>
                </div>
              )}

              {/* Cinematic Vignette Overlay */}
              <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-black/40 pointer-events-none" />

              {/* Badge Preview */}
              {badgeText && (
                <div className="absolute top-8 right-8 px-5 py-2.5 rounded-2xl bg-red-600 border border-white/30 text-white font-extrabold text-base sm:text-lg shadow-2xl">
                  {badgeText}
                </div>
              )}

              {/* Text Preview with heavy stroke simulation */}
              <div
                className="absolute inset-x-8 bottom-8 flex flex-col items-end text-right space-y-2 pointer-events-none"
                dir="rtl"
              >
                <h3
                  className="text-xl sm:text-3xl font-black text-white drop-shadow-2xl"
                  style={{
                    textShadow:
                      "3px 3px 0 #000, -3px -3px 0 #000, 3px -3px 0 #000, -3px 3px 0 #000, 0 4px 15px rgba(0,0,0,0.9)",
                  }}
                >
                  {titleText}
                </h3>
                <p
                  className="text-lg sm:text-2xl font-black drop-shadow-xl"
                  style={{
                    color: accentColor,
                    textShadow:
                      "2px 2px 0 #000, -2px -2px 0 #000, 2px -2px 0 #000, -2px 2px 0 #000, 0 3px 12px rgba(0,0,0,0.9)",
                  }}
                >
                  {subtitleText}
                </p>
              </div>

              {exportUrl && (
                <ShareButton
                  mediaUrl={exportUrl}
                  filename={`youtube-thumbnail-${Date.now()}.png`}
                  mediaType="image"
                  className="absolute top-3 left-3"
                />
              )}
            </div>

            <div className="flex flex-wrap items-center justify-end gap-3 pt-4">
              <button
                type="button"
                onClick={handleSaveToGallery}
                className="px-5 py-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs flex items-center gap-2 transition cursor-pointer"
              >
                <Layers className="w-4 h-4 text-rose-400" />
                <span>حفظ في المعرض</span>
              </button>

              <button
                type="button"
                onClick={handleExport}
                className="px-6 py-3 rounded-xl bg-gradient-to-r from-rose-600 to-pink-600 hover:from-rose-500 hover:to-pink-500 text-white font-bold text-xs flex items-center gap-2 transition shadow-lg shadow-rose-600/30 cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>تصدير الصورة المصغرة (PNG)</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
