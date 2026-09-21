import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState, useMemo, useRef } from "react";
import {
  ArrowLeft,
  Download,
  Trash2,
  Copy,
  Check,
  Search,
  ExternalLink,
  Sparkles,
  ScanLine,
  PanelsTopLeft,
  Eye,
  X,
  Clock,
  Filter,
  ArrowDownUp,
  Film,
  Play,
  Camera,
  Layers,
  Ratio,
  RotateCcw,
} from "lucide-react";
import {
  getGalleryImages,
  deleteGalleryImage,
  downloadGeneratedImage,
  getGalleryVideos,
  deleteGalleryVideo,
  downloadGeneratedVideo,
  type SavedImage,
  type SavedVideo,
} from "@/lib/gallery-store";

export const Route = createFileRoute("/gallery")({
  head: () => ({
    meta: [
      { title: "معرض الوسائط — AuraCraft.ai" },
      {
        name: "description",
        content:
          "استعرض وحمّل جميع الصور والفيديوهات السينمائية التي تم توليدها وحفظها تلقائيًا في AuraCraft.ai.",
      },
      { property: "og:title", content: "معرض الوسائط — AuraCraft.ai" },
      {
        property: "og:description",
        content:
          "معرض شامل لكل الصور والفيديوهات المولدة بالذكاء الاصطناعي مع إمكانية التحميل وإعادة استخدام الإعدادات.",
      },
      { property: "og:type", content: "website" },
    ],
  }),
  component: GalleryPage,
});

function formatDate(iso: string): string {
  try {
    const d = new Date(iso);
    return d.toLocaleString("ar-EG", {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return iso;
  }
}

function getSourceLabel(source: string): { label: string; color: string } {
  switch (source) {
    case "auracraft-studio":
    case "generator":
      return {
        label: "استوديو التوليد",
        color: "bg-indigo-500/20 text-indigo-300 border-indigo-500/30",
      };
    case "enhance-4k":
      return {
        label: "معمل 4K",
        color: "bg-emerald-500/20 text-emerald-300 border-emerald-500/30",
      };
    case "workspace":
      return { label: "محرر الصور", color: "bg-amber-500/20 text-amber-300 border-amber-500/30" };
    case "image-to-video":
      return {
        label: "تحويل لصورة فيديو",
        color: "bg-cyan-500/20 text-cyan-300 border-cyan-500/30",
      };
    default:
      return {
        label: source || "توليد ذكي",
        color: "bg-slate-700/50 text-slate-300 border-slate-600",
      };
  }
}

function GalleryPage() {
  const [activeMediaTab, setActiveMediaTab] = useState<"images" | "videos">("images");

  // Images state
  const [images, setImages] = useState<SavedImage[]>([]);
  const [selectedImage, setSelectedImage] = useState<SavedImage | null>(null);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);

  // Videos state
  const [videos, setVideos] = useState<SavedVideo[]>([]);
  const [selectedVideo, setSelectedVideo] = useState<SavedVideo | null>(null);
  const [deleteVideoConfirmId, setDeleteVideoConfirmId] = useState<string | null>(null);
  const modalVideoRef = useRef<HTMLVideoElement>(null);

  // Common filters & search
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [activeFilter, setActiveFilter] = useState<string>("all");
  const [sortOrder, setSortOrder] = useState<"newest" | "oldest">("newest");
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const loadData = async () => {
    try {
      const [imgs, vids] = await Promise.all([getGalleryImages(), getGalleryVideos()]);
      setImages(imgs);
      setVideos(vids);
    } catch (err) {
      console.error("Failed to load gallery items:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();

    const handleImageSaved = () => loadData();
    const handleImageDeleted = (e: Event) => {
      const customEvent = e as CustomEvent<{ id: string }>;
      if (customEvent.detail?.id) {
        setImages((prev) => prev.filter((img) => img.id !== customEvent.detail.id));
      } else {
        loadData();
      }
    };

    const handleVideoSaved = () => loadData();
    const handleVideoDeleted = (e: Event) => {
      const customEvent = e as CustomEvent<{ id: string }>;
      if (customEvent.detail?.id) {
        setVideos((prev) => prev.filter((vid) => vid.id !== customEvent.detail.id));
      } else {
        loadData();
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setSelectedImage(null);
        setSelectedVideo(null);
        setDeleteConfirmId(null);
        setDeleteVideoConfirmId(null);
      }
    };

    window.addEventListener("auracraft:image-saved", handleImageSaved);
    window.addEventListener("auracraft:image-deleted", handleImageDeleted);
    window.addEventListener("auracraft:video-saved", handleVideoSaved);
    window.addEventListener("auracraft:video-deleted", handleVideoDeleted);
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("auracraft:image-saved", handleImageSaved);
      window.removeEventListener("auracraft:image-deleted", handleImageDeleted);
      window.removeEventListener("auracraft:video-saved", handleVideoSaved);
      window.removeEventListener("auracraft:video-deleted", handleVideoDeleted);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  // Filtered Images
  const filteredImages = useMemo(() => {
    const list = images.filter((img) => {
      const matchesSearch =
        !searchQuery ||
        img.prompt.toLowerCase().includes(searchQuery.toLowerCase()) ||
        img.source.toLowerCase().includes(searchQuery.toLowerCase());

      const matchesFilter =
        activeFilter === "all" ||
        (activeFilter === "studio" &&
          (img.source === "generator" || img.source === "auracraft-studio")) ||
        (activeFilter === "enhance" && img.source === "enhance-4k") ||
        (activeFilter === "workspace" && img.source === "workspace");

      return matchesSearch && matchesFilter;
    });

    return list.sort((a, b) => {
      const diff = new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
      return sortOrder === "newest" ? diff : -diff;
    });
  }, [images, searchQuery, activeFilter, sortOrder]);

  // Filtered Videos
  const filteredVideos = useMemo(() => {
    const list = videos.filter((vid) => {
      const matchesSearch =
        !searchQuery ||
        vid.prompt.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (vid.camera_motion &&
          vid.camera_motion.toLowerCase().includes(searchQuery.toLowerCase())) ||
        (vid.style && vid.style.toLowerCase().includes(searchQuery.toLowerCase()));

      return matchesSearch;
    });

    return list.sort((a, b) => {
      const diff = new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
      return sortOrder === "newest" ? diff : -diff;
    });
  }, [videos, searchQuery, sortOrder]);

  const handleDownloadImage = async (img: SavedImage) => {
    await downloadGeneratedImage(img);
  };

  const handleDownloadVideo = async (vid: SavedVideo) => {
    await downloadGeneratedVideo(vid);
  };

  const handleCopyPrompt = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleDeleteImage = async (id: string) => {
    await deleteGalleryImage(id);
    setImages((prev) => prev.filter((i) => i.id !== id));
    if (selectedImage?.id === id) {
      setSelectedImage(null);
    }
    setDeleteConfirmId(null);
  };

  const handleDeleteVideo = async (id: string) => {
    await deleteGalleryVideo(id);
    setVideos((prev) => prev.filter((v) => v.id !== id));
    if (selectedVideo?.id === id) {
      setSelectedVideo(null);
    }
    setDeleteVideoConfirmId(null);
  };

  return (
    <div className="bg-slate-950 text-slate-100 min-h-screen font-sans" dir="rtl">
      {/* Header */}
      <header className="border-b border-slate-800 bg-slate-900/80 backdrop-blur sticky top-0 z-50 px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Link
            to="/"
            aria-label="العودة للرئيسية"
            className="p-2 rounded-xl border border-slate-800 bg-slate-900 text-slate-400 hover:text-white hover:bg-slate-800 transition"
          >
            <ArrowLeft className="w-4 h-4 rotate-180" />
          </Link>
          <div className="w-10 h-10 rounded-xl bg-indigo-600 flex items-center justify-center font-bold text-lg text-white shadow-lg shadow-indigo-500/30">
            🎬
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="font-bold text-lg text-white">معرض الوسائط</h1>
              <span className="px-2 py-0.5 rounded-full text-[11px] font-mono bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                {images.length} صور • {videos.length} فيديو
              </span>
            </div>
            <p className="text-xs text-slate-400 font-mono">
              جميع الصور والفيديوهات السينمائية المحفوظة
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 sm:gap-3">
          <Link
            to="/"
            className="px-3.5 py-2 rounded-xl bg-indigo-600 text-white font-bold text-xs hover:bg-indigo-500 shadow-md transition flex items-center gap-1.5"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">إنشاء فيديو / صورة</span>
            <span className="sm:hidden">توليد</span>
          </Link>
          <Link
            to="/enhance"
            className="px-3 py-2 rounded-xl border border-slate-700 bg-slate-800 text-slate-200 font-bold text-xs hover:bg-slate-700 transition flex items-center gap-1.5"
          >
            <ScanLine className="w-3.5 h-3.5" />
            <span className="hidden md:inline">4K Enhance</span>
          </Link>
          <Link
            to="/workspace"
            className="px-3 py-2 rounded-xl border border-slate-700 bg-slate-800 text-slate-200 font-bold text-xs hover:bg-slate-700 transition flex items-center gap-1.5"
          >
            <PanelsTopLeft className="w-3.5 h-3.5" />
            <span className="hidden md:inline">Workspace</span>
          </Link>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
        {/* Media Type Tabs (Images vs Videos) */}
        <div className="flex items-center gap-3 p-1.5 rounded-2xl bg-slate-900 border border-slate-800 max-w-md mx-auto">
          <button
            type="button"
            onClick={() => setActiveMediaTab("images")}
            className={`flex-1 py-2.5 px-4 rounded-xl text-xs font-bold transition flex items-center justify-center gap-2 ${
              activeMediaTab === "images"
                ? "bg-indigo-600 text-white shadow-md shadow-indigo-600/30"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            <span>🖼️ الصور المحفوظة</span>
            <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-black/30 font-mono">
              {images.length}
            </span>
          </button>
          <button
            type="button"
            onClick={() => setActiveMediaTab("videos")}
            className={`flex-1 py-2.5 px-4 rounded-xl text-xs font-bold transition flex items-center justify-center gap-2 ${
              activeMediaTab === "videos"
                ? "bg-indigo-600 text-white shadow-md shadow-indigo-600/30"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            <span>🎬 الفيديوهات السينمائية</span>
            <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-black/30 font-mono">
              {videos.length}
            </span>
          </button>
        </div>

        {/* Search & Sort Bar */}
        <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-4 bg-slate-900/60 p-4 rounded-2xl border border-slate-800">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={
                activeMediaTab === "images"
                  ? "ابحث في الصور بالوصف أو المصدر..."
                  : "ابحث في الفيديوهات بالوصف، حركة الكاميرا، أو الأسلوب..."
              }
              className="w-full pr-9 pl-4 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-white"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            {activeMediaTab === "images" && (
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
                <Filter className="w-3.5 h-3.5 text-slate-500 ml-1 shrink-0" />
                <button
                  type="button"
                  onClick={() => setActiveFilter("all")}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition ${
                    activeFilter === "all"
                      ? "bg-indigo-600 text-white"
                      : "bg-slate-800 text-slate-300 hover:bg-slate-700"
                  }`}
                >
                  الكل ({images.length})
                </button>
                <button
                  type="button"
                  onClick={() => setActiveFilter("studio")}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition ${
                    activeFilter === "studio"
                      ? "bg-indigo-600 text-white"
                      : "bg-slate-800 text-slate-300 hover:bg-slate-700"
                  }`}
                >
                  استوديو التوليد
                </button>
                <button
                  type="button"
                  onClick={() => setActiveFilter("enhance")}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition ${
                    activeFilter === "enhance"
                      ? "bg-indigo-600 text-white"
                      : "bg-slate-800 text-slate-300 hover:bg-slate-700"
                  }`}
                >
                  معمل 4K
                </button>
              </div>
            )}

            {/* Sort order toggle */}
            <button
              type="button"
              onClick={() => setSortOrder((prev) => (prev === "newest" ? "oldest" : "newest"))}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-800/90 text-slate-300 hover:bg-slate-700 hover:text-white border border-slate-700 transition shrink-0"
              title="تغيير ترتيب العرض"
            >
              <ArrowDownUp className="w-3.5 h-3.5 text-indigo-400" />
              <span>{sortOrder === "newest" ? "الأحدث أولاً" : "الأقدم أولاً"}</span>
            </button>
          </div>
        </div>

        {/* ------------------------------------------------------------- */}
        {/* VIDEOS VIEW */}
        {/* ------------------------------------------------------------- */}
        {activeMediaTab === "videos" ? (
          loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
              {[1, 2, 3].map((n) => (
                <div
                  key={n}
                  className="aspect-video rounded-2xl bg-slate-900 border border-slate-800 animate-pulse"
                />
              ))}
            </div>
          ) : filteredVideos.length === 0 ? (
            <div className="text-center py-20 px-4 rounded-3xl bg-slate-900/40 border border-slate-800 space-y-4">
              <div className="w-16 h-16 rounded-2xl bg-indigo-600/10 border border-indigo-500/20 text-3xl mx-auto flex items-center justify-center">
                🎬
              </div>
              <h3 className="text-xl font-bold text-white">
                {searchQuery
                  ? "لم يتم العثور على فيديوهات مطابقة للبحث"
                  : "لا توجد فيديوهات سينمائية محفوظة بعد"}
              </h3>
              <p className="text-sm text-slate-400 max-w-md mx-auto">
                {searchQuery
                  ? "جرب البحث بكلمات أخرى."
                  : "ارفع أي صورة في الصفحة الرئيسية وحوّلها إلى مشهد سينمائي وستُحفظ هنا تلقائيًا مع كامل إعداداتها."}
              </p>
              {!searchQuery && (
                <div className="pt-2">
                  <Link
                    to="/"
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 text-white font-bold text-xs hover:bg-indigo-500 shadow-lg shadow-indigo-500/20 transition"
                  >
                    <Film className="w-4 h-4" />
                    <span>تحويل صورة إلى فيديو الآن</span>
                  </Link>
                </div>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredVideos.map((video) => {
                const src = video.local_data_url || video.video_url;
                return (
                  <div
                    key={video.id}
                    className="group bg-slate-900/90 rounded-2xl border border-slate-800 overflow-hidden hover:border-indigo-500/50 transition-all duration-200 flex flex-col justify-between shadow-lg"
                  >
                    {/* Video Player Preview */}
                    <div
                      className="relative aspect-video bg-black cursor-pointer overflow-hidden flex items-center justify-center"
                      onClick={() => setSelectedVideo(video)}
                    >
                      <video
                        src={src}
                        muted
                        playsInline
                        loop
                        onMouseEnter={(e) => e.currentTarget.play()}
                        onMouseLeave={(e) => {
                          e.currentTarget.pause();
                          e.currentTarget.currentTime = 0;
                        }}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />

                      {/* Play badge overlay */}
                      <div className="absolute inset-0 bg-black/30 group-hover:bg-black/10 transition flex items-center justify-center">
                        <span className="p-3 rounded-full bg-indigo-600/90 text-white backdrop-blur shadow-lg group-hover:scale-110 transition">
                          <Play className="w-5 h-5 fill-current" />
                        </span>
                      </div>

                      {/* Duration Tag */}
                      <span className="absolute top-2.5 right-2.5 px-2 py-0.5 rounded-md bg-black/70 backdrop-blur text-[10px] font-bold text-indigo-300 border border-indigo-500/30">
                        {video.duration || "5 ثوانٍ"}
                      </span>

                      {/* Camera Tag */}
                      <span className="absolute bottom-2.5 left-2.5 px-2 py-0.5 rounded-md bg-black/70 backdrop-blur text-[10px] font-semibold text-slate-300 border border-slate-700">
                        {video.camera_motion || "حركة سينمائية"}
                      </span>
                    </div>

                    {/* Metadata Body */}
                    <div className="p-4 space-y-3 flex-1 flex flex-col justify-between">
                      <div>
                        <div className="flex items-center gap-1.5 text-[11px] text-slate-400 mb-1.5">
                          <span className="text-indigo-400 font-semibold">
                            {video.style || "سينمائي"}
                          </span>
                          <span>•</span>
                          <span>{video.aspect_ratio || "16:9"}</span>
                          <span>•</span>
                          <span className="text-slate-500">{formatDate(video.created_at)}</span>
                        </div>
                        <p className="text-xs text-slate-300 line-clamp-2 leading-relaxed">
                          {video.prompt}
                        </p>
                      </div>

                      {/* Action buttons */}
                      <div className="pt-2 border-t border-slate-800/80 flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => setSelectedVideo(video)}
                          className="flex-1 py-1.5 px-3 rounded-lg bg-indigo-600/20 hover:bg-indigo-600/30 text-indigo-300 border border-indigo-500/30 text-xs font-semibold flex items-center justify-center gap-1.5 transition"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>مشاهدة والإعدادات</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDownloadVideo(video)}
                          className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 transition"
                          title="تحميل الفيديو"
                        >
                          <Download className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteVideoConfirmId(video.id)}
                          className="p-2 rounded-lg bg-slate-800 hover:bg-rose-950/40 text-slate-400 hover:text-rose-400 border border-slate-700 transition"
                          title="حذف الفيديو"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )
        ) : /* ------------------------------------------------------------- */
        /* IMAGES VIEW */
        /* ------------------------------------------------------------- */
        loading ? (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-6">
            {[1, 2, 3, 4].map((n) => (
              <div
                key={n}
                className="aspect-square rounded-2xl bg-slate-900 border border-slate-800 animate-pulse"
              />
            ))}
          </div>
        ) : filteredImages.length === 0 ? (
          <div className="text-center py-20 px-4 rounded-3xl bg-slate-900/40 border border-slate-800 space-y-4">
            <div className="w-16 h-16 rounded-2xl bg-indigo-600/10 border border-indigo-500/20 text-3xl mx-auto flex items-center justify-center">
              🖼️
            </div>
            <h3 className="text-xl font-bold text-white">
              {searchQuery ? "لم يتم العثور على صور مطابقة للبحث" : "معرض الصور فارغ"}
            </h3>
            <p className="text-sm text-slate-400 max-w-md mx-auto">
              {searchQuery
                ? "جرب البحث بكلمات أخرى أو اختر تصفية مختلفة."
                : "أي صورة تقوم بإنشائها ستظهر هنا تلقائيًا."}
            </p>
            {!searchQuery && (
              <div className="pt-2">
                <Link
                  to="/"
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 text-white font-bold text-xs hover:bg-indigo-500 shadow-lg shadow-indigo-500/20 transition"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>إنشاء صورة</span>
                </Link>
              </div>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-6">
            {filteredImages.map((image) => {
              const src = image.local_data_url || image.image_url;
              const sourceBadge = getSourceLabel(image.source);
              return (
                <div
                  key={image.id}
                  className="group bg-slate-900 rounded-2xl border border-slate-800 overflow-hidden hover:border-indigo-500/50 transition-all duration-200 flex flex-col justify-between"
                >
                  <div
                    className="aspect-square relative cursor-pointer overflow-hidden bg-slate-950"
                    onClick={() => setSelectedImage(image)}
                  >
                    <img
                      src={src}
                      alt={image.prompt}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      loading="lazy"
                    />
                    <div className="absolute top-2 right-2">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border backdrop-blur-md ${sourceBadge.color}`}
                      >
                        {sourceBadge.label}
                      </span>
                    </div>
                  </div>

                  <div className="p-3.5 space-y-2 flex-1 flex flex-col justify-between">
                    <p className="text-xs text-slate-300 line-clamp-2 leading-relaxed">
                      {image.prompt}
                    </p>

                    <div className="pt-2 border-t border-slate-800/80 flex items-center justify-between text-[11px] text-slate-500">
                      <span>{formatDate(image.created_at)}</span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleDownloadImage(image)}
                          className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white transition"
                          title="تحميل الصورة"
                        >
                          <Download className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteConfirmId(image.id)}
                          className="p-1.5 rounded-lg hover:bg-rose-950/50 text-slate-400 hover:text-rose-400 transition"
                          title="حذف الصورة"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>

      {/* ------------------------------------------------------------- */}
      {/* VIDEO DETAILS MODAL (REQUIREMENT 15: REUSE SETTINGS) */}
      {/* ------------------------------------------------------------- */}
      {selectedVideo && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto"
          onClick={() => setSelectedVideo(null)}
        >
          <div
            className="bg-slate-900 border border-slate-800 rounded-3xl max-w-4xl w-full overflow-hidden shadow-2xl my-8 relative flex flex-col lg:flex-row"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Close Button */}
            <button
              type="button"
              onClick={() => setSelectedVideo(null)}
              className="absolute top-4 left-4 z-10 p-2 rounded-full bg-slate-950/70 border border-slate-700 text-slate-300 hover:text-white transition"
            >
              <X className="w-5 h-5" />
            </button>

            {/* Video Player Display */}
            <div className="lg:w-7/12 bg-black flex flex-col items-center justify-center p-4 relative">
              <video
                ref={modalVideoRef}
                src={selectedVideo.local_data_url || selectedVideo.video_url}
                autoPlay
                loop
                controls
                playsInline
                className="w-full h-auto max-h-[480px] rounded-xl object-contain mx-auto"
              />
              {selectedVideo.source_image_url && (
                <div className="mt-3 w-full p-2.5 rounded-xl bg-slate-950/80 border border-slate-800 flex items-center gap-3">
                  <img
                    src={selectedVideo.source_image_url}
                    alt="Source"
                    className="w-12 h-12 object-cover rounded-lg border border-slate-800"
                  />
                  <div className="text-[11px] text-slate-400">
                    <span className="font-bold text-slate-200 block">الصورة الأصلية المستخدمة</span>
                    <span>تم تحويلها بنجاح إلى هذا المشهد السينمائي</span>
                  </div>
                </div>
              )}
            </div>

            {/* Settings & Info Panel */}
            <div className="lg:w-5/12 p-6 flex flex-col justify-between space-y-6 border-t lg:border-t-0 lg:border-r border-slate-800">
              <div className="space-y-4">
                <div>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                    🎬 تفاصيل الفيديو السينمائي
                  </span>
                  <h3 className="text-base font-bold text-white mt-1">إعدادات إنشاء الفيديو</h3>
                </div>

                {/* Structured Settings Grid (Requirement 15) */}
                <div className="grid grid-cols-2 gap-2.5 p-3.5 rounded-2xl bg-slate-950/80 border border-slate-800 text-xs">
                  <div className="space-y-0.5">
                    <span className="text-slate-500 text-[11px] flex items-center gap-1">
                      <Clock className="w-3 h-3 text-indigo-400" />
                      المدة:
                    </span>
                    <span className="font-bold text-slate-200">
                      {selectedVideo.duration || "5 ثوانٍ"}
                    </span>
                  </div>
                  <div className="space-y-0.5">
                    <span className="text-slate-500 text-[11px] flex items-center gap-1">
                      <Camera className="w-3 h-3 text-indigo-400" />
                      الكاميرا:
                    </span>
                    <span className="font-bold text-slate-200">
                      {selectedVideo.camera_motion || "Dolly In"}
                    </span>
                  </div>
                  <div className="space-y-0.5">
                    <span className="text-slate-500 text-[11px] flex items-center gap-1">
                      <Layers className="w-3 h-3 text-indigo-400" />
                      الحركة:
                    </span>
                    <span className="font-bold text-slate-200">
                      {selectedVideo.motion_level || "متوسطة"}
                    </span>
                  </div>
                  <div className="space-y-0.5">
                    <span className="text-slate-500 text-[11px] flex items-center gap-1">
                      <Sparkles className="w-3 h-3 text-indigo-400" />
                      الأسلوب:
                    </span>
                    <span className="font-bold text-slate-200">
                      {selectedVideo.style || "سينمائي واقعي"}
                    </span>
                  </div>
                  <div className="space-y-0.5 col-span-2 pt-1 border-t border-slate-800/80">
                    <span className="text-slate-500 text-[11px] flex items-center gap-1">
                      <Ratio className="w-3 h-3 text-indigo-400" />
                      نسبة العرض:
                    </span>
                    <span className="font-bold text-slate-200">
                      {selectedVideo.aspect_ratio || "16:9"}
                    </span>
                  </div>
                </div>

                {/* Prompt box */}
                <div>
                  <h4 className="text-xs font-bold text-slate-400 mb-1">وصف المشهد (Prompt)</h4>
                  <p className="text-xs text-slate-200 bg-slate-950/80 p-3 rounded-xl border border-slate-800 leading-relaxed max-h-32 overflow-y-auto font-sans">
                    {selectedVideo.prompt}
                  </p>
                </div>

                <div className="text-[11px] text-slate-500 space-y-1 font-mono">
                  <div className="flex justify-between">
                    <span>تاريخ التوليد:</span>
                    <span className="text-slate-300">{formatDate(selectedVideo.created_at)}</span>
                  </div>
                </div>
              </div>

              {/* Actions */}
              <div className="space-y-2 pt-4 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => handleDownloadVideo(selectedVideo)}
                  className="w-full py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center justify-center gap-2 transition shadow-lg shadow-emerald-600/20"
                >
                  <Download className="w-4 h-4" />
                  <span>تحميل الفيديو (MP4)</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleCopyPrompt(selectedVideo.prompt, selectedVideo.id)}
                  className="w-full py-2.5 px-4 rounded-xl border border-slate-700 bg-slate-800 text-slate-200 font-bold text-xs hover:bg-slate-700 transition flex items-center justify-center gap-2"
                >
                  {copiedId === selectedVideo.id ? (
                    <>
                      <Check className="w-4 h-4 text-emerald-400" />
                      <span className="text-emerald-400">تم نسخ الـ Prompt بنجاح</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4" />
                      <span>نسخ Prompt المستخدم</span>
                    </>
                  )}
                </button>

                {/* Reuse Settings Action */}
                <Link
                  to="/"
                  className="w-full py-2.5 px-4 rounded-xl border border-indigo-500/40 bg-indigo-950/40 text-indigo-300 hover:bg-indigo-900/50 hover:text-white font-bold text-xs transition flex items-center justify-center gap-2"
                >
                  <RotateCcw className="w-4 h-4 text-indigo-400" />
                  <span>إنشاء فيديو جديد بهذه الإعدادات</span>
                </Link>

                <button
                  type="button"
                  onClick={() => setDeleteVideoConfirmId(selectedVideo.id)}
                  className="w-full py-2 rounded-xl text-rose-400 hover:text-rose-300 text-xs font-semibold transition flex items-center justify-center gap-1.5"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>حذف الفيديو من المعرض</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* IMAGE DETAILS LIGHTBOX MODAL */}
      {/* ------------------------------------------------------------- */}
      {selectedImage && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto"
          onClick={() => setSelectedImage(null)}
        >
          <div
            className="bg-slate-900 border border-slate-800 rounded-3xl max-w-4xl w-full overflow-hidden shadow-2xl my-8 relative flex flex-col lg:flex-row"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Close Button */}
            <button
              type="button"
              onClick={() => setSelectedImage(null)}
              className="absolute top-4 left-4 z-10 p-2 rounded-full bg-slate-950/70 border border-slate-700 text-slate-300 hover:text-white transition"
              title="إغلاق"
            >
              <X className="w-5 h-5" />
            </button>

            {/* Image Display */}
            <div className="lg:w-7/12 bg-black flex items-center justify-center p-4 min-h-[300px] lg:min-h-[460px]">
              <img
                src={selectedImage.local_data_url || selectedImage.image_url}
                alt={selectedImage.prompt}
                className="w-full h-auto max-h-[520px] rounded-xl object-contain mx-auto shadow-lg"
              />
            </div>

            {/* Information & Actions Panel */}
            <div className="lg:w-5/12 p-6 flex flex-col justify-between space-y-6 border-t lg:border-t-0 lg:border-r border-slate-800">
              <div className="space-y-4">
                <div className="flex items-center gap-2">
                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded-full border backdrop-blur-md ${getSourceLabel(selectedImage.source).color}`}
                  >
                    {getSourceLabel(selectedImage.source).label}
                  </span>
                  {selectedImage.country && (
                    <span className="text-[11px] text-slate-400">{selectedImage.country}</span>
                  )}
                </div>

                <h3 className="text-base font-bold text-white">تفاصيل الصورة المولدة</h3>

                {/* Prompt Details */}
                <div>
                  <h4 className="text-xs font-bold text-slate-400 mb-1">وصف الصورة (Prompt)</h4>
                  <p className="text-xs text-slate-200 bg-slate-950/80 p-3 rounded-xl border border-slate-800 leading-relaxed max-h-36 overflow-y-auto font-sans">
                    {selectedImage.prompt || "لا يوجد وصف مدخل."}
                  </p>
                </div>

                {/* Metadata */}
                <div className="text-[11px] text-slate-400 space-y-1.5 p-3 rounded-xl bg-slate-950/60 border border-slate-800/80">
                  <div className="flex justify-between">
                    <span>تاريخ الحفظ:</span>
                    <span className="text-slate-200">{formatDate(selectedImage.created_at)}</span>
                  </div>
                  {selectedImage.ratio && (
                    <div className="flex justify-between">
                      <span>الأبعاد / النسبة:</span>
                      <span className="text-slate-200">{selectedImage.ratio}</span>
                    </div>
                  )}
                  {selectedImage.width && selectedImage.height && (
                    <div className="flex justify-between">
                      <span>الدقة:</span>
                      <span className="text-slate-200">
                        {selectedImage.width} × {selectedImage.height}px
                      </span>
                    </div>
                  )}
                </div>
              </div>

              {/* Actions */}
              <div className="space-y-2 pt-4 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => handleDownloadImage(selectedImage)}
                  className="w-full py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center justify-center gap-2 transition shadow-lg shadow-emerald-600/20"
                >
                  <Download className="w-4 h-4" />
                  <span>تحميل الصورة (أعلى دقة)</span>
                </button>

                {selectedImage.prompt && (
                  <button
                    type="button"
                    onClick={() => handleCopyPrompt(selectedImage.prompt, selectedImage.id)}
                    className="w-full py-2.5 px-4 rounded-xl border border-slate-700 bg-slate-800 text-slate-200 font-bold text-xs hover:bg-slate-700 transition flex items-center justify-center gap-2"
                  >
                    {copiedId === selectedImage.id ? (
                      <>
                        <Check className="w-4 h-4 text-emerald-400" />
                        <span className="text-emerald-400">تم نسخ الـ Prompt بنجاح</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-4 h-4" />
                        <span>نسخ Prompt الصورة</span>
                      </>
                    )}
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setDeleteConfirmId(selectedImage.id);
                  }}
                  className="w-full py-2 rounded-xl text-rose-400 hover:text-rose-300 text-xs font-semibold transition flex items-center justify-center gap-1.5"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>حذف الصورة من المعرض والتخزين</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Delete Video Confirmation Modal */}
      {deleteVideoConfirmId && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setDeleteVideoConfirmId(null)}
        >
          <div
            className="bg-slate-900 border border-slate-800 p-6 rounded-2xl max-w-sm w-full space-y-4 text-center shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-12 h-12 rounded-xl bg-rose-500/10 text-rose-400 flex items-center justify-center mx-auto">
              <Trash2 className="w-6 h-6" />
            </div>
            <h3 className="text-base font-bold text-white">هل أنت متأكد من حذف هذا الفيديو؟</h3>
            <p className="text-xs text-slate-400">
              سيتم حذف الفيديو نهائيًا من المعرض ومساحة التخزين.
            </p>
            <div className="flex items-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => handleDeleteVideo(deleteVideoConfirmId)}
                className="flex-1 py-2.5 rounded-xl bg-rose-600 text-white font-bold text-xs hover:bg-rose-500 transition"
              >
                تأكيد الحذف
              </button>
              <button
                type="button"
                onClick={() => setDeleteVideoConfirmId(null)}
                className="flex-1 py-2.5 rounded-xl border border-slate-700 bg-slate-800 text-slate-300 font-bold text-xs hover:bg-slate-700 transition"
              >
                إلغاء
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Image Confirmation Modal */}
      {deleteConfirmId && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setDeleteConfirmId(null)}
        >
          <div
            className="bg-slate-900 border border-slate-800 p-6 rounded-2xl max-w-sm w-full space-y-4 text-center shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-12 h-12 rounded-xl bg-rose-500/10 text-rose-400 flex items-center justify-center mx-auto">
              <Trash2 className="w-6 h-6" />
            </div>
            <h3 className="text-base font-bold text-white">هل أنت متأكد من حذف هذه الصورة؟</h3>
            <p className="text-xs text-slate-400">
              سيتم حذف الصورة نهائيًا من المعرض المحلي وقاعدة البيانات.
            </p>
            <div className="flex items-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => handleDeleteImage(deleteConfirmId)}
                className="flex-1 py-2.5 rounded-xl bg-rose-600 text-white font-bold text-xs hover:bg-rose-500 transition"
              >
                تأكيد الحذف
              </button>
              <button
                type="button"
                onClick={() => setDeleteConfirmId(null)}
                className="flex-1 py-2.5 rounded-xl border border-slate-700 bg-slate-800 text-slate-300 font-bold text-xs hover:bg-slate-700 transition"
              >
                إلغاء
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
