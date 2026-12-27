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
  Globe,
  ChevronRight,
  Home,
  Palette,
  Megaphone,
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

const NAVIGATION_GROUPS = [
  {
    titleAr: "الرئيسية",
    titleEn: "Main",
    items: [
      { nameAr: "لوحة التحكم", nameEn: "Dashboard", path: "/home", icon: Home },
      { nameAr: "استوديو الصور", nameEn: "Image Studio", path: "/", icon: ImageIcon },
      { nameAr: "استوديو الفيديو", nameEn: "Video Studio", path: "/synthesis", icon: Video },
      { nameAr: "المعرض الفني", nameEn: "Gallery", path: "/gallery", icon: Layers },
      { nameAr: "مساحة العمل", nameEn: "Workspace", path: "/workspace", icon: LayoutDashboard },
    ],
  },
  {
    titleAr: "أدوات الإبداع",
    titleEn: "Creative Tools",
    items: [
      {
        nameAr: "استوديو الإعلانات",
        nameEn: "Aura Ad Studio",
        path: "/ad-studio",
        icon: Megaphone,
      },
      { nameAr: "مهندس الأوامر", nameEn: "Prompt Architect", path: "/architect", icon: Wand2 },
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
      { nameAr: "بيئة التشخيص", nameEn: "Diagnostics", path: "/sandbox", icon: Terminal },
    ],
  },
];

export default function PremiumStudioShell({ children }: PremiumStudioShellProps) {
  const routerState = useRouterState();
  const currentPath = routerState.location.pathname;

  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [lang, setLang] = useState<"ar" | "en">("ar");
  const [presetKey, setPresetKey] = useState<keyof typeof PRESETS>("studio");
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    try {
      const savedPreset = localStorage.getItem("auracraft_theme_preset");
      if (savedPreset && savedPreset in PRESETS) {
        setPresetKey(savedPreset as keyof typeof PRESETS);
      }
    } catch {
      // Local storage may be unavailable in private or restricted browsing contexts.
    }
  }, []);

  const handlePresetChange = (key: keyof typeof PRESETS) => {
    setPresetKey(key);
    try {
      localStorage.setItem("auracraft_theme_preset", key);
    } catch {
      // Keep the selected theme for this session if local storage is unavailable.
    }
  };

  const theme = PRESETS[presetKey];
  const isLight = presetKey === "airy";
  const currentLang = mounted ? lang : "ar";

  return (
    <div
      dir={currentLang === "ar" ? "rtl" : "ltr"}
      className={`min-h-screen ${theme.bg} ${isLight ? "text-slate-900" : "text-slate-100"} flex flex-col font-sans transition-colors duration-300 selection:bg-indigo-600 selection:text-white`}
      style={{
        fontFamily:
          currentLang === "ar"
            ? "'IBM Plex Sans Arabic', sans-serif"
            : "'Plus Jakarta Sans', sans-serif",
      }}
    >
      <header
        className={`sticky top-0 z-50 flex h-16 items-center justify-between border-b px-3 shadow-lg backdrop-blur-xl transition-colors sm:px-6 ${isLight ? "border-slate-200" : "border-slate-800/80"} ${theme.surface}`}
      >
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={() => setSidebarOpen((open) => !open)}
            className={`rounded-xl border p-2.5 transition-colors ${isLight ? "border-slate-200 bg-slate-100 text-slate-700 hover:bg-slate-200" : "border-slate-800 bg-[#161B28] text-slate-300 hover:bg-slate-800"}`}
            aria-label={sidebarOpen ? "Collapse navigation" : "Expand navigation"}
            aria-expanded={sidebarOpen}
            aria-controls="auracraft-sidebar"
          >
            {sidebarOpen ? (
              <X className="h-5 w-5 text-indigo-400" />
            ) : (
              <Menu className="h-5 w-5 text-indigo-400" />
            )}
          </button>

          <Link to="/home" className="flex min-w-0 items-center gap-2.5 sm:gap-3">
            <div
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-tr text-white shadow-lg ring-2 ring-indigo-500/20 sm:h-10 sm:w-10 ${theme.accent}`}
            >
              <Sparkles className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h1 className="flex items-center gap-2 text-sm font-extrabold tracking-tight">
                <span>AuraCraft.ai</span>
                <span
                  className={`hidden rounded-md border px-2 py-0.5 text-[9px] font-mono sm:inline-flex ${theme.pill}`}
                >
                  CREATOR STUDIO
                </span>
              </h1>
              <p
                className={`hidden truncate text-[11px] sm:block ${isLight ? "text-slate-500" : "text-slate-400"}`}
              >
                {currentLang === "ar" ? "منصة الذكاء الاصطناعي الإبداعية" : "AI Creative Workspace"}
              </p>
            </div>
          </Link>
        </div>

        <div className="hidden items-center gap-1.5 rounded-xl border border-current/10 bg-black/10 px-2 py-1.5 xl:flex">
          <Palette className="me-1 h-3.5 w-3.5 opacity-60" />
          <span className="me-1 text-[11px] opacity-60">
            {currentLang === "ar" ? "المظهر:" : "Theme:"}
          </span>
          {Object.entries(PRESETS).map(([key, preset]) => (
            <button
              key={key}
              type="button"
              onClick={() => handlePresetChange(key as keyof typeof PRESETS)}
              aria-pressed={presetKey === key}
              className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${presetKey === key ? theme.pill + " border shadow-sm" : "opacity-60 hover:opacity-100"}`}
            >
              {currentLang === "ar" ? preset.nameAr : preset.nameEn}
            </button>
          ))}
        </div>

        <div className="flex shrink-0 items-center gap-2 sm:gap-3">
          <button
            type="button"
            onClick={() => setLang((value) => (value === "ar" ? "en" : "ar"))}
            className={`flex items-center gap-1.5 rounded-xl border px-2.5 py-2 text-xs font-semibold transition sm:px-3.5 ${isLight ? "border-slate-200 bg-slate-100 text-slate-700 hover:bg-slate-200" : "border-slate-800 bg-[#161B28] text-slate-300 hover:bg-slate-800"}`}
          >
            <Globe className="h-3.5 w-3.5 text-indigo-400" />
            <span>{currentLang === "ar" ? "English" : "العربية"}</span>
          </button>
        </div>
      </header>

      <div className="flex flex-1 overflow-hidden">
        <aside
          id="auracraft-sidebar"
          aria-label={currentLang === "ar" ? "القائمة الرئيسية" : "Main navigation"}
          className={`flex shrink-0 flex-col overflow-x-hidden overflow-y-auto border-e transition-[width,margin] duration-300 ${theme.surface} ${sidebarOpen ? "w-64" : "-me-64 w-0 md:me-0 md:w-20"}`}
        >
          <nav className="space-y-5 p-3 sm:p-4">
            {NAVIGATION_GROUPS.map((group) => (
              <div key={group.titleEn} className="space-y-1">
                <p
                  className={`mb-1.5 px-3 text-[10px] font-bold uppercase tracking-wider text-indigo-400/80 ${sidebarOpen ? "block" : "hidden"}`}
                >
                  {currentLang === "ar" ? group.titleAr : group.titleEn}
                </p>
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const isActive = currentPath === item.path;
                  return (
                    <Link
                      key={item.path}
                      to={item.path}
                      title={
                        !sidebarOpen
                          ? currentLang === "ar"
                            ? item.nameAr
                            : item.nameEn
                          : undefined
                      }
                      aria-current={isActive ? "page" : undefined}
                      className={`group flex items-center gap-3 rounded-xl px-3.5 py-3 text-xs font-semibold transition-all ${!sidebarOpen ? "justify-center md:px-0" : ""} ${isActive ? `bg-gradient-to-r ${theme.accent} text-white shadow-lg ring-1 ring-white/20` : `opacity-80 hover:opacity-100 ${isLight ? "text-slate-700 hover:bg-slate-100" : "text-slate-300 hover:bg-white/5"}`}`}
                    >
                      <Icon
                        className={`h-4 w-4 shrink-0 ${isActive ? "text-white" : "text-indigo-400 group-hover:scale-110"} transition-transform`}
                      />
                      <span className={`min-w-0 truncate ${sidebarOpen ? "block" : "hidden"}`}>
                        {currentLang === "ar" ? item.nameAr : item.nameEn}
                      </span>
                      {isActive && sidebarOpen && (
                        <ChevronRight
                          className={`ms-auto h-3.5 w-3.5 opacity-75 ${currentLang === "ar" ? "rotate-180" : ""}`}
                        />
                      )}
                    </Link>
                  );
                })}
              </div>
            ))}
          </nav>
          <div className={`mt-auto p-4 ${sidebarOpen ? "block" : "hidden"}`}>
            <div
              className={`rounded-2xl border p-4 text-xs shadow-inner ${isLight ? "border-indigo-200 bg-indigo-50 text-slate-700" : "border-indigo-500/20 bg-gradient-to-br from-indigo-950/50 to-purple-950/30 text-slate-300"}`}
            >
              <div className="flex items-center gap-2 font-bold text-indigo-300">
                <Sparkles className="h-4 w-4" />
                <span>{currentLang === "ar" ? "مساحة الإبداع" : "Creative workspace"}</span>
              </div>
              <p className="mt-2 text-[11px] leading-relaxed opacity-75">
                {currentLang === "ar"
                  ? "كل أدواتك ومشروعاتك في مكان واحد."
                  : "Your tools and projects, together in one place."}
              </p>
            </div>
          </div>
        </aside>

        <main
          className={`min-w-0 flex-1 overflow-y-auto p-4 transition-colors sm:p-6 lg:p-8 ${theme.bg}`}
        >
          <div className="mx-auto max-w-[1600px] space-y-6">{children}</div>
        </main>
      </div>
    </div>
  );
}
