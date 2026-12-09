import { createFileRoute, Link } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import {
  ArrowLeft,
  Sparkles,
  Download,
  Printer,
  Compass,
  Anchor,
  Palmtree,
  Fish,
  Utensils,
  Coffee,
  ShieldCheck,
  Plus,
  Trash2,
  RefreshCw,
  Layers,
  Laptop,
  Stethoscope,
  Building,
  Camera,
  CheckCircle2,
  Sun,
} from "lucide-react";

export const Route = createFileRoute("/presentation")({
  head: () => ({
    meta: [
      { title: "استوديو البوسترات والبرزنتيشن الحي الفائق السطوع — AuraCraft" },
      {
        name: "description",
        content:
          "أنشئ بوسترات وعروض تقديمية حية بصور طبيعية فائقة السطوع والوضوح لكافة التخصصات والمجالات.",
      },
    ],
  }),
  component: PresentationStudioPage,
});

interface PanelItem {
  id: string;
  title: string;
  subtitle: string;
  description: string;
  imageUrl: string;
  badgeText: string;
}

interface PresentationData {
  industry: string;
  brandTitle: string;
  brandSubtitle: string;
  mainTitle: string;
  arabicTitle: string;
  tagline: string;
  locationText: string;
  priceAmount: string;
  priceSub: string;
  panels: PanelItem[];
}

const INDUSTRY_PRESETS: Record<string, PresentationData> = {
  tourism: {
    industry: "Tourism & Marine Expeditions / سياحة ورحلات بحرية",
    brandTitle: "ROYAL YACHTS",
    brandSubtitle: "DISCOVER EXPERIENCE ENJOY",
    mainTitle: "ROYAL SEA ADVENTURE",
    arabicTitle: "مغامرة رويال البحرية",
    tagline: "More Than a Trip, A Royal Experience ♡",
    locationText: "Red Sea... A Different Blue",
    priceAmount: "$45",
    priceSub: "PER PERSON / رسوم المصيف شاملة",
    panels: [
      {
        id: "1",
        title: "INTRO DIVING & SNORKELING",
        subtitle: "YOUR FIRST BREATH UNDER THE SEA",
        description:
          "5 meters depth, 10 minutes unforgettable feeling with professional instructors.",
        imageUrl:
          "https://images.unsplash.com/photo-1544551763-46a013bb70d5?auto=format&fit=crop&w=800&q=80",
        badgeText: "01 . DIVE",
      },
      {
        id: "2",
        title: "ORANGE BAY PARADISE",
        subtitle: "RELAX . SWIM . EXPLORE",
        description: "Crystal clear turquoise water, white sandy beaches and swinging vibes.",
        imageUrl:
          "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=800&q=80",
        badgeText: "02 . ISLAND",
      },
      {
        id: "3",
        title: "ROYAL SEAFOOD BUFFET",
        subtitle: "FRESH . TASTY . VARIETY",
        description:
          "Exquisite open buffet featuring fresh catches, grilled seafood, and oriental delicacies.",
        imageUrl:
          "https://images.unsplash.com/photo-1555396273-367ea4eb4db5?auto=format&fit=crop&w=800&q=80",
        badgeText: "03 . BUFFET",
      },
      {
        id: "4",
        title: "TROPICAL FRUIT CARNIVAL",
        subtitle: "A SWEET ENDING TO A PERFECT DAY",
        description:
          "Hand-crafted carved fruit sculptures, seasonal tropical fruits and fresh refreshing juices.",
        imageUrl:
          "https://images.unsplash.com/photo-1610832958506-aa56368176cf?auto=format&fit=crop&w=800&q=80",
        badgeText: "04 . CARNIVAL",
      },
    ],
  },
  tech: {
    industry: "Tech & AI Intelligence / تكنولوجيا الذكاء الاصطناعي",
    brandTitle: "NEXUS AI",
    brandSubtitle: "AUTONOMOUS SYSTEMS LABS",
    mainTitle: "NEURAL ECOSYSTEM PLATFORM",
    arabicTitle: "منصة النظم العصبية الذكية",
    tagline: "Unleash Limitless Compute Power & Real-Time Agents",
    locationText: "Global Cloud Neural Grid",
    priceAmount: "$99",
    priceSub: "PER MONTH / باقة الفرق المتقدمة",
    panels: [
      {
        id: "1",
        title: "AUTONOMOUS AGENTS",
        subtitle: "SELF-DIRECTING WORKFLOWS",
        description: "Execute complex multi-step reasoning tasks with zero manual intervention.",
        imageUrl:
          "https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=800&q=80",
        badgeText: "01 . AGENTS",
      },
      {
        id: "2",
        title: "REAL-TIME STREAMING",
        subtitle: "SUB-MILLISECOND LATENCY",
        description: "Ultra-fast websocket communication pipelines for live interactive apps.",
        imageUrl:
          "https://images.unsplash.com/photo-1526374965328-7f61d4dc18c5?auto=format&fit=crop&w=800&q=80",
        badgeText: "02 . SPEED",
      },
      {
        id: "3",
        title: "DEEP VISION SYNTHESIS",
        subtitle: "PHOTOREALISTIC RENDERING",
        description: "Generate breathtaking 4K imagery and cinematic video frames instantly.",
        imageUrl:
          "https://images.unsplash.com/photo-1620712943543-bcc4688e7485?auto=format&fit=crop&w=800&q=80",
        badgeText: "03 . VISION",
      },
      {
        id: "4",
        title: "ENTERPRISE SECURITY",
        subtitle: "MILITARY-GRADE ENCRYPTION",
        description: "Complete data isolation, SOC2 compliance, and private VPC deployment.",
        imageUrl:
          "https://images.unsplash.com/photo-1563986768609-322da13575f3?auto=format&fit=crop&w=800&q=80",
        badgeText: "04 . SECURE",
      },
    ],
  },
  medical: {
    industry: "Medical & Aesthetic Clinic / رعاية طبية وتجميلية",
    brandTitle: "AURA CLINIQUE",
    brandSubtitle: "ADVANCED DERMATOLOGY & WELLNESS",
    mainTitle: "LUXURY WELLNESS & LASER",
    arabicTitle: "مجمع العناية الطبية والتجميلية",
    tagline: "Redefining Natural Beauty & Holistic Health",
    locationText: "Medical Tower Elite Suite 500",
    priceAmount: "$150",
    priceSub: "VIP CONSULTATION / استشارة شاملة",
    panels: [
      {
        id: "1",
        title: "ADVANCED DERMATOLOGY",
        subtitle: "SKIN REJUVENATION & GLOW",
        description: "State-of-the-art laser treatments and personalized skin revitalizing care.",
        imageUrl:
          "https://images.unsplash.com/photo-1519494026892-80bbd2d6fd0d?auto=format&fit=crop&w=800&q=80",
        badgeText: "01 . SKIN",
      },
      {
        id: "2",
        title: "EXPERT SPECIALISTS",
        subtitle: "WORLD-CLASS BOARD CERTIFIED",
        description: "Renowned doctors dedicated to delivering exceptional medical outcomes.",
        imageUrl:
          "https://images.unsplash.com/photo-1559839734-2b71ea197ec2?auto=format&fit=crop&w=800&q=80",
        badgeText: "02 . EXPERTS",
      },
      {
        id: "3",
        title: "HOLISTIC WELLNESS",
        subtitle: "MIND, BODY & REJUVENATION",
        description: "Comprehensive health programs designed for long-lasting vitality.",
        imageUrl:
          "https://images.unsplash.com/photo-1540555700478-4be289fbecef?auto=format&fit=crop&w=800&q=80",
        badgeText: "03 . CARE",
      },
      {
        id: "4",
        title: "VIP SUITE RECOVERY",
        subtitle: "ABSOLUTE PRIVACY & COMFORT",
        description: "Luxurious recovery suites equipped with premium hospitality amenities.",
        imageUrl:
          "https://images.unsplash.com/photo-1584515979956-d9f6e5d09982?auto=format&fit=crop&w=800&q=80",
        badgeText: "04 . VIP",
      },
    ],
  },
  realestate: {
    industry: "Real Estate & Architecture / عقارات وتصميم هندسي فاخر",
    brandTitle: "OPULENCE ESTATES",
    brandSubtitle: "PREMIUM ARCHITECTURE & VILLAS",
    mainTitle: "WATERFRONT SKYLINE RESIDENCY",
    arabicTitle: "أبراج الأفق الساحلية الفاخرة",
    tagline: "Where Breathtaking Architecture Meets Serene Nature",
    locationText: "Marina Bay Prime District",
    priceAmount: "$650K",
    priceSub: "STARTING PRICE / خطط سداد ميسرة",
    panels: [
      {
        id: "1",
        title: "PANORAMIC SKYLINE",
        subtitle: "UNMATCHED WATERFRONT VIEWS",
        description: "Floor-to-ceiling glass windows framing endless ocean horizons.",
        imageUrl:
          "https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?auto=format&fit=crop&w=800&q=80",
        badgeText: "01 . VIEWS",
      },
      {
        id: "2",
        title: "MODERN INTERIORS",
        subtitle: "LUXURY ITALIAN MARBLE & WOOD",
        description: "Exquisite architectural finishes crafted by award-winning designers.",
        imageUrl:
          "https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=800&q=80",
        badgeText: "02 . DESIGN",
      },
      {
        id: "3",
        title: "INFINITY POOLS",
        subtitle: "PRIVATE ROOFTOP OASIS",
        description: "Breathtaking rooftop pools overlooking the shimmering coastline.",
        imageUrl:
          "https://images.unsplash.com/photo-1576013551627-0cc20b96c2a7?auto=format&fit=crop&w=800&q=80",
        badgeText: "03 . POOLS",
      },
      {
        id: "4",
        title: "EXCLUSIVE CLUBHOUSE",
        subtitle: "FINE DINING & WELLNESS",
        description: "Private members club offering gourmet dining and wellness centers.",
        imageUrl:
          "https://images.unsplash.com/photo-1512917774080-9991f1c4c750?auto=format&fit=crop&w=800&q=80",
        badgeText: "04 . CLUB",
      },
    ],
  },
};

function PresentationStudioPage() {
  const [data, setData] = useState<PresentationData>(() => {
    try {
      const saved = localStorage.getItem("auracraft_presentation_data_v4");
      if (saved) return JSON.parse(saved);
    } catch {
      // ignore
    }
    return INDUSTRY_PRESETS.tourism;
  });

  const [activeTab, setActiveTab] = useState<"editor" | "preview">("preview");

  useEffect(() => {
    try {
      localStorage.setItem("auracraft_presentation_data_v4", JSON.stringify(data));
    } catch {
      // ignore
    }
  }, [data]);

  const loadPreset = (presetKey: string) => {
    if (INDUSTRY_PRESETS[presetKey]) {
      setData(INDUSTRY_PRESETS[presetKey]);
    }
  };

  const updateField = (field: keyof PresentationData, value: string) => {
    setData((prev) => ({ ...prev, [field]: value }));
  };

  const updatePanel = (id: string, field: keyof PanelItem, value: string) => {
    setData((prev) => ({
      ...prev,
      panels: prev.panels.map((p) => (p.id === id ? { ...p, [field]: value } : p)),
    }));
  };

  const addPanel = () => {
    const newPanel: PanelItem = {
      id: Date.now().toString(),
      title: "NEW LIVE PANEL",
      subtitle: "FEATURE HIGHLIGHT",
      description: "Description of the live visual panel and service features.",
      imageUrl:
        "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=800&q=80",
      badgeText: "05 . PANEL",
    };
    setData((prev) => ({ ...prev, panels: [...prev.panels, newPanel] }));
  };

  const removePanel = (id: string) => {
    setData((prev) => ({
      ...prev,
      panels: prev.panels.filter((p) => p.id !== id),
    }));
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 pb-20 selection:bg-amber-500 selection:text-slate-950">
      {/* Top Header */}
      <header className="border-b border-amber-500/20 bg-slate-900/80 backdrop-blur sticky top-0 z-40 px-4 sm:px-8 py-4">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Link
              to="/"
              className="p-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-amber-400 transition flex items-center justify-center border border-amber-500/30 shadow"
              title="العودة للاستوديو الرئيسي"
            >
              <ArrowLeft className="w-5 h-5" />
            </Link>
            <div>
              <h1 className="text-lg sm:text-xl font-black text-amber-300 flex items-center gap-2">
                <span>👑 استوديو البوسترات والعروض الحية (فائق السطوع والوضوح)</span>
                <span className="text-xs px-2.5 py-0.5 rounded-full bg-amber-500/20 text-amber-400 font-mono border border-amber-500/30">
                  Bright Live Visual Studio
                </span>
              </h1>
              <p className="text-xs text-slate-400">
                صور حية طبيعية مضاءة بوضوح وجمال تام تماماً كالنماذج العالمية الاحترافية
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex bg-slate-950 p-1 rounded-xl border border-slate-800">
              <button
                type="button"
                onClick={() => setActiveTab("preview")}
                className={`px-4 py-2 rounded-lg text-xs font-bold transition ${
                  activeTab === "preview"
                    ? "bg-amber-500 text-slate-950 shadow-md"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                معاينة البوستر الحي
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("editor")}
                className={`px-4 py-2 rounded-lg text-xs font-bold transition ${
                  activeTab === "editor"
                    ? "bg-amber-500 text-slate-950 shadow-md"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                جدول البيانات والصور
              </button>
            </div>

            <button
              type="button"
              onClick={() => window.print()}
              className="p-2.5 rounded-xl bg-amber-600 hover:bg-amber-500 text-slate-950 font-bold transition flex items-center gap-1.5 shadow"
              title="طباعة أو حفظ PDF"
            >
              <Printer className="w-4 h-4" />
              <span className="hidden sm:inline text-xs">طباعة / PDF</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-8 py-8 space-y-8">
        {/* Industry Quick Templates Bar */}
        <div className="bg-slate-900/90 border border-amber-500/30 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-4 shadow-lg">
          <div className="flex items-center gap-2 text-xs font-bold text-amber-400">
            <Layers className="w-4 h-4" />
            <span>اختر نمط البوستر الحي المشرق لأي مجال:</span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => loadPreset("tourism")}
              className="px-3.5 py-1.5 rounded-xl bg-sky-950 hover:bg-sky-900 text-sky-200 border border-sky-500/30 text-xs font-bold transition flex items-center gap-1.5"
            >
              <Compass className="w-3.5 h-3.5" />
              <span>رحلات وسياحة بحرية</span>
            </button>
            <button
              type="button"
              onClick={() => loadPreset("tech")}
              className="px-3.5 py-1.5 rounded-xl bg-indigo-950 hover:bg-indigo-900 text-indigo-200 border border-indigo-500/30 text-xs font-bold transition flex items-center gap-1.5"
            >
              <Laptop className="w-3.5 h-3.5" />
              <span>تكنولوجيا وذكاء اصطناعي</span>
            </button>
            <button
              type="button"
              onClick={() => loadPreset("medical")}
              className="px-3.5 py-1.5 rounded-xl bg-emerald-950 hover:bg-emerald-900 text-emerald-200 border border-emerald-500/30 text-xs font-bold transition flex items-center gap-1.5"
            >
              <Stethoscope className="w-3.5 h-3.5" />
              <span>مجمع طبي وتجميلي</span>
            </button>
            <button
              type="button"
              onClick={() => loadPreset("realestate")}
              className="px-3.5 py-1.5 rounded-xl bg-amber-950 hover:bg-amber-900 text-amber-200 border border-amber-500/30 text-xs font-bold transition flex items-center gap-1.5"
            >
              <Building className="w-3.5 h-3.5" />
              <span>عقارات وأبراج فاخرة</span>
            </button>
          </div>
        </div>

        {activeTab === "editor" ? (
          /* Editor & Table Section */
          <div className="space-y-8 animate-fadeIn">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-xl font-black text-white flex items-center gap-2">
                  <span>📊 جدول التحكم في اللوحات والصور الحية والبيانات</span>
                </h2>
                <p className="text-xs text-slate-400 mt-1">
                  عدل العناوين، الروابط، والصور الحية لكل لوحة في البوستر بحرية تامة.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setActiveTab("preview")}
                  className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold transition shadow-md"
                >
                  معاينة البوستر الحي المباشر
                </button>
              </div>
            </div>

            {/* General Info Card */}
            <div className="bg-slate-900/80 border border-amber-500/20 rounded-3xl p-6 space-y-6 shadow-xl">
              <h3 className="text-sm font-bold text-amber-300 uppercase tracking-wider border-b border-slate-800 pb-3">
                1. البيانات العامة وهوية البوستر
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                <div className="space-y-1.5 sm:col-span-2 lg:col-span-3">
                  <label className="text-xs font-bold text-slate-300">المجال / القطاع</label>
                  <input
                    type="text"
                    value={data.industry}
                    onChange={(e) => updateField("industry", e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-amber-500"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-300">اسم العلامة التجارية</label>
                  <input
                    type="text"
                    value={data.brandTitle}
                    onChange={(e) => updateField("brandTitle", e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-amber-500"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-300">الشعار الفرعي</label>
                  <input
                    type="text"
                    value={data.brandSubtitle}
                    onChange={(e) => updateField("brandSubtitle", e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-amber-500"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-300">
                    العنوان الرئيسي (إنجليزي)
                  </label>
                  <input
                    type="text"
                    value={data.mainTitle}
                    onChange={(e) => updateField("mainTitle", e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-amber-500"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-300">العنوان العربي</label>
                  <input
                    type="text"
                    value={data.arabicTitle}
                    onChange={(e) => updateField("arabicTitle", e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-amber-500"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-300">
                    الشعار التسويقي (Tagline)
                  </label>
                  <input
                    type="text"
                    value={data.tagline}
                    onChange={(e) => updateField("tagline", e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-amber-500"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-300">السعر أو التكلفة</label>
                  <input
                    type="text"
                    value={data.priceAmount}
                    onChange={(e) => updateField("priceAmount", e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-amber-500 font-mono"
                  />
                </div>
              </div>
            </div>

            {/* Panels / Live Image Grid Data Section */}
            <div className="bg-slate-900/80 border border-amber-500/20 rounded-3xl p-6 space-y-6 shadow-xl">
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <h3 className="text-sm font-bold text-amber-300 uppercase tracking-wider">
                  2. جدول لوحات الصور الحية والخدمات (Live Photo Panels)
                </h3>
                <button
                  type="button"
                  onClick={addPanel}
                  className="px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs flex items-center gap-1 transition shadow"
                >
                  <Plus className="w-4 h-4" />
                  <span>إضافة لوحة جديدة</span>
                </button>
              </div>

              <div className="space-y-6">
                {data.panels.map((p, idx) => (
                  <div
                    key={p.id}
                    className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-4"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-mono text-amber-400 font-bold">
                        اللوحة رقم #{idx + 1}
                      </span>
                      <button
                        type="button"
                        onClick={() => removePanel(p.id)}
                        className="p-1.5 rounded-lg bg-rose-500/20 hover:bg-rose-500 text-rose-300 hover:text-white transition"
                        title="حذف اللوحة"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                      <div className="space-y-1">
                        <label className="text-[11px] text-slate-400">العنوان الرئيسي</label>
                        <input
                          type="text"
                          value={p.title}
                          onChange={(e) => updatePanel(p.id, "title", e.target.value)}
                          className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[11px] text-slate-400">العنوان الفرعي</label>
                        <input
                          type="text"
                          value={p.subtitle}
                          onChange={(e) => updatePanel(p.id, "subtitle", e.target.value)}
                          className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[11px] text-slate-400">نص الشارة (Badge)</label>
                        <input
                          type="text"
                          value={p.badgeText}
                          onChange={(e) => updatePanel(p.id, "badgeText", e.target.value)}
                          className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white font-mono"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[11px] text-slate-400">
                          رابط الصورة الحية (Image URL)
                        </label>
                        <input
                          type="text"
                          value={p.imageUrl}
                          onChange={(e) => updatePanel(p.id, "imageUrl", e.target.value)}
                          className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white font-mono"
                        />
                      </div>
                      <div className="space-y-1 sm:col-span-2 lg:col-span-4">
                        <label className="text-[11px] text-slate-400">الوصف التفصيلي</label>
                        <input
                          type="text"
                          value={p.description}
                          onChange={(e) => updatePanel(p.id, "description", e.target.value)}
                          className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white"
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        ) : (
          /* Live Photo Poster Preview Section - BRIGHT & NATURAL */
          <div className="space-y-6 animate-fadeIn">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-xl font-black text-amber-300 flex items-center gap-2">
                  <span>🎨 المعاينة الحية للبوستر المشرق فائق الوضوح</span>
                  <span className="text-xs px-2 py-0.5 rounded bg-amber-500/20 text-amber-400 font-mono">
                    {data.industry}
                  </span>
                </h2>
                <p className="text-xs text-slate-400 mt-1">
                  صور حية طبيعية مضاءة بوضوح كامل، ألوان نابضة بالحياة، وإضاءة ساطعة تماماً
                  كالبوسترات الأصلية.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setActiveTab("editor")}
                  className="px-4 py-2 rounded-xl bg-slate-900 border border-slate-800 hover:bg-slate-800 text-amber-400 text-xs font-bold transition"
                >
                  تعديل الصور والبيانات
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold transition shadow-md flex items-center gap-1.5"
                >
                  <Download className="w-4 h-4" />
                  <span>تصدير وبدء الطباعة</span>
                </button>
              </div>
            </div>

            {/* The Majestic Bright Coastal Poster Container */}
            <div className="relative rounded-3xl overflow-hidden border-4 border-amber-400 shadow-2xl bg-gradient-to-b from-sky-700 via-teal-800 to-slate-900 text-white p-6 sm:p-10 space-y-8">
              {/* Poster Header */}
              <div className="flex flex-col sm:flex-row items-center justify-between gap-6 border-b border-amber-400/40 pb-6 relative z-10">
                <div className="flex items-center gap-4 text-center sm:text-right">
                  <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-amber-300 to-amber-500 flex items-center justify-center text-slate-950 shadow-lg border-2 border-amber-200">
                    <CrownIcon className="w-8 h-8" />
                  </div>
                  <div>
                    <h3 className="text-2xl font-black tracking-wider text-amber-300 font-serif drop-shadow">
                      {data.brandTitle}
                    </h3>
                    <p className="text-[11px] tracking-widest text-amber-100 font-mono">
                      {data.brandSubtitle}
                    </p>
                  </div>
                </div>

                <div className="text-center">
                  <h2 className="text-3xl sm:text-4xl lg:text-5xl font-black tracking-tight text-white font-serif drop-shadow-xl">
                    {data.mainTitle}
                  </h2>
                  <div className="mt-1.5 inline-block px-6 py-1.5 rounded-full bg-amber-400 text-slate-950 text-sm font-black shadow-lg">
                    {data.arabicTitle}
                  </div>
                </div>

                <div className="text-center sm:text-left">
                  <p className="text-xs text-amber-100 font-serif italic font-bold">
                    {data.tagline}
                  </p>
                  <p className="text-[11px] font-mono text-cyan-200 mt-1 font-bold">
                    {data.locationText}
                  </p>
                </div>
              </div>

              {/* Live Photo Panels Grid - BRIGHT & NATURAL IMAGES */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 relative z-10">
                {data.panels.map((p) => (
                  <div
                    key={p.id}
                    className="group relative rounded-3xl overflow-hidden border-2 border-amber-400/80 bg-white shadow-2xl flex flex-col justify-between min-h-[380px]"
                  >
                    <div className="absolute inset-0 z-0">
                      <img
                        src={p.imageUrl}
                        alt={p.title}
                        className="w-full h-full object-cover group-hover:scale-105 transition duration-500 brightness-105 contrast-105 saturate-110"
                      />
                      {/* Light soft gradient at the bottom only so text is readable without darkening the photo */}
                      <div className="absolute inset-0 bg-gradient-to-t from-slate-950/95 via-slate-950/40 to-transparent" />
                    </div>

                    <div className="relative z-10 p-5 flex items-center justify-between">
                      <span className="px-3.5 py-1 rounded-full bg-amber-400 text-slate-950 font-black text-[10px] tracking-wider shadow-md">
                        {p.badgeText}
                      </span>
                      <Sun className="w-5 h-5 text-amber-300 drop-shadow" />
                    </div>

                    <div className="relative z-10 p-5 space-y-2 pt-16">
                      <h4 className="text-base font-black text-white font-serif tracking-wide drop-shadow">
                        {p.title}
                      </h4>
                      <p className="text-[11px] font-extrabold text-amber-300 tracking-wider drop-shadow">
                        {p.subtitle}
                      </p>
                      <p className="text-[11px] text-slate-100 leading-relaxed font-sans drop-shadow">
                        {p.description}
                      </p>
                    </div>
                  </div>
                ))}
              </div>

              {/* Bottom Footer Callout & Pricing */}
              <div className="flex flex-col sm:flex-row items-center justify-between gap-6 pt-6 border-t border-amber-400/40 relative z-10">
                <div className="flex items-center gap-6 text-center sm:text-right">
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="w-5 h-5 text-amber-300" />
                    <span className="text-xs text-amber-100 font-bold">
                      معتمد رسمياً وضمان الجودة الشاملة
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-5 h-5 text-amber-300" />
                    <span className="text-xs text-amber-100 font-bold">
                      دعم فني وخدمة استثنائية متواصلة
                    </span>
                  </div>
                </div>

                <div className="px-8 py-3.5 rounded-2xl bg-amber-400 text-slate-950 font-black shadow-2xl flex items-center gap-4 border-2 border-amber-200">
                  <div className="text-right">
                    <span className="text-[10px] uppercase block tracking-wider font-bold opacity-90">
                      SPECIAL OFFER / فقط
                    </span>
                    <span className="text-2xl sm:text-3xl font-serif font-black">
                      {data.priceAmount}
                    </span>
                  </div>
                  <div className="text-xs border-r border-slate-950/25 pr-4 font-black">
                    {data.priceSub}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

function CrownIcon(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg
      {...props}
      xmlns="http://www.w3.org/2000/svg"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="m2 4 3 12h14l3-12-6 7-4-7-4 7-6-7z" />
      <path d="M5 20h14" />
    </svg>
  );
}
