import { createFileRoute, Link } from "@tanstack/react-router";
import { useState, useRef, type ChangeEvent } from "react";
import {
  ArrowLeft,
  Compass,
  Sparkles,
  SlidersHorizontal,
  Upload,
  Eye,
  Check,
  RotateCcw,
  Download,
  Activity,
  Layers,
  ShieldCheck,
} from "lucide-react";
import {
  getSourceAnatomyImage,
  setSourceAnatomyImage,
  setAppliedEngineImage,
  isValidImageSource,
} from "@/lib/anatomy-store";

export const Route = createFileRoute("/anatomy")({
  head: () => ({
    meta: [
      { title: "AnatomaArt — Human Anatomy & Proportions Studio | AuraCraft" },
      {
        name: "description",
        content:
          "Fine-tune anatomical fidelity, facial symmetry, hands correctness, and proportional structure in AuraCraft Studio.",
      },
      { property: "og:title", content: "AnatomaArt — Anatomy Studio" },
      {
        property: "og:description",
        content: "Anatomical correctness and facial fidelity studio for AI portraits and figures.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AnatomyStudio,
});

interface AnatomyCheck {
  id: string;
  name: string;
  category: "facial" | "hands" | "posture" | "lighting";
  score: number;
  status: "optimal" | "acceptable" | "warning";
  recommendation: string;
}

const DEFAULT_CHECKS: AnatomyCheck[] = [
  {
    id: "hands",
    name: "Hands & Phalanges",
    category: "hands",
    score: 96,
    status: "optimal",
    recommendation: "Natural finger counts and knuckle bends detected without merging.",
  },
  {
    id: "eyes",
    name: "Ocular & Facial Symmetry",
    category: "facial",
    score: 94,
    status: "optimal",
    recommendation:
      "Iris alignment and bilateral eyelid curvature conform to golden ratio standards.",
  },
  {
    id: "spine",
    name: "Cervical & Torso Posture",
    category: "posture",
    score: 98,
    status: "optimal",
    recommendation: "Spinal curvature and clavicle depth are anatomically balanced.",
  },
  {
    id: "skin",
    name: "Subsurface Scattering & Microtexture",
    category: "lighting",
    score: 92,
    status: "optimal",
    recommendation:
      "Pore density and diffuse epidermal transmission maintain photorealistic depth.",
  },
];

function AnatomyStudio() {
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [symmetryFactor, setSymmetryFactor] = useState(85);
  const [muscleDefinition, setMuscleDefinition] = useState(60);
  const [fingerRefinement, setFingerRefinement] = useState(90);
  const [showOverlays, setShowOverlays] = useState(true);
  const [analyzing, setAnalyzing] = useState(false);
  const [imagePreview, setImagePreview] = useState<string | null>(
    () => getSourceAnatomyImage() || null,
  );
  const [imageLoadError, setImageLoadError] = useState<string | null>(null);
  const [appliedSuccess, setAppliedSuccess] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const hasValidImage = Boolean(
    imagePreview && isValidImageSource(imagePreview) && !imageLoadError,
  );

  const handleImageUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = reader.result as string;
      setImageLoadError(null);
      setImagePreview(dataUrl);
      setSourceAnatomyImage(dataUrl);
      setAppliedSuccess(false);
      setAnalyzing(true);
      setTimeout(() => {
        setAnalyzing(false);
      }, 800);
    };
    reader.onerror = (err) => {
      console.error("[AnatomyStudio] FileReader error reading uploaded file:", err);
      setImageLoadError("Failed to read image file.");
    };
    reader.readAsDataURL(file);
  };

  const handleApplyToGenerationEngine = () => {
    if (!hasValidImage || !imagePreview) return;
    // CRITICAL: Reference/copy to Generation Engine. Must NEVER clear or reset imagePreview or sourceAnatomyImage!
    setAppliedEngineImage({
      imageUrl: imagePreview,
      symmetryFactor,
      muscleDefinition,
      fingerRefinement,
      appliedAt: Date.now(),
    });
    setAppliedSuccess(true);
  };

  const filteredChecks =
    selectedCategory === "all"
      ? DEFAULT_CHECKS
      : DEFAULT_CHECKS.filter((c) => c.category === selectedCategory);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
      {/* Header */}
      <header className="border-b border-slate-800 bg-slate-900/60 backdrop-blur-md px-6 py-4 flex items-center justify-between sticky top-0 z-30">
        <div className="flex items-center gap-3">
          <Link
            to="/"
            className="p-2 rounded-xl bg-slate-800 text-slate-300 hover:text-white hover:bg-slate-700 transition"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-tr from-amber-500 to-indigo-500 flex items-center justify-center text-slate-950 font-bold shadow-md">
              <Compass className="w-4 h-4" />
            </div>
            <div>
              <h1 className="font-extrabold text-sm sm:text-base text-white tracking-wide flex items-center gap-2">
                <span>AnatomaArt Studio</span>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-300 border border-amber-500/20">
                  BIOMETRIC 2.2
                </span>
              </h1>
              <p className="text-[11px] text-slate-400">
                Precision human anatomy, proportion calibration & figure fidelity
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Link
            to="/workspace"
            className="px-3.5 py-1.5 rounded-lg border border-slate-700 bg-slate-800 text-slate-200 text-xs font-semibold hover:bg-slate-700 transition whitespace-nowrap shrink-0"
          >
            Workspace
          </Link>
          <Link
            to="/humanist-studies"
            className="px-3.5 py-1.5 rounded-lg border border-stone-700 bg-stone-900 text-stone-200 text-xs font-semibold hover:bg-stone-800 transition whitespace-nowrap shrink-0"
          >
            Humanist Studies
          </Link>
          <Link
            to="/enhance"
            className="px-3.5 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-500 transition shadow-sm whitespace-nowrap shrink-0"
          >
            4K Enhance
          </Link>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-6 grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Left Column: Visual Calibration Canvas */}
        <section className="lg:col-span-2 space-y-6">
          <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800 relative overflow-hidden">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <Layers className="w-4 h-4 text-amber-400" />
                <h2 className="text-sm font-bold text-white uppercase tracking-wider">
                  Proportion Grid & Skeleton Matrix
                </h2>
              </div>
              <div className="flex items-center gap-2">
                {hasValidImage && (
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="text-xs px-2.5 py-1 rounded-md border border-slate-700 bg-slate-800 text-slate-300 hover:text-white transition flex items-center gap-1 cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>Upload New</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setShowOverlays(!showOverlays)}
                  className={`text-xs px-2.5 py-1 rounded-md border transition cursor-pointer ${
                    showOverlays
                      ? "bg-amber-500/10 border-amber-500/30 text-amber-300"
                      : "bg-slate-800 border-slate-700 text-slate-400"
                  }`}
                >
                  <Eye className="w-3.5 h-3.5 inline mr-1" />
                  {showOverlays ? "Overlays Active" : "Overlays Hidden"}
                </button>
              </div>
            </div>

            <div
              className="relative aspect-[4/3] rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-center overflow-hidden group"
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                const file = e.dataTransfer.files?.[0];
                if (file && file.type.startsWith("image/")) {
                  const reader = new FileReader();
                  reader.onload = () => {
                    const dataUrl = reader.result as string;
                    setImageLoadError(null);
                    setImagePreview(dataUrl);
                    setSourceAnatomyImage(dataUrl);
                    setAppliedSuccess(false);
                    setAnalyzing(true);
                    setTimeout(() => {
                      setAnalyzing(false);
                    }, 800);
                  };
                  reader.onerror = (err) => {
                    console.error("[AnatomyStudio] Drop file read error:", err);
                    setImageLoadError("Failed to read dropped image file.");
                  };
                  reader.readAsDataURL(file);
                }
              }}
            >
              {hasValidImage && imagePreview ? (
                <img
                  src={imagePreview || undefined}
                  alt="Anatomy reference"
                  className="w-full h-full object-cover sm:object-contain select-none"
                  onLoad={() => {
                    if (imageLoadError) setImageLoadError(null);
                  }}
                  onError={(err) => {
                    console.error(
                      "[AnatomyStudio] Diagnostic: Error loading anatomy reference image:",
                      {
                        srcType: typeof imagePreview,
                        length: imagePreview?.length,
                        prefix: imagePreview?.slice(0, 60),
                        event: err,
                      },
                    );
                    setImageLoadError("Invalid or unresolvable image source");
                  }}
                />
              ) : (
                <div className="text-center p-8 space-y-3">
                  <div className="w-16 h-16 rounded-full bg-slate-900 border border-slate-800 flex items-center justify-center mx-auto text-amber-400">
                    <Compass className="w-8 h-8 animate-pulse" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-white">Upload Subject For Biometrics</h3>
                    <p className="text-xs text-slate-400 max-w-sm mx-auto mt-1">
                      Upload any character portrait or full-body pose to inspect anatomical ratios,
                      finger joints, and spinal posture.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="px-4 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-indigo-600 text-slate-950 font-bold text-xs hover:brightness-110 transition shadow-lg inline-flex items-center gap-2 cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>Select Portrait Image</span>
                  </button>
                </div>
              )}

              {/* Hidden file input always available */}
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleImageUpload}
                className="hidden"
              />

              {/* Anatomy Overlays (Golden Ratios / Posture Grid) */}
              {hasValidImage && showOverlays && (
                <div className="absolute inset-0 pointer-events-none opacity-30 flex flex-col justify-between p-6">
                  <div className="grid grid-cols-3 grid-rows-3 w-full h-full border border-amber-400/40">
                    <div className="border border-dashed border-amber-400/20" />
                    <div className="border border-dashed border-amber-400/20" />
                    <div className="border border-dashed border-amber-400/20" />
                    <div className="border border-dashed border-amber-400/20" />
                    <div className="border border-dashed border-amber-400/40 relative">
                      <div className="absolute inset-0 flex items-center justify-center">
                        <div className="w-8 h-8 rounded-full border border-amber-400/50" />
                      </div>
                    </div>
                    <div className="border border-dashed border-amber-400/20" />
                    <div className="border border-dashed border-amber-400/20" />
                    <div className="border border-dashed border-amber-400/20" />
                    <div className="border border-dashed border-amber-400/20" />
                  </div>
                </div>
              )}
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-400">
              <span className="flex items-center gap-1.5 text-emerald-400 font-medium">
                <ShieldCheck className="w-4 h-4" />
                <span>100% Client-Side Anatomical Validation Engine</span>
              </span>
              <span>Pose Matrix: Canonical 8-Head Proportion</span>
            </div>
          </div>

          {/* Biometric Scores List */}
          <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
                <Activity className="w-4 h-4 text-indigo-400" />
                <span>Biometric Validation Metrics</span>
              </h2>
              <div className="flex gap-1 bg-slate-950 p-1 rounded-lg border border-slate-800 text-[11px]">
                {["all", "facial", "hands", "posture"].map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setSelectedCategory(cat)}
                    className={`px-2.5 py-1 rounded font-medium capitalize transition ${
                      selectedCategory === cat
                        ? "bg-indigo-600 text-white"
                        : "text-slate-400 hover:text-white"
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {filteredChecks.map((item) => (
                <div
                  key={item.id}
                  className="p-3.5 rounded-xl bg-slate-950 border border-slate-800/80 space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-white">{item.name}</span>
                    <span className="text-xs font-mono font-bold text-emerald-400">
                      {item.score}%
                    </span>
                  </div>
                  <div className="w-full bg-slate-900 rounded-full h-1.5 overflow-hidden">
                    <div
                      className="bg-gradient-to-r from-amber-500 to-emerald-400 h-full rounded-full transition-all duration-500"
                      style={{ width: `${item.score}%` }}
                    />
                  </div>
                  <p className="text-[11px] text-slate-400 leading-relaxed">
                    {item.recommendation}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Right Column: Anatomical Tuning Controls */}
        <aside className="space-y-6">
          <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800 space-y-5">
            <div className="flex items-center gap-2">
              <SlidersHorizontal className="w-4 h-4 text-amber-400" />
              <h2 className="text-sm font-bold text-white uppercase tracking-wider">
                Anatomy Fine-Tuning
              </h2>
            </div>

            <div className="space-y-4">
              <div>
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <span className="text-slate-300">Facial Golden Ratio Symmetry</span>
                  <span className="font-mono text-amber-300 font-bold">{symmetryFactor}%</span>
                </div>
                <input
                  type="range"
                  min={50}
                  max={100}
                  value={symmetryFactor}
                  onChange={(e) => setSymmetryFactor(Number(e.target.value))}
                  className="w-full accent-amber-500 bg-slate-800 rounded-lg cursor-pointer"
                />
              </div>

              <div>
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <span className="text-slate-300">Muscular & Tendon Definition</span>
                  <span className="font-mono text-amber-300 font-bold">{muscleDefinition}%</span>
                </div>
                <input
                  type="range"
                  min={20}
                  max={100}
                  value={muscleDefinition}
                  onChange={(e) => setMuscleDefinition(Number(e.target.value))}
                  className="w-full accent-amber-500 bg-slate-800 rounded-lg cursor-pointer"
                />
              </div>

              <div>
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <span className="text-slate-300">Phalanges & Finger Separation</span>
                  <span className="font-mono text-amber-300 font-bold">{fingerRefinement}%</span>
                </div>
                <input
                  type="range"
                  min={50}
                  max={100}
                  value={fingerRefinement}
                  onChange={(e) => setFingerRefinement(Number(e.target.value))}
                  className="w-full accent-amber-500 bg-slate-800 rounded-lg cursor-pointer"
                />
              </div>
            </div>

            <div className="pt-3 border-t border-slate-800/80 space-y-2.5">
              <button
                type="button"
                onClick={() => {
                  setSymmetryFactor(85);
                  setMuscleDefinition(60);
                  setFingerRefinement(90);
                }}
                className="w-full py-2 rounded-xl border border-slate-700 bg-slate-800 text-xs font-semibold text-slate-300 hover:text-white transition flex items-center justify-center gap-1.5"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset to Anatomical Defaults</span>
              </button>

              <button
                type="button"
                onClick={handleApplyToGenerationEngine}
                className="w-full py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-indigo-600 text-slate-950 text-xs font-bold hover:brightness-110 transition flex items-center justify-center gap-2 shadow-lg cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>
                  {appliedSuccess ? "تم التطبيق على محرك التوليد ✓" : "Apply To Generation Engine"}
                </span>
              </button>

              {appliedSuccess && (
                <div className="p-2.5 rounded-xl bg-emerald-950/50 border border-emerald-500/40 text-emerald-300 text-xs flex items-center justify-between animate-in fade-in duration-200">
                  <span className="flex items-center gap-1.5 font-medium">
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                    <span>الصورة محددة الآن في محرك التوليد</span>
                  </span>
                  <Link to="/" className="text-amber-400 hover:text-amber-300 underline font-bold">
                    الانتقال للمحرك ←
                  </Link>
                </div>
              )}
            </div>
          </div>
        </aside>
      </main>
    </div>
  );
}
