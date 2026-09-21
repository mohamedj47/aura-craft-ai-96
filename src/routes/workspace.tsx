import { createFileRoute, Link } from "@tanstack/react-router";
import { useRef, useState, type ChangeEvent } from "react";
import {
  ArrowLeft,
  Check,
  ChevronDown,
  Crop,
  Download,
  Eye,
  History,
  Image as ImageIcon,
  Minus,
  Plus,
  Redo2,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  Undo2,
  Upload,
  WandSparkles,
  ZoomIn,
  Compass,
} from "lucide-react";
import editorPortrait from "@/assets/editor-portrait.jpg";
import { autoSaveGeneratedImage } from "@/lib/gallery-store";

export const Route = createFileRoute("/workspace")({
  head: () => ({
    meta: [
      { title: "AuraCraft Studio — محرر الصور الذكي" },
      {
        name: "description",
        content:
          "حرّر الصور فورياً باستخدام أدوات الإضاءة والألوان والإصلاح الذكي في AuraCraft Studio.",
      },
      { property: "og:title", content: "AuraCraft Studio — محرر الصور الذكي" },
      {
        property: "og:description",
        content: "مساحة تحرير احترافية للصور مع مقارنة تفاعلية قبل وبعد.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ImageWorkspace,
});

type Adjustments = { brightness: number; contrast: number; saturation: number };
const DEFAULTS: Adjustments = { brightness: 0, contrast: 0, saturation: 0 };

const SELECTS = [
  {
    label: "معالجة التكوين",
    key: "composition",
    options: ["بدون تغيير", "تحسين تلقائي", "توازن الوجه", "قاعدة الأثلاث"],
  },
  { label: "لون العينين", key: "eyes", options: ["طبيعي", "بني عسلي", "أخضر", "أزرق رمادي"] },
  { label: "لون الشعر", key: "hair", options: ["طبيعي", "أسود داكن", "بني شوكولاتة", "كستنائي"] },
] as const;

function ImageWorkspace() {
  const fileRef = useRef<HTMLInputElement>(null);
  const [image, setImage] = useState(editorPortrait);
  const [adjustments, setAdjustments] = useState(DEFAULTS);
  const [zoom, setZoom] = useState(100);
  const [compare, setCompare] = useState(54);
  const [cropMode, setCropMode] = useState(false);
  const [saved, setSaved] = useState(false);
  const [smartFix, setSmartFix] = useState(false);
  const [historyCount, setHistoryCount] = useState(1);

  const filter = `brightness(${100 + adjustments.brightness}%) contrast(${100 + adjustments.contrast}%) saturate(${100 + adjustments.saturation}%)`;

  const updateAdjustment = (key: keyof Adjustments, value: number) => {
    setAdjustments((current) => ({ ...current, [key]: value }));
    setHistoryCount((count) => Math.min(count + 1, 99));
    setSaved(false);
  };

  const reset = () => {
    setAdjustments(DEFAULTS);
    setZoom(100);
    setCompare(54);
    setCropMode(false);
    setHistoryCount(1);
    setSmartFix(false);
  };

  const onFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file?.type.startsWith("image/")) return;
    setImage(URL.createObjectURL(file));
    reset();
  };

  return (
    <div className="dark min-h-screen bg-background text-foreground" dir="ltr">
      <header className="grid h-16 grid-cols-[minmax(0,1fr)_auto] items-center gap-3 border-b border-border bg-card px-4 sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <Link
            to="/"
            aria-label="العودة"
            className="grid h-9 w-9 shrink-0 place-items-center rounded-md border border-border text-muted-foreground transition hover:bg-accent hover:text-foreground"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div className="grid h-9 w-9 shrink-0 place-items-center rounded-md bg-primary text-primary-foreground">
            <WandSparkles className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <h1 className="truncate text-sm font-semibold">AuraCraft Studio</h1>
            <p className="truncate text-[10px] text-muted-foreground">IMAGE EDITOR · PORTRAIT_01</p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            title="تراجع"
            className="hidden h-9 w-9 place-items-center rounded-md text-muted-foreground hover:bg-accent sm:grid"
          >
            <Undo2 className="h-4 w-4" />
          </button>
          <button
            type="button"
            title="إعادة"
            className="hidden h-9 w-9 place-items-center rounded-md text-muted-foreground hover:bg-accent sm:grid"
          >
            <Redo2 className="h-4 w-4" />
          </button>
          <Link
            to="/gallery"
            className="flex h-9 items-center gap-1.5 rounded-md border border-indigo-500/40 bg-indigo-950/40 px-3 text-xs font-semibold text-indigo-300 transition hover:bg-indigo-900/50 hover:text-white"
          >
            <span>🖼️ معرض الصور</span>
          </Link>
          <Link
            to="/anatomy"
            className="flex h-9 items-center gap-1.5 rounded-md border border-amber-500/40 bg-amber-950/40 px-3 text-xs font-semibold text-amber-300 transition hover:bg-amber-900/50 hover:text-white"
          >
            <Compass className="h-4 w-4 text-amber-400" />
            <span className="hidden sm:inline">AnatomaArt</span>
          </Link>
          <button
            type="button"
            onClick={() => {
              setSaved(true);
              setTimeout(() => setSaved(false), 4000);

              // Render edited image onto an offscreen canvas with adjustments filter applied
              try {
                const img = new Image();
                img.crossOrigin = "anonymous";
                img.onload = () => {
                  const offscreenCanvas = document.createElement("canvas");
                  offscreenCanvas.width = img.naturalWidth || 1200;
                  offscreenCanvas.height = img.naturalHeight || 1500;
                  const ctx = offscreenCanvas.getContext("2d");
                  if (ctx) {
                    ctx.filter = `brightness(${100 + adjustments.brightness}%) contrast(${100 + adjustments.contrast}%) saturate(${100 + adjustments.saturation}%)`;
                    ctx.drawImage(img, 0, 0, offscreenCanvas.width, offscreenCanvas.height);
                    offscreenCanvas.toBlob((blob) => {
                      if (!blob) {
                        autoSaveGeneratedImage({
                          image_url: image,
                          prompt: `صورة معدلة بالمحرر (سطوع: ${adjustments.brightness}%, تباين: ${adjustments.contrast}%, تشبع: ${adjustments.saturation}%)`,
                          source: "workspace",
                        }).catch((e) => console.warn("Auto-save workspace error:", e));
                        return;
                      }
                      const blobUrl = URL.createObjectURL(blob);
                      const a = document.createElement("a");
                      a.href = blobUrl;
                      a.download = "auracraft-edited-image.png";
                      a.click();
                      URL.revokeObjectURL(blobUrl);

                      autoSaveGeneratedImage({
                        id: `img_workspace_${Date.now()}`,
                        image_url: blobUrl,
                        blob,
                        prompt: `صورة معدلة بالمحرر الذكي (سطوع: ${adjustments.brightness}%, تباين: ${adjustments.contrast}%, تشبع: ${adjustments.saturation}%)`,
                        source: "workspace",
                        width: offscreenCanvas.width,
                        height: offscreenCanvas.height,
                      }).catch((e) => console.warn("Auto-save workspace error:", e));
                    }, "image/png");
                  }
                };
                img.onerror = () => {
                  autoSaveGeneratedImage({
                    image_url: image,
                    prompt: `صورة معدلة بالمحرر (سطوع: ${adjustments.brightness}%, تباين: ${adjustments.contrast}%, تشبع: ${adjustments.saturation}%)`,
                    source: "workspace",
                  }).catch((e) => console.warn("Auto-save workspace error:", e));
                };
                img.src = image;
              } catch (err) {
                console.warn("Workspace canvas export error:", err);
                autoSaveGeneratedImage({
                  image_url: image,
                  prompt: `صورة معدلة بالمحرر (سطوع: ${adjustments.brightness}%, تباين: ${adjustments.contrast}%, تشبع: ${adjustments.saturation}%)`,
                  source: "workspace",
                }).catch((e) => console.warn("Auto-save workspace error:", e));
              }
            }}
            className="flex h-9 items-center gap-2 rounded-md bg-primary px-3 text-xs font-semibold text-primary-foreground transition hover:opacity-90"
          >
            {saved ? <Check className="h-4 w-4" /> : <Download className="h-4 w-4" />}
            <span className="hidden sm:inline">
              {saved ? "تم الحفظ في المعرض ✓" : "تصدير وحفظ الصورة"}
            </span>
          </button>
        </div>
      </header>

      <main className="grid min-h-[calc(100vh-4rem)] xl:grid-cols-[minmax(0,1fr)_340px]">
        <section className="flex min-w-0 flex-col bg-editor-canvas p-4 sm:p-6 lg:p-8">
          <div className="mb-4 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
            <div className="min-w-0">
              <p className="truncate text-sm font-medium">Portrait_Editorial.jpg</p>
              <p className="mt-0.5 text-[10px] text-muted-foreground">1200 × 1500 · RGB</p>
            </div>
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="flex shrink-0 items-center gap-2 rounded-md border border-border bg-card px-3 py-2 text-xs font-medium hover:bg-accent"
            >
              <Upload className="h-3.5 w-3.5" />
              استبدال
            </button>
            <input
              ref={fileRef}
              className="hidden"
              type="file"
              accept="image/*"
              onChange={onFileChange}
            />
          </div>

          <div className="relative flex min-h-[470px] flex-1 items-center justify-center overflow-hidden rounded-md border border-border bg-editor-stage p-5 sm:p-8">
            <div className="pointer-events-none absolute inset-0 opacity-35 [background-image:linear-gradient(var(--editor-grid)_1px,transparent_1px),linear-gradient(90deg,var(--editor-grid)_1px,transparent_1px)] [background-size:24px_24px]" />
            <div
              className="relative max-h-[68vh] max-w-full overflow-hidden shadow-2xl transition-transform duration-200"
              style={{
                transform: `scale(${zoom / 100})`,
                aspectRatio: "4 / 5",
                height: "min(62vh, 650px)",
              }}
            >
              <img
                src={image}
                alt="الصورة الأصلية قبل التعديل"
                width={1200}
                height={1500}
                className="h-full w-full object-cover"
              />
              <div
                className="absolute inset-y-0 left-0 overflow-hidden"
                style={{ width: `${compare}%` }}
              >
                <img
                  src={image}
                  alt="معاينة الصورة بعد التعديل"
                  width={1200}
                  height={1500}
                  className="h-full max-w-none object-cover"
                  style={{ width: "100%", minWidth: "100%", filter }}
                />
              </div>
              <div
                className="absolute inset-y-0 w-px bg-foreground shadow-[0_0_0_1px_var(--background)]"
                style={{ left: `${compare}%` }}
              >
                <span className="absolute left-1/2 top-1/2 grid h-8 w-8 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border border-foreground/40 bg-background text-foreground shadow-lg">
                  <SlidersHorizontal className="h-3.5 w-3.5 rotate-90" />
                </span>
              </div>
              <span className="absolute left-3 top-3 rounded bg-background/80 px-2 py-1 text-[10px] font-semibold backdrop-blur">
                بعد
              </span>
              <span className="absolute right-3 top-3 rounded bg-background/80 px-2 py-1 text-[10px] font-semibold backdrop-blur">
                قبل
              </span>
              {cropMode && (
                <div className="absolute inset-[12%] border border-dashed border-primary before:absolute before:inset-x-1/3 before:top-0 before:h-full before:border-x before:border-primary/40 after:absolute after:inset-y-1/3 after:left-0 after:w-full after:border-y after:border-primary/40" />
              )}
              <input
                aria-label="مقارنة قبل وبعد"
                type="range"
                min="5"
                max="95"
                value={compare}
                onChange={(event) => setCompare(Number(event.target.value))}
                className="absolute inset-0 h-full w-full cursor-col-resize opacity-0"
              />
            </div>
          </div>

          <div className="mt-4 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-md border border-border bg-card p-2">
            <div className="flex min-w-0 items-center gap-1">
              <ToolButton
                title="تصغير"
                onClick={() => setZoom((value) => Math.max(60, value - 10))}
              >
                <Minus />
              </ToolButton>
              <span className="w-12 text-center font-mono text-[10px] text-muted-foreground">
                {zoom}%
              </span>
              <ToolButton
                title="تكبير"
                onClick={() => setZoom((value) => Math.min(150, value + 10))}
              >
                <Plus />
              </ToolButton>
              <span className="mx-1 h-5 w-px bg-border" />
              <ToolButton
                title="قص الصورة"
                active={cropMode}
                onClick={() => setCropMode((value) => !value)}
              >
                <Crop />
              </ToolButton>
              <ToolButton title="إعادة ضبط" onClick={reset}>
                <RotateCcw />
              </ToolButton>
            </div>
            <div className="flex shrink-0 items-center gap-2 border-l border-border pl-3 text-[10px] text-muted-foreground">
              <History className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">سجل التعديلات</span>
              <span className="rounded bg-muted px-1.5 py-0.5 font-mono text-foreground">
                {historyCount}
              </span>
            </div>
          </div>
        </section>

        <aside className="border-t border-border bg-card xl:border-l xl:border-t-0" dir="rtl">
          <div className="border-b border-border px-5 py-5">
            <div className="flex items-center gap-2">
              <ImageIcon className="h-4 w-4 text-primary" />
              <h2 className="text-base font-semibold">تعديل الصورة</h2>
            </div>
            <p className="mt-1.5 text-xs text-muted-foreground">
              اضبط التفاصيل وشاهد النتيجة فورياً
            </p>
          </div>
          <div className="space-y-7 p-5">
            <SettingsSection icon={<SlidersHorizontal />} title="الألوان والإضاءة">
              <Slider
                label="الإضاءة"
                value={adjustments.brightness}
                onChange={(value) => updateAdjustment("brightness", value)}
              />
              <Slider
                label="التباين"
                value={adjustments.contrast}
                onChange={(value) => updateAdjustment("contrast", value)}
              />
              <Slider
                label="تشبع الألوان"
                value={adjustments.saturation}
                onChange={(value) => updateAdjustment("saturation", value)}
              />
            </SettingsSection>

            <SettingsSection icon={<Sparkles />} title="الإصلاح الذكي">
              <button
                type="button"
                onClick={() => {
                  setSmartFix((value) => !value);
                  if (!smartFix) setAdjustments({ brightness: 6, contrast: 8, saturation: 5 });
                }}
                className={`mb-4 flex w-full items-center justify-between rounded-md border p-3 text-right transition ${smartFix ? "border-primary bg-primary/10" : "border-border bg-background hover:border-primary/50"}`}
              >
                <span>
                  <span className="block text-xs font-semibold">تحسين تلقائي ذكي</span>
                  <span className="mt-1 block text-[10px] text-muted-foreground">
                    موازنة الإضاءة والتفاصيل
                  </span>
                </span>
                <span
                  className={`grid h-8 w-8 place-items-center rounded-md ${smartFix ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"}`}
                >
                  <WandSparkles className="h-4 w-4" />
                </span>
              </button>
              {SELECTS.map((select) => (
                <EditorSelect key={select.key} label={select.label} options={select.options} />
              ))}
            </SettingsSection>
          </div>
          <div className="mx-5 border-t border-border py-4 text-center text-[10px] text-muted-foreground">
            <span className="inline-flex items-center gap-1.5">
              <Eye className="h-3 w-3 text-primary" />
              معاينة مباشرة مفعّلة
            </span>
          </div>
        </aside>
      </main>
    </div>
  );
}

function ToolButton({
  title,
  active,
  onClick,
  children,
}: {
  title: string;
  active?: boolean;
  onClick: () => void;
  children: React.ReactElement<{ className?: string }>;
}) {
  return (
    <button
      type="button"
      title={title}
      aria-label={title}
      onClick={onClick}
      className={`grid h-8 w-8 shrink-0 place-items-center rounded-md transition ${active ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-accent hover:text-foreground"}`}
    >
      {children && <span className="[&>svg]:h-3.5 [&>svg]:w-3.5">{children}</span>}
    </button>
  );
}

function SettingsSection({
  icon,
  title,
  children,
}: {
  icon: React.ReactNode;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section>
      <div className="mb-4 flex items-center gap-2 text-sm font-semibold">
        <span className="text-primary [&>svg]:h-4 [&>svg]:w-4">{icon}</span>
        <h3>{title}</h3>
      </div>
      <div>{children}</div>
    </section>
  );
}

function Slider({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number;
  onChange: (value: number) => void;
}) {
  return (
    <label className="mb-4 block last:mb-0">
      <span className="mb-2 flex items-center justify-between text-xs">
        <span>{label}</span>
        <span
          className="min-w-10 rounded bg-muted px-2 py-1 text-center font-mono text-[10px] text-primary"
          dir="ltr"
        >
          {value > 0 ? `+${value}` : value}
        </span>
      </span>
      <input
        type="range"
        min="-50"
        max="50"
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
        className="editor-range w-full"
      />
    </label>
  );
}

function EditorSelect({ label, options }: { label: string; options: readonly string[] }) {
  return (
    <label className="mb-3 block last:mb-0">
      <span className="mb-1.5 block text-[11px] text-muted-foreground">{label}</span>
      <span className="relative block">
        <select
          className="w-full appearance-none rounded-md border border-border bg-background px-3 py-2.5 pl-9 text-xs outline-none transition focus:border-primary"
          defaultValue={options[0]}
        >
          {options.map((option) => (
            <option key={option}>{option}</option>
          ))}
        </select>
        <ChevronDown className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
      </span>
    </label>
  );
}
