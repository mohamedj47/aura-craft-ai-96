import { useState } from "react";
import { Share2 } from "lucide-react";

interface ShareButtonProps {
  mediaUrl: string;
  filename: string;
  mediaType: "image" | "video";
  className?: string;
}

export function ShareButton({ mediaUrl, filename, mediaType, className }: ShareButtonProps) {
  const [showModal, setShowModal] = useState(false);

  const handleShare = async (e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      const response = await fetch(mediaUrl);
      const blob = await response.blob();
      const file = new File([blob], filename, {
        type: mediaType === "image" ? "image/png" : "video/mp4",
      });

      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          files: [file],
          title: filename,
          text: "مشاركة محتوى من المعرض الفني",
        });
        return;
      }
    } catch {
      // fallback
    }

    // Fallback: download and show social menu modal
    const a = document.createElement("a");
    a.href = mediaUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();

    setShowModal(true);
  };

  return (
    <>
      <div
        className={`z-30 opacity-100 md:opacity-0 md:group-hover:opacity-100 transition ${className || ""}`}
      >
        <button
          type="button"
          onClick={handleShare}
          className="p-2.5 rounded-xl bg-black/80 hover:bg-black text-white shadow-xl backdrop-blur-md border border-white/20 flex items-center gap-1.5 text-xs font-bold cursor-pointer transition"
          title="مشاركة الملف"
        >
          <Share2 className="w-4 h-4 text-indigo-400" />
          <span className="hidden sm:inline">مشاركة</span>
        </button>
      </div>

      {showModal && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          dir="rtl"
          onClick={() => setShowModal(false)}
        >
          <div
            className="bg-slate-900 border border-slate-800 rounded-3xl p-6 max-w-md w-full space-y-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <Share2 className="w-5 h-5 text-indigo-400" />
                <span>تم تنزيل الملف بنجاح</span>
              </h3>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="text-slate-400 hover:text-white text-xs font-bold cursor-pointer"
              >
                ✕ إغلاق
              </button>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              نظرًا لعدم دعم متصفحك للمشاركة المباشرة للملفات، تم تنزيل الملف على جهازك. اختر المنصة
              أدناه للرفع اليدوي:
            </p>
            <div className="grid grid-cols-2 gap-3">
              <a
                href="https://www.instagram.com"
                target="_blank"
                rel="noreferrer"
                className="p-3 rounded-xl bg-pink-600/20 border border-pink-500/30 hover:bg-pink-600/30 text-pink-300 text-xs font-bold flex items-center justify-center gap-2 transition"
              >
                إنستغرام (Instagram)
              </a>
              <a
                href="https://www.facebook.com"
                target="_blank"
                rel="noreferrer"
                className="p-3 rounded-xl bg-blue-600/20 border border-blue-500/30 hover:bg-blue-600/30 text-blue-300 text-xs font-bold flex items-center justify-center gap-2 transition"
              >
                فيسبوك (Facebook)
              </a>
              <a
                href="https://www.tiktok.com"
                target="_blank"
                rel="noreferrer"
                className="p-3 rounded-xl bg-slate-800 border border-slate-700 hover:bg-slate-700 text-white text-xs font-bold flex items-center justify-center gap-2 transition"
              >
                تيك توك (TikTok)
              </a>
              <a
                href="https://www.youtube.com"
                target="_blank"
                rel="noreferrer"
                className="p-3 rounded-xl bg-rose-600/20 border border-rose-500/30 hover:bg-rose-600/30 text-rose-300 text-xs font-bold flex items-center justify-center gap-2 transition"
              >
                يوتيوب (YouTube)
              </a>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
