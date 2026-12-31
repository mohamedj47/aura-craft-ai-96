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
  Camera,
  Clapperboard,
  SlidersHorizontal,
  Printer,
  Check,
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
import ImageRepairLab from "@/components/ImageRepairLab";
import { extractLastFrameFromVideo } from "@/lib/episode-helpers";
import { ShareButton } from "@/components/ShareButton";

export const Route = createFileRoute("/gallery")({
  head: () => ({
    meta: [
      { title: "معرض المحرر واستوديو الفيديو — AuraCraft.ai" },
      {
        name: "description",
        content:
          "معرض المحرر بنمط السيبيا الدافئ مع مختبر إصلاح الصور واستوديو الفيديو الاحترافي Wan 2.2.",
      },
      { property: "og:title", content: "معرض المحرر واستوديو الفيديو — AuraCraft.ai" },
      {
        property: "og:description",
        content: "Editor Gallery, Image Repair Lab, and Wan 2.2 Video Studio.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: GalleryPage,
});

type GalleryTab = "images" | "repair-lab" | "videos" | "episodes" | "studio" | "video-studio";

const PROFESSIONAL_PRINTS_KEY = "auracraft_professional_prints_v1";

function loadPrintRegistry(): Record<string, { savedAt: string; spec: string }> {
  if (typeof window === "undefined") return {};
  try {
    const raw = localStorage.getItem(PROFESSIONAL_PRINTS_KEY);
    return raw ? (JSON.parse(raw) as Record<string, { savedAt: string; spec: string }>) : {};
  } catch {
    return {};
  }
}

function GalleryPage() {
  const [activeTab, setActiveTab] = useState<GalleryTab>("images");
  const [tabHydrated, setTabHydrated] = useState(false);
  const [images, setImages] = useState<SavedImage[]>([]);
  const [videos, setVideos] = useState<SavedVideo[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [selectedImage, setSelectedImage] = useState<SavedImage | null>(null);
  const [selectedVideo, setSelectedVideo] = useState<SavedVideo | null>(null);
  const [repairTargetImage, setRepairTargetImage] = useState<SavedImage | null>(null);
  const [stagedVideoImage, setStagedVideoImage] = useState<{
    dataUrl: string;
    label: string;
  } | null>(null);
  const [downloadingFrame, setDownloadingFrame] = useState(false);
  const [printRegistry, setPrintRegistry] = useState<
    Record<string, { savedAt: string; spec: string }>
  >({});
  const [printFeedbackId, setPrintFeedbackId] = useState<string | null>(null);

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
    setPrintRegistry(loadPrintRegistry());

    try {
      const tabParam = new URLSearchParams(window.location.search).get("tab");
      if (
        tabParam === "episodes" ||
        tabParam === "videos" ||
        tabParam === "images" ||
        tabParam === "studio" ||
        tabParam === "video-studio" ||
        tabParam === "repair-lab"
      ) {
        setActiveTab(tabParam);
      } else {
        const savedTab = localStorage.getItem("auracraft_gallery_active_tab_v1");
        if (
          savedTab === "episodes" ||
          savedTab === "videos" ||
          savedTab === "images" ||
          savedTab === "studio" ||
          savedTab === "video-studio" ||
          savedTab === "repair-lab"
        ) {
          setActiveTab(savedTab);
        }
      }
    } catch {
      // ignore storage/url errors
    } finally {
      setTabHydrated(true);
    }

    void loadMedia();

    const handleImageSaved = () => {
      void loadMedia();
    };
    const handleVideoSaved = () => {
      void loadMedia();
    };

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

  const handleSaveAsProfessionalPrint = async (img: SavedImage, e?: React.MouseEvent) => {
    e?.stopPropagation();
    const spec = `Professional Print · 300 DPI · ${img.ratio || "4:5"} · Archival Sepia Matte`;
    const nextRegistry = {
      ...printRegistry,
      [img.id]: {
        savedAt: new Date().toISOString(),
        spec,
      },
    };
    setPrintRegistry(nextRegistry);
    try {
      localStorage.setItem(PROFESSIONAL_PRINTS_KEY, JSON.stringify(nextRegistry));
    } catch {
      // ignore storage limits
    }
    setPrintFeedbackId(img.id);
    setTimeout(() => setPrintFeedbackId((prev) => (prev === img.id ? null : prev)), 2500);
    await downloadGeneratedImage(img);
  };

  const handleOpenInRepairLab = (img: SavedImage, e?: React.MouseEvent) => {
    e?.stopPropagation();
    setRepairTargetImage(img);
    setSelectedImage(null);
    setActiveTab("repair-lab");
  };

  return (
    <div className="min-h-screen bg-[#2C2621] text-[#EAEAEA] selection:bg-[#D4AF37] selection:text-[#1F1A16] pb-20">
      {/* Header (3-Zone Editorial Top Bar) */}
      <header className="border-b border-[#443B34] bg-[#231E1A]/95 backdrop-blur sticky top-0 z-30 px-4 sm:px-8 py-4">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-6">
          <div className="flex items-center gap-3 min-w-0">
            <Link
              to="/"
              className="p-2 rounded-lg bg-[#2C2621] hover:border-[#D4AF37] text-[#EAEAEA] transition flex items-center justify-center border border-[#4A4038] shrink-0"
              title="العودة للاستوديو"
            >
              <ArrowLeft className="w-4 h-4 text-[#D4AF37]" />
            </Link>
            <h1 className="text-base sm:text-lg font-bold text-[#EAEAEA] whitespace-nowrap shrink-0 tracking-tight">
              AuraCraft Editor Gallery
            </h1>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => void loadMedia()}
              className="p-2 rounded-lg border border-[#4A4038] bg-[#2C2621] hover:border-[#D4AF37] text-[#EAEAEA] transition cursor-pointer"
              title="تحديث المعرض"
            >
              <RefreshCw className={`w-4 h-4 text-[#D4AF37] ${loading ? "animate-spin" : ""}`} />
            </button>
            <Link
              to="/"
              className="px-4 py-2 rounded-lg bg-[#D4AF37] hover:bg-[#E0BE4A] text-[#1F1A16] font-bold text-xs transition flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>توليد جديد</span>
            </Link>
          </div>
        </div>
      </header>

      {/* Main Container */}
      <main className="max-w-7xl mx-auto px-4 sm:px-8 py-8 space-y-8">
        {/* Editorial Tabs Bar */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#443B34] pb-4">
          <div className="flex flex-wrap items-center gap-1.5 bg-[#231E1A] p-1.5 rounded-xl border border-[#443B34]">
            <button
              type="button"
              onClick={() => setActiveTab("images")}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === "images"
                  ? "bg-[#D4AF37] text-[#1F1A16]"
                  : "text-[#C8BFB6] hover:text-[#EAEAEA]"
              }`}
            >
              <ImageIcon className="w-4 h-4" />
              <span>معرض المحرر ({images.length})</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("repair-lab")}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === "repair-lab"
                  ? "bg-[#D4AF37] text-[#1F1A16]"
                  : "text-[#C8BFB6] hover:text-[#EAEAEA]"
              }`}
            >
              <SlidersHorizontal className="w-4 h-4" />
              <span>مختبر إصلاح الصور</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("video-studio")}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === "video-studio"
                  ? "bg-[#D4AF37] text-[#1F1A16]"
                  : "text-[#C8BFB6] hover:text-[#EAEAEA]"
              }`}
            >
              <Camera className="w-4 h-4" />
              <span>استوديو الفيديو الاحترافي</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("videos")}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === "videos"
                  ? "bg-[#D4AF37] text-[#1F1A16]"
                  : "text-[#C8BFB6] hover:text-[#EAEAEA]"
              }`}
            >
              <VideoIcon className="w-4 h-4" />
              <span>الفيديوهات ({videos.length})</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("episodes")}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === "episodes"
                  ? "bg-[#D4AF37] text-[#1F1A16]"
                  : "text-[#C8BFB6] hover:text-[#EAEAEA]"
              }`}
            >
              <Film className="w-4 h-4" />
              <span>مجمّع الحلقات</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("studio")}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === "studio"
                  ? "bg-[#D4AF37] text-[#1F1A16]"
                  : "text-[#C8BFB6] hover:text-[#EAEAEA]"
              }`}
            >
              <Clapperboard className="w-4 h-4" />
              <span>المخرج والمونتاج</span>
            </button>
          </div>

          <span className="text-xs text-[#C8BFB6] hidden sm:inline">
            Warm Cozy Sepia · High-Resolution Archive
          </span>
        </div>

        {/* Content Section */}
        {loading ? (
          <div className="columns-1 sm:columns-2 md:columns-3 lg:columns-4 gap-5 space-y-5">
            {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
              <div
                key={n}
                className="break-inside-avoid aspect-[4/5] rounded-xl bg-[#231E1A] border border-[#443B34] animate-pulse"
              />
            ))}
          </div>
        ) : activeTab === "images" ? (
          images.length === 0 ? (
            <div className="text-center py-24 rounded-2xl border border-dashed border-[#4A4038] bg-[#231E1A] p-8 space-y-4">
              <div className="w-14 h-14 rounded-xl bg-[#2C2621] border border-[#4A4038] text-[#D4AF37] flex items-center justify-center mx-auto">
                <ImageIcon className="w-7 h-7" />
              </div>
              <h3 className="text-base font-bold text-[#EAEAEA]">لا توجد صور محفوظة بعد</h3>
              <p className="text-xs text-[#C8BFB6] max-w-sm mx-auto">
                كل صورة تولّدها أو تعالجها في مختبر الإصلاح تُحفظ هنا بجودة طباعة كاملة.
              </p>
              <Link
                to="/"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#D4AF37] hover:bg-[#E0BE4A] text-[#1F1A16] font-bold text-xs transition"
              >
                <Sparkles className="w-4 h-4" />
                <span>ابدأ التوليد الآن</span>
              </Link>
            </div>
          ) : (
            /* Editor Gallery: Mobile-First Responsive Masonry Grid with Sepia Overlay */
            <div className="columns-1 sm:columns-2 md:columns-3 lg:columns-4 gap-5 space-y-5">
              {images.map((img) => {
                const isPrint =
                  Boolean(printRegistry[img.id]) || img.source === "professional-print";
                const justSavedPrint = printFeedbackId === img.id;
                const aspectClass =
                  img.ratio === "16:9"
                    ? "aspect-video"
                    : img.ratio === "9:16"
                      ? "aspect-[9/16]"
                      : img.ratio === "1:1"
                        ? "aspect-square"
                        : "aspect-[4/5]";

                return (
                  <article
                    key={img.id}
                    onClick={() => setSelectedImage(img)}
                    className="break-inside-avoid group relative rounded-xl overflow-hidden border border-[#443B34] hover:border-[#D4AF37] bg-[#231E1A] transition duration-200 cursor-pointer shadow-lg flex flex-col"
                  >
                    <div
                      className={`relative ${aspectClass} overflow-hidden bg-[#1A1613] flex items-center justify-center`}
                    >
                      <ShareButton
                        mediaUrl={img.local_data_url || img.image_url || ""}
                        filename={`aura-image-${img.id.slice(-6)}.png`}
                        mediaType="image"
                        className="absolute top-3 left-3"
                      />
                      {img.local_data_url || img.image_url ? (
                        <img
                          src={img.local_data_url || img.image_url || undefined}
                          alt={img.prompt}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover transition duration-300 group-hover:scale-[1.03] group-hover:sepia-[0.35]"
                          loading="lazy"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center bg-[#231E1A] text-[#C8BFB6]">
                          <ImageIcon className="w-8 h-8" />
                        </div>
                      )}

                      {/* Hover Sepia Overlay & Editorial Quick Actions */}
                      <div className="absolute inset-0 bg-gradient-to-t from-[#2C2621]/95 via-[#2C2621]/40 to-transparent opacity-0 group-hover:opacity-100 transition duration-200 flex flex-col justify-end p-3 gap-2">
                        <div className="flex items-center justify-between gap-2">
                          <button
                            type="button"
                            onClick={(e) => void handleSaveAsProfessionalPrint(img, e)}
                            className="flex-1 py-1.5 px-2.5 rounded-lg bg-[#D4AF37] hover:bg-[#E0BE4A] text-[#1F1A16] font-bold text-[11px] flex items-center justify-center gap-1 transition whitespace-nowrap cursor-pointer"
                            title="Save as Professional Print"
                          >
                            {justSavedPrint ? (
                              <Check className="w-3.5 h-3.5" />
                            ) : (
                              <Printer className="w-3.5 h-3.5" />
                            )}
                            <span>
                              {justSavedPrint ? "Saved Print" : "Save as Professional Print"}
                            </span>
                          </button>

                          <button
                            type="button"
                            onClick={(e) => handleOpenInRepairLab(img, e)}
                            className="p-1.5 rounded-lg bg-[#231E1A]/90 border border-[#D4AF37]/60 text-[#D4AF37] hover:bg-[#D4AF37] hover:text-[#1F1A16] transition cursor-pointer"
                            title="فتح في مختبر إصلاح الصور"
                          >
                            <SlidersHorizontal className="w-3.5 h-3.5" />
                          </button>

                          <button
                            type="button"
                            onClick={(e) => handleDeleteImage(img.id, e)}
                            className="p-1.5 rounded-lg bg-[#231E1A]/90 border border-rose-500/40 text-rose-300 hover:bg-rose-600 hover:text-white transition cursor-pointer"
                            title="حذف"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Clean Unboxed Editorial Metadata */}
                    <div className="p-3.5 space-y-2">
                      <p className="text-xs text-[#EAEAEA] font-medium line-clamp-2 leading-relaxed">
                        {img.prompt}
                      </p>
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[#C8BFB6] pt-1.5 border-t border-[#3A322C] font-mono tabular-nums">
                        <span>{new Date(img.created_at).toLocaleDateString("ar-EG")}</span>
                        {img.ratio && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>{img.ratio}</span>
                          </>
                        )}
                        {img.source && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>{img.source}</span>
                          </>
                        )}
                        {isPrint && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-[#D4AF37] font-semibold">
                              Professional Print · 300 DPI
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )
        ) : activeTab === "repair-lab" ? (
          <ImageRepairLab
            galleryImages={images}
            initialImage={repairTargetImage}
            onSavedToGallery={() => void loadMedia()}
            onSendToVideoStudio={(dataUrl, label) => {
              setStagedVideoImage({ dataUrl, label });
              setActiveTab("video-studio");
            }}
          />
        ) : activeTab === "video-studio" ? (
          <ImageToVideo
            stagedImageDataUrl={stagedVideoImage?.dataUrl}
            stagedImageLabel={stagedVideoImage?.label}
            onStagedImageConsumed={() => setStagedVideoImage(null)}
          />
        ) : activeTab === "episodes" ? (
          <EpisodeStitcherPanel videos={videos} onRefreshGallery={loadMedia} />
        ) : activeTab === "studio" ? (
          <EpisodeStudioHub videos={videos} onRefreshGallery={loadMedia} />
        ) : videos.length === 0 ? (
          <div className="text-center py-24 rounded-2xl border border-dashed border-[#4A4038] bg-[#231E1A] p-8 space-y-4">
            <div className="w-14 h-14 rounded-xl bg-[#2C2621] border border-[#4A4038] text-[#D4AF37] flex items-center justify-center mx-auto">
              <Film className="w-7 h-7" />
            </div>
            <h3 className="text-base font-bold text-[#EAEAEA]">لا توجد فيديوهات محفوظة بعد</h3>
            <p className="text-xs text-[#C8BFB6] max-w-sm mx-auto">
              حوّل أي صورة إلى فيديو عبر محرك Wan 2.2 وستظهر مقاطعك هنا تلقائياً.
            </p>
            <button
              type="button"
              onClick={() => setActiveTab("video-studio")}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#D4AF37] hover:bg-[#E0BE4A] text-[#1F1A16] font-bold text-xs transition cursor-pointer"
            >
              <VideoIcon className="w-4 h-4" />
              <span>فتح استوديو الفيديو الآن</span>
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-6">
            {videos.map((vid) => (
              <div
                key={vid.id}
                onClick={() => setSelectedVideo(vid)}
                className="group relative rounded-xl overflow-hidden border border-[#443B34] bg-[#231E1A] hover:border-[#D4AF37] transition cursor-pointer shadow-lg flex flex-col"
              >
                <div className="relative aspect-video overflow-hidden bg-black flex items-center justify-center">
                  <ShareButton
                    mediaUrl={vid.local_data_url || vid.video_url || ""}
                    filename={`aura-video-${vid.id.slice(-6)}.mp4`}
                    mediaType="video"
                    className="absolute top-3 left-3"
                  />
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
                    <div className="w-full h-full flex items-center justify-center bg-[#231E1A] text-[#C8BFB6]">
                      <Film className="w-8 h-8" />
                    </div>
                  )}
                  <div className="absolute top-2 right-2 px-2 py-0.5 rounded bg-[#231E1A]/85 text-[10px] font-mono text-[#D4AF37] flex items-center gap-1 border border-[#443B34]">
                    <Clock className="w-3 h-3" />
                    <span>{vid.duration}</span>
                  </div>
                  <div className="absolute inset-0 bg-gradient-to-t from-[#2C2621]/95 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition flex items-end p-3 justify-between">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        downloadGeneratedVideo(vid);
                      }}
                      className="p-2 rounded-lg bg-[#D4AF37] hover:bg-[#E0BE4A] text-[#1F1A16] shadow transition cursor-pointer"
                      title="تنزيل الفيديو"
                    >
                      <Download className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => handleDeleteVideo(vid.id, e)}
                      className="p-2 rounded-lg bg-rose-600/85 hover:bg-rose-600 text-white shadow transition cursor-pointer"
                      title="حذف"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="p-3.5 space-y-2 flex-1 flex flex-col justify-between">
                  <p className="text-xs text-[#EAEAEA] font-medium line-clamp-2 leading-relaxed">
                    {vid.prompt}
                  </p>
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[#C8BFB6] pt-1.5 border-t border-[#3A322C] font-mono">
                    <span>{new Date(vid.created_at).toLocaleDateString("ar-EG")}</span>
                    <span aria-hidden="true">·</span>
                    <span className="text-[#D4AF37]">Wan 2.2</span>
                    {vid.camera_motion && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{vid.camera_motion}</span>
                      </>
                    )}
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
            className="relative max-w-4xl w-full bg-[#231E1A] border border-[#443B34] rounded-2xl overflow-hidden shadow-2xl flex flex-col max-h-[90vh]"
          >
            <div className="relative flex-1 bg-[#1A1613] flex items-center justify-center overflow-hidden min-h-[300px]">
              <ShareButton
                mediaUrl={selectedImage.local_data_url || selectedImage.image_url || ""}
                filename={`aura-image-${selectedImage.id.slice(-6)}.png`}
                mediaType="image"
                className="absolute top-4 left-4"
              />
              {selectedImage.local_data_url || selectedImage.image_url ? (
                <img
                  src={selectedImage.local_data_url || selectedImage.image_url || undefined}
                  alt={selectedImage.prompt}
                  referrerPolicy="no-referrer"
                  className="max-h-[65vh] w-auto object-contain"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-[#C8BFB6]">
                  <ImageIcon className="w-10 h-10" />
                </div>
              )}
            </div>
            <div className="p-5 bg-[#231E1A] border-t border-[#443B34] space-y-3">
              <p className="text-sm text-[#EAEAEA] font-medium leading-relaxed">
                {selectedImage.prompt}
              </p>
              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <div className="text-xs text-[#C8BFB6] font-mono flex flex-wrap items-center gap-2">
                  <span>{new Date(selectedImage.created_at).toLocaleString("ar-EG")}</span>
                  {(printRegistry[selectedImage.id] ||
                    selectedImage.source === "professional-print") && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="text-[#D4AF37] font-semibold">
                        Professional Print · 300 DPI · Archival Editorial
                      </span>
                    </>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void handleSaveAsProfessionalPrint(selectedImage)}
                    className="px-4 py-2 rounded-lg bg-[#D4AF37] hover:bg-[#E0BE4A] text-[#1F1A16] font-bold text-xs flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap"
                  >
                    <Printer className="w-4 h-4" />
                    <span>Save as Professional Print</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleOpenInRepairLab(selectedImage)}
                    className="px-4 py-2 rounded-lg border border-[#52473E] bg-[#2C2621] hover:border-[#D4AF37] text-[#EAEAEA] font-bold text-xs flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap"
                  >
                    <SlidersHorizontal className="w-4 h-4 text-[#D4AF37]" />
                    <span>إصلاح في المختبر</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedImage(null)}
                    className="px-4 py-2 rounded-lg bg-[#2C2621] hover:bg-[#3A322C] text-[#EAEAEA] font-bold text-xs transition cursor-pointer"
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
            className="relative max-w-4xl w-full bg-[#231E1A] border border-[#443B34] rounded-2xl overflow-hidden shadow-2xl flex flex-col max-h-[90vh]"
          >
            <div className="relative flex-1 bg-black flex items-center justify-center overflow-hidden">
              <ShareButton
                mediaUrl={selectedVideo.local_data_url || selectedVideo.video_url || ""}
                filename={`aura-video-${selectedVideo.id.slice(-6)}.mp4`}
                mediaType="video"
                className="absolute top-4 left-4"
              />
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
                <div className="w-full h-full flex items-center justify-center text-[#C8BFB6]">
                  <Film className="w-10 h-10" />
                </div>
              )}
            </div>
            <div className="p-5 bg-[#231E1A] border-t border-[#443B34] space-y-3">
              <p className="text-sm text-[#EAEAEA] font-medium leading-relaxed">
                {selectedVideo.prompt}
              </p>
              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <div className="flex items-center gap-2 text-xs text-[#C8BFB6] font-mono">
                  <span>{new Date(selectedVideo.created_at).toLocaleString("ar-EG")}</span>
                  <span aria-hidden="true">·</span>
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
                    className="px-4 py-2 rounded-lg border border-[#52473E] bg-[#2C2621] hover:border-[#D4AF37] text-[#EAEAEA] font-bold text-xs flex items-center gap-1.5 transition whitespace-nowrap cursor-pointer"
                  >
                    <Camera className="w-4 h-4 text-[#D4AF37]" />
                    <span>{downloadingFrame ? "جاري السحب..." : "تنزيل آخر فريم"}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => downloadGeneratedVideo(selectedVideo)}
                    className="px-4 py-2 rounded-lg bg-[#D4AF37] hover:bg-[#E0BE4A] text-[#1F1A16] font-bold text-xs flex items-center gap-1.5 transition whitespace-nowrap cursor-pointer"
                  >
                    <Download className="w-4 h-4" />
                    <span>تنزيل MP4</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedVideo(null)}
                    className="px-4 py-2 rounded-lg bg-[#2C2621] hover:bg-[#3A322C] text-[#EAEAEA] font-bold text-xs transition cursor-pointer"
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
