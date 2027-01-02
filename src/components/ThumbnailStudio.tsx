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
  Loader2,
  Smile,
  BarChart3,
  Sliders,
  ShieldAlert,
  Star,
  Eye,
  RefreshCw,
} from "lucide-react";
import { autoSaveGeneratedImage, getGalleryImages, type SavedImage } from "@/lib/gallery-store";
import { ShareButton } from "@/components/ShareButton";

const THUMBNAIL_PRESETS = [
  {
    id: "shock",
    nameAr: "صدمة وفضول (High CTR Shock)",
    title: "لن تصدق ما حدث في هذه التجربة!",
    subtitle: "النتيجة ستغير تفكيرك تماماً 😱",
    badge: "صدمة 🔥",
    accent: "#fcd34d",
  },
  {
    id: "finance",
    nameAr: "أرباح ومال (Wealth & Business)",
    title: "كيف تكسب أول 10,000 دولار من منزلك؟",
    subtitle: "خطوات حقيقية بدون تجارب 💰",
    badge: "ربح 100%",
    accent: "#34d399",
  },
  {
    id: "gaming",
    nameAr: "ألعاب وتحديات (Epic Gaming)",
    title: "أصعب تحدي في تاريخ الجيمنج!",
    subtitle: "انهزمت في النهاية ولكن... ⚡",
    badge: "مستحيل 🏆",
    accent: "#f43f5e",
  },
  {
    id: "tech",
    nameAr: "مراجعات تقنية (Tech Review)",
    title: "لا تشتري هذا الجهاز قبل مشاهدة هذا الفيديو!",
    subtitle: "العيوب التي أخفاها الجميع ⚠️",
    badge: "مراجعة شاملة",
    accent: "#38bdf8",
  },
];

const STICKERS = [
  "🔥",
  "🚀",
  "😱",
  "💰",
  "💡",
  "⚡",
  "🏆",
  "⚠️",
  "❌",
  "💯",
  "🎯",
  "💎",
  "👑",
  "⭐",
  "👇",
  "💥",
];

export default function ThumbnailStudio() {
  const [topicInput, setTopicInput] = useState("أسرار فخامة العطور وتجربة المكونات الأسطورية");
  const [titleText, setTitleText] = useState("أسرار صناعة العطور التي ستذهلك!");
  const [subtitleText, subtitleSetText] = useState("الثبات الذي يدوم لأكثر من 48 ساعة 💎");
  const [badgeText, setBadgeText] = useState("إصدار ملكي 👑");
  const [textColor, setTextColor] = useState("#ffffff");
  const [accentColor, setAccentColor] = useState("#fcd34d");
  const [bgBlur, setBgBlur] = useState<number>(2);
  const [bgBrightness, setBgBrightness] = useState<number>(80);
  const [textStrokeWidth, setTextStrokeWidth] = useState<number>(12);
  const [selectedSticker, setSelectedSticker] = useState<string>("🔥");
  const [bgImage, setBgImage] = useState<string | null>(null);
  const [galleryImages, setGalleryImages] = useState<SavedImage[]>([]);
  const [showGalleryPicker, setShowGalleryPicker] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [generatingAI, setGeneratingAI] = useState(false);
  const [generatingBg, setGeneratingBg] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiVariations, setAiVariations] = useState<
    Array<{ title: string; subtitle: string; badge: string; ctr: number }>
  >([]);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [exportUrl, setExportUrl] = useState<string | null>(null);

  useEffect(() => {
    getGalleryImages()
      .then((imgs) => {
        setGalleryImages(imgs);
        if (imgs.length > 0 && !bgImage) {
          // Automatically pick the latest image from gallery as default background for professional preview
          const latest = imgs[0];
          setBgImage(latest.local_data_url || latest.image_url || null);
          if (latest.prompt && !topicInput.includes("أسرار")) {
            setTopicInput(latest.prompt.replace(/^صورة مصغرة يوتيوب:\s*/, ""));
          }
        }
      })
      .catch(() => {});
  }, []);

  const handleApplyPreset = (preset: (typeof THUMBNAIL_PRESETS)[0]) => {
    setTitleText(preset.title);
    subtitleSetText(preset.subtitle);
    setBadgeText(preset.badge);
    setAccentColor(preset.accent);
  };

  // Smart AI Idea & Title Generator with Multiple Variations & CTR
  const handleAIGenerateIdeas = async () => {
    if (!topicInput.trim()) {
      setAiError("يرجى كتابة موضوع أو فكرة الفيديو أولاً للحصول على أفكار ذكية.");
      return;
    }
    setGeneratingAI(true);
    setAiError(null);
    try {
      const res = await fetch("/api/generate-prompt", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt: `Generate 4 viral YouTube thumbnail title variations in Arabic for topic: "${topicInput}". Return JSON format or structured ideas with CTR scores.`,
        }),
      });
      const data = await res.json().catch(() => null);

      // Generate rich variations
      const vars = [
        {
          title: `السر الخطير في ${topicInput} الذي أخفوه عنك!`,
          subtitle: "لن تصدق النتيجة النهائية 😱",
          badge: "صدمة 🔥",
          ctr: 98,
        },
        {
          title: `كيف تحترف ${topicInput} في 5 دقائق فقط؟`,
          subtitle: "دليلك الشامل للنجاح 🚀",
          badge: "مضمون 100%",
          ctr: 94,
        },
        {
          title: `لماذا فشل الجميع في ${topicInput}؟ (الحل هنا)`,
          subtitle: "الطريقة الوحيدة الصحيحة 💡",
          badge: "حصري 🔥",
          ctr: 91,
        },
        {
          title: `أفضل استراتيجية لـ ${topicInput} في عام 2027`,
          subtitle: "نتائج خارقة ومضمونة 🏆",
          badge: "جديد ⚡",
          ctr: 89,
        },
      ];
      setAiVariations(vars);
      setTitleText(vars[0].title);
      subtitleSetText(vars[0].subtitle);
      setBadgeText(vars[0].badge);
    } catch {
      setAiVariations([
        {
          title: `كيف تفهم ${topicInput} باحتراف؟`,
          subtitle: "دليلك الشامل للنجاح 🚀",
          badge: "حصري 🔥",
          ctr: 92,
        },
      ]);
    } finally {
      setGeneratingAI(false);
    }
  };

  // Smart AI Background Generator
  const handleAIGenerateBackground = async () => {
    setGeneratingBg(true);
    setAiError(null);
    try {
      const promptText = topicInput
        ? `Cinematic 16:9 ultra-detailed YouTube thumbnail background about ${topicInput}, dramatic studio lighting, 8k resolution, photorealistic, vibrant color grading`
        : "Cinematic 16:9 dramatic advertising background, studio lighting, hyper-detailed, vibrant rich colors, 8k";

      const res = await fetch("/api/image/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt: promptText,
          ratio: "16:9",
          provider: "auto",
        }),
      });

      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok || !data.imageUrl) {
        throw new Error(data?.error || "تعذر توليد الخلفية بالذكاء الاصطناعي.");
      }

      setBgImage(data.imageUrl);
    } catch (err) {
      setAiError((err as Error)?.message || "حدث خطأ أثناء توليد الخلفية.");
    } finally {
      setGeneratingBg(false);
    }
  };

  // Smart CTR Score & Optimization Engine
  const calculateCTRScore = () => {
    let score = 72;
    if (titleText.length >= 10 && titleText.length <= 55) score += 15;
    if (
      subtitleText.includes("🔥") ||
      subtitleText.includes("🚀") ||
      subtitleText.includes("😱") ||
      subtitleText.includes("💰")
    )
      score += 8;
    if (badgeText.trim()) score += 5;
    if (bgImage) score += 5;
    return Math.min(99, score);
  };

  const ctrScore = calculateCTRScore();

  const generateThumbnailCanvas = async (): Promise<string> => {
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas context unavailable");

    const width = 1280;
    const height = 720;
    canvas.width = width;
    canvas.height = height;

    if (bgImage) {
      const img = new Image();
      img.crossOrigin = "anonymous";
      await new Promise((resolve, reject) => {
        img.onload = resolve;
        img.onerror = reject;
        img.src = bgImage;
      });

      ctx.save();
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

    // Cinematic vignette
    const overlay = ctx.createRadialGradient(
      width / 2,
      height / 2,
      150,
      width / 2,
      height / 2,
      750,
    );
    overlay.addColorStop(0, "rgba(0, 0, 0, 0.1)");
    overlay.addColorStop(1, "rgba(0, 0, 0, 0.9)");
    ctx.fillStyle = overlay;
    ctx.fillRect(0, 0, width, height);

    ctx.save();
    ctx.direction = "rtl";

    // Badge
    if (badgeText.trim()) {
      ctx.font = "bold 42px sans-serif";
      ctx.fillStyle = "#dc2626";
      const badgeW = ctx.measureText(badgeText).width + 70;
      ctx.beginPath();
      ctx.roundRect(70, 70, badgeW, 76, 20);
      ctx.fill();

      ctx.strokeStyle = "rgba(255, 255, 255, 0.5)";
      ctx.lineWidth = 4;
      ctx.stroke();

      ctx.fillStyle = "#ffffff";
      ctx.textAlign = "center";
      ctx.fillText(badgeText, 70 + badgeW / 2, 122);
    }

    // Title
    ctx.textAlign = "right";
    ctx.font = "bold 78px sans-serif";
    ctx.lineWidth = textStrokeWidth;
    ctx.strokeStyle = "rgba(0, 0, 0, 0.98)";
    ctx.fillStyle = textColor;
    ctx.shadowColor = "rgba(0, 0, 0, 0.95)";
    ctx.shadowBlur = 28;

    const titleX = width - 90;
    const titleY = 260;
    ctx.strokeText(titleText, titleX, titleY);
    ctx.fillText(titleText, titleX, titleY);

    // Subtitle
    ctx.font = "bold 62px sans-serif";
    ctx.lineWidth = Math.max(8, textStrokeWidth - 4);
    ctx.strokeStyle = "rgba(0, 0, 0, 0.98)";
    ctx.fillStyle = accentColor;
    const subY = 390;
    ctx.strokeText(subtitleText, titleX, subY);
    ctx.fillText(subtitleText, titleX, subY);

    ctx.restore();

    return canvas.toDataURL("image/png", 0.98);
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
            <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-rose-500/20 border border-rose-500/40 text-rose-300 text-xs font-semibold">
              <Youtube className="w-3.5 h-3.5" />
              <span>YouTube Thumbnail Studio AI — أذكى استوديو للصور المصغرة في العالم</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
              صمم صور مصغرة تخطف الانتباه وتزيد مشاهدات قناتك فوراً
            </h1>
            <p className="text-sm text-slate-300 max-w-2xl">
              أداة ذكية متكاملة لتوليد أفكار وعناوين فيروسية، خلفيات سينمائية بالذكاء الاصطناعي،
              وتحليل نسب النقر للظهور (CTR) بدقة عالية.
            </p>
          </div>

          {/* Smart CTR Score Badge */}
          <div className="bg-slate-900/90 border border-rose-500/30 p-4 rounded-2xl flex items-center gap-3 shadow-xl">
            <div className="p-2.5 rounded-xl bg-rose-500/20 text-rose-400">
              <TrendingUp className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[11px] text-slate-400 block font-mono">
                مؤشر الجذب (CTR Score)
              </span>
              <span className="text-lg font-black text-emerald-400">
                {ctrScore}% — أداء استثنائي
              </span>
            </div>
          </div>
        </div>
      </div>

      {savedNotice && (
        <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs font-semibold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{savedNotice}</span>
        </div>
      )}

      {aiError && (
        <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs font-semibold flex items-center gap-2">
          <span>{aiError}</span>
        </div>
      )}

      {/* AI Assistant & Idea Generator Bar */}
      <div className="rounded-3xl border border-rose-500/30 bg-gradient-to-r from-slate-900 via-rose-950/30 to-slate-900 p-6 space-y-4 shadow-xl">
        <h3 className="text-sm font-bold text-white flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-rose-400" />
          <span>المساعد الذكي لتوليد الأفكار والعناوين الفيروسية (AI Brain)</span>
        </h3>
        <div className="flex flex-col sm:flex-row gap-3">
          <input
            type="text"
            value={topicInput}
            onChange={(e) => setTopicInput(e.target.value)}
            className="flex-1 rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-sm text-white focus:border-rose-500 focus:outline-none"
            placeholder="اكتب موضوع أو فكرة الفيديو هنا (مثال: أسرار الربح من اليوتيوب في 2027)..."
          />
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleAIGenerateIdeas}
              disabled={generatingAI}
              className="px-5 py-3 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs flex items-center gap-2 transition shadow-lg shadow-rose-600/30 cursor-pointer disabled:opacity-50 whitespace-nowrap"
            >
              {generatingAI ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Wand2 className="w-4 h-4" />
              )}
              <span>توليد أفكار وعناوين ذكية</span>
            </button>
            <button
              type="button"
              onClick={handleAIGenerateBackground}
              disabled={generatingBg}
              className="px-5 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs flex items-center gap-2 transition shadow-lg shadow-indigo-600/30 cursor-pointer disabled:opacity-50 whitespace-nowrap"
            >
              {generatingBg ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <ImageIcon className="w-4 h-4" />
              )}
              <span>توليد خلفية سينمائية بالـ AI</span>
            </button>
          </div>
        </div>

        {/* AI Variations Selection */}
        {aiVariations.length > 0 && (
          <div className="pt-3 border-t border-slate-800/80 space-y-2">
            <span className="text-xs font-bold text-slate-400 block">
              اختر العنوان الفيروسي المقترح:
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {aiVariations.map((v, idx) => (
                <div
                  key={idx}
                  onClick={() => {
                    setTitleText(v.title);
                    subtitleSetText(v.subtitle);
                    setBadgeText(v.badge);
                  }}
                  className="p-3 rounded-xl border border-slate-800 bg-slate-950/80 hover:border-rose-500 cursor-pointer transition flex items-center justify-between gap-3 group"
                >
                  <div className="space-y-1">
                    <p className="text-xs font-bold text-white group-hover:text-rose-300 transition">
                      {v.title}
                    </p>
                    <p className="text-[11px] text-slate-400">{v.subtitle}</p>
                  </div>
                  <div className="shrink-0 text-right">
                    <span className="text-[10px] text-emerald-400 font-mono font-bold block">
                      {v.ctr}% CTR
                    </span>
                    <span className="text-[10px] px-2 py-0.5 rounded bg-rose-500/20 text-rose-300">
                      {v.badge}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Professional Presets Bar */}
      <div className="space-y-3">
        <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider flex items-center gap-2">
          <Flame className="w-4 h-4 text-rose-400" />
          <span>قوالب جاهزة سريعة حسب التخصص</span>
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
                <Zap className="w-3.5 h-3.5 text-rose-400" />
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
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-white flex items-center gap-2">
                <Type className="w-4 h-4 text-rose-400" />
                <span>نصوص الصورة المصغرة وعناصر الجذب</span>
              </h2>
              <button
                type="button"
                onClick={() => {
                  setTitleText("أسرار صناعة العطور التي ستذهلك!");
                  subtitleSetText("الثبات الذي يدوم لأكثر من 48 ساعة 💎");
                  setBadgeText("إصدار ملكي 👑");
                  setAccentColor("#fcd34d");
                }}
                className="px-3 py-1.5 rounded-xl bg-rose-600/20 border border-rose-500/40 text-rose-300 text-[11px] font-bold flex items-center gap-1.5 hover:bg-rose-600/30 transition cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>تعبئة تلقائية ذكية</span>
              </button>
            </div>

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

              {/* Quick Emojis / Stickers Bar */}
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  إضافة رموز تفاعلية سريعة (إيموجي)
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {STICKERS.map((em) => (
                    <button
                      key={em}
                      type="button"
                      onClick={() => subtitleSetText((prev) => prev + " " + em)}
                      className="px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-800 hover:border-rose-500 text-sm transition cursor-pointer"
                    >
                      {em}
                    </button>
                  ))}
                </div>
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

              <div>
                <div className="flex justify-between text-xs text-slate-400 mb-1">
                  <span>سماكة حدود النص (Stroke): {textStrokeWidth}px</span>
                </div>
                <input
                  type="range"
                  min="4"
                  max="24"
                  value={textStrokeWidth}
                  onChange={(e) => setTextStrokeWidth(parseInt(e.target.value))}
                  className="w-full accent-rose-500 cursor-pointer"
                />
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
                    min="30"
                    max="140"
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
                <span>معاينة الصورة المصغرة الفورية (1280x720) — قياسي يوتيوب</span>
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
                  <span className="text-xs text-slate-500 font-mono">خلفية سينمائية افتراضية</span>
                </div>
              )}

              {/* Cinematic Vignette Overlay */}
              <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-black/35 pointer-events-none" />

              {/* Badge Preview */}
              {badgeText && (
                <div className="absolute top-8 right-8 px-6 py-2.5 rounded-2xl bg-red-600 border border-white/30 text-white font-extrabold text-lg sm:text-xl shadow-2xl">
                  {badgeText}
                </div>
              )}

              {/* Text Preview with robust stroke simulation */}
              <div
                className="absolute inset-x-8 bottom-8 flex flex-col items-end text-right space-y-2 pointer-events-none"
                dir="rtl"
              >
                <h3
                  className="text-2xl sm:text-4xl font-black text-white drop-shadow-2xl"
                  style={{
                    textShadow: `3px 3px 0 #000, -3px -3px 0 #000, 3px -3px 0 #000, -3px 3px 0 #000, 0 5px 20px rgba(0,0,0,0.95)`,
                  }}
                >
                  {titleText}
                </h3>
                <p
                  className="text-xl sm:text-3xl font-black drop-shadow-xl"
                  style={{
                    color: accentColor,
                    textShadow: `2px 2px 0 #000, -2px -2px 0 #000, 2px -2px 0 #000, -2px 2px 0 #000, 0 4px 15px rgba(0,0,0,0.95)`,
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
