import { useEffect, useMemo, useState } from "react";
import {
  BarChart3,
  Film,
  Image as ImageIcon,
  Layers,
  Loader2,
  RefreshCw,
  Search,
  Sparkles,
  Users,
} from "lucide-react";
import {
  getGalleryImages,
  getGalleryVideos,
  type SavedImage,
  type SavedVideo,
} from "@/lib/gallery-store";
import { getCharacterPresets, type CharacterPreset } from "@/lib/character-bible";
import { computeCreativeAnalytics, type SessionCreationSnapshot } from "@/lib/creative-analytics";

interface CreativeAnalyticsPanelProps {
  sessionCreations?: SessionCreationSnapshot[];
  onSwitchToStudio?: () => void;
}

export default function CreativeAnalyticsPanel({
  sessionCreations = [],
  onSwitchToStudio,
}: CreativeAnalyticsPanelProps) {
  const [images, setImages] = useState<SavedImage[]>([]);
  const [videos, setVideos] = useState<SavedVideo[]>([]);
  const [characters, setCharacters] = useState<CharacterPreset[]>([]);
  const [loading, setLoading] = useState(true);

  const [mediaFilter, setMediaFilter] = useState<"all" | "images" | "videos">("all");
  const [searchQuery, setSearchQuery] = useState("");

  const loadAnalyticsData = async () => {
    setLoading(true);
    try {
      const [imgs, vids, chars] = await Promise.all([
        getGalleryImages(),
        getGalleryVideos(),
        getCharacterPresets(),
      ]);
      setImages(imgs);
      setVideos(vids);
      setCharacters(chars);
    } catch (err) {
      console.warn("[CreativeAnalytics] Failed to read gallery stores:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadAnalyticsData();

    const handleUpdated = () => {
      void loadAnalyticsData();
    };
    window.addEventListener("auracraft:image-saved", handleUpdated);
    window.addEventListener("auracraft:video-saved", handleUpdated);
    window.addEventListener("auracraft:image-deleted", handleUpdated);
    window.addEventListener("auracraft:video-deleted", handleUpdated);
    return () => {
      window.removeEventListener("auracraft:image-saved", handleUpdated);
      window.removeEventListener("auracraft:video-saved", handleUpdated);
      window.removeEventListener("auracraft:image-deleted", handleUpdated);
      window.removeEventListener("auracraft:video-deleted", handleUpdated);
    };
  }, []);

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filteredImages = useMemo(() => {
    if (mediaFilter === "videos") return [];
    if (!normalizedQuery) return images;
    return images.filter((img) =>
      `${img.prompt} ${img.source} ${img.country || ""}`.toLowerCase().includes(normalizedQuery),
    );
  }, [images, mediaFilter, normalizedQuery]);

  const filteredVideos = useMemo(() => {
    if (mediaFilter === "images") return [];
    if (!normalizedQuery) return videos;
    return videos.filter((vid) =>
      `${vid.prompt} ${vid.style} ${vid.camera_motion}`.toLowerCase().includes(normalizedQuery),
    );
  }, [videos, mediaFilter, normalizedQuery]);

  const summary = useMemo(
    () =>
      computeCreativeAnalytics({
        images: filteredImages,
        videos: filteredVideos,
        characters,
        sessionCreations: mediaFilter === "videos" || normalizedQuery ? [] : sessionCreations,
      }),
    [filteredImages, filteredVideos, characters, sessionCreations, mediaFilter, normalizedQuery],
  );

  const recentAssetsLog = useMemo(() => {
    const imgRows = filteredImages.map((img) => ({
      id: img.id,
      typeLabel: "صورة",
      prompt: img.prompt || "بدون وصف",
      ratio: img.ratio || "1:1",
      engine: img.source || "auracraft-studio",
      createdAt: img.created_at,
    }));
    const vidRows = filteredVideos.map((vid) => ({
      id: vid.id,
      typeLabel: "فيديو",
      prompt: vid.prompt || "مشهد فيديو",
      ratio: vid.aspect_ratio || "1:1",
      engine: vid.style || "wan-2.2",
      createdAt: vid.created_at,
    }));
    return [...imgRows, ...vidRows]
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, 10);
  }, [filteredImages, filteredVideos]);

  return (
    <section className="space-y-6 text-right" dir="rtl">
      {/* Top Action & Filter Bar */}
      <div className="p-4 md:p-5 rounded-2xl bg-slate-900 border border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-0.5">
          <h2 className="text-base md:text-lg font-bold text-white flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-indigo-400" />
            <span>لوحة تحليلات الإبداع وتوجهات المحتوى</span>
          </h2>
          <p className="text-xs text-slate-400">
            إحصاءات فعلية مستخرجة مباشرة من أعمالك المحفوظة في المعرض وسجل الشخصيات دون أي بيانات
            افتراضية.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Segmented Filter */}
          <div className="p-1 rounded-lg bg-slate-950 border border-slate-800 flex items-center gap-1">
            {(
              [
                { id: "all", label: "الكل" },
                { id: "images", label: "الصور" },
                { id: "videos", label: "الفيديو" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setMediaFilter(opt.id)}
                className={`px-3 py-1 rounded-md text-xs font-semibold transition whitespace-nowrap shrink-0 cursor-pointer ${
                  mediaFilter === opt.id
                    ? "bg-indigo-600 text-white"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {/* Search input */}
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="بحث في الأوصاف والأساليب..."
              className="pr-8 pl-3 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-xs text-white placeholder:text-slate-600 focus:outline-none focus:border-indigo-500 w-48"
            />
          </div>

          <button
            type="button"
            onClick={() => void loadAnalyticsData()}
            disabled={loading}
            className="px-3.5 py-1.5 rounded-lg border border-slate-700 bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 flex items-center gap-1.5 transition whitespace-nowrap shrink-0 cursor-pointer"
          >
            {loading ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <RefreshCw className="w-3.5 h-3.5" />
            )}
            <span>تحديث</span>
          </button>
        </div>
      </div>

      {/* Loading State */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((idx) => (
            <div
              key={idx}
              className="h-24 rounded-xl bg-slate-900 border border-slate-800 animate-pulse"
            />
          ))}
        </div>
      ) : summary.totalOutputs === 0 && summary.totalCharacters === 0 ? (
        /* Explicit Empty State */
        <div className="py-16 px-6 rounded-2xl border border-dashed border-slate-800 bg-slate-900/40 text-center space-y-3">
          <BarChart3 className="w-8 h-8 text-slate-600 mx-auto" />
          <h3 className="text-sm font-bold text-white">لا توجد بيانات كافية للتحليل بعد</h3>
          <p className="text-xs text-slate-400 max-w-md mx-auto leading-relaxed">
            {normalizedQuery
              ? "لم يتم العثور على أعمال مطابقة لكلمة البحث الحالية — جرّب مسح البحث."
              : "تعتمد هذه اللوحة على إنتاجك الفعلي في الاستوديو. أنشئ أول صورة أو مشهد في الاستوديو وسيظهر هنا تحليل المقاسات والأساليب والإضاءة مباشرة."}
          </p>
          {normalizedQuery ? (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              className="px-4 py-2 rounded-xl border border-slate-700 bg-slate-800 text-xs font-bold text-white hover:bg-slate-700 transition cursor-pointer"
            >
              عرض كل الأعمال
            </button>
          ) : (
            onSwitchToStudio && (
              <button
                type="button"
                onClick={onSwitchToStudio}
                className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-xs font-bold text-white inline-flex items-center gap-1.5 transition cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>العودة للاستوديو لتوليد أول عمل</span>
              </button>
            )
          )}
        </div>
      ) : (
        <>
          {/* 4-Column Real Metric Strip (tabular-nums, single elevation) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 space-y-1">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>إجمالي الأعمال المنتجة</span>
                <Layers className="w-4 h-4 text-indigo-400" />
              </div>
              <p className="text-2xl font-bold text-white font-mono tabular-nums">
                {summary.totalOutputs}
              </p>
              <p className="text-[11px] text-slate-500 font-mono tabular-nums">
                {summary.totalImages} صور · {summary.totalVideos} فيديو
              </p>
            </div>

            <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 space-y-1">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>متوسط طول وصف المشهد</span>
                <ImageIcon className="w-4 h-4 text-emerald-400" />
              </div>
              <p className="text-2xl font-bold text-white font-mono tabular-nums">
                {summary.averagePromptWords}
              </p>
              <p className="text-[11px] text-slate-500">كلمة لكل وصف برومبت</p>
            </div>

            <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 space-y-1">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>سجل الشخصيات المحفوظة</span>
                <Users className="w-4 h-4 text-amber-400" />
              </div>
              <p className="text-2xl font-bold text-white font-mono tabular-nums">
                {summary.totalCharacters}
              </p>
              <p className="text-[11px] text-slate-500 font-mono tabular-nums">
                {summary.characterStyleBreakdown.length > 0
                  ? `${summary.characterStyleBreakdown[0]!.labelAr} الأكثر استخداماً`
                  : "جاهزة للربط مع القصص"}
              </p>
            </div>

            <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 space-y-1">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>أيام النشاط المسجلة</span>
                <Film className="w-4 h-4 text-indigo-400" />
              </div>
              <p className="text-2xl font-bold text-white font-mono tabular-nums">
                {summary.recentActivityDays.length}
              </p>
              <p className="text-[11px] text-slate-500 font-mono tabular-nums">
                {summary.uniqueCountriesCount > 0
                  ? `${summary.uniqueCountriesCount} طوابع ثقافية مستخدمة`
                  : "استوديو إنتاج مستمر"}
              </p>
            </div>
          </div>

          {/* Proportions Grid: Aspect Ratios + Engine Distribution */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <h3 className="text-sm font-bold text-white">
                  توزيع أبعاد اللقطات (Aspect Ratios)
                </h3>
                <span className="text-xs font-mono tabular-nums text-slate-500">
                  {summary.totalOutputs} عمل
                </span>
              </div>

              {summary.ratioDistribution.length === 0 ? (
                <p className="text-xs text-slate-500">لا توجد بيانات أبعاد بعد.</p>
              ) : (
                <div className="space-y-3">
                  {summary.ratioDistribution.map((item) => (
                    <div key={item.key} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-slate-200 font-medium">{item.labelAr}</span>
                        <span className="font-mono tabular-nums text-slate-400">
                          {item.count} ({item.percentage}%)
                        </span>
                      </div>
                      <div className="w-full h-2 rounded-full bg-slate-950 overflow-hidden border border-slate-800/80">
                        <div
                          className="h-full bg-indigo-500 rounded-full transition-all duration-300"
                          style={{ width: `${Math.max(4, item.percentage)}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <h3 className="text-sm font-bold text-white">استخدام أدوات الاستوديو والمحركات</h3>
                <span className="text-xs font-mono tabular-nums text-slate-500">
                  {summary.engineDistribution.length} أدوات
                </span>
              </div>

              {summary.engineDistribution.length === 0 ? (
                <p className="text-xs text-slate-500">لا توجد سجلات محركات بعد.</p>
              ) : (
                <div className="space-y-3">
                  {summary.engineDistribution.map((item) => (
                    <div key={item.key} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-slate-200 font-medium">{item.labelAr}</span>
                        <span className="font-mono tabular-nums text-slate-400">
                          {item.count} ({item.percentage}%)
                        </span>
                      </div>
                      <div className="w-full h-2 rounded-full bg-slate-950 overflow-hidden border border-slate-800/80">
                        <div
                          className="h-full bg-emerald-500 rounded-full transition-all duration-300"
                          style={{ width: `${Math.max(4, item.percentage)}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Visual Motifs & Activity Timeline */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-6 p-5 rounded-2xl bg-slate-900 border border-slate-800 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <h3 className="text-sm font-bold text-white">تفضيلات الأسلوب والإضاءة في أوصافك</h3>
                <span className="text-xs text-slate-500">استخلاص نصي تلقائي</span>
              </div>

              {summary.topMotifs.length === 0 ? (
                <p className="text-xs text-slate-500">
                  لم تتكرر كلمات مفتاحية للإضاءة أو التكوين الفني في النصوص الحالية بعد.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="border-b border-slate-800 text-slate-400">
                        <th className="py-2 text-right font-semibold">التوجه الفني</th>
                        <th className="py-2 text-left font-semibold font-mono">التكرار</th>
                        <th className="py-2 text-left font-semibold font-mono">النسبة</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/70">
                      {summary.topMotifs.map((m) => (
                        <tr key={m.id} className="h-10 hover:bg-slate-800/30 transition">
                          <td className="py-2">
                            <span className="text-slate-200 font-medium">{m.labelAr}</span>
                            <span className="text-slate-600 mx-1.5">·</span>
                            <span className="text-slate-500 font-mono text-[11px]">
                              {m.labelEn}
                            </span>
                          </td>
                          <td className="py-2 text-left font-mono tabular-nums text-white font-bold">
                            {m.count}
                          </td>
                          <td className="py-2 text-left font-mono tabular-nums text-indigo-300">
                            {m.percentage}%
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="lg:col-span-6 p-5 rounded-2xl bg-slate-900 border border-slate-800 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <h3 className="text-sm font-bold text-white">النشاط اليومي الفعلي</h3>
                <span className="text-xs text-slate-500">آخر 7 أيام نشطة</span>
              </div>

              {summary.recentActivityDays.length === 0 ? (
                <p className="text-xs text-slate-500">لا توجد تواريخ إنتاج مسجلة بعد.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="border-b border-slate-800 text-slate-400">
                        <th className="py-2 text-right font-semibold">التاريخ</th>
                        <th className="py-2 text-left font-semibold font-mono">الصور</th>
                        <th className="py-2 text-left font-semibold font-mono">الفيديو</th>
                        <th className="py-2 text-left font-semibold font-mono">الإجمالي</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/70">
                      {summary.recentActivityDays.map((day) => (
                        <tr key={day.date} className="h-10 hover:bg-slate-800/30 transition">
                          <td className="py-2 font-mono tabular-nums text-slate-200">{day.date}</td>
                          <td className="py-2 text-left font-mono tabular-nums text-slate-300">
                            {day.images}
                          </td>
                          <td className="py-2 text-left font-mono tabular-nums text-slate-300">
                            {day.videos}
                          </td>
                          <td className="py-2 text-left font-mono tabular-nums font-bold text-emerald-400">
                            {day.total}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>

          {/* High-Density Recent Creations Log */}
          {recentAssetsLog.length > 0 && (
            <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800 space-y-3">
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <h3 className="text-sm font-bold text-white">سجل آخر الأعمال المحللة</h3>
                <span className="text-xs font-mono tabular-nums text-slate-500">
                  أحدث {recentAssetsLog.length} سجل
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-slate-800 text-slate-400">
                      <th className="py-2 text-right font-semibold">النوع</th>
                      <th className="py-2 text-right font-semibold">وصف المشهد</th>
                      <th className="py-2 text-left font-semibold font-mono">المقاس</th>
                      <th className="py-2 text-left font-semibold font-mono">المصدر</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70">
                    {recentAssetsLog.map((row) => (
                      <tr key={row.id} className="h-10 hover:bg-slate-800/30 transition">
                        <td className="py-2 text-slate-300 font-semibold whitespace-nowrap pl-3">
                          {row.typeLabel}
                        </td>
                        <td
                          className="py-2 text-slate-200 max-w-md truncate pl-3"
                          title={row.prompt}
                        >
                          {row.prompt}
                        </td>
                        <td className="py-2 text-left font-mono tabular-nums text-slate-400 whitespace-nowrap">
                          {row.ratio}
                        </td>
                        <td className="py-2 text-left font-mono text-[11px] text-indigo-300 whitespace-nowrap">
                          {row.engine}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}
    </section>
  );
}
