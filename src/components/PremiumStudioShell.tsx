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
} from "lucide-react";

interface PremiumStudioShellProps {
  children: ReactNode;
}

export default function PremiumStudioShell({ children }: { children: ReactNode }) {
  const routerState = useRouterState();
  const currentPath = routerState.location.pathname;

  const [sidebarOpen, setSidebarOpen] = useState<boolean>(true);
  const [lang, setLang] = useState<"ar" | "en">("ar");
  const [mounted, setMounted] = useState<boolean>(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const navigationItems = [
    { nameAr: "الرئيسية", nameEn: "Home Dashboard", path: "/home", icon: Home },
    { nameAr: "استوديو الصور", nameEn: "Image Studio", path: "/", icon: ImageIcon },
    { nameAr: "استوديو الفيديو", nameEn: "Video Studio", path: "/synthesis", icon: Video },
    { nameAr: "المعرض الفني", nameEn: "Gallery & Vault", path: "/gallery", icon: Layers },
    { nameAr: "مساحة العمل", nameEn: "Workspace", path: "/workspace", icon: LayoutDashboard },
    { nameAr: "استوديو التحكم", nameEn: "Control Studio", path: "/control-studio", icon: Sliders },
    { nameAr: "مهندس الأوامر", nameEn: "Prompt Architect", path: "/architect", icon: Wand2 },
    { nameAr: "الدراسات الإنسانية", nameEn: "Humanist Studies", path: "/anatomy", icon: BookOpen },
    { nameAr: "بيئة الاختبار والتشخيص", nameEn: "Sandbox & QA", path: "/sandbox", icon: Terminal },
  ];

  const currentLang = mounted ? lang : "ar";

  return (
    <div
      dir={currentLang === "ar" ? "rtl" : "ltr"}
      className="min-h-screen bg-[#07090E] text-slate-100 flex flex-col font-sans selection:bg-indigo-600 selection:text-white"
      style={{
        fontFamily:
          currentLang === "ar"
            ? "'IBM Plex Sans Arabic', sans-serif"
            : "'Plus Jakarta Sans', sans-serif",
      }}
    >
      {/* Top Header Bar */}
      <header className="h-16 border-b border-slate-800/80 bg-[#0E111A]/95 backdrop-blur-xl sticky top-0 z-50 px-4 sm:px-6 flex items-center justify-between shadow-lg">
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={() => setSidebarOpen((prev) => !prev)}
            className="p-2.5 rounded-xl bg-[#161B28] hover:bg-slate-800 text-slate-300 transition-all border border-slate-800 cursor-pointer"
            aria-label="Toggle Sidebar"
          >
            {sidebarOpen ? (
              <X className="w-5 h-5 text-indigo-400" />
            ) : (
              <Menu className="w-5 h-5 text-indigo-400" />
            )}
          </button>

          <Link to="/home" className="flex items-center gap-3 cursor-pointer">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-indigo-600 via-purple-600 to-pink-600 flex items-center justify-center shadow-lg shadow-indigo-600/30 ring-2 ring-indigo-500/20">
              <Sparkles className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-sm font-extrabold tracking-tight text-white flex items-center gap-2">
                <span>AuraCraft.ai</span>
                <span className="px-2 py-0.5 rounded-md bg-indigo-500/15 border border-indigo-500/40 text-[10px] font-mono text-indigo-300">
                  PRO STUDIO v8.5
                </span>
              </h1>
              <p className="text-[11px] text-slate-400 hidden sm:block">
                {currentLang === "ar"
                  ? "منصة الذكاء الاصطناعي الإبداعية المتقدمة"
                  : "Advanced AI Creative Platform"}
              </p>
            </div>
          </Link>
        </div>

        {/* Right Status & Metrics */}
        <div className="flex items-center gap-3">
          {/* Token Balance Pill */}
          <div className="flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-[#161B28] border border-slate-800 text-xs shadow-sm">
            <Coins className="w-4 h-4 text-amber-400" />
            <span className="font-bold text-slate-200">150</span>
            <span className="text-slate-400 text-[10px]">Tokens</span>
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
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#161B28] hover:bg-slate-800 border border-slate-800 text-xs font-semibold text-slate-300 transition cursor-pointer"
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
          } transition-all duration-300 bg-[#0E111A]/90 border-r border-slate-800/80 flex flex-col z-40 shrink-0 overflow-y-auto`}
        >
          <div className="p-4 space-y-1.5">
            <p className="px-3 text-[10px] font-mono uppercase tracking-wider text-slate-500 mb-2">
              {currentLang === "ar" ? "أقسام الاستوديو" : "Navigation"}
            </p>
            {navigationItems.map((item) => {
              const Icon = item.icon;
              const isActive = currentPath === item.path;
              return (
                <Link
                  key={item.path}
                  to={item.path}
                  className={`flex items-center gap-3 px-3.5 py-3 rounded-xl text-xs font-semibold transition-all group ${
                    isActive
                      ? "bg-gradient-to-r from-indigo-600 via-indigo-700 to-purple-600 text-white shadow-lg shadow-indigo-600/25 ring-1 ring-indigo-400/30"
                      : "text-slate-400 hover:text-white hover:bg-[#161B28]/80"
                  }`}
                >
                  <Icon
                    className={`w-4 h-4 shrink-0 ${isActive ? "text-white" : "text-indigo-400 group-hover:text-white"}`}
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

          {/* Sidebar System Status Card */}
          <div className="mt-auto p-4 m-3 rounded-2xl bg-gradient-to-br from-indigo-950/60 to-purple-950/40 border border-indigo-500/25 text-xs space-y-2 shadow-inner">
            <div className="flex items-center gap-2 text-indigo-300 font-bold">
              <ShieldCheck className="w-4 h-4 text-indigo-400" />
              <span>{currentLang === "ar" ? "حماية الحصص الفعالة" : "Quota Protection"}</span>
            </div>
            <p className="text-[11px] text-slate-400 leading-relaxed">
              {currentLang === "ar"
                ? "إدارة ذكية لمفاتيح Hugging Face و ZeroGPU مع التبديل التلقائي."
                : "Smart Hugging Face & ZeroGPU failover scheduling active."}
            </p>
          </div>
        </aside>

        {/* Main Workspace Viewport */}
        <main className="flex-1 overflow-y-auto bg-[#07090E] p-4 sm:p-6 lg:p-8">
          <div className="max-w-[1600px] mx-auto space-y-6">{children}</div>
        </main>
      </div>
    </div>
  );
}
