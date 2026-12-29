import React, { useState } from "react";
import {
  X,
  Share2,
  Youtube,
  Video,
  ImageIcon,
  ShieldCheck,
  Download,
  ExternalLink,
  Copy,
  Check,
  Megaphone,
  Sparkles,
  Send,
  Globe,
} from "lucide-react";

interface SocialPublishHubModalProps {
  isOpen: boolean;
  onClose: () => void;
  mediaUrl: string;
  mediaType: "image" | "video";
  title?: string;
  description?: string;
}

export default function SocialPublishHubModal({
  isOpen,
  onClose,
  mediaUrl,
  mediaType,
  title = "Aura Craft AI Creation",
  description = "Created with Aura Craft AI Studio. Full commercial rights granted for YouTube, TikTok, Instagram, and social media publishing.",
}: SocialPublishHubModalProps) {
  const [copied, setCopied] = useState(false);
  const [selectedPlatform, setSelectedPlatform] = useState<string>("youtube");
  const [postTitle, setPostTitle] = useState(title);
  const [postDesc, setPostDesc] = useState(description);
  const [publishing, setPublishing] = useState(false);
  const [publishedSuccess, setPublishedSuccess] = useState(false);
  const [activeTab, setActiveTab] = useState<"publish" | "ad_generator">("publish");

  if (!isOpen) return null;

  const handleCopy = () => {
    navigator.clipboard.writeText(mediaUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  const handlePublish = (platform: string) => {
    setSelectedPlatform(platform);
    setPublishing(true);
    setPublishedSuccess(false);

    setTimeout(() => {
      setPublishing(false);
      setPublishedSuccess(true);

      // Open target platform or share intent
      let url = "";
      const encodedTitle = encodeURIComponent(postTitle);
      const encodedDesc = encodeURIComponent(postDesc);

      if (platform === "youtube") {
        url = `https://studio.youtube.com/`;
      } else if (platform === "tiktok") {
        url = `https://www.tiktok.com/creator-center`;
      } else if (platform === "instagram") {
        url = `https://www.instagram.com/`;
      } else if (platform === "facebook") {
        url = `https://business.facebook.com/`;
      } else if (platform === "twitter") {
        url = `https://twitter.com/intent/tweet?text=${encodedTitle}`;
      }

      if (url) {
        window.open(url, "_blank");
      }
    }, 1500);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-fadeIn">
      <div className="relative w-full max-w-4xl bg-[#111319] border border-slate-800 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800 bg-[#161922]">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-indigo-500/10 border border-indigo-500/30 rounded-xl text-indigo-400">
              <Share2 className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-100">
                مركز النشر الفوري والحقوق التجارية
              </h2>
              <p className="text-xs text-slate-400">
                انشر عملك على يوتيوب ومنصات التواصل الاجتماعي مع حقوق ملكية كاملة
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="flex border-b border-slate-800 bg-[#141721] px-6 gap-4">
          <button
            onClick={() => setActiveTab("publish")}
            className={`py-3 px-4 font-medium text-sm flex items-center gap-2 border-b-2 transition-colors ${
              activeTab === "publish"
                ? "border-indigo-500 text-indigo-400"
                : "border-transparent text-slate-400 hover:text-slate-200"
            }`}
          >
            <Globe className="w-4 h-4" />
            النشر المباشر والترخيص
          </button>
          <button
            onClick={() => setActiveTab("ad_generator")}
            className={`py-3 px-4 font-medium text-sm flex items-center gap-2 border-b-2 transition-colors ${
              activeTab === "ad_generator"
                ? "border-indigo-500 text-indigo-400"
                : "border-transparent text-slate-400 hover:text-slate-200"
            }`}
          >
            <Megaphone className="w-4 h-4" />
            منشئ إعلانات يوتيوب وعروض المنصة
          </button>
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-6 grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Left: Media Preview & Rights Badge */}
          <div className="flex flex-col gap-4">
            <div className="relative aspect-video bg-black/60 rounded-xl overflow-hidden border border-slate-800 flex items-center justify-center">
              {mediaType === "video" ? (
                <video
                  src={mediaUrl}
                  controls
                  className="w-full h-full object-contain"
                  autoPlay
                  loop
                  muted
                />
              ) : (
                <img
                  src={mediaUrl}
                  alt="Generated Preview"
                  className="w-full h-full object-contain"
                />
              )}
              <div className="absolute top-3 left-3 px-3 py-1 bg-emerald-500/20 border border-emerald-500/40 rounded-full text-emerald-300 text-xs font-medium flex items-center gap-1.5 backdrop-blur-md">
                <ShieldCheck className="w-3.5 h-3.5" />
                مرخص للاستخدام التجاري والنشر
              </div>
            </div>

            <div className="p-4 bg-[#181B26] border border-slate-800 rounded-xl text-xs text-slate-300 space-y-2">
              <div className="font-semibold text-slate-200 flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-indigo-400" />
                حقوق الملكية الفكرية والنشر:
              </div>
              <p className="leading-relaxed text-slate-400">
                جميع الصور والفيديوهات المستخرجة من منصة Aura Craft AI تمنحك الحق الكامل في نشرها،
                استخدامها تجارياً، وإنشاء حملات إعلانية ترويجية عليها في يوتيوب، تيك توك، وإنستغرام
                دون أي قيود أو حقوق ملكية لطرف ثالث.
              </p>
            </div>
          </div>

          {/* Right: Publish Options or Ad Generator */}
          {activeTab === "publish" ? (
            <div className="flex flex-col gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  عنوان المنشور / الفيديو
                </label>
                <input
                  type="text"
                  value={postTitle}
                  onChange={(e) => setPostTitle(e.target.value)}
                  className="w-full px-3 py-2 bg-[#1A1E2C] border border-slate-700 rounded-xl text-sm text-slate-100 focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  الوصف والهاشتاج (جاهز لليوتيوب ووسائل التواصل)
                </label>
                <textarea
                  rows={3}
                  value={postDesc}
                  onChange={(e) => setPostDesc(e.target.value)}
                  className="w-full px-3 py-2 bg-[#1A1E2C] border border-slate-700 rounded-xl text-sm text-slate-100 focus:outline-none focus:border-indigo-500 resize-none"
                />
              </div>

              <div className="space-y-2">
                <label className="block text-xs font-medium text-slate-300">
                  اختر المنصة للنشر المباشر أو فتح الحساب:
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={() => handlePublish("youtube")}
                    className="flex items-center gap-3 p-3 bg-red-600/15 border border-red-500/30 hover:bg-red-600/25 rounded-xl text-red-200 transition-all text-sm font-medium"
                  >
                    <Youtube className="w-5 h-5 text-red-400" />
                    يوتيوب / استوديو
                  </button>
                  <button
                    onClick={() => handlePublish("tiktok")}
                    className="flex items-center gap-3 p-3 bg-slate-800/80 border border-slate-700 hover:bg-slate-800 rounded-xl text-slate-200 transition-all text-sm font-medium"
                  >
                    <Video className="w-5 h-5 text-cyan-400" />
                    تيك توك
                  </button>
                  <button
                    onClick={() => handlePublish("instagram")}
                    className="flex items-center gap-3 p-3 bg-pink-600/15 border border-pink-500/30 hover:bg-pink-600/25 rounded-xl text-pink-200 transition-all text-sm font-medium"
                  >
                    <ImageIcon className="w-5 h-5 text-pink-400" />
                    إنستغرام / ريلز
                  </button>
                  <button
                    onClick={() => handlePublish("twitter")}
                    className="flex items-center gap-3 p-3 bg-blue-600/15 border border-blue-500/30 hover:bg-blue-600/25 rounded-xl text-blue-200 transition-all text-sm font-medium"
                  >
                    <Share2 className="w-5 h-5 text-blue-400" />
                    تويتر / X
                  </button>
                </div>
              </div>

              {publishing && (
                <div className="p-3 bg-indigo-500/15 border border-indigo-500/30 rounded-xl text-indigo-300 text-xs text-center animate-pulse">
                  جاري التوجيه إلى منصة {selectedPlatform} وفتح حساب النشر...
                </div>
              )}

              {publishedSuccess && (
                <div className="p-3 bg-emerald-500/15 border border-emerald-500/30 rounded-xl text-emerald-300 text-xs text-center flex items-center justify-center gap-2">
                  <Check className="w-4 h-4" />
                  تم فتح نافذة النشر بنجاح! الملف مرخص للاستخدام التجاري.
                </div>
              )}

              <div className="flex gap-2 pt-2">
                <a
                  href={mediaUrl}
                  download={`auracraft_creation_${Date.now()}.${mediaType === "video" ? "mp4" : "jpg"}`}
                  className="flex-1 py-2.5 px-4 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-sm font-medium flex items-center justify-center gap-2 transition-all shadow-lg shadow-indigo-600/20"
                >
                  <Download className="w-4 h-4" />
                  تحميل برابط دائم
                </a>
                <button
                  onClick={handleCopy}
                  className="py-2.5 px-4 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-xl text-sm font-medium flex items-center gap-2 transition-all border border-slate-700"
                >
                  {copied ? (
                    <Check className="w-4 h-4 text-emerald-400" />
                  ) : (
                    <Copy className="w-4 h-4" />
                  )}
                  {copied ? "تم النسخ" : "نسخ الرابط"}
                </button>
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-4 text-sm text-slate-300">
              <div className="p-4 bg-[#181B26] border border-slate-800 rounded-xl space-y-3">
                <h3 className="font-bold text-slate-100 flex items-center gap-2">
                  <Megaphone className="w-4 h-4 text-indigo-400" />
                  أداة إنشاء إعلانات يوتيوب الترويجية للمنصة
                </h3>
                <p className="text-xs text-slate-400 leading-relaxed">
                  يمكنك استخدام هذا القالب الترويجي لعرض إمكانيات تطبيق Aura Craft AI وعمل دعاية
                  احترافية لعملك على يوتيوب:
                </p>
                <div className="p-3 bg-black/40 rounded-lg border border-slate-800 text-xs font-mono text-indigo-300">
                  "اكتشف قوة الإبداع السيبراني مع Aura Craft AI. توليد فوري للصور، تحويل الوجه بدقة
                  مذهلة، وتحريك الفيديوهات بدقة سينمائية - مرخص بالكامل للاستخدام التجاري."
                </div>
                <button
                  onClick={() => handlePublish("youtube")}
                  className="w-full py-2.5 px-4 bg-red-600 hover:bg-red-500 text-white rounded-xl font-medium text-xs flex items-center justify-center gap-2 shadow-lg shadow-red-600/20 transition-all"
                >
                  <Youtube className="w-4 h-4" />
                  بدء حملة إعلانية على يوتيوب / تصدير فيديو الإعلان
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
