import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Camera,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Download,
  Eye,
  Image as ImageIcon,
  Loader2,
  Maximize2,
  Minimize2,
  Printer,
  SlidersHorizontal,
  Sparkles,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import {
  autoSaveGeneratedImage,
  downloadGeneratedImage,
  getGalleryImages,
  type SavedImage,
} from "@/lib/gallery-store";
import { evaluateLocalContentPolicy } from "@/lib/prompt-policy";
import { buildRealismWeightedPrompt, REALISM_PRIORITY_KEYWORDS } from "@/lib/prompt-guard";
import CompliantAlternativeCard from "@/components/CompliantAlternativeCard";

export const Route = createFileRoute("/editorial")({
  head: () => ({
    meta: [
      { title: "Editorial Visual Engine — AuraCraft.ai" },
      {
        name: "description",
        content:
          "Minimalist Warm Sepia editorial workspace with high-input scene composition, Hyper-Realism toggle, and full-screen scaled preview grid.",
      },
      { property: "og:title", content: "Editorial Visual Engine — AuraCraft.ai" },
      {
        property: "og:description",
        content:
          "Minimalist Warm Sepia editorial workspace with Hyper-Realism controls and full-screen scaling.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: EditorialEnginePage,
});

type Ratio = "4:5" | "1:1" | "16:9" | "9:16";

const EDITORIAL_RATIOS: Record<Ratio, { width: number; height: number; label: string }> = {
  "4:5": { width: 896, height: 1120, label: "4:5 Magazine Vertical" },
  "1:1": { width: 1024, height: 1024, label: "1:1 Square Folio" },
  "16:9": { width: 1024, height: 576, label: "16:9 Cinema Frame" },
  "9:16": { width: 576, height: 1024, label: "9:16 Tall Cover" },
};

const MODEL_OPTIONS = [
  { id: "auto", label: "Auto Pipeline (Recommended)", mode: "auto" as const },
  { id: "flux-dev-hf", label: "FLUX.1-dev · Medium Format Detail", mode: "manual" as const },
  { id: "flux-schnell-hf", label: "FLUX.1-schnell · Rapid Studio", mode: "manual" as const },
  { id: "fal-ai-flux", label: "Fal.ai FLUX.1-dev · High Fidelity", mode: "manual" as const },
  { id: "pollinations-flux", label: "Pollinations FLUX", mode: "manual" as const },
  { id: "ai-horde-sd", label: "AI Horde Stable Diffusion", mode: "manual" as const },
];

const SCENE_STARTERS = [
  {
    title: "Golden Hour Atelier",
    prompt:
      "Close-up editorial portrait of a fashion artisan inside a sunlit timber atelier during late golden hour, warm sepia diffusion across linen fabric and natural skin texture, 85mm prime lens, quiet atmospheric depth.",
  },
  {
    title: "Monolith Architecture",
    prompt:
      "Minimalist travertine courtyard bathed in low afternoon sunlight casting crisp geometric shadows across warm limestone arches, editorial architectural photography, unhurried stillness.",
  },
  {
    title: "Candlelit Still Life",
    prompt:
      "Analog still life of hand-thrown ceramic vessels, aged brass calipers, and dried olive branches on a dark walnut table, soft directional window light with deep tonal shadows.",
  },
];

interface EditorialFrame {
  id: string;
  url: string;
  prompt: string;
  ratio: Ratio;
  modelLabel: string;
  realismMode: "hyper-realism" | "creative-abstraction";
  realismWeight: number;
  createdAt: string;
  savedRecord?: SavedImage;
}

function normalizeHeaderTokenList(raw: string): string {
  return raw
    .split(/[\s,;]+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 8)
    .join(",");
}

function EditorialEnginePage() {
  const promptInputRef = useRef<HTMLTextAreaElement | null>(null);
  const lightboxStageRef = useRef<HTMLDivElement | null>(null);

  const [sceneDescription, setSceneDescription] = useState(
    "Editorial portrait of a silver-haired architect standing beside tall frosted studio windows at dusk, tailored camel wool coat, subtle film grain, quiet contemplative expression, warm sepia tonal balance.",
  );
  const [negativePrompt, setNegativePrompt] = useState("");
  const [showNegativeDrawer, setShowNegativeDrawer] = useState(false);
  const [showDispatchPreview, setShowDispatchPreview] = useState(false);

  const [isHyperRealism, setIsHyperRealism] = useState(true);
  const [realismWeight, setRealismWeight] = useState(85);
  const [warmSepiaGrade, setWarmSepiaGrade] = useState(true);
  const [ratio, setRatio] = useState<Ratio>("4:5");
  const [selectedModel, setSelectedModel] = useState("auto");

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [tokens, setTokens] = useState(150);

  const [frames, setFrames] = useState<EditorialFrame[]>([]);
  const [archiveFeed, setArchiveFeed] = useState<SavedImage[]>([]);
  const [gridView, setGridView] = useState<"session" | "archive">("session");
  const [brokenIds, setBrokenIds] = useState<Record<string, boolean>>({});

  // Full-screen interactive lightbox state
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const [zoomScale, setZoomScale] = useState<number>(1);
  const [fitMode, setFitMode] = useState<"contain" | "cover">("contain");
  const [isNativeFullscreen, setIsNativeFullscreen] = useState(false);
  const [printSavedNotice, setPrintSavedNotice] = useState<string | null>(null);

  useEffect(() => {
    void (async () => {
      try {
        const imgs = await getGalleryImages();
        setArchiveFeed(imgs.slice(0, 24));
      } catch {
        // ignore offline archive errors
      }
    })();

    const onSaved = () => {
      void getGalleryImages()
        .then((imgs) => setArchiveFeed(imgs.slice(0, 24)))
        .catch(() => undefined);
    };
    window.addEventListener("auracraft:image-saved", onSaved);
    return () => window.removeEventListener("auracraft:image-saved", onSaved);
  }, []);

  useEffect(() => {
    const onFsChange = () => {
      setIsNativeFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener("fullscreenchange", onFsChange);
    return () => document.removeEventListener("fullscreenchange", onFsChange);
  }, []);

  const displayedItems: EditorialFrame[] = useMemo(() => {
    if (gridView === "session" && frames.length > 0) {
      return frames;
    }
    return archiveFeed.map((img) => ({
      id: img.id,
      url: img.local_data_url || img.image_url,
      prompt: img.prompt,
      ratio:
        img.ratio === "1:1" || img.ratio === "16:9" || img.ratio === "9:16"
          ? img.ratio
          : ("4:5" as Ratio),
      modelLabel: img.source || "Gallery Archive",
      realismMode: "hyper-realism",
      realismWeight: 85,
      createdAt: img.created_at,
      savedRecord: img,
    }));
  }, [archiveFeed, frames, gridView]);

  const activeFrame =
    activeIndex !== null && displayedItems[activeIndex] ? displayedItems[activeIndex] : null;

  useEffect(() => {
    if (activeIndex === null) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setActiveIndex(null);
        setZoomScale(1);
      } else if (e.key === "ArrowRight") {
        setActiveIndex((prev) =>
          prev === null ? null : (prev + 1) % Math.max(1, displayedItems.length),
        );
        setZoomScale(1);
      } else if (e.key === "ArrowLeft") {
        setActiveIndex((prev) =>
          prev === null
            ? null
            : (prev - 1 + displayedItems.length) % Math.max(1, displayedItems.length),
        );
        setZoomScale(1);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activeIndex, displayedItems.length]);

  const weightedPayload = useMemo(
    () =>
      buildRealismWeightedPrompt({
        prompt: sceneDescription,
        negativePrompt,
        isHyperRealism,
        realismWeight,
        aspectRatio: ratio,
        warmSepiaGrade,
      }),
    [sceneDescription, negativePrompt, isHyperRealism, realismWeight, ratio, warmSepiaGrade],
  );

  const policyCheck = useMemo(() => {
    const trimmed = sceneDescription.trim();
    if (!trimmed) return { allowed: true as const };
    return evaluateLocalContentPolicy(trimmed);
  }, [sceneDescription]);

  const wordCount = useMemo(() => {
    const trimmed = sceneDescription.trim();
    return trimmed ? trimmed.split(/\s+/).length : 0;
  }, [sceneDescription]);

  const handleGenerate = async () => {
    if (loading) return;
    const trimmed = sceneDescription.trim();
    if (!trimmed) {
      setError("Describe your editorial scene before generating.");
      return;
    }
    if (!policyCheck.allowed) {
      setError(policyCheck.reason || "Prompt requires revision before generation.");
      return;
    }
    if (tokens < 5) {
      setError("Insufficient balance — 5 tokens required per generation.");
      return;
    }

    setLoading(true);
    setError(null);
    setStatusNotice("Synthesizing editorial frame...");

    const { width, height } = EDITORIAL_RATIOS[ratio];
    const modelMeta = MODEL_OPTIONS.find((m) => m.id === selectedModel) ?? MODEL_OPTIONS[0]!;

    let userToken = "";
    try {
      userToken = localStorage.getItem("auracraft_hf_token") || "";
    } catch {
      // ignore storage errors
    }
    const tokenHeader = normalizeHeaderTokenList(userToken);

    const dispatchRequest = async () => {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 58_000);
      try {
        const res = await fetch("/api/image/generate", {
          method: "POST",
          signal: controller.signal,
          headers: {
            "Content-Type": "application/json",
            ...(tokenHeader ? { "x-hf-token": tokenHeader } : {}),
          },
          body: JSON.stringify({
            prompt: weightedPayload.finalPrompt,
            negativePrompt: weightedPayload.finalNegativePrompt || undefined,
            width,
            height,
            ratio,
            style: isHyperRealism ? "raw" : "digital-art",
            direct: weightedPayload.directBackendMode,
            generationMode: modelMeta.mode,
            selectedModelId: modelMeta.mode === "manual" ? modelMeta.id : undefined,
            ...(userToken ? { hfToken: userToken } : {}),
          }),
        });
        const data = await res.json().catch(() => null);
        return { res, data };
      } finally {
        clearTimeout(timeoutId);
      }
    };

    try {
      let { res, data } = await dispatchRequest();

      if ((!res.ok || !data?.ok) && data?.errorCategory === "quota_rate_limit") {
        const waitSec = Math.min(46, Math.max(5, Number(data.retryAfterSeconds) || 14));
        setStatusNotice(`Provider queue busy — retrying automatically in ${waitSec}s...`);
        await new Promise((r) => setTimeout(r, waitSec * 1000));
        ({ res, data } = await dispatchRequest());
      }

      let imageUrl = "";
      if (res.ok && data?.ok && data?.imageUrl) {
        imageUrl = data.imageUrl;
      } else {
        imageUrl = `https://image.pollinations.ai/prompt/${encodeURIComponent(
          weightedPayload.finalPrompt,
        )}?width=${width}&height=${height}&nologo=true&seed=${Math.floor(Math.random() * 1000000)}`;
      }

      const id = `ed_${Date.now()}`;
      const newFrame: EditorialFrame = {
        id,
        url: imageUrl,
        prompt: trimmed,
        ratio,
        modelLabel: data?.modelUsed || modelMeta.label,
        realismMode: weightedPayload.mode,
        realismWeight,
        createdAt: new Date().toISOString(),
      };

      setTokens((prev) => Math.max(0, prev - 5));
      setFrames((prev) => [newFrame, ...prev]);
      setGridView("session");
      setStatusNotice("Frame composed and archived to Editor Gallery.");

      const saved = await autoSaveGeneratedImage({
        id,
        image_url: imageUrl,
        prompt: trimmed,
        ratio,
        width,
        height,
        source: isHyperRealism ? "editorial-hyper-realism" : "editorial-abstraction",
      });

      setFrames((prev) => prev.map((f) => (f.id === id ? { ...f, savedRecord: saved } : f)));
      setTimeout(() => setStatusNotice(null), 4500);
    } catch (err) {
      setError(`Generation error: ${String(err)}`);
      setStatusNotice(null);
    } finally {
      setLoading(false);
    }
  };

  const handleToggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement && lightboxStageRef.current) {
        await lightboxStageRef.current.requestFullscreen();
      } else if (document.fullscreenElement) {
        await document.exitFullscreen();
      }
    } catch {
      setFitMode((prev) => (prev === "contain" ? "cover" : "contain"));
    }
  };

  const handleSaveProfessionalPrint = async (frame: EditorialFrame) => {
    const target: SavedImage = frame.savedRecord || {
      id: frame.id,
      image_url: frame.url,
      prompt: frame.prompt,
      created_at: frame.createdAt,
      source: "professional-print",
      ratio: frame.ratio,
    };
    setPrintSavedNotice(`300 DPI Archival Print queued (${frame.ratio})`);
    setTimeout(() => setPrintSavedNotice(null), 3000);
    await downloadGeneratedImage(target, `editorial-print-${frame.id.slice(-6)}.png`);
  };

  return (
    <div
      className="min-h-screen bg-[#2C2621] text-[#EAEAEA] selection:bg-[#D4AF37] selection:text-[#1F1A16]"
      style={{ fontFamily: "var(--font-sans-clean)" }}
    >
      {/* Top Bar (3-Zone Editorial Contract) */}
      <header className="sticky top-0 z-30 border-b border-[#443B34] bg-[#231E1A]/95 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-8">
          <div className="flex items-center gap-3 shrink-0">
            <Link
              to="/"
              className="text-lg font-semibold tracking-tight text-[#EAEAEA] hover:text-[#D4AF37] transition whitespace-nowrap"
              style={{ fontFamily: "var(--font-editorial)" }}
            >
              AuraCraft Editorial
            </Link>
          </div>

          <nav className="hidden md:flex items-center gap-6 text-xs font-medium text-[#C8BFB6]">
            <Link to="/" className="hover:text-[#EAEAEA] transition whitespace-nowrap shrink-0">
              Main Studio
            </Link>
            <Link
              to="/editorial"
              className="text-[#D4AF37] font-semibold whitespace-nowrap shrink-0"
            >
              Editorial Engine
            </Link>
            <Link
              to="/gallery"
              className="hover:text-[#EAEAEA] transition whitespace-nowrap shrink-0"
            >
              Editor Gallery
            </Link>
            <a
              href="/gallery?tab=repair-lab"
              className="hover:text-[#EAEAEA] transition whitespace-nowrap shrink-0"
            >
              Repair Lab
            </a>
            <a
              href="/gallery?tab=video-studio"
              className="hover:text-[#EAEAEA] transition whitespace-nowrap shrink-0"
            >
              Video Studio
            </a>
          </nav>

          <div className="flex items-center gap-4 shrink-0">
            <span className="text-xs font-mono tabular-nums text-[#C8BFB6] whitespace-nowrap">
              {tokens} ⚡
            </span>
            <button
              type="button"
              onClick={() => promptInputRef.current?.focus()}
              className="px-4 py-2 rounded-lg bg-[#D4AF37] hover:bg-[#E0BE4A] text-[#1F1A16] font-bold text-xs transition whitespace-nowrap shrink-0 cursor-pointer"
            >
              Compose Scene
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-5 sm:px-8 py-10 space-y-12">
        {/* Editorial Hero Header */}
        <section className="border-b border-[#443B34] pb-8 flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="max-w-2xl space-y-3">
            <p className="text-[11px] font-mono uppercase tracking-[0.22em] text-[#D4AF37]">
              Warm Sepia Visual Engine
            </p>
            <h1
              className="text-3xl sm:text-5xl font-semibold tracking-tight text-[#EAEAEA] leading-[1.12]"
              style={{ fontFamily: "var(--font-editorial)" }}
            >
              Precision Editorial Composition
            </h1>
            <p className="text-sm sm:text-base text-[#C8BFB6] leading-relaxed max-w-[60ch]">
              Write detailed long-form scene directions, balance between literal creative
              abstraction and photographic hyper-realism, and inspect generated plates at full
              viewport scale.
            </p>
          </div>

          <div className="flex items-center gap-3 text-xs font-mono text-[#C8BFB6] shrink-0">
            <span>{EDITORIAL_RATIOS[ratio].label}</span>
            <span aria-hidden="true">·</span>
            <span className="text-[#D4AF37]">
              {isHyperRealism ? `Hyper-Realism ${realismWeight}%` : "Creative Abstraction"}
            </span>
          </div>
        </section>

        {/* Workspace Grid: High-Input Scene Composer + Preview Grid */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left Composer Column */}
          <aside className="lg:col-span-5 bg-[#231E1A] border border-[#443B34] rounded-2xl p-6 space-y-6">
            {/* High-Input Scene Description */}
            <div className="space-y-2.5">
              <div className="flex items-baseline justify-between gap-3">
                <label
                  htmlFor="editorial-scene-input"
                  className="text-sm font-semibold text-[#EAEAEA]"
                  style={{ fontFamily: "var(--font-editorial)" }}
                >
                  Scene Description
                </label>
                <span className="text-[11px] font-mono tabular-nums text-[#C8BFB6]">
                  {wordCount} words · {sceneDescription.length} chars
                </span>
              </div>

              <textarea
                id="editorial-scene-input"
                ref={promptInputRef}
                rows={7}
                value={sceneDescription}
                onChange={(e) => setSceneDescription(e.target.value)}
                placeholder="Describe subject posture, lighting direction, wardrobe textures, lens atmosphere, and ambient environment..."
                className="w-full max-w-[65ch] rounded-xl bg-[#1A1613] border border-[#4A4038] focus:border-[#D4AF37] px-4 py-3.5 text-sm text-[#EAEAEA] placeholder-[#7C7167] leading-relaxed focus:outline-none transition resize-y"
              />

              {/* Scene Starters */}
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 pt-1">
                <span className="text-[11px] text-[#9E9287]">Starters:</span>
                {SCENE_STARTERS.map((starter) => (
                  <button
                    key={starter.title}
                    type="button"
                    onClick={() => setSceneDescription(starter.prompt)}
                    className="text-[11px] text-[#D4AF37] hover:text-[#E8C85B] underline underline-offset-4 decoration-[#52473E] hover:decoration-[#D4AF37] transition cursor-pointer"
                  >
                    {starter.title}
                  </button>
                ))}
              </div>
            </div>

            {!policyCheck.allowed && (
              <div className="p-3.5 rounded-xl border border-[#D4AF37]/50 bg-[#1A1613] space-y-2.5">
                <p className="text-xs text-[#EAEAEA] leading-relaxed">{policyCheck.reason}</p>
                <CompliantAlternativeCard
                  originalPrompt={sceneDescription}
                  onApprovePrompt={(approved) => {
                    setSceneDescription(approved);
                    setError(null);
                  }}
                />
              </div>
            )}

            {/* Realism Toggle (Creative Abstraction <-> Hyper-Realism) */}
            <div className="p-4 rounded-xl bg-[#1A1613] border border-[#443B34] space-y-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h2
                    className="text-sm font-semibold text-[#EAEAEA]"
                    style={{ fontFamily: "var(--font-editorial)" }}
                  >
                    Realism Calibration
                  </h2>
                  <p className="text-[11px] text-[#C8BFB6]">
                    Switch between literal creative abstraction and weighted photographic realism.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-1.5 p-1 rounded-lg bg-[#231E1A] border border-[#3E352E]">
                <button
                  type="button"
                  onClick={() => setIsHyperRealism(false)}
                  className={`py-2 px-3 rounded-md text-xs font-semibold transition cursor-pointer ${
                    !isHyperRealism
                      ? "bg-[#D4AF37] text-[#1F1A16]"
                      : "text-[#C8BFB6] hover:text-[#EAEAEA]"
                  }`}
                >
                  Creative Abstraction
                </button>
                <button
                  type="button"
                  onClick={() => setIsHyperRealism(true)}
                  className={`py-2 px-3 rounded-md text-xs font-semibold transition cursor-pointer ${
                    isHyperRealism
                      ? "bg-[#D4AF37] text-[#1F1A16]"
                      : "text-[#C8BFB6] hover:text-[#EAEAEA]"
                  }`}
                >
                  Hyper-Realism
                </button>
              </div>

              {isHyperRealism ? (
                <div className="space-y-3 pt-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[#C8BFB6]">Photographic Fidelity Weight</span>
                    <span className="font-mono tabular-nums text-[#D4AF37] font-semibold">
                      {realismWeight}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={20}
                    max={100}
                    step={5}
                    value={realismWeight}
                    onChange={(e) => setRealismWeight(Number(e.target.value))}
                    aria-label="Photographic Fidelity Weight"
                    className="w-full accent-[#D4AF37] cursor-pointer"
                  />

                  <label className="flex items-center justify-between gap-2 text-xs text-[#C8BFB6] cursor-pointer select-none">
                    <span>Warm Sepia Film Diffusion & Grain</span>
                    <input
                      type="checkbox"
                      checked={warmSepiaGrade}
                      onChange={(e) => setWarmSepiaGrade(e.target.checked)}
                      className="accent-[#D4AF37] w-4 h-4 rounded"
                    />
                  </label>

                  <p className="text-[11px] font-mono text-[#D4AF37] leading-relaxed border-t border-[#332B25] pt-2.5">
                    {REALISM_PRIORITY_KEYWORDS.join(" · ")}
                  </p>
                </div>
              ) : (
                <p className="text-[11px] text-[#C8BFB6] leading-relaxed border-t border-[#332B25] pt-2.5">
                  Literal direct dispatch active: your raw scene prompt passes untouched without
                  injected photographic modifiers.
                </p>
              )}
            </div>

            {/* Aspect Ratio & Model Integration */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <label className="block text-xs font-medium text-[#C8BFB6]">Aspect Ratio</label>
                <div className="grid grid-cols-2 gap-1.5">
                  {(Object.keys(EDITORIAL_RATIOS) as Ratio[]).map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setRatio(r)}
                      className={`py-2 rounded-lg text-xs font-mono font-semibold border transition cursor-pointer ${
                        ratio === r
                          ? "bg-[#D4AF37] text-[#1F1A16] border-[#D4AF37]"
                          : "bg-[#1A1613] text-[#EAEAEA] border-[#4A4038] hover:border-[#D4AF37]"
                      }`}
                    >
                      {r}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <label
                  htmlFor="editorial-model-select"
                  className="block text-xs font-medium text-[#C8BFB6]"
                >
                  Engine Model
                </label>
                <select
                  id="editorial-model-select"
                  value={selectedModel}
                  onChange={(e) => setSelectedModel(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-lg bg-[#1A1613] border border-[#4A4038] focus:border-[#D4AF37] text-xs text-[#EAEAEA] focus:outline-none"
                >
                  {MODEL_OPTIONS.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.label}
                    </option>
                  ))}
                </select>
                <p className="text-[11px] text-[#9E9287]">
                  Flux & Stable Diffusion backend pipeline
                </p>
              </div>
            </div>

            {/* Optional Negative Constraints & Payload Preview */}
            <div className="space-y-2 border-t border-[#38302A] pt-4">
              <div className="flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => setShowNegativeDrawer((v) => !v)}
                  className="flex items-center gap-1.5 text-xs text-[#C8BFB6] hover:text-[#EAEAEA] transition cursor-pointer"
                >
                  <SlidersHorizontal className="w-3.5 h-3.5 text-[#D4AF37]" />
                  <span>Negative Constraints</span>
                  {showNegativeDrawer ? (
                    <ChevronUp className="w-3.5 h-3.5" />
                  ) : (
                    <ChevronDown className="w-3.5 h-3.5" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => setShowDispatchPreview((v) => !v)}
                  className="flex items-center gap-1.5 text-xs text-[#C8BFB6] hover:text-[#D4AF37] transition cursor-pointer"
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>Inspect Payload</span>
                </button>
              </div>

              {showNegativeDrawer && (
                <textarea
                  rows={2}
                  value={negativePrompt}
                  onChange={(e) => setNegativePrompt(e.target.value)}
                  placeholder="Optional extra exclusions (merged automatically with Hyper-Realism safeguards when enabled)..."
                  className="w-full rounded-lg bg-[#1A1613] border border-[#4A4038] focus:border-[#D4AF37] px-3 py-2 text-xs text-[#EAEAEA] placeholder-[#7C7167] focus:outline-none resize-none"
                />
              )}

              {showDispatchPreview && (
                <div className="p-3 rounded-lg bg-[#1A1613] border border-[#443B34] space-y-2 text-[11px] font-mono text-[#C8BFB6]">
                  <div>
                    <span className="text-[#D4AF37] block mb-0.5">Positive Dispatch:</span>
                    <p className="break-words leading-relaxed text-[#EAEAEA]">
                      {weightedPayload.finalPrompt || "—"}
                    </p>
                  </div>
                  {weightedPayload.finalNegativePrompt && (
                    <div>
                      <span className="text-[#D4AF37] block mb-0.5">Negative Dispatch:</span>
                      <p className="break-words leading-relaxed">
                        {weightedPayload.finalNegativePrompt}
                      </p>
                    </div>
                  )}
                </div>
              )}
            </div>

            {error && (
              <div className="p-3 rounded-lg border border-rose-500/40 bg-rose-950/30 text-xs text-rose-200">
                {error}
              </div>
            )}

            {statusNotice && !error && (
              <div className="p-3 rounded-lg border border-[#D4AF37]/40 bg-[#1A1613] text-xs text-[#D4AF37]">
                {statusNotice}
              </div>
            )}

            <button
              type="button"
              onClick={() => void handleGenerate()}
              disabled={loading || !policyCheck.allowed}
              className="w-full py-3 rounded-xl bg-[#D4AF37] hover:bg-[#E0BE4A] disabled:opacity-50 text-[#1F1A16] font-bold text-xs tracking-wide transition flex items-center justify-center gap-2 cursor-pointer"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Rendering Editorial Frame...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  <span>Generate Editorial Plate — 5 ⚡</span>
                </>
              )}
            </button>
          </aside>

          {/* Right Interactive Preview Grid */}
          <div className="lg:col-span-7 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#443B34] pb-3">
              <div>
                <h2
                  className="text-xl font-semibold text-[#EAEAEA]"
                  style={{ fontFamily: "var(--font-editorial)" }}
                >
                  Interactive Preview Grid
                </h2>
                <p className="text-xs text-[#C8BFB6]">
                  Click any frame to open the full-screen scalable inspection canvas.
                </p>
              </div>

              <div className="flex items-center gap-1.5 bg-[#231E1A] p-1 rounded-lg border border-[#443B34] text-xs">
                <button
                  type="button"
                  onClick={() => setGridView("session")}
                  className={`px-3 py-1.5 rounded-md font-semibold transition cursor-pointer ${
                    gridView === "session"
                      ? "bg-[#D4AF37] text-[#1F1A16]"
                      : "text-[#C8BFB6] hover:text-[#EAEAEA]"
                  }`}
                >
                  Session ({frames.length})
                </button>
                <button
                  type="button"
                  onClick={() => setGridView("archive")}
                  className={`px-3 py-1.5 rounded-md font-semibold transition cursor-pointer ${
                    gridView === "archive"
                      ? "bg-[#D4AF37] text-[#1F1A16]"
                      : "text-[#C8BFB6] hover:text-[#EAEAEA]"
                  }`}
                >
                  Saved Archive ({archiveFeed.length})
                </button>
              </div>
            </div>

            {loading && (
              <div className="rounded-2xl border border-[#443B34] bg-[#231E1A] aspect-[4/5] max-w-sm flex flex-col items-center justify-center gap-3">
                <Loader2 className="w-7 h-7 text-[#D4AF37] animate-spin" />
                <p className="text-xs text-[#C8BFB6] font-mono">
                  {EDITORIAL_RATIOS[ratio].width} × {EDITORIAL_RATIOS[ratio].height}
                </p>
              </div>
            )}

            {displayedItems.length === 0 && !loading ? (
              <div className="rounded-2xl border border-dashed border-[#4A4038] bg-[#231E1A] py-20 px-6 text-center space-y-3">
                <div className="w-12 h-12 rounded-xl bg-[#2C2621] border border-[#443B34] text-[#D4AF37] flex items-center justify-center mx-auto">
                  <Camera className="w-6 h-6" />
                </div>
                <h3
                  className="text-base font-semibold text-[#EAEAEA]"
                  style={{ fontFamily: "var(--font-editorial)" }}
                >
                  No Editorial Plates Yet
                </h3>
                <p className="text-xs text-[#C8BFB6] max-w-sm mx-auto">
                  Generate a frame from your Scene Description or switch to Saved Archive to inspect
                  stored creations in full-screen.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5">
                {displayedItems.map((item, idx) => {
                  const aspectClass =
                    item.ratio === "16:9"
                      ? "aspect-video"
                      : item.ratio === "9:16"
                        ? "aspect-[9/16]"
                        : item.ratio === "1:1"
                          ? "aspect-square"
                          : "aspect-[4/5]";

                  return (
                    <article
                      key={item.id}
                      onClick={() => {
                        setActiveIndex(idx);
                        setZoomScale(1);
                        setFitMode("contain");
                      }}
                      className="group rounded-xl overflow-hidden bg-[#231E1A] border border-[#443B34] hover:border-[#D4AF37] transition cursor-pointer flex flex-col"
                    >
                      <div
                        className={`relative ${aspectClass} bg-[#1A1613] overflow-hidden flex items-center justify-center`}
                      >
                        {item.url && !brokenIds[item.id] ? (
                          <img
                            src={item.url}
                            alt={item.prompt}
                            referrerPolicy="no-referrer"
                            loading="lazy"
                            onError={() =>
                              setBrokenIds((prev) => ({
                                ...prev,
                                [item.id]: true,
                              }))
                            }
                            className="w-full h-full object-cover transition duration-300 group-hover:scale-[1.03]"
                          />
                        ) : (
                          <div className="w-full h-full flex flex-col items-center justify-center gap-2 text-[#9E9287] p-4 text-center">
                            <ImageIcon className="w-7 h-7 text-[#D4AF37]/70" />
                            <span className="text-[11px]">Preview unavailable</span>
                          </div>
                        )}

                        <div className="absolute inset-0 bg-gradient-to-t from-[#1D1815]/90 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition duration-200 flex items-end justify-between p-3 gap-2">
                          <span className="text-[11px] font-medium text-[#EAEAEA] flex items-center gap-1.5">
                            <Maximize2 className="w-3.5 h-3.5 text-[#D4AF37]" />
                            <span>Full-Screen Scale</span>
                          </span>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              void handleSaveProfessionalPrint(item);
                            }}
                            title="Save as Professional Print"
                            className="p-1.5 rounded-md bg-[#D4AF37] text-[#1F1A16] hover:bg-[#E0BE4A] transition cursor-pointer"
                          >
                            <Printer className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      <div className="p-3.5 space-y-2 flex-1 flex flex-col justify-between">
                        <p className="text-xs text-[#EAEAEA] line-clamp-2 leading-relaxed">
                          {item.prompt}
                        </p>
                        <div className="text-[11px] font-mono tabular-nums text-[#C8BFB6] pt-2 border-t border-[#332B25] flex flex-wrap items-center gap-1.5">
                          <span>{item.ratio}</span>
                          <span aria-hidden="true">·</span>
                          <span className="truncate max-w-[140px]">{item.modelLabel}</span>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        </section>
      </main>

      {/* Interactive Full-Screen Scalable Lightbox */}
      {activeFrame && activeIndex !== null && (
        <div
          ref={lightboxStageRef}
          role="dialog"
          aria-modal="true"
          aria-label="Full-Screen Image Preview"
          className="fixed inset-0 z-50 bg-[#14100D]/95 backdrop-blur-md flex flex-col"
        >
          {/* Lightbox Top Controls */}
          <div className="flex flex-wrap items-center justify-between gap-4 px-5 py-3.5 border-b border-[#3A322C] bg-[#1F1A16]/95">
            <div className="flex items-center gap-3 min-w-0">
              <span
                className="text-sm font-semibold text-[#EAEAEA] truncate max-w-md"
                style={{ fontFamily: "var(--font-editorial)" }}
              >
                Plate {activeIndex + 1} of {displayedItems.length}
              </span>
              <span className="text-xs font-mono tabular-nums text-[#D4AF37]">
                {activeFrame.ratio} · {Math.round(zoomScale * 100)}%
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setZoomScale((z) => Math.max(0.75, Number((z - 0.25).toFixed(2))))}
                className="p-2 rounded-lg border border-[#443B34] bg-[#231E1A] hover:border-[#D4AF37] text-[#EAEAEA] transition cursor-pointer"
                title="Zoom Out"
              >
                <ZoomOut className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setZoomScale(1);
                  setFitMode((m) => (m === "contain" ? "cover" : "contain"));
                }}
                className="px-3 py-1.5 rounded-lg border border-[#443B34] bg-[#231E1A] hover:border-[#D4AF37] text-xs font-mono text-[#EAEAEA] transition cursor-pointer"
              >
                {fitMode === "contain" ? "Scale to Fill" : "Fit Viewport"}
              </button>
              <button
                type="button"
                onClick={() => setZoomScale((z) => Math.min(2.5, Number((z + 0.25).toFixed(2))))}
                className="p-2 rounded-lg border border-[#443B34] bg-[#231E1A] hover:border-[#D4AF37] text-[#EAEAEA] transition cursor-pointer"
                title="Zoom In"
              >
                <ZoomIn className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => void handleToggleFullscreen()}
                className="px-3 py-1.5 rounded-lg border border-[#443B34] bg-[#231E1A] hover:border-[#D4AF37] text-xs font-semibold text-[#D4AF37] flex items-center gap-1.5 transition cursor-pointer"
              >
                {isNativeFullscreen ? (
                  <>
                    <Minimize2 className="w-3.5 h-3.5" />
                    <span>Exit Fullscreen</span>
                  </>
                ) : (
                  <>
                    <Maximize2 className="w-3.5 h-3.5" />
                    <span>Full Screen</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => void handleSaveProfessionalPrint(activeFrame)}
                className="px-3 py-1.5 rounded-lg bg-[#D4AF37] hover:bg-[#E0BE4A] text-[#1F1A16] font-bold text-xs flex items-center gap-1.5 transition cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download Print</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  if (document.fullscreenElement) {
                    void document.exitFullscreen().catch(() => undefined);
                  }
                  setActiveIndex(null);
                  setZoomScale(1);
                }}
                className="p-2 rounded-lg border border-[#443B34] bg-[#231E1A] hover:border-[#D4AF37] text-[#EAEAEA] transition cursor-pointer"
                aria-label="Close Preview"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Scaled Stage */}
          <div className="relative flex-1 overflow-auto flex items-center justify-center p-4 sm:p-8">
            {displayedItems.length > 1 && (
              <button
                type="button"
                onClick={() => {
                  setActiveIndex((activeIndex - 1 + displayedItems.length) % displayedItems.length);
                  setZoomScale(1);
                }}
                className="fixed left-4 top-1/2 -translate-y-1/2 z-20 p-2.5 rounded-full bg-[#231E1A]/90 border border-[#443B34] hover:border-[#D4AF37] text-[#EAEAEA] transition cursor-pointer"
                aria-label="Previous Image"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
            )}

            <img
              src={activeFrame.url}
              alt={activeFrame.prompt}
              referrerPolicy="no-referrer"
              style={{
                transform: `scale(${zoomScale})`,
                transformOrigin: "center center",
              }}
              className={`transition-transform duration-200 rounded-lg shadow-2xl ${
                fitMode === "cover"
                  ? "w-full h-full object-cover"
                  : "max-w-full max-h-full object-contain"
              }`}
            />

            {displayedItems.length > 1 && (
              <button
                type="button"
                onClick={() => {
                  setActiveIndex((activeIndex + 1) % displayedItems.length);
                  setZoomScale(1);
                }}
                className="fixed right-4 top-1/2 -translate-y-1/2 z-20 p-2.5 rounded-full bg-[#231E1A]/90 border border-[#443B34] hover:border-[#D4AF37] text-[#EAEAEA] transition cursor-pointer"
                aria-label="Next Image"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            )}
          </div>

          {/* Bottom Caption Bar */}
          <div className="px-6 py-3 border-t border-[#3A322C] bg-[#1F1A16]/95 flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-[#EAEAEA] max-w-3xl line-clamp-2 leading-relaxed">
              {activeFrame.prompt}
            </p>
            <div className="flex items-center gap-3 text-xs font-mono text-[#C8BFB6]">
              {printSavedNotice && <span className="text-[#D4AF37]">{printSavedNotice}</span>}
              <a
                href="/gallery?tab=repair-lab"
                className="text-[#D4AF37] hover:underline underline-offset-4"
              >
                Open Repair Lab →
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
