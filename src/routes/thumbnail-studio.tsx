import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { Download, ImagePlus, RotateCcw, Sparkles, Type } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/thumbnail-studio")({
  head: () => ({
    meta: [
      { title: "YouTube Thumbnail Studio — AuraCraft.ai" },
      {
        name: "description",
        content: "Create and download custom 1280×720 YouTube thumbnails in your browser.",
      },
    ],
  }),
  component: ThumbnailStudio,
});

type Placement = "right" | "center" | "left";

function ThumbnailStudio() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [imageUrl, setImageUrl] = useState("");
  const [title, setTitle] = useState("عنوان الفيديو هنا");
  const [subtitle, setSubtitle] = useState("اكتب وصفًا قصيرًا يجذب المشاهد");
  const [kicker, setKicker] = useState("AURACRAFT • CREATOR");
  const [placement, setPlacement] = useState<Placement>("right");
  const [fontSize, setFontSize] = useState(86);
  const [overlay, setOverlay] = useState(48);
  const [textColor, setTextColor] = useState("#ffffff");
  const [accentColor, setAccentColor] = useState("#fbbf24");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    canvas.width = 1280;
    canvas.height = 720;

    const paint = (photo?: HTMLImageElement) => {
      if (!active) return;
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = "#111827";
      ctx.fillRect(0, 0, w, h);
      if (photo) {
        const scale = Math.max(w / photo.width, h / photo.height);
        const sw = w / scale;
        const sh = h / scale;
        const sx = (photo.width - sw) / 2;
        const sy = (photo.height - sh) / 2;
        ctx.drawImage(photo, sx, sy, sw, sh, 0, 0, w, h);
      } else {
        const bg = ctx.createLinearGradient(0, 0, w, h);
        bg.addColorStop(0, "#172554");
        bg.addColorStop(0.55, "#312e81");
        bg.addColorStop(1, "#111827");
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, w, h);
        ctx.save();
        ctx.globalAlpha = 0.22;
        for (let i = 0; i < 9; i++) {
          ctx.beginPath();
          ctx.arc(920 + (i % 3) * 85, 210 + Math.floor(i / 3) * 85, 130, 0, Math.PI * 2);
          ctx.strokeStyle = "#a5b4fc";
          ctx.lineWidth = 2;
          ctx.stroke();
        }
        ctx.restore();
      }

      const gradient = ctx.createLinearGradient(
        placement === "right" ? w : 0,
        0,
        placement === "right" ? w * 0.28 : w * 0.72,
        0,
      );
      gradient.addColorStop(0, `rgba(2,6,23,${overlay / 100})`);
      gradient.addColorStop(1, "rgba(2,6,23,0)");
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = `rgba(2,6,23,${overlay / 260})`;
      ctx.fillRect(0, 0, w, h);

      const x = placement === "right" ? 1120 : placement === "left" ? 160 : 640;
      const align: CanvasTextAlign =
        placement === "right" ? "right" : placement === "left" ? "left" : "center";
      ctx.textAlign = align;
      ctx.direction = "rtl";
      ctx.shadowColor = "rgba(0,0,0,.72)";
      ctx.shadowBlur = 18;
      ctx.shadowOffsetY = 5;

      if (kicker.trim()) {
        ctx.font = "700 22px Arial, sans-serif";
        ctx.fillStyle = accentColor;
        ctx.fillText(kicker.trim().slice(0, 48), x, 220, 900);
      }

      const words = title.trim().split(/\s+/).filter(Boolean);
      const lines: string[] = [];
      let line = "";
      ctx.font = `900 ${fontSize}px Arial, sans-serif`;
      const maxWidth = placement === "center" ? 940 : 850;
      for (const word of words) {
        const candidate = line ? `${line} ${word}` : word;
        if (line && ctx.measureText(candidate).width > maxWidth) {
          lines.push(line);
          line = word;
        } else line = candidate;
      }
      if (line) lines.push(line);
      const visibleLines = lines.slice(0, 3);
      const lineHeight = fontSize * 1.18;
      const titleStart = 340 - ((visibleLines.length - 1) * lineHeight) / 2;
      visibleLines.forEach((text, index) => {
        ctx.lineWidth = Math.max(3, fontSize / 18);
        ctx.strokeStyle = "rgba(0,0,0,.58)";
        ctx.strokeText(text, x, titleStart + index * lineHeight, maxWidth);
        ctx.fillStyle = textColor;
        ctx.fillText(text, x, titleStart + index * lineHeight, maxWidth);
      });

      if (subtitle.trim()) {
        ctx.shadowBlur = 10;
        ctx.font = "600 30px Arial, sans-serif";
        ctx.fillStyle = "#f8fafc";
        ctx.fillText(
          subtitle.trim().slice(0, 85),
          x,
          titleStart + visibleLines.length * lineHeight + 28,
          maxWidth,
        );
      }

      ctx.shadowColor = "transparent";
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;
      ctx.fillStyle = accentColor;
      const badgeX = placement === "right" ? 1120 : placement === "left" ? 160 : 640;
      const badgeY = 590;
      const badgeW = 178;
      const badgeH = 8;
      ctx.fillRect(
        placement === "right"
          ? badgeX - badgeW
          : placement === "center"
            ? badgeX - badgeW / 2
            : badgeX,
        badgeY,
        badgeW,
        badgeH,
      );
      ctx.fillStyle = "rgba(255,255,255,.8)";
      ctx.font = "600 16px Arial, sans-serif";
      ctx.textAlign = placement === "right" ? "right" : placement === "left" ? "left" : "center";
      ctx.fillText("1280 × 720  •  YOUTUBE", x, 650);
    };

    if (!imageUrl) {
      paint();
      return () => {
        active = false;
      };
    }
    const photo = new Image();
    photo.onload = () => paint(photo);
    photo.onerror = () => {
      if (active) toast.error("تعذر قراءة الصورة. جرّب ملف PNG أو JPG آخر.");
    };
    photo.src = imageUrl;
    return () => {
      active = false;
    };
  }, [imageUrl, title, subtitle, kicker, placement, fontSize, overlay, textColor, accentColor]);

  const handleFile = (file?: File) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast.error("اختر ملف صورة صالحًا.");
      return;
    }
    if (file.size > 15 * 1024 * 1024) {
      toast.error("حجم الصورة يجب ألا يتجاوز 15 ميجابايت.");
      return;
    }
    const nextUrl = URL.createObjectURL(file);
    setImageUrl((old) => {
      if (old) URL.revokeObjectURL(old);
      return nextUrl;
    });
  };

  const download = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    setBusy(true);
    canvas.toBlob((blob) => {
      setBusy(false);
      if (!blob) {
        toast.error("تعذر تجهيز الصورة للتنزيل.");
        return;
      }
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = "auracraft-youtube-thumbnail.png";
      anchor.click();
      URL.revokeObjectURL(url);
      toast.success("تم تجهيز الصورة المصغّرة للتنزيل.");
    }, "image/png");
  };

  const reset = () => {
    setTitle("عنوان الفيديو هنا");
    setSubtitle("اكتب وصفًا قصيرًا يجذب المشاهد");
    setKicker("AURACRAFT • CREATOR");
    setPlacement("right");
    setFontSize(86);
    setOverlay(48);
    setTextColor("#ffffff");
    setAccentColor("#fbbf24");
  };

  return (
    <div dir="rtl" className="mx-auto max-w-[1500px] space-y-6 pb-12 text-slate-100">
      <section className="relative overflow-hidden rounded-3xl border border-indigo-400/20 bg-gradient-to-br from-[#171b35] via-[#101526] to-[#090d17] p-6 sm:p-8">
        <div className="pointer-events-none absolute -left-16 -top-20 h-64 w-64 rounded-full bg-fuchsia-500/10 blur-3xl" />
        <div className="relative flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-indigo-400/30 bg-indigo-400/10 px-3 py-1 text-xs text-indigo-200">
              <Sparkles className="h-3.5 w-3.5" /> AURACRAFT CREATOR TOOL
            </div>
            <h1 className="text-2xl font-black sm:text-3xl">استوديو الصور المصغّرة ليوتيوب</h1>
            <p className="mt-2 max-w-2xl text-sm leading-7 text-slate-300">
              صمّم Thumbnail احترافية بمقاس 1280×720، أضف صورتك وعنوانك، ثم نزّل النتيجة مباشرة.
              المعالجة تتم داخل المتصفح دون API أو اشتراك إضافي.
            </p>
          </div>
          <div className="rounded-2xl border border-white/10 bg-black/20 px-4 py-3 text-xs text-slate-300">
            <div className="font-bold text-white">1280 × 720 px</div>
            <div className="mt-1">16:9 • PNG • بدون نقاط</div>
          </div>
        </div>
      </section>

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1.4fr)_minmax(340px,.8fr)]">
        <section className="min-w-0 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-sm font-bold">
              <ImagePlus className="h-4 w-4 text-indigo-300" /> معاينة مباشرة
            </h2>
            <span className="text-xs text-slate-400">تتحدث المعاينة تلقائيًا مع كل تعديل</span>
          </div>
          <div className="overflow-hidden rounded-2xl border border-white/10 bg-black shadow-2xl">
            <canvas
              ref={canvasRef}
              width={1280}
              height={720}
              className="block h-auto w-full"
              aria-label="معاينة الصورة المصغرة"
            />
          </div>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="inline-flex items-center gap-2 rounded-xl border border-indigo-400/30 bg-indigo-500/15 px-4 py-3 text-sm font-bold text-indigo-100 hover:bg-indigo-500/25"
            >
              <ImagePlus className="h-4 w-4" /> {imageUrl ? "تغيير الصورة" : "رفع صورة للفيديو"}
            </button>
            <input
              ref={fileRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="hidden"
              onChange={(event) => handleFile(event.target.files?.[0])}
            />
            <button
              type="button"
              onClick={download}
              disabled={busy}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-fuchsia-600 px-5 py-3 text-sm font-extrabold text-white shadow-lg shadow-indigo-900/30 hover:brightness-110 disabled:opacity-60"
            >
              <Download className="h-4 w-4" /> {busy ? "جارٍ التجهيز..." : "تنزيل PNG"}
            </button>
            <button
              type="button"
              onClick={reset}
              className="inline-flex items-center gap-2 rounded-xl border border-white/10 px-4 py-3 text-sm text-slate-300 hover:bg-white/5"
            >
              <RotateCcw className="h-4 w-4" /> إعادة ضبط النص
            </button>
          </div>
        </section>

        <section className="space-y-5 rounded-2xl border border-white/10 bg-[#101522] p-5">
          <h2 className="flex items-center gap-2 text-base font-extrabold">
            <Type className="h-4 w-4 text-indigo-300" /> أدوات التصميم
          </h2>
          <label className="block space-y-2">
            <span className="text-xs font-bold text-slate-300">العنوان الرئيسي</span>
            <textarea
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              rows={3}
              maxLength={100}
              className="w-full resize-y rounded-xl border border-white/10 bg-[#090e19] p-3 text-sm text-white outline-none focus:border-indigo-400"
              placeholder="اكتب عنوان الفيديو..."
            />
            <span className="block text-left text-[10px] text-slate-500">{title.length}/100</span>
          </label>
          <label className="block space-y-2">
            <span className="text-xs font-bold text-slate-300">سطر توضيحي</span>
            <input
              value={subtitle}
              onChange={(e) => setSubtitle(e.target.value)}
              maxLength={85}
              className="w-full rounded-xl border border-white/10 bg-[#090e19] p-3 text-sm text-white outline-none focus:border-indigo-400"
            />
          </label>
          <label className="block space-y-2">
            <span className="text-xs font-bold text-slate-300">الشريط العلوي الصغير</span>
            <input
              value={kicker}
              onChange={(e) => setKicker(e.target.value)}
              maxLength={48}
              className="w-full rounded-xl border border-white/10 bg-[#090e19] p-3 text-sm text-white outline-none focus:border-indigo-400"
            />
          </label>
          <div className="space-y-2">
            <span className="text-xs font-bold text-slate-300">مكان النص</span>
            <div className="grid grid-cols-3 gap-2">
              {(["right", "center", "left"] as Placement[]).map((value) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setPlacement(value)}
                  className={`rounded-lg border px-2 py-2 text-xs font-bold ${placement === value ? "border-indigo-400 bg-indigo-500/20 text-white" : "border-white/10 text-slate-400 hover:bg-white/5"}`}
                >
                  {value === "right" ? "يمين" : value === "center" ? "وسط" : "يسار"}
                </button>
              ))}
            </div>
          </div>
          <label className="block space-y-2">
            <span className="flex justify-between text-xs text-slate-300">
              <span>حجم العنوان</span>
              <span>{fontSize}px</span>
            </span>
            <input
              type="range"
              min="48"
              max="116"
              step="2"
              value={fontSize}
              onChange={(e) => setFontSize(Number(e.target.value))}
              className="w-full accent-indigo-400"
            />
          </label>
          <label className="block space-y-2">
            <span className="flex justify-between text-xs text-slate-300">
              <span>تعتيم الخلفية</span>
              <span>{overlay}%</span>
            </span>
            <input
              type="range"
              min="0"
              max="85"
              value={overlay}
              onChange={(e) => setOverlay(Number(e.target.value))}
              className="w-full accent-indigo-400"
            />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="flex items-center justify-between rounded-xl border border-white/10 bg-[#090e19] p-3 text-xs text-slate-300">
              لون النص{" "}
              <input
                type="color"
                value={textColor}
                onChange={(e) => setTextColor(e.target.value)}
                className="h-8 w-10 cursor-pointer rounded border-0 bg-transparent"
              />
            </label>
            <label className="flex items-center justify-between rounded-xl border border-white/10 bg-[#090e19] p-3 text-xs text-slate-300">
              لون التمييز{" "}
              <input
                type="color"
                value={accentColor}
                onChange={(e) => setAccentColor(e.target.value)}
                className="h-8 w-10 cursor-pointer rounded border-0 bg-transparent"
              />
            </label>
          </div>
          <p className="rounded-xl border border-emerald-400/15 bg-emerald-400/5 p-3 text-[11px] leading-6 text-emerald-200">
            لا يتم رفع صورك إلى خادم خارجي. كل التعديلات والتنزيل تتم محليًا داخل متصفحك.
          </p>
        </section>
      </div>
    </div>
  );
}
