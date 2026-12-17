import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import {
  Sparkles,
  Video,
  Image as ImageIcon,
  Layers,
  ArrowRight,
  Coins,
  Cpu,
  Zap,
  ShieldCheck,
  Clapperboard,
  Wand2,
  Sliders,
  FolderOpen,
  TrendingUp,
  Users,
  Eye,
  Heart,
  MessageSquare,
  Bookmark,
  Award,
  BookOpen,
  Share2,
  CpuIcon,
  Bot,
} from "lucide-react";
import { getGalleryImages, type SavedImage } from "@/lib/gallery-store";

export const Route = createFileRoute("/home")({
  head: () => ({
    meta: [
      { title: "AuraCraft.ai — Creator Center & Dashboard" },
      {
        name: "description",
        content:
          "Professional AI Creator Center inspired by SeaArt. Manage AI models, publish posts, generate images and videos, and track creator analytics.",
      },
      { property: "og:title", content: "AuraCraft.ai — Creator Center & Dashboard" },
      { property: "og:type", content: "website" },
    ],
  }),
  component: CreatorCenterHome,
});

const RECOMMENDED_CREATORS = [
  {
    name: "Wiz.X",
    role: "AI Art Director & Developer",
    avatar:
      "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80",
    badge: "PRO",
    desc: "Specialized in hyper-realistic cinematic portraiture and Flux LoRAs.",
  },
  {
    name: "Captain Web",
    role: "Sci-Fi & Cyberpunk Creator",
    avatar:
      "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80",
    badge: "Elite",
    desc: "Creating immersive futuristic environments and mecha concepts.",
  },
  {
    name: "Satoru Gojō",
    role: "Anime & Fantasy Stylist",
    avatar:
      "https://images.unsplash.com/photo-1517841905240-472988babdf9?w=150&auto=format&fit=crop&q=80",
    badge: "Top 1%",
    desc: "Master of vibrant aesthetic character turnaround sheets.",
  },
  {
    name: "JAY Studio",
    role: "Editorial Fashion Creator",
    avatar:
      "https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=150&auto=format&fit=crop&q=80",
    badge: "PRO",
    desc: "High-end magazine styling with warm sepia grading.",
  },
];

const CREATOR_TOOLS = [
  {
    titleAr: "نشر الأعمال (Publish Post)",
    titleEn: "Publish Post",
    desc: "شارك صورك، فيديوهاتك، ونصوصك مع مجتمع المبدعين.",
    icon: Share2,
    path: "/gallery",
    color: "from-blue-600 to-indigo-600",
  },
  {
    titleAr: "تدريب النماذج (Model Training)",
    titleEn: "Model Training",
    desc: "تدريب نماذج LoRA مخصصة وملفات Checkpoint حصرية.",
    icon: CpuIcon,
    path: "/architect",
    color: "from-purple-600 to-pink-600",
  },
  {
    titleAr: "تطبيقات الذكاء الاصطناعي",
    titleEn: "AI Apps & Workflows",
    desc: "مكتبة الأوامر الجاهزة وسير العمل المتقدم.",
    icon: Wand2,
    path: "/architect",
    color: "from-amber-600 to-orange-600",
  },
  {
    titleAr: "إنشاء شخصية افتراضية",
    titleEn: "Create AI Character",
    desc: "تصميم شخصيات ثابتة بملامح متسقة عبر الأبعاد.",
    icon: Bot,
    path: "/anatomy",
    color: "from-emerald-600 to-teal-600",
  },
  {
    titleAr: "سير عمل العقد (ComfyUI)",
    titleEn: "ComfyUI Nodes",
    desc: "تخصيص مسارات العمل العقدية المتقدمة.",
    icon: Sliders,
    path: "/control-studio",
    color: "from-cyan-600 to-blue-600",
  },
  {
    titleAr: "استوديو سينما Wan 2.2",
    titleEn: "AuraCraft Movie",
    desc: "إنتاج فيديوهات سينمائية متحركة من الصور الثابتة.",
    icon: Video,
    path: "/synthesis",
    color: "from-violet-600 to-purple-600",
  },
];

function CreatorCenterHome() {
  const [recentCreations, setRecentCreations] = useState<SavedImage[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    getGalleryImages()
      .then((imgs) => setRecentCreations(imgs.slice(0, 6)))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-8 pb-16 animate-in fade-in duration-500 max-w-[1600px] mx-auto">
      {/* Top Hero Banner - SeaArt Creator Center Style */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-[#161B2E] via-[#111625] to-[#0A0D16] border border-white/10 p-8 sm:p-10 shadow-2xl flex flex-col lg:flex-row items-center justify-between gap-8">
        <div className="absolute top-0 right-0 w-96 h-96 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 left-1/4 w-80 h-80 bg-purple-500/10 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 space-y-4 max-w-2xl">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-500/15 border border-indigo-500/30 text-xs font-mono text-indigo-300">
            <Sparkles className="w-3.5 h-3.5 text-indigo-400" />
            <span>AuraCraft Creator Center v8.5</span>
          </div>

          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-white leading-tight">
            New Incentives,{" "}
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-400 via-purple-400 to-pink-400">
              Full Power!
            </span>
          </h1>

          <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
            المنصة المركزية الشاملة لمطوري ومصممي الذكاء الاصطناعي. قم بنشر إبداعاتك، تدريب النماذج،
            وإنتاج فيديوهات سينمائية باحترافية مطلقة.
          </p>

          <div className="pt-2 flex flex-wrap items-center gap-3">
            <Link
              to="/"
              className="px-6 py-3 rounded-2xl bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-xs font-bold text-white transition-all shadow-lg shadow-indigo-600/30 flex items-center gap-2 cursor-pointer"
            >
              <ImageIcon className="w-4 h-4" />
              <span>ابدأ استوديو الصور</span>
              <ArrowRight className="w-4 h-4 rtl:rotate-180" />
            </Link>

            <Link
              to="/synthesis"
              className="px-6 py-3 rounded-2xl bg-[#1A1F2E] hover:bg-slate-800 border border-slate-700/80 text-xs font-bold text-slate-200 transition-all flex items-center gap-2 cursor-pointer shadow-sm"
            >
              <Video className="w-4 h-4 text-indigo-400" />
              <span>استوديو الفيديو (Wan 2.2)</span>
            </Link>
          </div>
        </div>

        {/* Overview Stats Card */}
        <div className="relative z-10 w-full lg:w-80 rounded-2xl bg-[#0E121D]/90 border border-slate-800 p-6 shadow-xl backdrop-blur-xl space-y-4 shrink-0">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <span className="text-xs font-bold text-slate-300">Overview / رصيد النقاط</span>
            <span className="text-xs text-indigo-400 font-mono">More &gt;</span>
          </div>
          <div className="space-y-1">
            <p className="text-[11px] text-slate-400">This Round's Points</p>
            <h3 className="text-3xl font-extrabold text-white tracking-tight font-mono">150</h3>
          </div>
          <div className="pt-2 border-t border-slate-800/80 flex items-center justify-between text-xs text-slate-400">
            <span>Total Points in Last Program</span>
            <span className="font-bold text-emerald-400 font-mono">1,250 ⚡</span>
          </div>
        </div>
      </div>

      {/* Creator Tool Cards Grid - SeaArt Creator Center Style */}
      <div className="space-y-4">
        <h2 className="text-lg font-bold text-white tracking-tight flex items-center gap-2">
          <Zap className="w-5 h-5 text-indigo-400" />
          <span>أدوات المبدعين السريعة (Creator Center Tools)</span>
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {CREATOR_TOOLS.map((tool, idx) => {
            const Icon = tool.icon;
            return (
              <Link
                key={idx}
                to={tool.path}
                className="group relative rounded-2xl bg-[#111625] hover:bg-[#161C2E] border border-slate-800/90 hover:border-indigo-500/50 p-6 transition-all duration-300 shadow-lg flex items-start gap-4 cursor-pointer overflow-hidden"
              >
                <div
                  className={`w-12 h-12 rounded-2xl bg-gradient-to-tr ${tool.color} flex items-center justify-center text-white shadow-md shrink-0 group-hover:scale-110 transition-transform`}
                >
                  <Icon className="w-6 h-6" />
                </div>
                <div className="space-y-1.5 flex-1">
                  <h3 className="text-sm font-bold text-white group-hover:text-indigo-300 transition-colors">
                    {tool.titleAr}
                  </h3>
                  <p className="text-xs text-slate-400 leading-relaxed">{tool.desc}</p>
                </div>
              </Link>
            );
          })}
        </div>
      </div>

      {/* Interaction Data Statistics Section */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-white tracking-tight flex items-center gap-2">
            <TrendingUp className="w-5 h-5 text-emerald-400" />
            <span>بيانات التفاعل والإحصائيات (Interaction Data)</span>
          </h2>
          <div className="flex bg-[#111625] p-1 rounded-xl border border-slate-800 text-xs text-slate-400 font-medium">
            <button className="px-3 py-1 rounded-lg bg-indigo-600 text-white">Yesterday</button>
            <button className="px-3 py-1 rounded-lg hover:text-white transition">
              Last 7 Days
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
          <div className="rounded-2xl bg-[#111625] border border-slate-800 p-5 space-y-3 shadow-sm">
            <div className="flex items-center justify-between text-slate-400">
              <span className="text-xs">Views</span>
              <Eye className="w-4 h-4 text-indigo-400" />
            </div>
            <div className="flex items-baseline justify-between">
              <h3 className="text-xl font-bold text-white font-mono">2,480</h3>
              <span className="text-[10px] text-emerald-400 font-mono">+12%</span>
            </div>
          </div>

          <div className="rounded-2xl bg-[#111625] border border-slate-800 p-5 space-y-3 shadow-sm">
            <div className="flex items-center justify-between text-slate-400">
              <span className="text-xs">New Followers</span>
              <Users className="w-4 h-4 text-purple-400" />
            </div>
            <div className="flex items-baseline justify-between">
              <h3 className="text-xl font-bold text-white font-mono">142</h3>
              <span className="text-[10px] text-emerald-400 font-mono">+8%</span>
            </div>
          </div>

          <div className="rounded-2xl bg-[#111625] border border-slate-800 p-5 space-y-3 shadow-sm">
            <div className="flex items-center justify-between text-slate-400">
              <span className="text-xs">Visitors</span>
              <TrendingUp className="w-4 h-4 text-cyan-400" />
            </div>
            <div className="flex items-baseline justify-between">
              <h3 className="text-xl font-bold text-white font-mono">1,890</h3>
              <span className="text-[10px] text-emerald-400 font-mono">+15%</span>
            </div>
          </div>

          <div className="rounded-2xl bg-[#111625] border border-slate-800 p-5 space-y-3 shadow-sm">
            <div className="flex items-center justify-between text-slate-400">
              <span className="text-xs">Likes</span>
              <Heart className="w-4 h-4 text-pink-400" />
            </div>
            <div className="flex items-baseline justify-between">
              <h3 className="text-xl font-bold text-white font-mono">940</h3>
              <span className="text-[10px] text-emerald-400 font-mono">+18%</span>
            </div>
          </div>

          <div className="rounded-2xl bg-[#111625] border border-slate-800 p-5 space-y-3 shadow-sm">
            <div className="flex items-center justify-between text-slate-400">
              <span className="text-xs">Favorites</span>
              <Bookmark className="w-4 h-4 text-amber-400" />
            </div>
            <div className="flex items-baseline justify-between">
              <h3 className="text-xl font-bold text-white font-mono">420</h3>
              <span className="text-[10px] text-emerald-400 font-mono">+5%</span>
            </div>
          </div>

          <div className="rounded-2xl bg-[#111625] border border-slate-800 p-5 space-y-3 shadow-sm">
            <div className="flex items-center justify-between text-slate-400">
              <span className="text-xs">Comments</span>
              <MessageSquare className="w-4 h-4 text-blue-400" />
            </div>
            <div className="flex items-baseline justify-between">
              <h3 className="text-xl font-bold text-white font-mono">186</h3>
              <span className="text-[10px] text-emerald-400 font-mono">+10%</span>
            </div>
          </div>
        </div>
      </div>

      {/* Recommended Creators Gallery - SeaArt Creator Center Style */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-white tracking-tight flex items-center gap-2">
            <Users className="w-5 h-5 text-indigo-400" />
            <span>المبدعون الموصى بهم (Recommended Creators)</span>
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {RECOMMENDED_CREATORS.map((creator, idx) => (
            <div
              key={idx}
              className="rounded-2xl bg-[#111625] border border-slate-800 p-5 space-y-4 flex flex-col justify-between shadow-md hover:border-indigo-500/40 transition"
            >
              <div className="flex items-center gap-3">
                <img
                  src={creator.avatar}
                  alt={creator.name}
                  className="w-12 h-12 rounded-full object-cover ring-2 ring-indigo-500/30"
                />
                <div>
                  <div className="flex items-center gap-1.5">
                    <h4 className="font-bold text-white text-sm">{creator.name}</h4>
                    <span className="px-1.5 py-0.5 rounded text-[9px] font-mono bg-indigo-500/20 text-indigo-300">
                      {creator.badge}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400">{creator.role}</p>
                </div>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed line-clamp-2">{creator.desc}</p>
              <button
                type="button"
                onClick={() => alert(`تمت متابعة المبدع ${creator.name} بنجاح!`)}
                className="w-full py-2 rounded-xl bg-indigo-600/20 hover:bg-indigo-600 text-indigo-300 hover:text-white font-semibold text-xs transition border border-indigo-500/30 cursor-pointer"
              >
                Follow / متابعة
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Recent Creations Section */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-white tracking-tight flex items-center gap-2">
            <Clapperboard className="w-5 h-5 text-indigo-400" />
            <span>آخر الإبداعات المحفوظة (Recent Creations)</span>
          </h2>
          <Link
            to="/gallery"
            className="text-xs font-semibold text-indigo-400 hover:text-indigo-300 transition flex items-center gap-1"
          >
            <span>عرض الكل</span>
            <ArrowRight className="w-3.5 h-3.5 rtl:rotate-180" />
          </Link>
        </div>

        {loading ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-4">
            {[...Array(6)].map((_, i) => (
              <div
                key={i}
                className="aspect-square rounded-2xl bg-[#111625] border border-slate-800 animate-pulse"
              />
            ))}
          </div>
        ) : recentCreations.length > 0 ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-4">
            {recentCreations.map((item) => (
              <div
                key={item.id}
                className="group relative aspect-square rounded-2xl overflow-hidden bg-[#111625] border border-slate-800 shadow-md transition-all hover:border-indigo-500/50"
              >
                <img
                  src={item.image_url}
                  alt={item.prompt}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent opacity-0 group-hover:opacity-100 transition-opacity p-3 flex flex-col justify-end">
                  <p className="text-[10px] text-slate-200 line-clamp-2 font-medium">
                    {item.prompt}
                  </p>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="rounded-2xl bg-[#111625] border border-slate-800 p-8 text-center space-y-3">
            <FolderOpen className="w-10 h-10 text-slate-600 mx-auto" />
            <p className="text-xs text-slate-400">
              لا توجد إبداعات محفوظة حالياً. ابدأ بتوليد صورتك الأولى!
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
