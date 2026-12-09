import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import {
  ArrowLeft,
  Download,
  Trash2,
  Image as ImageIcon,
  Video as VideoIcon,
  Film,
  Sparkles,
  RefreshCw,
  Clock,
  Layers,
  Ratio,
  Camera,
  Clapperboard,
} from "lucide-react";
import {
  getGalleryImages,
  getGalleryVideos,
  deleteGalleryImage,
  deleteGalleryVideo,
  downloadGeneratedImage,
  downloadGeneratedVideo,
  type SavedImage,
  type SavedVideo,
} from "@/lib/gallery-store";
import EpisodeStitcherPanel from "@/components/EpisodeStitcherPanel";
import EpisodeStudioHub from "@/components/EpisodeStudioHub";
import ImageToVideo from "@/components/ImageToVideo";
import { extractLastFrameFromVideo } from "@/lib/episode-helpers";

export const Route = createFileRoute("/gallery")({
  head: () => ({
    meta: [
      { title: "معرض الصور والفيديوهات — AuraCraft.ai" },
      {
        name: "description",
        content: "استعراض وحفظ وتنزيل جميع الصور والفيديوهات المولدة بالذكاء الاصطناعي.",
      },
      { property: "og:title", content: "معرض الصور والفيديوهات — AuraCraft.ai" },
      { property: "og:description", content: "استعراض كافة الإبداعات البصرية المولدة." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: GalleryPage,
});

function GalleryPage() {
  const [activeTab, setActiveTab] = useState<
    "images" | "videos" | "episodes" | "studio" | "video-studio"
  >("images");
  const [tabHydrated, setTabHydrated] = useState(false);
  const [images, setImages] = useState<SavedImage[]>([]);
  const [videos, setVideos] = useState<SavedVideo[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [selectedImage, setSelectedImage] = useState<SavedImage | null>(null);
  const [selectedVideo, setSelectedVideo] = useState<SavedVideo | null>(null);
  const [downloadingFrame, setDownloadingFrame] = useState(false);

  const loadMedia = async () => {
    setLoading(true);
    try {
      const [imgs, vids] = await Promise.all([getGalleryImages(), getGalleryVideos()]);
      setImages(imgs);
      setVideos(vids);
    } catch (e) {
      console.error("Failed to load gallery items:", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    try {
      const tabParam = new URLSearchParams(window.location.search).get("tab");
      if (
        tabParam === "episodes" ||
        tabParam === "videos" ||
        tabParam === "images" ||
        tabParam === "studio" ||
        tabParam === "video-studio"
      ) {
        setActiveTab(tabParam);
      } else {
        const savedTab = localStorage.getItem("auracraft_gallery_active_tab_v1");
        if (
          savedTab === "episodes" ||
          savedTab === "videos" ||
          savedTab === "images" ||
          savedTab === "studio" ||
          savedTab === "video-studio"
        ) {
          setActiveTab(savedTab);
        }
      }
    } catch {
      // ignore storage/url errors
    } finally {
      setTabHydrated(true);
    }

    loadMedia();

    const handleImageSaved = () => loadMedia();
    const handleVideoSaved = () => loadMedia();

    window.addEventListener("auracraft:image-saved", handleImageSaved);
    window.addEventListener("auracraft:video-saved", handleVideoSaved);

    return () => {
      window.removeEventListener("auracraft:image-saved", handleImageSaved);
      window.removeEventListener("auracraft:video-saved", handleVideoSaved);
    };
  }, []);

  useEffect(() => {
    if (!tabHydrated) return;
    try {
      localStorage.setItem("auracraft_gallery_active_tab_v1", activeTab);
    } catch {
      // ignore
    }
  }, [activeTab, tabHydrated]);

  const handleDeleteImage = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (confirm("هل تريد بالتأكيد حذف هذه الصورة من المعرض؟")) {
      await deleteGalleryImage(id);
      setImages((prev) => prev.filter((img) => img.id !== id));
      if (selectedImage?.id === id) setSelectedImage(null);
    }
  };

  const handleDeleteVideo = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (confirm("هل تريد بالتأكيد حذف هذا الفيديو من المعرض؟")) {
      await deleteGalleryVideo(id);
      setVideos((prev) => prev.filter((vid) => vid.id !== id));
      if (selectedVideo?.id === id) setSelectedVideo(null);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 selection:bg-indigo-500 selection:text-white pb-20">
      {/* Header */}
      <header className="border-b border-slate-800 bg-slate-900/60 backdrop-blur sticky top-0 z-30 px-4 sm:px-8 py-4">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Link
              to="/"
              className="p-2 rounded-xl bg-slate-800/80 hover:bg-slate-700 text-slate-300 hover:text-white transition flex items-center justify-center border border-slate-700"
              title="العودة للاستوديو"
            >
              <ArrowLeft className="w-5 h-5" />
            </Link>
            <div>
              <h1 className="text-lg sm:text-xl font-black text-white flex items-center gap-2">
                <span>🖼️ معرض الإبداعات</span>
                <span className="text-xs px-2.5 py-0.5 rounded-full bg-indigo-500/20 text-indigo-300 font-mono">
                  Gallery
                </span>
              </h1>
              <p className="text-xs text-slate-400">
                جميع الصور والفيديوهات المولدة محفوظة محلياً وسحابياً بدقة فائقة
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={loadMedia}
              className="p-2 rounded-xl border border-slate-800 bg-slate-900 hover:bg-slate-800 text-slate-300 hover:text-white transition"
              title="تحديث المعرض"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
            </button>
            <Link
              to="/"
              className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs shadow-md transition flex items-center gap-1.5"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>توليد جديد</span>
            </Link>
          </div>
        </div>
      </header>

      {/* Main Container */}
      <main className="max-w-7xl mx-auto px-4 sm:px-8 py-8 space-y-8">
        {/* Tabs switcher */}
        <div className="flex items-center justify-between border-b border-slate-800 pb-4">
          <div className="flex items-center gap-2 bg-slate-900 p-1.5 rounded-2xl border border-slate-800">
            <button
              type="button"
              onClick={() => setActiveTab("images")}
              className={`flex items-center gap-2 px-5 py-2 rounded-xl text-xs font-bold transition ${
                activeTab === "images"
                  ? "bg-indigo-600 text-white shadow-md shadow-indigo-600/30"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              <ImageIcon className="w-4 h-4" />
              <span>الصور ({images.length})</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("videos")}
              className={`flex items-center gap-2 px-5 py-2 rounded-xl text-xs font-bold transition whitespace-nowrap ${
                activeTab === "videos"
                  ? "bg-indigo-600 text-white shadow-md shadow-indigo-600/30"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              <VideoIcon className="w-4 h-4" />
              <span>الفيديوهات ({videos.length})</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("episodes")}
              className={`flex items-center gap-2 px-5 py-2 rounded-xl text-xs font-bold transition whitespace-nowrap ${
                activeTab === "episodes"
                  ? "bg-indigo-600 text-white shadow-md shadow-indigo-600/30"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              <Film className="w-4 h-4" />
              <span>مجمّع الحلقات</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("studio")}
              className={`flex items-center gap-2 px-5 py-2 rounded-xl text-xs font-bold transition whitespace-nowrap ${
                activeTab === "studio"
                  ? "bg-indigo-600 text-white shadow-md shadow-indigo-600/30"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              <Clapperboard className="w-4 h-4" />
              <span>المخرج والمونتاج</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("video-studio")}
              className={`flex items-center gap-2 px-5 py-2 rounded-xl text-xs font-bold transition whitespace-nowrap ${
                activeTab === "video-studio"
                  ? "bg-indigo-600 text-white shadow-md shadow-indigo-600/30"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              <Camera className="w-4 h-4" />
              <span>استوديو الفيديو الاحترافي</span>
            </button>
          </div>

          <span className="text-xs text-slate-500 font-mono hidden sm:inline">
            AuraCraft Visual Vault
          </span>
        </div>

        {/* Content Section */}
        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
            {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
              <div
                key={n}
                className="aspect-square rounded-2xl bg-slate-900 border border-slate-800/80 animate-pulse"
              />
            ))}
          </div>
        ) : activeTab === "images" ? (
          images.length === 0 ? (
            <div className="text-center py-24 rounded-3xl border border-dashed border-slate-800 bg-slate-900/30 p-8 space-y-4">
              <div className="w-16 h-16 rounded-2xl bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 flex items-center justify-center mx-auto">
                <ImageIcon className="w-8 h-8" />
              </div>
              <h3 className="text-base font-bold text-white">لا توجد صور محفوظة بعد</h3>
              <p className="text-xs text-slate-400 max-w-sm mx-auto">
                كل صورة تقوم بتوليدها من الاستوديو أو تحسينها بدقة 4K تُحفظ هنا تلقائياً لتتمكن من
                تنزيلها في أي وقت.
              </p>
              <Link
                to="/"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs transition shadow-lg shadow-indigo-600/25"
              >
                <Sparkles className="w-4 h-4" />
                <span>ابدأ بتوليد الصور الآن</span>
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
              {images.map((img) => (
                <div
                  key={img.id}
                  onClick={() => setSelectedImage(img)}
                  className="group relative rounded-2xl overflow-hidden border border-slate-800 bg-slate-900 hover:border-indigo-500/50 transition cursor-pointer shadow-lg flex flex-col"
                >
                  <div className="relative aspect-square overflow-hidden bg-black flex items-center justify-center">
                    {img.local_data_url || img.image_url ? (
                      <img
                        src={img.local_data_url || img.image_url || undefined}
                        alt={img.prompt}
                        className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                        loading="lazy"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center bg-slate-900 text-slate-500">
                        <ImageIcon className="w-8 h-8" />
                      </div>
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition flex items-end p-3 justify-between">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          downloadGeneratedImage(img);
                        }}
                        className="p-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white shadow transition"
                        title="تنزيل الصورة"
                      >
                        <Download className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => handleDeleteImage(img.id, e)}
                        className="p-2 rounded-xl bg-rose-600/80 hover:bg-rose-600 text-white shadow transition"
                        title="حذف"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <div className="p-3.5 space-y-1.5 flex-1 flex flex-col justify-between">
                    <p className="text-xs text-slate-300 font-medium line-clamp-2 leading-relaxed">
                      {img.prompt}
                    </p>
                    <div className="flex items-center justify-between text-[10px] text-slate-500 pt-1 border-t border-slate-800/80 font-mono">
                      <span>{new Date(img.created_at).toLocaleDateString("ar-EG")}</span>
                      {img.source && (
                        <span className="px-1.5 py-0.5 rounded bg-slate-800 text-slate-400">
                          {img.source}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )
        ) : activeTab === "video-studio" ? (
          <ImageToVideo />
        ) : activeTab === "episodes" ? (
          <EpisodeStitcherPanel videos={videos} onRefreshGallery={loadMedia} />
        ) : activeTab === "studio" ? (
          <EpisodeStudioHub videos={videos} onRefreshGallery={loadMedia} />
        ) : videos.length === 0 ? (
          <div className="text-center py-24 rounded-3xl border border-dashed border-slate-800 bg-slate-900/30 p-8 space-y-4">
            <div className="w-16 h-16 rounded-2xl bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 flex items-center justify-center mx-auto">
              <Film className="w-8 h-8" />
            </div>
            <h3 className="text-base font-bold text-white">لا توجد فيديوهات محفوظة بعد</h3>
            <p className="text-xs text-slate-400 max-w-sm mx-auto">
              حوّل أي صورة إلى فيديو واقعي عبر محرك Wan 2.2 وستظهر مقاطعك هنا تلقائياً.
            </p>
            <Link
              to="/"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs transition shadow-lg shadow-indigo-600/25"
            >
              <VideoIcon className="w-4 h-4" />
              <span>توليد فيديو الآن</span>
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-6">
            {videos.map((vid) => (
              <div
                key={vid.id}
                onClick={() => setSelectedVideo(vid)}
                className="group relative rounded-2xl overflow-hidden border border-slate-800 bg-slate-900 hover:border-indigo-500/50 transition cursor-pointer shadow-lg flex flex-col"
              >
                <div className="relative aspect-video overflow-hidden bg-black flex items-center justify-center">
                  {vid.local_data_url || vid.video_url ? (
                    <video
                      src={vid.local_data_url || vid.video_url || undefined}
                      className="w-full h-full object-cover"
                      muted
                      loop
                      playsInline
                      onMouseEnter={(e) => e.currentTarget.play()}
                      onMouseLeave={(e) => {
                        e.currentTarget.pause();
                        e.currentTarget.currentTime = 0;
                      }}
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center bg-slate-900 text-slate-500">
                      <Film className="w-8 h-8" />
                    </div>
                  )}
                  <div className="absolute top-2 right-2 px-2 py-0.5 rounded-md bg-black/60 backdrop-blur text-[10px] font-mono text-white flex items-center gap-1 border border-white/10">
                    <Clock className="w-3 h-3 text-indigo-400" />
                    <span>{vid.duration}</span>
                  </div>
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition flex items-end p-3 justify-between">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        downloadGeneratedVideo(vid);
                      }}
                      className="p-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white shadow transition"
                      title="تنزيل الفيديو"
                    >
                      <Download className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => handleDeleteVideo(vid.id, e)}
                      className="p-2 rounded-xl bg-rose-600/80 hover:bg-rose-600 text-white shadow transition"
                      title="حذف"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="p-3.5 space-y-2 flex-1 flex flex-col justify-between">
                  <p className="text-xs text-slate-300 font-medium line-clamp-2 leading-relaxed">
                    {vid.prompt}
                  </p>
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {vid.camera_motion && (
                      <span className="text-[10px] px-2 py-0.5 rounded-md bg-slate-800 text-slate-300 border border-slate-700/60">
                        {vid.camera_motion}
                      </span>
                    )}
                    {vid.style && (
                      <span className="text-[10px] px-2 py-0.5 rounded-md bg-indigo-950/50 text-indigo-300 border border-indigo-500/20">
                        {vid.style}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center justify-between text-[10px] text-slate-500 pt-1.5 border-t border-slate-800/80 font-mono">
                    <span>{new Date(vid.created_at).toLocaleDateString("ar-EG")}</span>
                    <span>Wan 2.2</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>

      {/* Image Modal Lightbox */}
      {selectedImage && (
        <div
          onClick={() => setSelectedImage(null)}
          className="fixed inset-0 z-50 bg-black/90 backdrop-blur-md flex items-center justify-center p-4 sm:p-8"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative max-w-4xl w-full bg-slate-900 border border-slate-800 rounded-3xl overflow-hidden shadow-2xl flex flex-col max-h-[90vh]"
          >
            <div className="relative flex-1 bg-black flex items-center justify-center overflow-hidden min-h-[300px]">
              {selectedImage.local_data_url || selectedImage.image_url ? (
                <img
                  src={selectedImage.local_data_url || selectedImage.image_url || undefined}
                  alt={selectedImage.prompt}
                  className="max-h-[65vh] w-auto object-contain"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-slate-500">
                  <ImageIcon className="w-10 h-10" />
                </div>
              )}
            </div>
            <div className="p-5 bg-slate-900 border-t border-slate-800 space-y-3">
              <p className="text-sm text-slate-200 font-medium leading-relaxed">
                {selectedImage.prompt}
              </p>
              <div className="flex items-center justify-between gap-3 pt-2">
                <span className="text-xs text-slate-400 font-mono">
                  {new Date(selectedImage.created_at).toLocaleString("ar-EG")}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => downloadGeneratedImage(selectedImage)}
                    className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs flex items-center gap-1.5 shadow transition"
                  >
                    <Download className="w-4 h-4" />
                    <span>تنزيل بدقة عالية</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedImage(null)}
                    className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs transition"
                  >
                    إغلاق
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Video Modal Lightbox */}
      {selectedVideo && (
        <div
          onClick={() => setSelectedVideo(null)}
          className="fixed inset-0 z-50 bg-black/90 backdrop-blur-md flex items-center justify-center p-4 sm:p-8"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative max-w-4xl w-full bg-slate-900 border border-slate-800 rounded-3xl overflow-hidden shadow-2xl flex flex-col max-h-[90vh]"
          >
            <div className="relative flex-1 bg-black flex items-center justify-center overflow-hidden">
              {selectedVideo.local_data_url || selectedVideo.video_url ? (
                <video
                  src={selectedVideo.local_data_url || selectedVideo.video_url || undefined}
                  controls
                  autoPlay
                  loop
                  playsInline
                  className="max-h-[65vh] w-full object-contain"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-slate-500">
                  <Film className="w-10 h-10" />
                </div>
              )}
            </div>
            <div className="p-5 bg-slate-900 border-t border-slate-800 space-y-3">
              <p className="text-sm text-slate-200 font-medium leading-relaxed">
                {selectedVideo.prompt}
              </p>
              <div className="flex items-center justify-between gap-3 pt-2">
                <div className="flex items-center gap-2 text-xs text-slate-400 font-mono">
                  <span>{new Date(selectedVideo.created_at).toLocaleString("ar-EG")}</span>
                  <span>•</span>
                  <span>{selectedVideo.duration}</span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={downloadingFrame}
                    onClick={async () => {
                      const src =
                        selectedVideo.video_blob ||
                        selectedVideo.local_data_url ||
                        selectedVideo.video_url;
                      if (!src) return;
                      setDownloadingFrame(true);
                      try {
                        const frame = await extractLastFrameFromVideo(src);
                        const a = document.createElement("a");
                        a.href = frame.dataUrl;
                        a.download = `last-frame-${selectedVideo.id.slice(-6)}.png`;
                        document.body.appendChild(a);
                        a.click();
                        a.remove();
                      } finally {
                        setDownloadingFrame(false);
                      }
                    }}
                    className="px-4 py-2 rounded-xl border border-slate-700 bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs flex items-center gap-1.5 transition whitespace-nowrap"
                  >
                    <Camera className="w-4 h-4" />
                    <span>{downloadingFrame ? "جاري السحب..." : "تنزيل آخر فريم"}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => downloadGeneratedVideo(selectedVideo)}
                    className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs flex items-center gap-1.5 shadow transition whitespace-nowrap"
                  >
                    <Download className="w-4 h-4" />
                    <span>تنزيل MP4</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedVideo(null)}
                    className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs transition"
                  >
                    إغلاق
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
