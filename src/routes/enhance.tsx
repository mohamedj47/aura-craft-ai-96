import { createFileRoute, Link } from "@tanstack/react-router";
import { useCallback, useEffect, useRef, useState, type ChangeEvent, type DragEvent } from "react";
import {
  Activity,
  ArrowLeft,
  Download,
  Loader2,
  ScanLine,
  Terminal,
  Upload,
  Zap,
  Compass,
} from "lucide-react";
import artifactHands from "@/assets/artifact-hands.jpg";
import artifactTexture from "@/assets/artifact-texture.jpg";
import artifactNoise from "@/assets/artifact-noise.jpg";
import { autoSaveGeneratedImage } from "@/lib/gallery-store";

export const Route = createFileRoute("/enhance")({
  head: () => ({
    meta: [
      { title: "4K Enhancement Lab — AuraCraft.ai" },
      {
        name: "description",
        content: "Interactive client-side 4K super-resolution and artifact healing simulator.",
      },
      { property: "og:title", content: "4K Enhancement Lab — AuraCraft.ai" },
      {
        property: "og:description",
        content: "Correct artifacts, restore texture, and export an enhanced 4K image.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: EnhanceLab,
});

const SAMPLES = [
  { src: artifactHands, label: "Hand artifacts" },
  { src: artifactTexture, label: "Soft texture" },
  { src: artifactNoise, label: "Noise & banding" },
];

const wait = (ms: number) => new Promise((resolve) => window.setTimeout(resolve, ms));

function EnhanceLab() {
  const [source, setSource] = useState<string>(artifactHands);
  const [denoise, setDenoise] = useState(48);
  const [artifact, setArtifact] = useState(62);
  const [sharpen, setSharpen] = useState(42);
  const [compare, setCompare] = useState(50);
  const [progress, setProgress] = useState(0);
  const [processing, setProcessing] = useState(false);
  const [complete, setComplete] = useState(false);
  const [logs, setLogs] = useState<string[]>(["[READY] Neural restoration pipeline standing by."]);
  const fileRef = useRef<HTMLInputElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const logRef = useRef<HTMLDivElement>(null);

  const ssim = complete ? Math.min(0.998, 0.9 + denoise * 0.00035 + artifact * 0.00055) : 0.742;
  const psnr = complete ? Math.min(48, 28 + denoise * 0.08 + sharpen * 0.1) : 21.8;
  const loss = complete ? Math.max(0.003, (100 - progress) / 100 + (100 - artifact) / 1000) : 0.284;

  useEffect(() => {
    if (logRef.current) logRef.current.scrollTop = logRef.current.scrollHeight;
  }, [logs]);

  const chooseSource = useCallback(
    (next: string) => {
      if (source.startsWith("blob:")) URL.revokeObjectURL(source);
      setSource(next);
      setComplete(false);
      setProgress(0);
      setLogs(["[READY] Source tensor loaded. Awaiting correction command."]);
    },
    [source],
  );

  const acceptFile = (file?: File) => {
    if (!file?.type.startsWith("image/")) return;
    chooseSource(URL.createObjectURL(file));
  };

  const onFileChange = (event: ChangeEvent<HTMLInputElement>) =>
    acceptFile(event.target.files?.[0]);
  const onDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    acceptFile(event.dataTransfer.files[0]);
  };

  const applyCorrection = async () => {
    if (processing) return;
    setProcessing(true);
    setComplete(false);
    setProgress(4);
    setLogs([]);
    const steps = [
      "[LOG] Initializing Sub-Pixel Convolutional Layer...",
      "[TENSOR] Projecting RGB matrix to 3840 × 2160 latent field...",
      `[FILTER] Applying denoise kernel at λ=${(denoise / 100).toFixed(2)}...`,
      `[HEAL] Correcting localized generation artifacts at ${artifact}%...`,
      `[EDGE] Reconstructing high-frequency textures at ${sharpen}%...`,
      "[METRIC] Solving SSIM luminance and contrast maps...",
      "[METRIC] Calculating PSNR convergence envelope...",
      "[DONE] Simulated 4K correction converged. L_artifact → 0.",
    ];
    for (let index = 0; index < steps.length; index += 1) {
      await wait(320);
      setLogs((current) => [...current, steps[index] ?? ""]);
      setProgress(Math.round(((index + 1) / steps.length) * 100));
    }
    setComplete(true);
    setProcessing(false);

    // Automatically save the enhanced 4K result to Gallery
    try {
      const image = new Image();
      image.crossOrigin = "anonymous";
      image.onload = () => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const landscape = image.width >= image.height;
        canvas.width = landscape ? 3840 : 2160;
        canvas.height = landscape ? 2160 : 3840;
        const ctx = canvas.getContext("2d");
        if (!ctx) return;
        ctx.filter = `contrast(${1 + artifact / 500}) saturate(${1 + artifact / 1000}) blur(${denoise > 70 ? 0.15 : 0}px)`;
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = "high";
        ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
        ctx.filter = "none";
        canvas.toBlob((blob) => {
          if (!blob) return;
          const objectUrl = URL.createObjectURL(blob);
          autoSaveGeneratedImage({
            id: `img_enhance_${Date.now()}`,
            image_url: objectUrl,
            blob,
            prompt: "صورة محسنة بدقة 4K فائقة الوضوح (Neural 4K Super-Resolution Artifact Healed)",
            source: "enhance-4k",
            width: canvas.width,
            height: canvas.height,
          }).catch((err) => console.warn("Auto-save enhance error:", err));
        }, "image/png");
      };
      image.src = source;
    } catch (e) {
      console.warn("Auto-save enhance execution warning:", e);
    }
  };

  const exportImage = () => {
    const image = new Image();
    image.crossOrigin = "anonymous";
    image.onload = () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const landscape = image.width >= image.height;
      canvas.width = landscape ? 3840 : 2160;
      canvas.height = landscape ? 2160 : 3840;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      ctx.filter = `contrast(${1 + artifact / 500}) saturate(${1 + artifact / 1000}) blur(${denoise > 70 ? 0.15 : 0}px)`;
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
      ctx.filter = "none";
      canvas.toBlob((blob) => {
        if (!blob) return;
        const url = URL.createObjectURL(blob);
        const anchor = document.createElement("a");
        anchor.href = url;
        anchor.download = "auracraft-enhanced-4k.png";
        anchor.click();
        URL.revokeObjectURL(url);

        // Auto-save enhanced image to gallery
        autoSaveGeneratedImage({
          image_url: url,
          blob,
          prompt: "صورة محسنة بدقة 4K فائقة الوضوح (Neural 4K Super-Resolution Artifact Healed)",
          source: "enhance-4k",
          width: canvas.width,
          height: canvas.height,
        }).catch((err) => console.warn("Auto-save enhance error:", err));
      }, "image/png");
    };
    image.src = source;
  };

  const enhancedFilter = `contrast(${1 + artifact / 400}) saturate(${1 + artifact / 800}) brightness(${1 + denoise / 1000})`;

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 font-sans">
      <header className="sticky top-0 z-50 flex items-center justify-between border-b border-slate-800 bg-slate-900/90 px-6 py-4 backdrop-blur">
        <div className="flex items-center gap-3">
          <Link
            to="/"
            aria-label="Back to studio"
            className="rounded-lg p-2 text-slate-400 transition hover:bg-slate-800 hover:text-cyan-400"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-emerald-500/40 bg-emerald-500/10 text-emerald-400">
            <ScanLine className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-slate-100">4K Enhancement Lab</h1>
            <p className="font-mono text-xs text-cyan-400">NEURAL VISION PIPELINE // ONLINE</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Link
            to="/gallery"
            className="flex items-center gap-1.5 rounded-xl border border-indigo-500/40 bg-indigo-950/40 px-3.5 py-2 text-xs font-bold text-indigo-300 transition hover:bg-indigo-900/50 hover:text-white"
          >
            <span>🖼️ معرض الصور</span>
          </Link>
          <Link
            to="/anatomy"
            className="flex items-center gap-1.5 rounded-xl border border-amber-500/40 bg-amber-950/40 px-3.5 py-2 text-xs font-bold text-amber-300 transition hover:bg-amber-900/50 hover:text-white"
          >
            <Compass className="h-3.5 w-3.5 text-amber-400" />
            <span className="hidden sm:inline">AnatomaArt</span>
          </Link>
          <span className="hidden items-center gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 font-mono text-xs text-emerald-400 sm:flex">
            <Activity className="h-3.5 w-3.5" />
            LOCAL SIMULATION
          </span>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-8 px-4 py-8 sm:px-6">
        <section className="border-b border-slate-800 pb-6">
          <p className="font-mono text-xs text-emerald-400">
            SUPREME RESOLUTION ENHANCEMENT ARCHITECT
          </p>
          <h2 className="mt-2 text-3xl font-extrabold text-slate-100">
            Generative Artifact Healing Console
          </h2>
          <p className="mt-2 max-w-3xl text-sm text-slate-400">
            I<sub>SR</sub> = ℋ<sub>Up</sub>(I<sub>LR</sub>) + 𝒢<sub>Refine</sub>(ε
            <sub>Artifact</sub>)
          </p>
        </section>

        <section className="grid gap-6 lg:grid-cols-[300px_minmax(0,1fr)]">
          <aside className="space-y-5 rounded-lg border border-slate-800 bg-slate-900 p-5">
            <div>
              <h3 className="text-sm font-bold text-slate-100">Source Input</h3>
              <p className="mt-1 text-xs text-slate-500">
                Upload an image or select a diagnostic sample.
              </p>
            </div>
            <div
              onDragOver={(e) => e.preventDefault()}
              onDrop={onDrop}
              onClick={() => fileRef.current?.click()}
              className="flex cursor-pointer flex-col items-center justify-center border border-dashed border-cyan-400/40 bg-slate-950 px-4 py-6 text-center transition hover:border-cyan-400"
            >
              <Upload className="mb-2 h-5 w-5 text-cyan-400" />
              <span className="text-xs font-bold">Drop image or browse</span>
              <span className="mt-1 text-[10px] text-slate-500">PNG, JPG, WEBP</span>
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                onChange={onFileChange}
                className="hidden"
              />
            </div>
            <div className="grid grid-cols-3 gap-2">
              {SAMPLES.map((sample) => (
                <button
                  key={sample.label}
                  type="button"
                  onClick={() => chooseSource(sample.src)}
                  title={sample.label}
                  className="overflow-hidden rounded border border-slate-700 transition hover:border-cyan-400"
                >
                  <img
                    src={sample.src}
                    alt={sample.label}
                    width={1024}
                    height={1024}
                    loading="lazy"
                    className="aspect-square w-full object-cover"
                  />
                </button>
              ))}
            </div>
            <div>
              <label className="mb-1 flex justify-between text-xs text-slate-400">
                <span>Target Resolution</span>
                <b className="text-cyan-400">4K UHD</b>
              </label>
              <div className="rounded border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-xs text-slate-300">
                3840 × 2160
              </div>
            </div>
            {[
              ["Denoise Strength", denoise, setDenoise],
              ["Artifact Correction", artifact, setArtifact],
              ["Edge Sharpening", sharpen, setSharpen],
            ].map(([label, value, setter]) => (
              <label key={label as string} className="block text-xs text-slate-400">
                <span className="mb-2 flex justify-between">
                  <span>{label as string}</span>
                  <b className="font-mono text-emerald-400">{value as number}%</b>
                </span>
                <input
                  type="range"
                  min="0"
                  max="100"
                  value={value as number}
                  onChange={(e) => (setter as (n: number) => void)(Number(e.target.value))}
                  className="w-full accent-emerald-500"
                />
              </label>
            ))}
            <button
              type="button"
              onClick={applyCorrection}
              disabled={processing}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-500 px-4 py-3 text-xs font-bold text-slate-950 transition hover:bg-emerald-400 disabled:opacity-60"
            >
              {processing ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Zap className="h-4 w-4" />
              )}
              {processing ? "Processing..." : "Apply 4K Correction"}
            </button>
          </aside>

          <div className="space-y-6">
            <div className="relative aspect-video overflow-hidden rounded-lg border border-slate-800 bg-slate-900">
              <img
                src={source}
                alt="Low resolution original"
                className="absolute inset-0 h-full w-full object-cover opacity-70 blur-[0.7px]"
              />
              <div
                className="absolute inset-y-0 right-0 overflow-hidden"
                style={{ width: `${100 - compare}%` }}
              >
                <img
                  src={source}
                  alt="Enhanced 4K preview"
                  className="absolute inset-y-0 right-0 h-full max-w-none object-cover"
                  style={{ width: `${10000 / (100 - compare || 1)}%`, filter: enhancedFilter }}
                />
              </div>
              <div
                className="absolute inset-y-0 z-10 w-px bg-cyan-400"
                style={{ left: `${compare}%` }}
              >
                <span className="absolute left-1/2 top-1/2 flex h-8 w-8 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-cyan-400 bg-slate-950 text-cyan-400">
                  ↔
                </span>
              </div>
              <span className="absolute left-3 top-3 rounded bg-slate-950/80 px-2 py-1 font-mono text-[10px] text-slate-400">
                BEFORE
              </span>
              <span className="absolute right-3 top-3 rounded bg-emerald-500/90 px-2 py-1 font-mono text-[10px] text-slate-950">
                4K HEALED
              </span>
              <input
                aria-label="Before and after comparison"
                type="range"
                min="5"
                max="95"
                value={compare}
                onChange={(e) => setCompare(Number(e.target.value))}
                className="absolute inset-0 z-20 h-full w-full cursor-ew-resize opacity-0"
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              {[
                ["SSIM", ssim.toFixed(3), "Structural similarity"],
                ["PSNR", `${psnr.toFixed(1)} dB`, "Signal-to-noise"],
                ["L_ARTIFACT", loss.toFixed(3), `Convergence ${progress}%`],
              ].map(([name, value, caption]) => (
                <div key={name} className="rounded-lg border border-slate-800 bg-slate-900 p-4">
                  <p className="font-mono text-[10px] text-slate-500">{name}</p>
                  <p className="mt-1 font-mono text-2xl font-bold text-cyan-400">{value}</p>
                  <p className="mt-1 text-[10px] text-slate-500">{caption}</p>
                </div>
              ))}
            </div>
            <div className="overflow-hidden rounded-lg border border-slate-800 bg-slate-950">
              <div className="flex items-center justify-between border-b border-slate-800 bg-slate-900 px-4 py-2">
                <span className="flex items-center gap-2 font-mono text-xs text-slate-300">
                  <Terminal className="h-3.5 w-3.5 text-emerald-400" />
                  NEURAL DIAGNOSTIC TERMINAL
                </span>
                <span className="font-mono text-[10px] text-emerald-400">
                  {processing ? "EXECUTING" : complete ? "CONVERGED" : "READY"}
                </span>
              </div>
              <div
                ref={logRef}
                className="h-48 overflow-y-auto p-4 font-mono text-xs leading-6 text-emerald-400"
              >
                {logs.map((log, index) => (
                  <p key={`${index}-${log}`}>{log}</p>
                ))}
              </div>
              <div className="h-1 bg-slate-800">
                <div
                  className="h-full bg-emerald-500 transition-all duration-300"
                  style={{ width: `${progress}%` }}
                />
              </div>
            </div>
            <button
              type="button"
              onClick={exportImage}
              disabled={!complete}
              className="flex w-full items-center justify-center gap-2 rounded-lg border border-cyan-400/50 bg-cyan-400/10 px-4 py-3 text-xs font-bold text-cyan-400 transition hover:bg-cyan-400/20 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Download className="h-4 w-4" />
              Export Enhanced 4K PNG
            </button>
          </div>
        </section>
      </main>
      <canvas ref={canvasRef} className="hidden" />
    </div>
  );
}
