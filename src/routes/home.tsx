import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import {
  ArrowUpLeft,
  ArrowUpRight,
  Image as ImageIcon,
  Video,
  Layers,
  WandSparkles,
  Megaphone,
  SlidersHorizontal,
  BookOpen,
  FolderOpen,
  Sparkles,
  ArrowRight,
  Clock3,
} from "lucide-react";
import { getGalleryImages, type SavedImage } from "@/lib/gallery-store";

export const Route = createFileRoute("/home")({
  head: () => ({
    meta: [
      { title: "AuraCraft.ai — Creator Center" },
      {
        name: "description",
        content: "Your creative workspace for AI images, video, editing and saved creations.",
      },
    ],
  }),
  component: CreatorCenterHome,
});

const CREATIVE_TOOLS = [
  {
    title: "استوديو الصور",
    subtitle: "توليد الصور وتحريرها ونقل الوجه",
    english: "IMAGE STUDIO",
    path: "/",
    icon: ImageIcon,
    accent: "from-violet-500/20 to-indigo-500/5",
    iconColor: "text-violet-300",
  },
  {
    title: "استوديو الفيديو",
    subtitle: "حوّل صورك إلى مشاهد متحركة",
    english: "VIDEO STUDIO · WAN 2.2",
    path: "/synthesis",
    icon: Video,
    accent: "from-cyan-500/20 to-blue-500/5",
    iconColor: "text-cyan-300",
  },
  {
    title: "استوديو الإعلانات",
    subtitle: "أنشئ محتوى إعلانيًا لمنتجك أو خدمتك",
    english: "AD CREATIVE",
    path: "/ad-studio",
    icon: Megaphone,
    accent: "from-amber-500/20 to-orange-500/5",
    iconColor: "text-amber-300",
  },
  {
    title: "مهندس الأوامر",
    subtitle: "طوّر وصفك الإبداعي وتحكّم في النتيجة",
    english: "PROMPT ARCHITECT",
    path: "/architect",
    icon: WandSparkles,
    accent: "from-fuchsia-500/20 to-pink-500/5",
    iconColor: "text-fuchsia-300",
  },
  {
    title: "مساحة العمل",
    subtitle: "تابع ملفاتك ومشروعاتك",
    english: "WORKSPACE",
    path: "/workspace",
    icon: SlidersHorizontal,
    accent: "from-emerald-500/20 to-teal-500/5",
    iconColor: "text-emerald-300",
  },
  {
    title: "الدراسات الإنسانية",
    subtitle: "أدوات مرجعية لدراسة الشكل والتكوين",
    english: "HUMANIST STUDIES",
    path: "/anatomy",
    icon: BookOpen,
    accent: "from-rose-500/20 to-red-500/5",
    iconColor: "text-rose-300",
  },
];

function CreatorCenterHome() {
  const [recentCreations, setRecentCreations] = useState<SavedImage[]>([]);
  const [loading, setLoading] = useState(true);
  const [galleryError, setGalleryError] = useState(false);

  useEffect(() => {
    let active = true;
    getGalleryImages()
      .then((images) => {
        if (active) setRecentCreations(images.slice(0, 6));
      })
      .catch(() => {
        if (active) setGalleryError(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div dir="rtl" className="mx-auto max-w-[1500px] space-y-9 pb-14 text-slate-100">
      <section className="relative isolate overflow-hidden rounded-[30px] border border-white/10 bg-[#101522] px-6 py-9 shadow-2xl sm:px-10 lg:px-12 lg:py-12">
        <div className="pointer-events-none absolute -right-20 -top-28 -z-10 h-80 w-80 rounded-full bg-violet-600/20 blur-[100px]" />
        <div className="pointer-events-none absolute -bottom-36 left-1/4 -z-10 h-80 w-80 rounded-full bg-cyan-500/10 blur-[100px]" />
        <div className="relative grid items-center gap-10 lg:grid-cols-[1fr_300px]">
          <div className="max-w-3xl space-y-5">
            <div className="inline-flex items-center gap-2 rounded-full border border-violet-400/20 bg-violet-400/10 px-3 py-1.5 text-[11px] font-semibold tracking-wide text-violet-200">
              <Sparkles className="h-3.5 w-3.5" />
              مساحة الإبداع الخاصة بك
            </div>
            <div className="space-y-3">
              <p className="text-xs font-semibold tracking-[0.22em] text-slate-500">
                AURACRAFT CREATOR CENTER
              </p>
              <h1 className="text-3xl font-black leading-tight tracking-tight text-white sm:text-5xl">
                كل أدواتك الإبداعية.
                <span className="block bg-gradient-to-l from-violet-300 via-indigo-300 to-cyan-200 bg-clip-text text-transparent">
                  في مساحة واحدة.
                </span>
              </h1>
              <p className="max-w-2xl text-sm leading-8 text-slate-300 sm:text-base">
                أنشئ الصور، حوّلها إلى فيديو، صمّم الإعلانات، وارجع إلى أعمالك المحفوظة — من لوحة
                تحكم واحدة.
              </p>
            </div>
            <div className="flex flex-wrap gap-3 pt-1">
              <Link
                to="/"
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-l from-violet-600 to-indigo-600 px-5 py-3 text-sm font-bold text-white shadow-lg shadow-indigo-950/40 transition hover:-translate-y-0.5 hover:brightness-110"
              >
                <ImageIcon className="h-4 w-4" />
                ابدأ إنشاء صورة
                <ArrowUpLeft className="h-4 w-4" />
              </Link>
              <Link
                to="/gallery"
                className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-5 py-3 text-sm font-semibold text-slate-200 transition hover:bg-white/[0.08]"
              >
                <Layers className="h-4 w-4" />
                افتح معرض أعمالي
              </Link>
            </div>
          </div>

          <div className="hidden lg:block">
            <div className="relative mx-auto aspect-square w-full max-w-[260px]">
              <div className="absolute inset-5 rounded-[36px] border border-violet-300/20 bg-gradient-to-br from-violet-500/15 via-indigo-500/5 to-cyan-400/10 shadow-2xl shadow-violet-950/30" />
              <div className="absolute inset-10 rotate-[-10deg] rounded-[30px] border border-white/10 bg-[#171d2d]/90 shadow-xl" />
              <div className="absolute inset-[58px] flex rotate-[7deg] items-center justify-center rounded-[26px] border border-white/10 bg-gradient-to-br from-[#242044] to-[#10232e]">
                <Sparkles
                  className="h-20 w-20 text-violet-200 drop-shadow-[0_0_24px_rgba(167,139,250,0.55)]"
                  strokeWidth={1.1}
                />
              </div>
              <span className="absolute right-0 top-8 rounded-lg border border-white/10 bg-[#171d2d] px-3 py-2 text-[10px] font-semibold tracking-widest text-violet-200">
                CREATE
              </span>
              <span className="absolute bottom-8 left-0 rounded-lg border border-white/10 bg-[#171d2d] px-3 py-2 text-[10px] font-semibold tracking-widest text-cyan-200">
                IMAGINE
              </span>
            </div>
          </div>
        </div>
      </section>

      <section className="space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="space-y-1">
            <p className="text-[10px] font-bold tracking-[0.24em] text-violet-300">
              YOUR CREATIVE SUITE
            </p>
            <h2 className="text-xl font-extrabold text-white sm:text-2xl">
              استوديوهات وأدوات AuraCraft
            </h2>
          </div>
          <span className="text-xs text-slate-500">اختر الأداة لبدء العمل</span>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {CREATIVE_TOOLS.map((tool) => {
            const Icon = tool.icon;
            return (
              <Link
                key={tool.path}
                to={tool.path}
                className={`group relative isolate min-h-[176px] overflow-hidden rounded-2xl border border-white/[0.08] bg-[#111725] p-5 transition duration-300 hover:-translate-y-1 hover:border-violet-400/30 hover:bg-[#151d2d] hover:shadow-xl hover:shadow-black/20`}
              >
                <div
                  className={`pointer-events-none absolute inset-0 -z-10 bg-gradient-to-br ${tool.accent} opacity-70 transition group-hover:opacity-100`}
                />
                <div className="flex h-full flex-col justify-between gap-7">
                  <div className="flex items-start justify-between gap-4">
                    <div
                      className={`flex h-12 w-12 items-center justify-center rounded-2xl border border-white/10 bg-black/20 ${tool.iconColor}`}
                    >
                      <Icon className="h-6 w-6" strokeWidth={1.8} />
                    </div>
                    <span className="rounded-md border border-white/[0.08] bg-black/15 px-2 py-1 text-[9px] font-bold tracking-[0.15em] text-slate-500">
                      {tool.english}
                    </span>
                  </div>
                  <div className="flex items-end justify-between gap-3">
                    <div className="space-y-1.5">
                      <h3 className="text-base font-bold text-white">{tool.title}</h3>
                      <p className="text-xs leading-6 text-slate-400">{tool.subtitle}</p>
                    </div>
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/10 bg-black/20 text-slate-300 transition group-hover:border-violet-300/30 group-hover:bg-violet-500/20 group-hover:text-white">
                      <ArrowUpLeft className="h-4 w-4" />
                    </span>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      <section className="space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="space-y-1">
            <p className="text-[10px] font-bold tracking-[0.24em] text-cyan-300">YOUR LIBRARY</p>
            <h2 className="flex items-center gap-2 text-xl font-extrabold text-white sm:text-2xl">
              <Clock3 className="h-5 w-5 text-cyan-300" />
              أحدث أعمالك المحفوظة
            </h2>
          </div>
          <Link
            to="/gallery"
            className="inline-flex items-center gap-2 text-xs font-semibold text-violet-300 transition hover:text-violet-200"
          >
            عرض المعرض بالكامل
            <ArrowUpRight className="h-4 w-4" />
          </Link>
        </div>

        {loading ? (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {Array.from({ length: 6 }).map((_, index) => (
              <div
                key={index}
                className="aspect-square animate-pulse rounded-2xl border border-white/5 bg-[#151b29]"
              />
            ))}
          </div>
        ) : recentCreations.length > 0 ? (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {recentCreations.map((item) => (
              <Link
                key={item.id}
                to="/gallery"
                className="group relative aspect-square overflow-hidden rounded-2xl border border-white/10 bg-[#111725]"
                title={item.prompt}
              >
                <img
                  src={item.image_url}
                  alt={item.prompt || "عمل محفوظ"}
                  loading="lazy"
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                />
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 to-transparent p-3 pt-10 opacity-0 transition group-hover:opacity-100">
                  <p className="line-clamp-2 text-[10px] leading-5 text-white">{item.prompt}</p>
                </div>
              </Link>
            ))}
          </div>
        ) : (
          <div className="rounded-2xl border border-dashed border-white/10 bg-[#101622] px-5 py-10 text-center">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-white/[0.04] text-slate-500">
              <FolderOpen className="h-6 w-6" />
            </div>
            <h3 className="text-sm font-bold text-slate-200">
              لا توجد أعمال محفوظة للعرض حتى الآن
            </h3>
            <p className="mt-2 text-xs text-slate-500">عندما تحفظ أعمالك، ستظهر هنا تلقائيًا.</p>
            <Link
              to="/"
              className="mt-4 inline-flex items-center gap-2 rounded-lg bg-white/5 px-4 py-2 text-xs font-semibold text-violet-200 transition hover:bg-white/10"
            >
              ابدأ الآن
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
            {galleryError && (
              <p className="mt-3 text-[11px] text-amber-300">
                تعذر تحميل المعرض حاليًا. يمكنك فتح صفحة المعرض والمحاولة مرة أخرى.
              </p>
            )}
          </div>
        )}
      </section>

      <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.07] pt-5 text-[10px] text-slate-600">
        <span>AURACRAFT.AI · CREATIVE WORKSPACE</span>
        <span>مساحة واحدة لكل أفكارك الإبداعية</span>
      </footer>
    </div>
  );
}
