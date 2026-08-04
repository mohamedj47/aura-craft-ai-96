import { useEffect, useRef, useState } from "react";
import { Download, Loader2, RotateCcw, Sparkles, X } from "lucide-react";

type EditorImage = {
  id: number;
  url: string;
  prompt: string;
};

type ImageEditorProps = {
  image: EditorImage;
  onClose: () => void;
  onSmartRetouch: (instruction: string) => Promise<void>;
};

type Adjustments = {
  brightness: number;
  contrast: number;
  saturation: number;
  warmth: number;
  hue: number;
};

const DEFAULT_ADJUSTMENTS: Adjustments = {
  brightness: 100,
  contrast: 100,
  saturation: 100,
  warmth: 0,
  hue: 0,
};

const FILTERS: Array<{ key: keyof Adjustments; label: string; min: number; max: number }> = [
  { key: "brightness", label: "الإضاءة", min: 50, max: 150 },
  { key: "contrast", label: "التباين", min: 50, max: 150 },
  { key: "saturation", label: "تشبع الألوان", min: 0, max: 200 },
  { key: "warmth", label: "دفء اللون", min: -50, max: 50 },
  { key: "hue", label: "درجة اللون", min: -180, max: 180 },
];

export default function ImageEditor({ image, onClose, onSmartRetouch }: ImageEditorProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sourceRef = useRef<HTMLImageElement | null>(null);
  const [adjustments, setAdjustments] = useState(DEFAULT_ADJUSTMENTS);
  const [eyeColor, setEyeColor] = useState("بدون تغيير");
  const [hairColor, setHairColor] = useState("بدون تغيير");
  const [repair, setRepair] = useState("إصلاح طبيعي خفيف");
  const [notes, setNotes] = useState("");
  const [retouching, setRetouching] = useState(false);
  const [canvasReady, setCanvasReady] = useState(false);

  const renderCanvas = (next = adjustments) => {
    const canvas = canvasRef.current;
    const source = sourceRef.current;
    if (!canvas || !source) return;
    const context = canvas.getContext("2d");
    if (!context) return;
    const warmthSepia = Math.max(0, next.warmth) * 0.35;
    context.clearRect(0, 0, canvas.width, canvas.height);
    context.filter = `brightness(${next.brightness}%) contrast(${next.contrast}%) saturate(${next.saturation}%) hue-rotate(${next.hue}deg) sepia(${warmthSepia}%)`;
    context.drawImage(source, 0, 0, canvas.width, canvas.height);
    if (next.warmth < 0) {
      context.filter = "none";
      context.globalCompositeOperation = "screen";
      context.globalAlpha = Math.abs(next.warmth) / 500;
      context.fillStyle = "rgb(70, 150, 255)";
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.globalAlpha = 1;
      context.globalCompositeOperation = "source-over";
    }
    context.filter = "none";
  };

  useEffect(() => {
    let objectUrl: string | null = null;
    const load = async () => {
      try {
        const response = await fetch(image.url);
        if (!response.ok) throw new Error("Unable to load image");
        objectUrl = URL.createObjectURL(await response.blob());
        const source = new Image();
        source.onload = () => {
          const canvas = canvasRef.current;
          if (!canvas) return;
          canvas.width = source.naturalWidth;
          canvas.height = source.naturalHeight;
          sourceRef.current = source;
          setCanvasReady(true);
          renderCanvas(DEFAULT_ADJUSTMENTS);
        };
        source.src = objectUrl;
      } catch {
        const source = new Image();
        source.crossOrigin = "anonymous";
        source.onload = () => {
          const canvas = canvasRef.current;
          if (!canvas) return;
          canvas.width = source.naturalWidth;
          canvas.height = source.naturalHeight;
          sourceRef.current = source;
          setCanvasReady(true);
          renderCanvas(DEFAULT_ADJUSTMENTS);
        };
        source.src = image.url;
      }
    };
    void load();
    return () => {
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [image.url]);

  const updateAdjustment = (key: keyof Adjustments, value: number) => {
    const next = { ...adjustments, [key]: value };
    setAdjustments(next);
    renderCanvas(next);
  };

  const reset = () => {
    setAdjustments(DEFAULT_ADJUSTMENTS);
    renderCanvas(DEFAULT_ADJUSTMENTS);
  };

  const download = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.toBlob((blob) => {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `auracraft-edited-${image.id}.png`;
      anchor.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    }, "image/png");
  };

  const smartRetouch = async () => {
    setRetouching(true);
    const instruction = [
      repair,
      eyeColor !== "بدون تغيير" ? `اجعل لون العينين ${eyeColor}` : "حافظ على لون العينين",
      hairColor !== "بدون تغيير" ? `اجعل لون الشعر ${hairColor}` : "حافظ على لون الشعر",
      notes.trim(),
    ].filter(Boolean).join("، ");
    try {
      await onSmartRetouch(instruction);
      onClose();
    } finally {
      setRetouching(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/90 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label="محرر الصورة">
      <div className="grid max-h-[92vh] w-full max-w-6xl overflow-hidden rounded-2xl border border-slate-700 bg-slate-900 shadow-2xl lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="relative flex min-h-[420px] items-center justify-center overflow-hidden bg-slate-950 p-5">
          {!canvasReady && <Loader2 className="h-7 w-7 animate-spin text-indigo-400" />}
          <canvas ref={canvasRef} className="max-h-[78vh] max-w-full object-contain" />
          <button type="button" onClick={onClose} aria-label="إغلاق المحرر" title="إغلاق" className="absolute left-4 top-4 rounded-lg border border-slate-700 bg-slate-900/90 p-2 text-slate-300 transition hover:text-white lg:hidden">
            <X className="h-4 w-4" />
          </button>
        </div>

        <aside className="overflow-y-auto border-t border-slate-800 p-5 text-right lg:max-h-[92vh] lg:border-l lg:border-t-0" dir="rtl">
          <div className="mb-5 flex items-center justify-between">
            <div><p className="font-mono text-[10px] text-indigo-400">AURACRAFT EDITOR</p><h2 className="text-lg font-bold text-white">تعديل الصورة</h2></div>
            <button type="button" onClick={onClose} aria-label="إغلاق المحرر" title="إغلاق" className="hidden rounded-lg p-2 text-slate-400 transition hover:bg-slate-800 hover:text-white lg:block">
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="space-y-4">
            <section className="space-y-3 border-b border-slate-800 pb-5">
              <div className="flex items-center justify-between"><h3 className="text-sm font-bold text-white">الألوان والإضاءة</h3><button type="button" onClick={reset} title="إعادة ضبط" aria-label="إعادة ضبط الألوان" className="rounded p-1.5 text-slate-500 hover:bg-slate-800 hover:text-indigo-400"><RotateCcw className="h-3.5 w-3.5" /></button></div>
              {FILTERS.map((filter) => (
                <label key={filter.key} className="block text-xs text-slate-400">
                  <span className="mb-1.5 flex justify-between"><span>{filter.label}</span><b className="font-mono text-indigo-300">{adjustments[filter.key]}</b></span>
                  <input type="range" min={filter.min} max={filter.max} value={adjustments[filter.key]} onChange={(event) => updateAdjustment(filter.key, Number(event.target.value))} className="w-full accent-indigo-500" />
                </label>
              ))}
              <button type="button" onClick={download} disabled={!canvasReady} className="flex w-full items-center justify-center gap-2 rounded-lg border border-indigo-500/50 bg-indigo-500/10 px-3 py-2.5 text-xs font-bold text-indigo-300 transition hover:bg-indigo-500/20 disabled:opacity-40">
                <Download className="h-4 w-4" /> تنزيل التعديل الحالي
              </button>
            </section>

            <section className="space-y-3">
              <div><h3 className="flex items-center gap-2 text-sm font-bold text-white"><Sparkles className="h-4 w-4 text-indigo-400" /> الإصلاح الذكي</h3><p className="mt-1 text-[11px] leading-5 text-slate-500">ينشئ نسخة جديدة مصححة ويضيفها للمعرض.</p></div>
              <label className="block text-xs text-slate-400">معالجة التكوين<select value={repair} onChange={(event) => setRepair(event.target.value)} className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"><option>إصلاح طبيعي خفيف</option><option>إصلاح تشوهات الوجه واليدين</option><option>إعادة بناء التكوين باحتراف</option><option>تحسين واقعية البشرة والتفاصيل</option></select></label>
              <div className="grid grid-cols-2 gap-2">
                <label className="text-xs text-slate-400">لون العينين<select value={eyeColor} onChange={(event) => setEyeColor(event.target.value)} className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-950 px-2 py-2 text-xs text-white"><option>بدون تغيير</option><option>بني</option><option>عسلي</option><option>أخضر</option><option>أزرق</option><option>رمادي</option></select></label>
                <label className="text-xs text-slate-400">لون الشعر<select value={hairColor} onChange={(event) => setHairColor(event.target.value)} className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-950 px-2 py-2 text-xs text-white"><option>بدون تغيير</option><option>أسود</option><option>بني داكن</option><option>كستنائي</option><option>أشقر</option><option>أحمر</option><option>رمادي</option></select></label>
              </div>
              <label className="block text-xs text-slate-400">تعليمات إضافية<textarea rows={3} value={notes} onChange={(event) => setNotes(event.target.value)} placeholder="مثال: أصلح أصابع اليد وحافظ على نفس الإضاءة..." className="mt-1.5 w-full resize-none rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white placeholder:text-slate-600 focus:border-indigo-500 focus:outline-none" /></label>
              <button type="button" onClick={smartRetouch} disabled={retouching} className="flex w-full items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-3 text-xs font-bold text-white transition hover:bg-indigo-500 disabled:opacity-60">
                {retouching ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}{retouching ? "جاري الإصلاح..." : "إنشاء نسخة مصححة"}
              </button>
            </section>
          </div>
        </aside>
      </div>
    </div>
  );
}