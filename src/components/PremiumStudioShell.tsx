import { useState, useEffect, type ReactNode } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import {
  Sparkles,
  Video,
  Image as ImageIcon,
  LayoutDashboard,
  Sliders,
  Terminal,
  Layers,
  BookOpen,
  Wand2,
  Menu,
  X,
  Coins,
  Globe,
  ChevronRight,
  ShieldCheck,
  Cpu,
  Home,
  Palette,
  Megaphone,
  Clapperboard,
} from "lucide-react";

interface PremiumStudioShellProps {
  children: ReactNode;
}

const PRESETS = {
  studio: {
    nameAr: "استوديو الفضاء",
    nameEn: "Studio Space",
    bg: "bg-[#07090E]",
    surface: "bg-[#0E111A]/95 border-slate-800/80",
    accent: "from-indigo-600 via-purple-600 to-pink-600",
    pill: "bg-indigo-500/15 text-indigo-300 border-indigo-500/40",
  },
  bento: {
    nameAr: "بينتو هندسي",
    nameEn: "Bento Dark",
    bg: "bg-[#09090B]",
    surface: "bg-[#111113] border-zinc-800",
    accent: "from-zinc-100 to-zinc-300",
    pill: "bg-zinc-800 text-zinc-200 border-zinc-700",
  },
  canvas: {
    nameAr: "المحرر الاحترافي",
    nameEn: "Pro Canvas",
    bg: "bg-[#0F172A]",
    surface: "bg-[#1E293B]/90 border-slate-700/60",
    accent: "from-blue-600 to-indigo-500",
    pill: "bg-blue-500/15 text-blue-300 border-blue-500/30",
  },
  airy: {
    nameAr: "الهجين المضيء",
    nameEn: "Airy Light",
    bg: "bg-[#F8FAFC]",
    surface: "bg-white border-slate-200 shadow-sm",
    accent: "from-slate-900 to-slate-800",
    pill: "bg-slate-100 text-slate-700 border-slate-200",
  },
};

export default function PremiumStudioShell({ children }: PremiumStudioShellProps) {
  const routerState = useRouterState();
  const currentPath = routerState.location.pathname;

  const [sidebarOpen, setSidebarOpen] = useState<boolean>(true);
  const [lang, setLang] = useState<"ar" | "en">("ar");
  const [presetKey, setPresetKey] = useState<keyof typeof PRESETS>("studio");
  const [mounted, setMounted] = useState<boolean>(false);

  useEffect(() => {
    setMounted(true);
    try {
      const savedPreset = localStorage.getItem("auracraft_theme_preset");
      if (savedPreset && savedPreset in PRESETS) {
        setPresetKey(savedPreset as keyof typeof PRESETS);
      }
    } catch {
      // ignore
    }
  }, []);

  const handlePresetChange = (key: keyof typeof PRESETS) => {
    setPresetKey(key);
    try {
      localStorage.setItem("auracraft_theme_preset", key);
    } catch {
      // ignore
    }
  };

  const theme = PRESETS[presetKey];
  const isLight = presetKey === "airy";
  const currentLang = mounted ? lang : "ar";

  const navigationItems = [
    { nameAr: "الرئيسية", nameEn: "Home Dashboard", path: "/home", icon: Home },
    { nameAr: "استوديو الصور", nameEn: "Image Studio", path: "/", icon: ImageIcon },
    { nameAr: "استوديو الإعلانات", nameEn: "Aura Ad Studio", path: "/ad-studio", icon: Megaphone },
    { nameAr: "استوديو الفيديو", nameEn: "Video Studio", path: "/synthesis", icon: Video },
    {
      nameAr: "استوديو صور يوتيوب المصغّرة",
      nameEn: "YouTube Thumbnail Studio",
      path: "/thumbnail-studio",
      icon: Clapperboard,
    },
    { nameAr: "المعرض الفني", nameEn: "Gallery & Vault", path: "/gallery", icon: Layers },
    { nameAr: "مساحة العمل", nameEn: "Workspace", path: "/workspace", icon: LayoutDashboard },
    { nameAr: "استوديو التحكم", nameEn: "Control Studio", path: "/control-studio", icon: Sliders },
    { nameAr: "مهندس الأوامر", nameEn: "Prompt Architect", path: "/architect", icon: Wand2 },
    { nameAr: "الدراسات الإنسانية", nameEn: "Humanist Studies", path: "/anatomy", icon: BookOpen },
    { nameAr: "بيئة الاختبار والتشخيص", nameEn: "Sandbox & QA", path: "/sandbox", icon: Terminal },
  ];

  const navigationGroups = [
    {
      titleAr: "الرئيسية",
      titleEn: "Main",
      items: [
        { nameAr: "لوحة التحكم", nameEn: "Home / Dashboard", path: "/home", icon: Home },
        { nameAr: "استوديو الصور", nameEn: "Image Studio", path: "/", icon: ImageIcon },
        {
          nameAr: "استوديو الإعلانات",
          nameEn: "Aura Ad Studio",
          path: "/ad-studio",
          icon: Megaphone,
        },
        { nameAr: "استوديو الفيديو", nameEn: "Video Studio", path: "/synthesis", icon: Video },
        {
          nameAr: "استوديو صور يوتيوب المصغّرة",
          nameEn: "YouTube Thumbnail Studio",
          path: "/thumbnail-studio",
          icon: Clapperboard,
        },
        {
          nameAr: "المعرض الفني",
          nameEn: "My Creations / Gallery",
          path: "/gallery",
          icon: Layers,
        },
        { nameAr: "مساحة العمل", nameEn: "Workspace", path: "/workspace", icon: LayoutDashboard },
      ],
    },
    {
      titleAr: "أدوات الإبداع",
      titleEn: "Creative Tools",
      items: [
        {
          nameAr: "مهندس الأوامر",
          nameEn: "Creative Prompt Architect",
          path: "/architect",
          icon: Wand2,
        },
        {
          nameAr: "الدراسات الإنسانية",
          nameEn: "Humanist Studies",
          path: "/anatomy",
          icon: BookOpen,
        },
      ],
    },
    {
      titleAr: "خيارات متقدمة",
      titleEn: "Advanced",
      items: [
        { nameAr: "استوديو التحكم", nameEn: "Control Hub", path: "/control-studio", icon: Sliders },
      ],
    },
  ];

  return (
    <div
      dir={currentLang === "ar" ? "rtl" : "ltr"}
      className={`min-h-screen ${theme.bg} ${
        isLight ? "text-slate-900" : "text-slate-100"
      } flex flex-col font-sans transition-colors duration-300 selection:bg-indigo-600 selection:text-white`}
      style={{
        fontFamily:
          currentLang === "ar"
            ? "'IBM Plex Sans Arabic', sans-serif"
            : "'Plus Jakarta Sans', sans-serif",
      }}
    >
      {/* Top Header Bar with Theme Switcher */}
      <header
        className={`h-16 border-b ${isLight ? "border-slate-200" : "border-slate-800/80"} ${theme.surface} backdrop-blur-xl sticky top-0 z-50 px-4 sm:px-6 flex items-center justify-between shadow-lg transition-colors`}
      >
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setSidebarOpen((prev) => !prev)}
            className={`p-2.5 rounded-xl ${isLight ? "bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-200" : "bg-[#161B28] hover:bg-slate-800 text-slate-300 border-slate-800"} transition-all border cursor-pointer`}
            aria-label="Toggle Sidebar"
          >
            {sidebarOpen ? (
              <X className="w-5 h-5 text-indigo-400" />
            ) : (
              <Menu className="w-5 h-5 text-indigo-400" />
            )}
          </button>

          <Link to="/home" className="flex items-center gap-3 cursor-pointer">
            <div
              className={`w-10 h-10 rounded-xl bg-gradient-to-tr ${theme.accent} flex items-center justify-center shadow-lg ring-2 ring-indigo-500/20 text-white`}
            >
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-sm font-extrabold tracking-tight flex items-center gap-2">
                <span>AuraCraft.ai</span>
                <span
                  className={`px-2 py-0.5 rounded-md border text-[10px] font-mono ${theme.pill}`}
                >
                  PRO STUDIO v8.5
                </span>
              </h1>
              <p
                className={`text-[11px] ${isLight ? "text-slate-500" : "text-slate-400"} hidden sm:block`}
              >
                {currentLang === "ar"
                  ? "منصة الذكاء الاصطناعي الإبداعية المتقدمة"
                  : "Advanced AI Creative Platform"}
              </p>
            </div>
          </Link>
        </div>

        {/* Theme Presets Quick Switcher */}
        <div className="hidden xl:flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-black/10 border border-current/10">
          <Palette className="w-3.5 h-3.5 opacity-60 me-1" />
          <span className="text-[11px] opacity-60 me-2">
            {currentLang === "ar" ? "الستايل:" : "Theme:"}
          </span>
          {Object.entries(PRESETS).map(([key, p]) => (
            <button
              key={key}
              onClick={() => handlePresetChange(key as keyof typeof PRESETS)}
              className={`px-2.5 py-1 rounded-lg text-xs font-medium transition ${
                presetKey === key
                  ? theme.pill + " border shadow-sm"
                  : "opacity-60 hover:opacity-100"
              }`}
            >
              {currentLang === "ar" ? p.nameAr : p.nameEn}
            </button>
          ))}
        </div>

        {/* Right Status & Metrics */}
        <div className="flex items-center gap-3">
          {/* Token Balance Pill */}
          <div
            className={`flex items-center gap-2 px-3.5 py-1.5 rounded-xl ${isLight ? "bg-slate-100 border-slate-200" : "bg-[#161B28] border-slate-800"} border text-xs shadow-sm`}
          >
            <Coins className="w-4 h-4 text-amber-400" />
            <span className="font-bold">150</span>
            <span className="opacity-60 text-[10px]">Tokens</span>
          </div>

          {/* GPU Health Badge */}
          <div className="hidden md:flex items-center gap-2 px-3 py-1.5 rounded-xl bg-emerald-950/40 border border-emerald-500/30 text-xs text-emerald-300">
            <Cpu className="w-4 h-4 text-emerald-400" />
            <span className="text-[11px] font-medium">Wan 2.2 / ZeroGPU Active</span>
          </div>

          {/* Language Toggle */}
          <button
            type="button"
            onClick={() => setLang((l) => (l === "ar" ? "en" : "ar"))}
            className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl ${isLight ? "bg-slate-100 hover:bg-slate-200 border-slate-200 text-slate-700" : "bg-[#161B28] hover:bg-slate-800 border-slate-800 text-slate-300"} border text-xs font-semibold transition cursor-pointer`}
          >
            <Globe className="w-3.5 h-3.5 text-indigo-400" />
            <span>{currentLang === "ar" ? "English" : "العربية"}</span>
          </button>
        </div>
      </header>

      {/* Main Layout Body */}
      <div className="flex-1 flex overflow-hidden">
        {/* Sidebar */}
        <aside
          className={`${
            sidebarOpen ? "w-64" : "w-0 -ml-64 md:w-20 md:ml-0"
          } transition-all duration-300 ${theme.surface} border-r flex flex-col z-40 shrink-0 overflow-y-auto`}
        >
          <div className="p-4 space-y-5">
            {navigationGroups.map((group, groupIdx) => (
              <div key={groupIdx} className="space-y-1">
                <p className="px-3 text-[10px] font-mono uppercase tracking-wider text-indigo-400/80 mb-1.5 font-bold">
                  {currentLang === "ar" ? group.titleAr : group.titleEn}
                </p>
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const isActive = currentPath === item.path;
                  return (
                    <Link
                      key={item.path}
                      to={item.path}
                      className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all group ${
                        isActive
                          ? `bg-gradient-to-r ${theme.accent} text-white shadow-lg ring-1 ring-white/20`
                          : `opacity-75 hover:opacity-100 ${isLight ? "hover:bg-slate-100" : "hover:bg-white/5 text-slate-300"}`
                      }`}
                    >
                      <Icon
                        className={`w-4 h-4 shrink-0 ${isActive ? "text-white" : "text-indigo-400 group-hover:scale-110 transition-transform"}`}
                      />
                      <span
                        className={`${sidebarOpen ? "block" : "hidden md:hidden lg:block"} truncate`}
                      >
                        {currentLang === "ar" ? item.nameAr : item.nameEn}
                      </span>
                      {isActive && sidebarOpen && (
                        <ChevronRight
                          className={`w-3.5 h-3.5 ms-auto opacity-75 ${currentLang === "ar" ? "rotate-180" : ""}`}
                        />
                      )}
                    </Link>
                  );
                })}
              </div>
            ))}
          </div>

          {/* Sidebar System Status Card (Hidden)
          <div
            className={`mt-auto p-4 m-3 rounded-2xl ${isLight ? "bg-indigo-50 border-indigo-200 text-slate-800" : "bg-gradient-to-br from-indigo-950/60 to-purple-950/40 border-indigo-500/25 text-slate-200"} border text-xs space-y-2 shadow-inner`}
          >
            <div className="flex items-center gap-2 font-bold">
              <ShieldCheck className="w-4 h-4 text-indigo-400" />
              <span>{currentLang === "ar" ? "حماية الحصص الفعالة" : "Quota Protection"}</span>
            </div>
            <p className="text-[11px] opacity-75 leading-relaxed">
              {currentLang === "ar"
                ? "إدارة ذكية لمفاتيح Hugging Face و ZeroGPU مع التبديل التلقائي."
                : "Smart Hugging Face & ZeroGPU failover scheduling active."}
            </p>
          </div>
          */}
        </aside>

        {/* Main Workspace Viewport */}
        <main className={`flex-1 overflow-y-auto ${theme.bg} p-4 sm:p-6 lg:p-8 transition-colors`}>
          <div className="max-w-[1600px] mx-auto space-y-6">{children}</div>
        </main>
      </div>
    </div>
  );
}
