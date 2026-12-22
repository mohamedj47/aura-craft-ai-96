import { useState, type ChangeEvent } from "react";
import {
  Megaphone,
  Sparkles,
  Wand2,
  Image as ImageIcon,
  Video,
  Download,
  Layers,
  CheckCircle2,
  Loader2,
  Sliders,
  Palette,
  Target,
  FileText,
  Share2,
  Eye,
  RefreshCw,
  Plus,
  Trash2,
} from "lucide-react";
import { autoSaveGeneratedImage, saveGeneratedVideo } from "@/lib/gallery-store";

interface AdBrief {
  brandName: string;
  category: string;
  offer: string;
  targetAudience: string;
  location: string;
  objective: string;
  ctaText: string;
  contactInfo: string;
  primaryColor: string;
  logoText: string;
}

interface AdStrategy {
  concept: string;
  angle: string;
  hook: string;
  headline: string;
  subheadline: string;
  bodyCopy: string;
  visualDirection: string;
}

interface StoryboardScene {
  sceneNumber: number;
  duration: number;
  visualDesc: string;
  motionInstruction: string;
  voiceover: string;
  onScreenText: string;
}

const CATEGORIES = [
  {
    id: "dental",
    nameAr: "عيادات الأسنان والطب",
    nameEn: "Dental & Medical",
    style:
      "Premium dental-care advertising photograph inside a real modern dental clinic. Show a qualified dentist in a clean white coat consulting with an adult patient in a contemporary treatment room; visible dental chair and authentic clinical equipment in the background. Natural candid interaction, reassuring professional atmosphere, realistic healthy smile, accurate dental setting, premium healthcare brand art direction, soft clean daylight, crisp realistic details. The main subject must be clearly related to dentistry, not fashion, bridal, wedding, beauty, or glamour photography. No wedding dress, no veil, no tiara, no bridal styling.",
  },
  {
    id: "restaurant",
    nameAr: "المطاعم والمأكولات",
    nameEn: "Restaurant & Food",
    style:
      "Gourmet food advertising photography, richly textured dishes, dramatic cinematic chiaroscuro lighting, vibrant appetizing colors, luxurious restaurant table setting, professional food styling, 8k resolution.",
  },
  {
    id: "real_estate",
    nameAr: "العقارات والاستثمار",
    nameEn: "Real Estate",
    style:
      "Ultra-luxury architectural interior design photography, spacious elegant living room with panoramic views, warm ambient golden hour lighting, rich luxurious materials, high-end real estate catalog masterpiece, 8k.",
  },
  {
    id: "fashion",
    nameAr: "الأزياء والموضة",
    nameEn: "Fashion & Apparel",
    style:
      "High-fashion editorial advertising campaign, sophisticated model wearing designer clothing, dramatic studio rim lighting, rich vibrant colors, exquisite textile textures, Vogue magazine grade, 8k resolution.",
  },
  {
    id: "tourism",
    nameAr: "السفر والتمويل السياحي",
    nameEn: "Tourism & Hotels",
    style:
      "Breathtaking luxury travel destination photography, golden hour atmospheric sunlight, crystal clear turquoise water, 5-star resort atmosphere, vibrant rich colors, cinematic travel commercial, 8k.",
  },
  {
    id: "ecommerce",
    nameAr: "التجارة الإلكترونية والتقنية",
    nameEn: "E-Commerce & Tech",
    style:
      "Sleek futuristic product launch advertising, minimalist premium backdrop, vibrant neon accent lighting, cinematic reflections, Apple-grade product photography, 8k resolution.",
  },
  {
    id: "custom",
    nameAr: "نشاط مخصص آخر",
    nameEn: "Custom Business",
    style:
      "High-end commercial advertising masterclass photography, professional art direction, vibrant rich color grading, pristine studio lighting and composition, 8k resolution.",
  },
];

const CATEGORY_PRESETS: Record<string, AdBrief> = {
  dental: {
    brandName: "عيادات ابتسامة النخبة",
    category: "dental",
    offer: "زراعة الأسنان الفورية مع إمكانية التقسيط المريح وبدون فوائد",
    targetAudience: "الباحثون عن ابتسامة هوليوود وعلاج الأسنان المتقدم في الرياض",
    location: "الرياض، المملكة العربية السعودية",
    objective: "زيادة الحجوزات والمواعيد الاستشارية",
    ctaText: "احجز استشارتك المجانية الآن",
    contactInfo: "تواصل معنا: 920000000",
    primaryColor: "#0ea5e9",
    logoText: "Elite Smile Clinic",
  },
  restaurant: {
    brandName: "مطاعم الذوق الرفيع",
    category: "restaurant",
    offer: "قائمة المشاوي الملكية مع خصم 25% على طلبات العائلات",
    targetAudience: "عشاق الأكل الفاخر والعوائل الباحثون عن تجربة طهي مميزة",
    location: "دبي، الإمارات العربية المتحدة",
    objective: "زيادة الطلبات والتوصيل السريع",
    ctaText: "اطلب وجبتك المفضلة الآن",
    contactInfo: "التوصيل السريع: 800-TASTE",
    primaryColor: "#f59e0b",
    logoText: "Gourmet Table",
  },
  real_estate: {
    brandName: "مجموعة العقارات الراقية",
    category: "real_estate",
    offer: "فلل فاخرة بإطلالة بانورامية مع خطط سداد مرنة على 7 سنوات",
    targetAudience: "المستثمرون والراغبون في امتلاك منازل الأحلام الفاخرة",
    location: "جدة، المملكة العربية السعودية",
    objective: "حجز جولات عقارية واستفسارات المبيعات",
    ctaText: "احجز جولتك العقارية اليوم",
    contactInfo: "مبيعات العقارات: 0500000000",
    primaryColor: "#10b981",
    logoText: "Prime Estates",
  },
  fashion: {
    brandName: "دار أزياء أورا للاستايل",
    category: "fashion",
    offer: "تشكيلة الخريف الجديدة من الأزياء الراقية بخصم حصري 30%",
    targetAudience: "المهتمون بالموضة العصرية والإطلالات الفاخرة",
    location: "الدوحة، قطر",
    objective: "زيادة المبيعات الإلكترونية وزيارات المتجر",
    ctaText: "تسوق التشكيلة الجديدة الآن",
    contactInfo: "متجرنا الإلكتروني: aura-fashion.com",
    primaryColor: "#ec4899",
    logoText: "Aura Couture",
  },
  tourism: {
    brandName: "وكالة الرحلات الملكية للسياحة",
    category: "tourism",
    offer: "باكدج العيد الشامل (طيران، إقامة خمس نجوم، وجولات سياحية)",
    targetAudience: "العوائل والمسافرون الباحثون عن رحلات سياحية فاخرة ومريحة",
    location: "الكويت، دولة الكويت",
    objective: "حجز الباقات السياحية وإصدار التذاكر",
    ctaText: "احجز رحلتك القادمة الآن",
    contactInfo: "خدمة العملاء: +965 22000000",
    primaryColor: "#3b82f6",
    logoText: "Royal Trips",
  },
  ecommerce: {
    brandName: "متجر التكنولوجيا الذكية",
    category: "ecommerce",
    offer: "أحدث الأجهزة الذكية مع ضمان سنتين وتوصيل مجاني خلال ساعتين",
    targetAudience: "عشاق التكنولوجيا والمهتمون باقتناء أحدث الأدوات الذكية",
    location: "المنامة، البحرين",
    objective: "زيادة المبيعات والطلبات عبر الإنترنت",
    ctaText: "اطلب الجهاز الآن واستفد بالشحن المجاني",
    contactInfo: "الدعم الفني: 1800-TECH",
    primaryColor: "#8b5cf6",
    logoText: "SmartTech Store",
  },
  custom: {
    brandName: "شركة الابتكار التجاري المتطور",
    category: "custom",
    offer: "خدمات تجارية واستشارية احترافية لتعزيز نمو أعمالك بنسبة 200%",
    targetAudience: "أصحاب المشاريع والشركات الناشئة الباحثون عن تميز تنافسي",
    location: "مسقط، سلطنة عمان",
    objective: "طلب استشارة أعمال مجانية",
    ctaText: "تواصل معنا وابدأ اليوم",
    contactInfo: "الخط الساخن: +968 24000000",
    primaryColor: "#6366f1",
    logoText: "Apex Innovations",
  },
};

export default function AuraAdStudio() {
  const [step, setStep] = useState<"brief" | "strategy" | "visuals" | "video">("brief");

  // Brief state
  const [brief, setBrief] = useState<AdBrief>(CATEGORY_PRESETS.dental);

  const handleCategorySelect = (catId: string) => {
    const preset = CATEGORY_PRESETS[catId] || CATEGORY_PRESETS.dental;
    setBrief(preset);
  };

  const [generatingStrategy, setGeneratingStrategy] = useState(false);
  const [strategy, setStrategy] = useState<AdStrategy | null>({
    concept: "حملة ثقة واطمئنان تركز على جودة زراعة الأسنان الفورية وتجربة المريض المريحة.",
    angle: "التحول الجذري في الثقة بالنفس مع حلول طبية موثوقة وبدون ألم.",
    hook: "هل تعاني من فقدان الأسنان وترغب بابتسامة متكاملة في جلسة واحدة؟",
    headline: "ابتسامة الأحلام أصبحت حقيقة اليوم",
    subheadline: "زراعة الأسنان الفورية بأحدث التقنيات العالمية وبدون ألم",
    bodyCopy:
      "في عيادات ابتسامة النخبة، نجمع بين الخبرة الطبية الفائقة والتكنولوجيا الرقمية المتطورة لنمنحك ابتسامة طبيعية متينة تدوم لمدى الحياة.",
    visualDirection:
      "إضاءة سريرية ناعمة ونظيفة، طابع طبي واثق، بورتريه احترافي لطبيب أسنان مبتسم ومطمئن.",
  });

  // Visual Generation state
  const [aspectRatio, setAspectRatio] = useState<"1:1" | "4:5" | "9:16" | "16:9">("1:1");
  const [generatingImage, setGeneratingImage] = useState(false);
  const [adImageUrl, setAdImageUrl] = useState<string | null>(null);
  const [generationError, setGenerationError] = useState<string | null>(null);
  const [badgeText, setBadgeText] = useState("عروض لفترة محدودة");
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [adImageSaved, setAdImageSaved] = useState(false);

  // Storyboard state
  const [storyboard, setStoryboard] = useState<StoryboardScene[]>([
    {
      sceneNumber: 1,
      duration: 3,
      visualDesc: "لقطة سينمائية واسعة لعيادة أسنان حديثة وفاخرة مع إضاءة دافئة ومريحة.",
      motionInstruction: "Slow cinematic zoom in, smooth focus pull",
      voiceover: "تستحق دائماً أن تظهر أجمل ابتسامة بثقة كاملة.",
      onScreenText: "ابتسامة واثقة كل يوم",
    },
    {
      sceneNumber: 2,
      duration: 4,
      visualDesc: "طبيب أسنان متخصص يقوم بفحص رقمي متقدم مع ابتسامة مطمئنة للمريض.",
      motionInstruction: "Subtle pan right, elegant subject tracking",
      voiceover: "نقدم لك أحدث تقنيات زراعة الأسنان الفورية وبدون أي ألم.",
      onScreenText: "زراعة فورية وبدون ألم",
    },
    {
      sceneNumber: 3,
      duration: 3,
      visualDesc: "شخص يبتسم بثقة تامة أمام الكاميرا مع ظهور شعار العيادة وزر الحجز.",
      motionInstruction: "Static epic portrait with soft lighting pulse",
      voiceover: "احجز استشارتك المجانية اليوم وابدأ رحلة التغيير.",
      onScreenText: "احجز استشارتك الآن",
    },
  ]);

  const [generatingVideo, setGeneratingVideo] = useState(false);
  const [videoProgress, setVideoProgress] = useState(0);
  const [videoUrl, setVideoUrl] = useState<string | null>(null);

  const handleGenerateStrategy = () => {
    setGeneratingStrategy(true);
    setTimeout(() => {
      const selectedCat = CATEGORIES.find((c) => c.id === brief.category) || CATEGORIES[0];
      setStrategy({
        concept: `حملة إعلانية تسويقية مركزة لـ "${brief.brandName}" تستهدف ${brief.targetAudience} لتعزيز ${brief.objective}.`,
        angle: `التركيز على القيمة التنافسية والعرض الرئيسي: ${brief.offer}.`,
        hook: `اكتشف الفرق الحقيقي والجودة الاستثنائية مع ${brief.brandName} في ${brief.location}.`,
        headline: `ارتقِ بتجربتك مع ${brief.brandName}`,
        subheadline: brief.offer,
        bodyCopy: `نحن نقدم أفضل الحلول المتكاملة لتلبية احتياجاتك في ${brief.location} بأعلى معايير الجودة والاحترافية.`,
        visualDirection: selectedCat.style,
      });
      setGeneratingStrategy(false);
      setStep("strategy");
    }, 1200);
  };

  const handleGenerateAdVisual = async () => {
    setGeneratingImage(true);
    setGenerationError(null);
    setSavedNotice(null);
    try {
      const selectedCat = CATEGORIES.find((c) => c.id === brief.category) || CATEGORIES[0];
      const finalPrompt = [
        "Create one premium, photorealistic commercial advertisement background image. Follow the selected business category literally; do not substitute an unrelated model portrait or generic glamour image.",
        `Business: ${brief.brandName}.`,
        `Offer: ${brief.offer}.`,
        `Target audience: ${brief.targetAudience}.`,
        `Location context: ${brief.location}.`,
        `Campaign objective: ${brief.objective}.`,
        `Visual art direction: ${selectedCat.style}`,
        "Use a believable real-world commercial scene, category-specific props and environment, intentional composition with clear negative space for Arabic ad copy to be added by the app. Premium professional photography, natural human anatomy, realistic skin and material textures, balanced exposure, precise focus, polished but not overprocessed color grading.",
        "Do not render any words, letters, logos, phone numbers, watermarks, signatures, UI, borders, or mockup frames. Do not introduce wedding, bridal, fashion, or beauty imagery unless the selected category explicitly requests it.",
      ].join("\\n");

      const res = await fetch("/api/image/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt: finalPrompt,
          ratio: aspectRatio,
          // Keep the established automatic provider chain: FLUX Schnell first,
          // then FLUX Dev and configured fallbacks if an upstream Space is unavailable.
          provider: "auto",
        }),
      });

      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok || !data.imageUrl) {
        throw new Error(data?.error || "تعذر توليد الصورة الإعلانية.");
      }

      // Every successful generation is a new gallery item. Never overwrite the
      // previous result when the user asks for a variation.
      setAdImageUrl(data.imageUrl);
      setAdImageSaved(false);
      setStep("visuals");

      try {
        await autoSaveGeneratedImage({
          id: `ad_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
          image_url: data.imageUrl,
          prompt: `إعلان تجاري - ${brief.brandName}: ${brief.offer}`,
          ratio: aspectRatio,
          width: 1024,
          height: 1024,
          source: "aura-ad-studio",
        });
        setAdImageSaved(true);
        setSavedNotice("تم حفظ الصورة تلقائياً في المعرض الفني.");
      } catch (saveError) {
        console.error("[Aura Ad Studio] Automatic gallery save failed:", saveError);
        setSavedNotice("تم توليد الصورة، لكن تعذر حفظها تلقائياً. يمكنك إعادة محاولة الحفظ.");
      }
    } catch (err) {
      setGenerationError((err as Error)?.message || "حدث خطأ أثناء توليد التصميم الإعلاني.");
    } finally {
      setGeneratingImage(false);
    }
  };

  const handleSaveToGallery = async () => {
    if (!adImageUrl) return;
    if (adImageSaved) {
      setSavedNotice("الصورة محفوظة بالفعل في المعرض الفني.");
      return;
    }
    try {
      await autoSaveGeneratedImage({
        id: `ad_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
        image_url: adImageUrl,
        prompt: `إعلان تجاري - ${brief.brandName}: ${brief.offer}`,
        ratio: aspectRatio,
        width: 1024,
        height: 1024,
        source: "aura-ad-studio",
      });
      setAdImageSaved(true);
      setSavedNotice("تم حفظ الإعلان بنجاح في المعرض الفني!");
    } catch (saveError) {
      console.error("[Aura Ad Studio] Manual gallery save failed:", saveError);
      setSavedNotice("تعذر الحفظ في المعرض. حاول مرة أخرى.");
    }
  };

  const handleGenerateVideoAd = async () => {
    if (!adImageUrl) {
      setGenerationError("يرجى توليد التصميم البصري أولاً قبل تحويله إلى إعلان فيديو.");
      return;
    }
    setGeneratingVideo(true);
    setVideoProgress(10);
    try {
      const res = await fetch("/api/video/start", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          imageBase64: adImageUrl,
          userPrompt:
            storyboard[0]?.motionInstruction ||
            "Cinematic motion and professional advertising presentation",
          speechText: storyboard[0]?.voiceover || brief.offer,
          duration: 5,
          cameraMotion: "pan_right",
          motionLevel: "medium",
          style: "cinematic",
          aspectRatio,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok || !data.operationName) {
        throw new Error(data?.error || data?.message || "تعذر بدء توليد الفيديو الإعلاني.");
      }

      const operationName = data.operationName;
      const pollInterval = setInterval(async () => {
        try {
          const statusRes = await fetch("/api/video/status", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ operationName }),
          });
          const statusData = await statusRes.json();
          if (statusData.ok && statusData.done && statusData.videoUri) {
            clearInterval(pollInterval);
            const fullVideoUrl = statusData.videoUri.startsWith("http")
              ? statusData.videoUri
              : statusData.videoUri.startsWith("/api")
                ? statusData.videoUri
                : `/api/video/stream?uri=${encodeURIComponent(operationName)}`;
            setVideoUrl(fullVideoUrl);
            setGeneratingVideo(false);
            setVideoProgress(100);
            try {
              await saveGeneratedVideo({
                id: `ad_video_${Date.now()}`,
                video_url: fullVideoUrl,
                prompt: `إعلان فيديو - ${brief.brandName}`,
                duration: 5,
                source: "aura-ad-studio",
              });
            } catch {
              // gallery non-fatal
            }
          } else if (statusData.error) {
            clearInterval(pollInterval);
            setGeneratingVideo(false);
            setGenerationError(statusData.error || "فشل توليد الفيديو الإعلاني.");
          } else {
            setVideoProgress((prev) => Math.min(90, prev + 12));
          }
        } catch {
          // polling retry
        }
      }, 3000);
    } catch (err) {
      setGeneratingVideo(false);
      setGenerationError((err as Error)?.message || "حدث خطأ في خدمة الفيديو.");
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-8" dir="rtl">
      {/* Header Banner */}
      <div className="relative rounded-3xl border border-indigo-500/30 bg-gradient-to-r from-indigo-950/80 via-slate-900 to-slate-950 p-6 sm:p-8 overflow-hidden shadow-2xl">
        <div className="absolute top-0 right-0 -mt-10 -mr-10 w-72 h-72 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 left-0 -mb-10 -ml-10 w-72 h-72 bg-purple-500/10 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-500/20 border border-indigo-500/40 text-indigo-300 text-xs font-semibold">
              <Megaphone className="w-3.5 h-3.5" />
              <span>Aura Ad Studio — محرك الإنتاج الإعلاني التجاري بالذكاء الاصطناعي</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
              حول فكرة عملك إلى حملة إعلانية مذهلة في ثوانٍ
            </h1>
            <p className="text-sm text-slate-300 max-w-2xl">
              استوديو متكامل يجمع استراتيجيات التسويق الاحترافية، توليد التصاميم البصرية عالية
              الجودة، طباعة النصوص العربية بدقة، وإنتاج الفيديوهات التجارية المتحركة.
            </p>
          </div>

          <div className="flex items-center gap-2 bg-slate-900/90 border border-slate-800 p-1.5 rounded-2xl">
            <button
              type="button"
              onClick={() => setStep("brief")}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                step === "brief"
                  ? "bg-indigo-600 text-white shadow-lg shadow-indigo-600/30"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              1. الموجز الإعلاني
            </button>
            <button
              type="button"
              onClick={() => strategy && setStep("strategy")}
              disabled={!strategy}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                step === "strategy"
                  ? "bg-indigo-600 text-white shadow-lg shadow-indigo-600/30"
                  : "text-slate-400 hover:text-white disabled:opacity-40"
              }`}
            >
              2. الاستراتيجية
            </button>
            <button
              type="button"
              onClick={() => adImageUrl && setStep("visuals")}
              disabled={!adImageUrl}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                step === "visuals"
                  ? "bg-indigo-600 text-white shadow-lg shadow-indigo-600/30"
                  : "text-slate-400 hover:text-white disabled:opacity-40"
              }`}
            >
              3. التصميم والنصوص
            </button>
            <button
              type="button"
              onClick={() => adImageUrl && setStep("video")}
              disabled={!adImageUrl}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                step === "video"
                  ? "bg-indigo-600 text-white shadow-lg shadow-indigo-600/30"
                  : "text-slate-400 hover:text-white disabled:opacity-40"
              }`}
            >
              4. الفيديو الإعلاني
            </button>
          </div>
        </div>
      </div>

      {/* Step 1: Universal Advertising Brief */}
      {step === "brief" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2 space-y-6">
            <div className="rounded-3xl border border-slate-800 bg-slate-900/90 p-6 sm:p-8 space-y-6">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="p-2.5 rounded-xl bg-indigo-500/10 border border-indigo-500/30 text-indigo-400">
                    <Target className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-lg font-bold text-white">
                      الموجز الإعلاني التجاري (Universal Ad Brief)
                    </h2>
                    <p className="text-xs text-slate-400">
                      أدخل تفاصيل مشروعك أو خدمتك وسيقوم الذكاء الاصطناعي ببناء الحملة
                    </p>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    اسم النشاط التجاري أو العلامة
                  </label>
                  <input
                    type="text"
                    value={brief.brandName}
                    onChange={(e) => setBrief({ ...brief, brandName: e.target.value })}
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-2.5 text-sm text-white focus:border-indigo-500 focus:outline-none"
                    placeholder="مثال: عيادات ابتسامة النخبة"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    تصنيف النشاط
                  </label>
                  <select
                    value={brief.category}
                    onChange={(e) => handleCategorySelect(e.target.value)}
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-2.5 text-sm text-white focus:border-indigo-500 focus:outline-none"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.nameAr}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  العرض الرئيسي أو الميزة التنافسية
                </label>
                <textarea
                  rows={2}
                  value={brief.offer}
                  onChange={(e) => setBrief({ ...brief, offer: e.target.value })}
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-2.5 text-sm text-white focus:border-indigo-500 focus:outline-none resize-none"
                  placeholder="مثال: خصم 30% على زراعة الأسنان مع استشارة مجانية"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    الجمهور المستهدف
                  </label>
                  <input
                    type="text"
                    value={brief.targetAudience}
                    onChange={(e) => setBrief({ ...brief, targetAudience: e.target.value })}
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-2.5 text-sm text-white focus:border-indigo-500 focus:outline-none"
                    placeholder="مثال: المهتمون بالعناية بالأسنان في الرياض"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    المنطقة الجغرافية
                  </label>
                  <input
                    type="text"
                    value={brief.location}
                    onChange={(e) => setBrief({ ...brief, location: e.target.value })}
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-2.5 text-sm text-white focus:border-indigo-500 focus:outline-none"
                    placeholder="مثال: الرياض، السعودية"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    الهدف الإعلاني
                  </label>
                  <input
                    type="text"
                    value={brief.objective}
                    onChange={(e) => setBrief({ ...brief, objective: e.target.value })}
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-2.5 text-sm text-white focus:border-indigo-500 focus:outline-none"
                    placeholder="زيادة المبيعات / الحجوزات"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    نص زر التفاعل (CTA)
                  </label>
                  <input
                    type="text"
                    value={brief.ctaText}
                    onChange={(e) => setBrief({ ...brief, ctaText: e.target.value })}
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-2.5 text-sm text-white focus:border-indigo-500 focus:outline-none"
                    placeholder="احجز موعدك الآن"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    معلومات التواصل
                  </label>
                  <input
                    type="text"
                    value={brief.contactInfo}
                    onChange={(e) => setBrief({ ...brief, contactInfo: e.target.value })}
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-2.5 text-sm text-white focus:border-indigo-500 focus:outline-none"
                    placeholder="رقم الهاتف أو الموقع"
                  />
                </div>
              </div>

              <div className="pt-4 flex justify-end">
                <button
                  type="button"
                  onClick={handleGenerateStrategy}
                  disabled={generatingStrategy}
                  className="px-6 py-3 rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white font-bold text-sm shadow-lg shadow-indigo-600/30 flex items-center gap-2 transition cursor-pointer disabled:opacity-50"
                >
                  {generatingStrategy ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>جاري تحليل استراتيجية الحملة...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4" />
                      <span>توليد الاستراتيجية والنصوص الإعلانية</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>

          <div className="space-y-6">
            <div className="rounded-3xl border border-slate-800 bg-slate-900/90 p-6 space-y-4">
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <Palette className="w-4 h-4 text-indigo-400" />
                <span>إرشادات الجودة الإعلانية</span>
              </h3>
              <ul className="space-y-3 text-xs text-slate-300 leading-relaxed">
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <span>
                    <strong>فصل الرؤية البصرية عن النصوص:</strong> يتم توليد صور عالية الجودة خالية
                    من التشوهات، بينما تتكفل طبقة التصميم برسم النصوص العربية بوضوح.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <span>
                    <strong>استراتيجية مقنعة:</strong> يولد النظام عناوين جذابة (Hooks) ومحتوى
                    تسويقي مصمم خصيصاً لسوقك المستهدف.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <span>
                    <strong>تصدير متعدد المنصات:</strong> جاهز للنشر على فيسبوك، إنستغرام، وتيك توك
                    بمقاسات مختلفة.
                  </span>
                </li>
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* Step 2: AI Advertising Strategist */}
      {step === "strategy" && strategy && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2 space-y-6">
            <div className="rounded-3xl border border-slate-800 bg-slate-900/90 p-6 sm:p-8 space-y-6">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="p-2.5 rounded-xl bg-purple-500/10 border border-purple-500/30 text-purple-400">
                    <Wand2 className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-lg font-bold text-white">
                      الاستراتيجية الإعلانية والنصوص (AI Copywriting)
                    </h2>
                    <p className="text-xs text-slate-400">
                      تم صياغة العناوين والنصوص الإعلانية بعناية فائقة لتناسب السوق المستهدف
                    </p>
                  </div>
                </div>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-indigo-300 mb-1">
                    الرئيسية والعنوان الجاذب (Headline)
                  </label>
                  <input
                    type="text"
                    value={strategy.headline}
                    onChange={(e) => setStrategy({ ...strategy, headline: e.target.value })}
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-2.5 text-sm text-white focus:border-indigo-500 focus:outline-none font-bold"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-indigo-300 mb-1">
                    العنوان الفرعي والعرض (Subheadline)
                  </label>
                  <input
                    type="text"
                    value={strategy.subheadline}
                    onChange={(e) => setStrategy({ ...strategy, subheadline: e.target.value })}
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-2.5 text-sm text-white focus:border-indigo-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-indigo-300 mb-1">
                    النص التسويقي التفصيلي (Ad Copy)
                  </label>
                  <textarea
                    rows={3}
                    value={strategy.bodyCopy}
                    onChange={(e) => setStrategy({ ...strategy, bodyCopy: e.target.value })}
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-2.5 text-sm text-white focus:border-indigo-500 focus:outline-none resize-none"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="p-4 rounded-2xl border border-slate-800 bg-slate-950/60 space-y-1">
                    <span className="text-[11px] text-slate-400 block font-medium">
                      الزاوية الإعلانية (Angle)
                    </span>
                    <p className="text-xs text-slate-200">{strategy.angle}</p>
                  </div>

                  <div className="p-4 rounded-2xl border border-slate-800 bg-slate-950/60 space-y-1">
                    <span className="text-[11px] text-slate-400 block font-medium">
                      الخطاف العاطفي (Hook)
                    </span>
                    <p className="text-xs text-slate-200">{strategy.hook}</p>
                  </div>
                </div>
              </div>

              <div className="pt-4 flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setStep("brief")}
                  className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold transition"
                >
                  الرجوع للموجز
                </button>

                <button
                  type="button"
                  onClick={handleGenerateAdVisual}
                  disabled={generatingImage}
                  className="px-6 py-3 rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white font-bold text-sm shadow-lg shadow-indigo-600/30 flex items-center gap-2 transition cursor-pointer disabled:opacity-50"
                >
                  {generatingImage ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>جاري توليد التصميم الإعلاني البصري...</span>
                    </>
                  ) : (
                    <>
                      <ImageIcon className="w-4 h-4" />
                      <span>الانتقال لتصميم البوستر الإعلاني</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>

          <div className="space-y-6">
            <div className="rounded-3xl border border-slate-800 bg-slate-900/90 p-6 space-y-4">
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <FileText className="w-4 h-4 text-purple-400" />
                <span>التوجيه البصري المقترح</span>
              </h3>
              <p className="text-xs text-slate-300 leading-relaxed bg-slate-950 p-4 rounded-2xl border border-slate-800">
                {strategy.visualDirection}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Step 3: Professional Ad Image Generation & Text Composition Editor */}
      {step === "visuals" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2 space-y-6">
            <div className="rounded-3xl border border-slate-800 bg-slate-900/90 p-6 sm:p-8 space-y-6">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400">
                    <ImageIcon className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-lg font-bold text-white">
                      معاينة الإعلان مع طبقة التصميم والتنسيق
                    </h2>
                    <p className="text-xs text-slate-400">
                      تصميم بصري احترافي مع دمج دقيق للعناوين والشارات الترويجية وزر التفاعل
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {(["1:1", "4:5", "9:16", "16:9"] as const).map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setAspectRatio(r)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                        aspectRatio === r
                          ? "bg-indigo-600 text-white"
                          : "bg-slate-800 text-slate-400 hover:text-white"
                      }`}
                    >
                      {r}
                    </button>
                  ))}
                </div>
              </div>

              {generationError && (
                <div className="p-3 rounded-xl border border-rose-500/40 bg-rose-500/10 text-xs text-rose-300">
                  {generationError}
                </div>
              )}

              {/* Ad Composition Canvas Preview */}
              <div className="relative w-full rounded-2xl overflow-hidden border border-slate-800 bg-black aspect-square flex items-center justify-center group shadow-2xl">
                {adImageUrl ? (
                  <>
                    <img src={adImageUrl} alt="Ad Visual" className="w-full h-full object-cover" />

                    {/* Professional Ad Overlay Composition Layer */}
                    <div
                      className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-black/40 p-6 flex flex-col justify-between"
                      dir="rtl"
                    >
                      {/* Top Bar: Badge & Logo */}
                      <div className="flex items-center justify-between">
                        <span className="px-3 py-1 rounded-full bg-indigo-600/90 text-white text-[11px] font-bold shadow-md">
                          {badgeText}
                        </span>
                        <span className="text-xs font-extrabold text-white/90 bg-black/40 px-3 py-1 rounded-lg backdrop-blur-md">
                          {brief.brandName}
                        </span>
                      </div>

                      {/* Bottom Bar: Headline, Subheadline & CTA */}
                      <div className="space-y-3">
                        <div className="space-y-1">
                          <h2 className="text-xl sm:text-2xl font-black text-white drop-shadow-lg leading-tight">
                            {strategy?.headline}
                          </h2>
                          <p className="text-xs sm:text-sm font-medium text-amber-300 drop-shadow">
                            {strategy?.subheadline}
                          </p>
                        </div>

                        <div className="pt-2 flex items-center justify-between gap-3">
                          <button
                            type="button"
                            className="flex-1 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs sm:text-sm shadow-xl shadow-indigo-600/40 transition text-center"
                          >
                            {brief.ctaText}
                          </button>
                          {brief.contactInfo && (
                            <span className="text-[11px] font-semibold text-white/90 bg-white/10 backdrop-blur-md px-3 py-3 rounded-xl border border-white/20">
                              {brief.contactInfo}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </>
                ) : (
                  <div className="text-center space-y-3">
                    <Loader2 className="w-8 h-8 animate-spin text-indigo-400 mx-auto" />
                    <p className="text-xs text-slate-400">جاري إعداد التصميم البصري الإعلاني...</p>
                  </div>
                )}
              </div>

              {savedNotice && (
                <div className="p-3 rounded-xl border border-emerald-500/40 bg-emerald-500/10 text-xs text-emerald-300 flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{savedNotice}</span>
                </div>
              )}

              <div className="flex items-center justify-between pt-4">
                <button
                  type="button"
                  onClick={handleGenerateAdVisual}
                  disabled={generatingImage}
                  className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold flex items-center gap-2 transition cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${generatingImage ? "animate-spin" : ""}`} />
                  <span>إعادة توليد الصورة البصرية</span>
                </button>

                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={handleSaveToGallery}
                    className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition flex items-center gap-2 cursor-pointer shadow-lg shadow-emerald-600/20"
                  >
                    <Layers className="w-4 h-4" />
                    <span>حفظ في المعرض</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setStep("video")}
                    className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white text-xs font-bold transition flex items-center gap-2 cursor-pointer shadow-lg shadow-indigo-600/30"
                  >
                    <Video className="w-4 h-4" />
                    <span>الانتقال لاستوديو الفيديو التجاري</span>
                  </button>
                </div>
              </div>
            </div>
          </div>

          <div className="space-y-6">
            <div className="rounded-3xl border border-slate-800 bg-slate-900/90 p-6 space-y-4">
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <Sliders className="w-4 h-4 text-indigo-400" />
                <span>إعدادات الشارة والنصوص</span>
              </h3>

              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    نص الشارة الترويجية (Badge)
                  </label>
                  <input
                    type="text"
                    value={badgeText}
                    onChange={(e) => setBadgeText(e.target.value)}
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white focus:border-indigo-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    نص زر التفاعل (CTA)
                  </label>
                  <input
                    type="text"
                    value={brief.ctaText}
                    onChange={(e) => setBrief({ ...brief, ctaText: e.target.value })}
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white focus:border-indigo-500 focus:outline-none"
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Step 4: Animated Video Advertisement Studio */}
      {step === "video" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2 space-y-6">
            <div className="rounded-3xl border border-slate-800 bg-slate-900/90 p-6 sm:p-8 space-y-6">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="p-2.5 rounded-xl bg-purple-500/10 border border-purple-500/30 text-purple-400">
                    <Video className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-lg font-bold text-white">
                      استوديو الفيديو التجاري المتحرك (Wan 2.2 I2V)
                    </h2>
                    <p className="text-xs text-slate-400">
                      تحويل البوستر الإعلاني إلى مقطع فيديو تجاري سينمائي متطابق الجودة
                    </p>
                  </div>
                </div>
              </div>

              {/* Storyboard table */}
              <div className="space-y-3">
                <h3 className="text-xs font-bold text-slate-300">
                  السيناريو الإعلاني (Storyboard)
                </h3>
                {storyboard.map((sc, idx) => (
                  <div
                    key={idx}
                    className="p-4 rounded-2xl border border-slate-800 bg-slate-950/70 space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-indigo-400">
                        المشهد {sc.sceneNumber} ({sc.duration} ثوانٍ)
                      </span>
                      <input
                        type="text"
                        value={sc.onScreenText}
                        onChange={(e) => {
                          const updated = [...storyboard];
                          updated[idx].onScreenText = e.target.value;
                          setStoryboard(updated);
                        }}
                        className="bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1 text-xs text-white w-48"
                        placeholder="النص على الشاشة"
                      />
                    </div>
                    <p className="text-xs text-slate-300">{sc.visualDesc}</p>
                    <div className="flex items-center gap-4 text-[11px] text-slate-400">
                      <span>
                        التعليق الصوتي: <strong>{sc.voiceover}</strong>
                      </span>
                    </div>
                  </div>
                ))}
              </div>

              {generatingVideo && (
                <div className="space-y-2 p-4 rounded-2xl border border-indigo-500/30 bg-indigo-500/10 text-center">
                  <Loader2 className="w-6 h-6 animate-spin text-indigo-400 mx-auto" />
                  <p className="text-xs font-medium text-indigo-200">
                    جاري توليد وتحريك الفيديو التجاري عبر محرك Wan 2.2 ({videoProgress}%)...
                  </p>
                </div>
              )}

              {videoUrl && (
                <div className="space-y-3">
                  <h3 className="text-xs font-bold text-emerald-400">الفيديو التجاري الجاهز ✓</h3>
                  <video
                    controls
                    src={videoUrl}
                    className="w-full rounded-2xl border border-slate-800 shadow-2xl aspect-video bg-black"
                  />
                  <div className="flex justify-end">
                    <a
                      href={videoUrl}
                      download={`aura-ad-commercial-${Date.now()}.mp4`}
                      className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center gap-2 transition"
                    >
                      <Download className="w-4 h-4" />
                      <span>تحميل الفيديو التجاري</span>
                    </a>
                  </div>
                </div>
              )}

              <div className="pt-4 flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setStep("visuals")}
                  className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold transition"
                >
                  الرجوع للتصميم الثابت
                </button>

                <button
                  type="button"
                  onClick={handleGenerateVideoAd}
                  disabled={generatingVideo}
                  className="px-6 py-3 rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white font-bold text-sm shadow-lg shadow-indigo-600/30 flex items-center gap-2 transition cursor-pointer disabled:opacity-50"
                >
                  {generatingVideo ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>جاري إنتاج الفيديو...</span>
                    </>
                  ) : (
                    <>
                      <Video className="w-4 h-4" />
                      <span>بدء إنتاج وتحريك الفيديو التجاري</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>

          <div className="space-y-6">
            <div className="rounded-3xl border border-slate-800 bg-slate-900/90 p-6 space-y-4">
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <Share2 className="w-4 h-4 text-emerald-400" />
                <span>جاهز للتسويق والنشر</span>
              </h3>
              <p className="text-xs text-slate-300 leading-relaxed">
                يتم دمج التعليق الصوتي والمشاهد المتحركة تلقائياً لإنتاج إعلان فيديو متوافق تماماً
                مع إعلانات منصات التواصل الاجتماعي.
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
