import { useState, useEffect } from "react";
import {
  Sparkles,
  Copy,
  Check,
  Zap,
  RotateCcw,
  Camera,
  Sun,
  Layers,
  CloudFog,
  Award,
  ArrowRight,
  Download,
  Sliders,
  History,
  Info,
  Loader2,
  Share2,
} from "lucide-react";

export interface ArchitectResult {
  ok: boolean;
  architectedPrompt: string;
  sourceInput: string;
  breakdown: {
    subject: string;
    lighting: string;
    cameraSpecs: string;
    textures: string;
    atmosphericContext: string;
    professionalDirectives: string;
  };
  modelVariants: {
    midjourney: string;
    dalle3: string;
    stableDiffusion: {
      positive: string;
      negative: string;
    };
    flux: string;
  };
}

interface PromptArchitectProps {
  initialPrompt?: string;
  onApplyToStudio?: (prompt: string) => void;
  embedded?: boolean;
}

const QUICK_PRESETS = [
  { label: "Poor Traveler", prompt: "poor traveler", icon: "🎒" },
  { label: "Beautiful Woman", prompt: "beautiful woman", icon: "✨" },
  { label: "Ancient Warrior", prompt: "ancient warrior in temple", icon: "⚔️" },
  { label: "Cyberpunk Street", prompt: "cyberpunk ramen vendor at night", icon: "🌆" },
  { label: "Vintage Automobile", prompt: "vintage sports car in rainy autumn alley", icon: "🏎️" },
  { label: "Mystic Forest", prompt: "mossy ancient treehouse in twilight fog", icon: "🌲" },
];

const LIGHTING_OPTIONS = [
  "Volumetric lighting, cinematic, soft rim light",
  "Warm golden hour sunset, soft diffused rim glow",
  "Dramatic chiaroscuro studio lighting, high contrast",
  "Moody overcast daylight, natural soft shadows",
  "Neon reflections, dual-tone atmospheric backlighting",
];

const CAMERA_OPTIONS = [
  "85mm portrait lens, f/1.8 aperture, creamy bokeh",
  "50mm prime lens, f/1.4, shallow depth of field",
  "35mm street photography lens, candid cinematic framing",
  "24mm wide angle, sweeping perspective, crisp focus",
  "100mm macro lens, ultra-shallow focus, razor-sharp details",
];

const TEXTURE_OPTIONS = [
  "Hyper-realistic skin textures, intricate fabric, 8k resolution",
  "Pore-level human micro-details, authentic fabric weave",
  "Weathered rough surfaces, organic dust particles, 8k clarity",
  "Glossy reflective surfaces, crystalline subsurface scattering",
];

const MODEL_FORMATS = [
  { id: "universal", label: "Universal Prompt" },
  { id: "midjourney", label: "Midjourney v6.1" },
  { id: "dalle3", label: "DALL-E 3" },
  { id: "stablediffusion", label: "Stable Diffusion / Flux" },
] as const;

export default function PromptArchitect({
  initialPrompt = "",
  onApplyToStudio,
  embedded = false,
}: PromptArchitectProps) {
  const [inputPrompt, setInputPrompt] = useState(initialPrompt || "poor traveler");
  const [selectedLighting, setSelectedLighting] = useState(LIGHTING_OPTIONS[0]!);
  const [selectedCamera, setSelectedCamera] = useState(CAMERA_OPTIONS[0]!);
  const [selectedTexture, setSelectedTexture] = useState(TEXTURE_OPTIONS[0]!);
  const [selectedFormat, setSelectedFormat] =
    useState<(typeof MODEL_FORMATS)[number]["id"]>("universal");
  const [aspectRatio, setAspectRatio] = useState<"1:1" | "16:9" | "9:16">("16:9");

  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<ArchitectResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  // Live test generation state
  const [testGenerating, setTestGenerating] = useState(false);
  const [generatedImageUrl, setGeneratedImageUrl] = useState<string | null>(null);
  const [generationError, setGenerationError] = useState<string | null>(null);

  // History state
  const [history, setHistory] = useState<
    Array<{ input: string; output: string; timestamp: number }>
  >([]);

  // Load history from localStorage
  useEffect(() => {
    try {
      const saved = localStorage.getItem("auracraft_prompt_architect_history");
      if (saved) {
        setHistory(JSON.parse(saved));
      }
    } catch {
      // ignore
    }
  }, []);

  // Trigger initial architecture if needed
  useEffect(() => {
    if (!result && inputPrompt) {
      handleArchitect(inputPrompt);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleArchitect = async (textToArchitect?: string) => {
    const raw = (textToArchitect !== undefined ? textToArchitect : inputPrompt).trim();
    if (!raw) {
      setError("Please enter a short input to architect.");
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const res = await fetch("/api/prompt/architect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          input: raw,
          aspectRatio,
          lightingPreference: selectedLighting,
          lensPreference: selectedCamera,
        }),
      });

      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        throw new Error(errJson.error || `HTTP ${res.status}`);
      }

      const data: ArchitectResult = await res.json();
      setResult(data);

      // Save to history
      const newEntry = { input: raw, output: data.architectedPrompt, timestamp: Date.now() };
      setHistory((prev) => {
        const updated = [newEntry, ...prev.filter((item) => item.input !== raw)].slice(0, 15);
        try {
          localStorage.setItem("auracraft_prompt_architect_history", JSON.stringify(updated));
        } catch {
          // ignore
        }
        return updated;
      });
    } catch (err: unknown) {
      setError((err as Error)?.message || "Failed to architect prompt.");
    } finally {
      setLoading(false);
    }
  };

  const getActivePromptForFormat = () => {
    if (!result) return "";
    switch (selectedFormat) {
      case "midjourney":
        return result.modelVariants.midjourney;
      case "dalle3":
        return result.modelVariants.dalle3;
      case "stablediffusion":
        return `${result.modelVariants.stableDiffusion.positive}\n\nNegative Prompt:\n${result.modelVariants.stableDiffusion.negative}`;
      case "universal":
      default:
        return result.architectedPrompt;
    }
  };

  const handleCopy = async () => {
    const textToCopy = getActivePromptForFormat();
    if (!textToCopy) return;

    try {
      await navigator.clipboard.writeText(textToCopy);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // fallback
    }
  };

  const handleTestGenerate = async () => {
    if (!result || testGenerating) return;
    setTestGenerating(true);
    setGenerationError(null);
    setGeneratedImageUrl(null);

    const dims =
      aspectRatio === "16:9"
        ? { width: 1024, height: 576 }
        : aspectRatio === "9:16"
          ? { width: 576, height: 1024 }
          : { width: 1024, height: 1024 };

    let userHfToken = "";
    try {
      userHfToken = localStorage.getItem("auracraft_hf_token") || "";
    } catch {
      // ignore
    }
    const normalizedTokenHeader = userHfToken
      .split(/[\s,;]+/)
      .map((s) => s.trim())
      .filter((s) => s.length >= 8)
      .join(",");

    try {
      const res = await fetch("/api/image/generate", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(normalizedTokenHeader ? { "x-hf-token": normalizedTokenHeader } : {}),
        },
        body: JSON.stringify({
          prompt: result.architectedPrompt,
          width: dims.width,
          height: dims.height,
          ratio: aspectRatio,
          style: "photo",
          direct: true,
          ...(userHfToken.trim() ? { hfToken: userHfToken.trim() } : {}),
        }),
      });

      const data = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(data?.error || `Generation server returned ${res.status}`);
      }

      if (data?.ok && data?.imageUrl) {
        setGeneratedImageUrl(data.imageUrl);
      } else {
        throw new Error(data?.error || "Generation returned empty image.");
      }
    } catch (err: unknown) {
      setGenerationError((err as Error)?.message || "Generation test failed.");
    } finally {
      setTestGenerating(false);
    }
  };

  return (
    <div className={`space-y-6 ${embedded ? "" : "max-w-7xl mx-auto px-4 sm:px-6 py-8"}`}>
      {/* Header section */}
      {!embedded && (
        <section className="border-b border-slate-800 pb-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 text-xs font-mono text-amber-400">
                <Sparkles className="h-3.5 w-3.5" />
                <span>PROFESSIONAL CREATIVE PROMPT ARCHITECT</span>
                <span className="text-slate-600">·</span>
                <span className="text-slate-400">Visual Expansion & Atmospheric Engine</span>
              </div>
              <h1 className="mt-2 text-2xl sm:text-3xl font-bold tracking-tight text-slate-100">
                Transform Simple Concepts into Masterpiece Prompts
              </h1>
              <p className="mt-2 text-sm text-slate-400 max-w-3xl leading-relaxed">
                Applies professional lighting, 85mm prime optics, hyper-realistic textures, and rich
                atmospheric mood, ending strictly with high-fidelity production directives.
              </p>
            </div>

            <div className="flex items-center gap-2 text-xs font-mono text-slate-400">
              <span className="px-2.5 py-1 rounded bg-slate-900 border border-slate-800">
                Midjourney
              </span>
              <span className="px-2.5 py-1 rounded bg-slate-900 border border-slate-800">
                DALL-E 3
              </span>
              <span className="px-2.5 py-1 rounded bg-slate-900 border border-slate-800">
                Stable Diffusion
              </span>
              <span className="px-2.5 py-1 rounded bg-slate-900 border border-slate-800">Flux</span>
            </div>
          </div>
        </section>
      )}

      {/* Main 2-column workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Input and Architect Controls */}
        <div className="lg:col-span-5 space-y-5">
          {/* Input Card */}
          <div className="rounded-xl border border-slate-800 bg-slate-900/90 p-5 space-y-4">
            <div>
              <label className="text-xs font-semibold text-slate-300 block mb-1">
                Short User Input
              </label>
              <p className="text-[11px] text-slate-400">
                Enter any raw, simple phrase (e.g., "poor traveler", "beautiful woman", "neon cat")
              </p>
            </div>

            <div className="relative">
              <textarea
                value={inputPrompt}
                onChange={(e) => setInputPrompt(e.target.value)}
                rows={3}
                placeholder="e.g., poor traveler, beautiful woman, ancient samurai in rainy forest..."
                className="w-full rounded-lg bg-slate-950 border border-slate-800 p-3.5 text-sm text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-amber-500/70 focus:ring-1 focus:ring-amber-500/30 transition resize-none"
              />
              <span className="absolute bottom-2.5 right-3 text-[10px] font-mono text-slate-500 tabular-nums">
                {inputPrompt.length} chars
              </span>
            </div>

            {/* Quick Presets */}
            <div>
              <span className="text-[11px] font-medium text-slate-400 block mb-2">
                Canonical Transformation Examples:
              </span>
              <div className="flex flex-wrap gap-1.5">
                {QUICK_PRESETS.map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => {
                      setInputPrompt(preset.prompt);
                      handleArchitect(preset.prompt);
                    }}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium bg-slate-950 border border-slate-800 text-slate-300 hover:text-amber-300 hover:border-amber-500/40 transition"
                  >
                    <span>{preset.icon}</span>
                    <span>{preset.label}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Expansion Modifiers Accordion */}
            <div className="pt-2 border-t border-slate-800/80 space-y-3">
              <span className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
                <Sliders className="h-3.5 w-3.5 text-amber-400" />
                Optical & Texture Directives
              </span>

              {/* Lighting */}
              <div>
                <label className="text-[11px] text-slate-400 flex items-center gap-1 mb-1">
                  <Sun className="h-3 w-3 text-amber-400" /> Lighting Expansion
                </label>
                <select
                  value={selectedLighting}
                  onChange={(e) => setSelectedLighting(e.target.value)}
                  className="w-full rounded-md bg-slate-950 border border-slate-800 text-xs text-slate-300 p-2 focus:outline-none focus:border-amber-500/70"
                >
                  {LIGHTING_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>

              {/* Camera Specs */}
              <div>
                <label className="text-[11px] text-slate-400 flex items-center gap-1 mb-1">
                  <Camera className="h-3 w-3 text-cyan-400" /> Camera Specs & Optics
                </label>
                <select
                  value={selectedCamera}
                  onChange={(e) => setSelectedCamera(e.target.value)}
                  className="w-full rounded-md bg-slate-950 border border-slate-800 text-xs text-slate-300 p-2 focus:outline-none focus:border-amber-500/70"
                >
                  {CAMERA_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>

              {/* Textures */}
              <div>
                <label className="text-[11px] text-slate-400 flex items-center gap-1 mb-1">
                  <Layers className="h-3 w-3 text-emerald-400" /> Texture & Micro-Details
                </label>
                <select
                  value={selectedTexture}
                  onChange={(e) => setSelectedTexture(e.target.value)}
                  className="w-full rounded-md bg-slate-950 border border-slate-800 text-xs text-slate-300 p-2 focus:outline-none focus:border-amber-500/70"
                >
                  {TEXTURE_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>

              {/* Aspect Ratio */}
              <div>
                <label className="text-[11px] text-slate-400 block mb-1">Target Aspect Ratio</label>
                <div className="grid grid-cols-3 gap-2">
                  {(["16:9", "1:1", "9:16"] as const).map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setAspectRatio(r)}
                      className={`py-1.5 px-3 text-xs font-mono font-medium rounded-md border transition ${
                        aspectRatio === r
                          ? "bg-amber-500/10 border-amber-500/50 text-amber-300"
                          : "bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200"
                      }`}
                    >
                      {r}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Architect Button */}
            <button
              type="button"
              onClick={() => handleArchitect()}
              disabled={loading || !inputPrompt.trim()}
              className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-sm font-bold transition shadow-sm disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Architecting Visual Details...</span>
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  <span>Architect Complete Prompt</span>
                </>
              )}
            </button>

            {error && (
              <div className="p-3 rounded-md bg-red-950/40 border border-red-800/60 text-xs text-red-300">
                {error}
              </div>
            )}
          </div>

          {/* Prompt History Pill-free list */}
          {history.length > 0 && (
            <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
                  <History className="h-3.5 w-3.5 text-slate-400" />
                  Recent Transformations
                </span>
                <span className="text-[11px] font-mono text-slate-500 tabular-nums">
                  {history.length} saved
                </span>
              </div>

              <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                {history.map((item, idx) => (
                  <button
                    key={`${idx}-${item.timestamp}`}
                    type="button"
                    onClick={() => {
                      setInputPrompt(item.input);
                      handleArchitect(item.input);
                    }}
                    className="w-full text-left p-2.5 rounded-lg bg-slate-950/60 hover:bg-slate-950 border border-slate-800/80 transition group"
                  >
                    <div className="text-xs font-medium text-slate-200 group-hover:text-amber-300 truncate">
                      {item.input}
                    </div>
                    <div className="text-[10px] text-slate-500 truncate mt-0.5">{item.output}</div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Right Column: Output Inspector & Direct Test */}
        <div className="lg:col-span-7 space-y-5">
          {/* Architected Result Box */}
          <div className="rounded-xl border border-slate-800 bg-slate-900 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <Award className="h-4 w-4 text-amber-400" />
                <span className="text-xs font-bold text-slate-200 uppercase tracking-wider">
                  Architected Prompt Output
                </span>
              </div>

              {/* Model Format Selector */}
              <div className="flex items-center gap-1 p-0.5 bg-slate-950 rounded-lg border border-slate-800">
                {MODEL_FORMATS.map((fmt) => (
                  <button
                    key={fmt.id}
                    type="button"
                    onClick={() => setSelectedFormat(fmt.id)}
                    className={`px-2.5 py-1 text-xs font-medium rounded transition ${
                      selectedFormat === fmt.id
                        ? "bg-slate-800 text-amber-300 shadow-sm"
                        : "text-slate-400 hover:text-slate-200"
                    }`}
                  >
                    {fmt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Prompt Output Textarea */}
            <div className="relative">
              <div className="min-h-[140px] max-h-[220px] overflow-y-auto rounded-lg bg-slate-950 border border-slate-800/90 p-4 font-mono text-xs sm:text-sm text-slate-100 leading-relaxed select-all">
                {result ? (
                  getActivePromptForFormat()
                ) : (
                  <span className="text-slate-600 italic">
                    Click "Architect Complete Prompt" to generate the expanded prompt...
                  </span>
                )}
              </div>
            </div>

            {/* Action Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopy}
                  disabled={!result}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold border border-slate-700 transition disabled:opacity-40"
                >
                  {copied ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-400" />
                      <span className="text-emerald-400">Copied to Clipboard!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5 text-slate-400" />
                      <span>Copy Prompt</span>
                    </>
                  )}
                </button>

                {onApplyToStudio && result && (
                  <button
                    type="button"
                    onClick={() => onApplyToStudio(result.architectedPrompt)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-300 text-xs font-semibold border border-emerald-500/30 transition"
                  >
                    <ArrowRight className="h-3.5 w-3.5" />
                    <span>Send to Studio</span>
                  </button>
                )}
              </div>

              {/* Direct Test Generation Button */}
              <button
                type="button"
                onClick={handleTestGenerate}
                disabled={!result || testGenerating}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-xs font-bold transition shadow-sm disabled:opacity-40"
              >
                {testGenerating ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    <span>Rendering Preview...</span>
                  </>
                ) : (
                  <>
                    <Zap className="h-3.5 w-3.5" />
                    <span>Test Generate Image</span>
                  </>
                )}
              </button>
            </div>

            {/* Test Generation Preview Drawer */}
            {testGenerating && (
              <div className="p-8 rounded-lg bg-slate-950 border border-slate-800 flex flex-col items-center justify-center text-center space-y-3">
                <Loader2 className="h-8 w-8 text-cyan-400 animate-spin" />
                <p className="text-xs font-medium text-slate-300">
                  Synthesizing visual preview using FLUX diffusion engine...
                </p>
                <p className="text-[11px] text-slate-500 font-mono">
                  Applying volumetric lighting & 85mm prime optics
                </p>
              </div>
            )}

            {generationError && (
              <div className="p-3 rounded-lg bg-red-950/40 border border-red-800 text-xs text-red-300">
                {generationError}
              </div>
            )}

            {generatedImageUrl && !testGenerating && (
              <div className="rounded-lg overflow-hidden border border-slate-800 bg-slate-950 space-y-2 p-3">
                <div className="flex items-center justify-between text-xs text-slate-400 px-1">
                  <span className="font-semibold text-slate-200">Live Diffusion Preview</span>
                  <a
                    href={generatedImageUrl}
                    download="auracraft-architect-preview.jpg"
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-cyan-400 hover:underline text-[11px]"
                  >
                    <Download className="h-3 w-3" /> Download High-Res
                  </a>
                </div>
                <div className="relative aspect-video rounded overflow-hidden bg-slate-900 border border-slate-800">
                  <img
                    src={generatedImageUrl}
                    alt={result?.sourceInput || "Preview"}
                    className="w-full h-full object-cover"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Architectural Breakdown Grid */}
          {result && (
            <div className="rounded-xl border border-slate-800 bg-slate-900 p-5 space-y-4">
              <div>
                <h3 className="text-xs font-bold text-slate-200 uppercase tracking-wider flex items-center gap-2">
                  <Info className="h-3.5 w-3.5 text-amber-400" />
                  Architectural Component Breakdown
                </h3>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  Inspection of each visual rule layer applied to your concept
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* 1. Subject */}
                <div className="p-3 rounded-lg bg-slate-950 border border-slate-800 space-y-1">
                  <div className="text-[11px] font-semibold text-amber-400 flex items-center gap-1.5">
                    <span>🎯</span> Subject Core
                  </div>
                  <div className="text-xs text-slate-300 leading-relaxed font-mono">
                    {result.breakdown.subject || result.sourceInput}
                  </div>
                </div>

                {/* 2. Atmospheric Context */}
                <div className="p-3 rounded-lg bg-slate-950 border border-slate-800 space-y-1">
                  <div className="text-[11px] font-semibold text-cyan-400 flex items-center gap-1.5">
                    <span>🌄</span> Atmospheric Context & Mood
                  </div>
                  <div className="text-xs text-slate-300 leading-relaxed font-mono">
                    {result.breakdown.atmosphericContext}
                  </div>
                </div>

                {/* 3. Lighting & Optics */}
                <div className="p-3 rounded-lg bg-slate-950 border border-slate-800 space-y-1">
                  <div className="text-[11px] font-semibold text-yellow-400 flex items-center gap-1.5">
                    <span>💡</span> Volumetric Lighting
                  </div>
                  <div className="text-xs text-slate-300 leading-relaxed font-mono">
                    {result.breakdown.lighting}
                  </div>
                </div>

                {/* 4. Camera & Lens */}
                <div className="p-3 rounded-lg bg-slate-950 border border-slate-800 space-y-1">
                  <div className="text-[11px] font-semibold text-emerald-400 flex items-center gap-1.5">
                    <span>📷</span> Camera Specs & Bokeh
                  </div>
                  <div className="text-xs text-slate-300 leading-relaxed font-mono">
                    {result.breakdown.cameraSpecs}
                  </div>
                </div>

                {/* 5. Textures */}
                <div className="p-3 rounded-lg bg-slate-950 border border-slate-800 space-y-1">
                  <div className="text-[11px] font-semibold text-purple-400 flex items-center gap-1.5">
                    <span>🧶</span> Textures & 8k Micro-Details
                  </div>
                  <div className="text-xs text-slate-300 leading-relaxed font-mono">
                    {result.breakdown.textures}
                  </div>
                </div>

                {/* 6. Professional Directives */}
                <div className="p-3 rounded-lg bg-slate-950 border border-amber-500/30 space-y-1">
                  <div className="text-[11px] font-semibold text-amber-300 flex items-center gap-1.5">
                    <span>🏆</span> Professional Directives (Mandatory)
                  </div>
                  <div className="text-xs text-amber-200/90 leading-relaxed font-mono font-medium">
                    {result.breakdown.professionalDirectives}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
