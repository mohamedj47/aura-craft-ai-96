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
} from "lucide-react";
import { getGalleryImages, type SavedImage } from "@/lib/gallery-store";

export const Route = createFileRoute("/home")({
  head: () => ({
    meta: [
      { title: "AuraCraft.ai — Professional AI Creative Platform" },
      {
        name: "description",
        content:
          "Professional AI image generation and video production platform powered by Flux, Stable Diffusion, and Wan 2.2.",
      },
      { property: "og:title", content: "AuraCraft.ai — Professional AI Creative Platform" },
      { property: "og:type", content: "website" },
    ],
  }),
  component: HomePage,
});

function HomePage() {
  const [recentCreations, setRecentCreations] = useState<SavedImage[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    getGalleryImages()
      .then((imgs) => setRecentCreations(imgs.slice(0, 6)))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-8 pb-12 animate-in fade-in duration-500">
      {/* Welcome Hero Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#121624] via-[#0E121D] to-[#0A0D14] border border-slate-800/80 p-8 sm:p-10 shadow-2xl">
        <div className="absolute top-0 right-0 -mt-12 -mr-12 w-96 h-96 rounded-full bg-indigo-600/15 blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 right-1/3 -mb-16 w-80 h-80 rounded-full bg-purple-600/10 blur-3xl pointer-events-none" />

        <div className="relative z-10 max-w-3xl space-y-4">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-500/10 border border-indigo-500/30 text-xs font-mono text-indigo-300">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Next-Generation Multimodal AI Studio</span>
          </div>

          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-white leading-tight">
            مرحباً بك في{" "}
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-400 via-purple-400 to-pink-400">
              AuraCraft.ai
            </span>
          </h1>

          <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
            منصة إبداعية متكاملة لتوليد الصور فائقة الدقة وإنتاج فيديوهات السينما والحركة باستخدام
            محركات Flux و Wan 2.2 المتقدمة مع حماية ذكية للحصص والرموز.
          </p>

          <div className="pt-2 flex flex-wrap items-center gap-3">
            <Link
              to="/"
              className="px-6 py-3 rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-xs font-bold text-white transition-all shadow-lg shadow-indigo-600/30 flex items-center gap-2 cursor-pointer"
            >
              <ImageIcon className="w-4 h-4" />
              <span>ابدأ استوديو الصور</span>
              <ArrowRight className="w-4 h-4 rtl:rotate-180" />
            </Link>

            <Link
              to="/synthesis"
              className="px-6 py-3 rounded-xl bg-[#161B28] hover:bg-slate-800 border border-slate-700/80 text-xs font-bold text-slate-200 transition-all flex items-center gap-2 cursor-pointer shadow-sm"
            >
              <Video className="w-4 h-4 text-indigo-400" />
              <span>استوديو الفيديو (Wan 2.2)</span>
            </Link>
          </div>
        </div>
      </div>

      {/* Status & Metrics Bar */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-2xl bg-[#0E111A] border border-slate-800 p-5 flex items-center gap-4 shadow-sm">
          <div className="w-12 h-12 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400">
            <Coins className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs text-slate-400 font-medium">رصيد الحصص (Tokens)</p>
            <div className="flex items-center gap-2 mt-0.5">
              <h3 className="text-lg font-bold text-white">150 رصيد</h3>
              <span className="px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-400 text-[10px] font-mono">
                نشط
              </span>
            </div>
          </div>
        </div>

        <div className="rounded-2xl bg-[#0E111A] border border-slate-800 p-5 flex items-center gap-4 shadow-sm">
          <div className="w-12 h-12 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400">
            <Cpu className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs text-slate-400 font-medium">حالة محرك التوليد</p>
            <div className="flex items-center gap-2 mt-0.5">
              <h3 className="text-lg font-bold text-white">Wan 2.2 / ZeroGPU</h3>
              <span className="px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-400 text-[10px] font-mono">
                جاهز
              </span>
            </div>
          </div>
        </div>

        <div className="rounded-2xl bg-[#0E111A] border border-slate-800 p-5 flex items-center gap-4 shadow-sm">
          <div className="w-12 h-12 rounded-xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center text-indigo-400">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs text-slate-400 font-medium">حماية الحصص الآمنة</p>
            <div className="flex items-center gap-2 mt-0.5">
              <h3 className="text-lg font-bold text-white">مفعل (Failover)</h3>
              <span className="px-2 py-0.5 rounded bg-indigo-500/10 text-indigo-300 text-[10px] font-mono">
                100%
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Quick Access Studio Cards */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-white tracking-tight flex items-center gap-2">
            <Zap className="w-5 h-5 text-indigo-400" />
            <span>الأقسام والاستوديوهات الرئيسية</span>
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* Image Studio Card */}
          <Link
            to="/"
            className="group relative rounded-2xl bg-[#0E111A] hover:bg-[#121624] border border-slate-800 hover:border-indigo-500/50 p-6 transition-all duration-300 shadow-lg flex flex-col justify-between overflow-hidden cursor-pointer"
          >
            <div className="absolute top-0 right-0 w-32 h-32 bg-indigo-600/10 rounded-full blur-2xl group-hover:bg-indigo-600/25 transition-all" />
            <div className="space-y-4 relative z-10">
              <div className="w-12 h-12 rounded-xl bg-indigo-600/20 border border-indigo-500/40 flex items-center justify-center text-indigo-400 group-hover:scale-110 transition-transform">
                <ImageIcon className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <h3 className="text-base font-bold text-white group-hover:text-indigo-300 transition-colors">
                  استوديو توليد الصور (Image Studio)
                </h3>
                <p className="text-xs text-slate-400 leading-relaxed">
                  توليد صور احترافية مع أدوات تعديل متقدمة، هندسة الأوامر (Prompt Architect)،
                  واختيار النماذج والأبعاد.
                </p>
              </div>
            </div>
            <div className="pt-6 relative z-10 flex items-center text-xs font-semibold text-indigo-400 group-hover:translate-x-1 rtl:group-hover:-translate-x-1 transition-transform">
              <span>فتح الاستوديو</span>
              <ArrowRight className="w-4 h-4 ms-2 rtl:rotate-180" />
            </div>
          </Link>

          {/* Video Studio Card */}
          <Link
            to="/synthesis"
            className="group relative rounded-2xl bg-[#0E111A] hover:bg-[#121624] border border-slate-800 hover:border-purple-500/50 p-6 transition-all duration-300 shadow-lg flex flex-col justify-between overflow-hidden cursor-pointer"
          >
            <div className="absolute top-0 right-0 w-32 h-32 bg-purple-600/10 rounded-full blur-2xl group-hover:bg-purple-600/25 transition-all" />
            <div className="space-y-4 relative z-10">
              <div className="w-12 h-12 rounded-xl bg-purple-600/20 border border-purple-500/40 flex items-center justify-center text-purple-400 group-hover:scale-110 transition-transform">
                <Video className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <h3 className="text-base font-bold text-white group-hover:text-purple-300 transition-colors">
                  استوديو الفيديو (Wan 2.2 Kinematics)
                </h3>
                <p className="text-xs text-slate-400 leading-relaxed">
                  تحويل الصور إلى فيديوهات سينمائية مع أدوات التحكم بالكاميرا والحركة، المراجع
                  الشخصية، وقائمة التصدير.
                </p>
              </div>
            </div>
            <div className="pt-6 relative z-10 flex items-center text-xs font-semibold text-purple-400 group-hover:translate-x-1 rtl:group-hover:-translate-x-1 transition-transform">
              <span>فتح استوديو الفيديو</span>
              <ArrowRight className="w-4 h-4 ms-2 rtl:rotate-180" />
            </div>
          </Link>

          {/* Gallery Card */}
          <Link
            to="/gallery"
            className="group relative rounded-2xl bg-[#0E111A] hover:bg-[#121624] border border-slate-800 hover:border-pink-500/50 p-6 transition-all duration-300 shadow-lg flex flex-col justify-between overflow-hidden cursor-pointer"
          >
            <div className="absolute top-0 right-0 w-32 h-32 bg-pink-600/10 rounded-full blur-2xl group-hover:bg-pink-600/25 transition-all" />
            <div className="space-y-4 relative z-10">
              <div className="w-12 h-12 rounded-xl bg-pink-600/20 border border-pink-500/40 flex items-center justify-center text-pink-400 group-hover:scale-110 transition-transform">
                <Layers className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <h3 className="text-base font-bold text-white group-hover:text-pink-300 transition-colors">
                  المعرض الفني والأرشيف (Gallery)
                </h3>
                <p className="text-xs text-slate-400 leading-relaxed">
                  عرض وتصفية الصور والفيديوهات المحفوظة مع إمكانيات التنزيل، التعديل المباشر، ومختبر
                  الإصلاح.
                </p>
              </div>
            </div>
            <div className="pt-6 relative z-10 flex items-center text-xs font-semibold text-pink-400 group-hover:translate-x-1 rtl:group-hover:-translate-x-1 transition-transform">
              <span>استعراض المعرض</span>
              <ArrowRight className="w-4 h-4 ms-2 rtl:rotate-180" />
            </div>
          </Link>
        </div>
      </div>

      {/* Recent Creations Section */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-white tracking-tight flex items-center gap-2">
            <Clapperboard className="w-5 h-5 text-indigo-400" />
            <span>آخر الإبداعات المحفوظة</span>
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
                className="aspect-square rounded-2xl bg-[#0E111A] border border-slate-800 animate-pulse"
              />
            ))}
          </div>
        ) : recentCreations.length > 0 ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-4">
            {recentCreations.map((item) => (
              <div
                key={item.id}
                className="group relative aspect-square rounded-2xl overflow-hidden bg-[#0E111A] border border-slate-800 shadow-md transition-all hover:border-indigo-500/50"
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
          <div className="rounded-2xl bg-[#0E111A] border border-slate-800 p-8 text-center space-y-3">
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
