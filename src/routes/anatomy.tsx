import { createFileRoute, Link } from "@tanstack/react-router";
import { useState, useRef, useMemo } from "react";
import {
  ArrowLeft,
  BookOpen,
  Camera,
  Check,
  ChevronRight,
  Compass,
  Copy,
  Download,
  Eye,
  EyeOff,
  Globe,
  Layers,
  Maximize2,
  Palette,
  RotateCcw,
  Ruler,
  Sliders,
  Sparkles,
  Zap,
} from "lucide-react";

export const Route = createFileRoute("/anatomy")({
  head: () => ({
    meta: [
      { title: "AnatomaArt: Classical Figure Drawing & Anatomy Simulator" },
      {
        name: "description",
        content:
          "Academic Renaissance anatomical proportions, classical figure drawing simulator, and golden ratio study sandbox.",
      },
      { property: "og:title", content: "AnatomaArt: Classical Figure Drawing & Anatomy Simulator" },
      {
        property: "og:description",
        content:
          "Explore classical anatomical proportions, 8-head canons, and Renaissance figure drawing.",
      },
    ],
  }),
  component: AnatomySimulator,
});

// Classical Traditions / Regional Schools
interface SchoolStyle {
  id: string;
  name: string;
  region: string;
  flag: string;
  era: string;
  defaultHeads: number;
  goldenRatioWeight: number;
  description: string;
  aestheticNotes: string;
  strokeColor: string;
  hatchStyle: string;
  paperBg: string;
  paperName: string;
}

const CLASSICAL_SCHOOLS: SchoolStyle[] = [
  {
    id: "italian-renaissance",
    name: "Italian Renaissance (Florentine School)",
    region: "Florence & Rome, Italy",
    flag: "🇮🇹",
    era: "c. 1480 – 1540 (Da Vinci, Michelangelo)",
    defaultHeads: 8.0,
    goldenRatioWeight: 1.618,
    description:
      "Centering the 8-head Vitruvian canon, dynamic chiaroscuro, and rigorous muscular dissection.",
    aestheticNotes:
      "Warm sepia tones, delicate cross-hatching, and continuous flowing contour lines.",
    strokeColor: "#b45309", // Warm sepia / terracotta
    hatchStyle: "diagonal-dense",
    paperBg: "bg-[#1c1815]",
    paperName: "Renaissance Parchment",
  },
  {
    id: "french-academic",
    name: "French Academic (École des Beaux-Arts)",
    region: "Paris, France",
    flag: "🇫🇷",
    era: "c. 1820 – 1890 (Charles Bargue, Gérôme)",
    defaultHeads: 7.5,
    goldenRatioWeight: 1.55,
    description:
      "Sight-size method, precise geometric block-in (mise en carré), and pristine charcoal tonal gradation.",
    aestheticNotes:
      "Subtle silverpoint and graphite precision with clear planar facet transitions.",
    strokeColor: "#94a3b8", // Slate silver / graphite
    hatchStyle: "precision-parallel",
    paperBg: "bg-[#13161c]",
    paperName: "Beaux-Arts Vellum",
  },
  {
    id: "greek-classical",
    name: "Greek Classical (Polykleitean Canon)",
    region: "Argos & Athens, Greece",
    flag: "🇬🇷",
    era: "c. 450 – 320 BCE (Polykleitos, Lysippos)",
    defaultHeads: 8.5,
    goldenRatioWeight: 1.68,
    description:
      "Sculptural heroic canon, pronounced S-curve contrapposto, and mathematically ideal symmetry.",
    aestheticNotes:
      "Pentelic marble tones, rhythmic anatomical proportions, and athletic silhouette balance.",
    strokeColor: "#38bdf8", // Marble azure hint
    hatchStyle: "sculptural-contour",
    paperBg: "bg-[#0f172a]",
    paperName: "Attic Marble Ground",
  },
  {
    id: "german-renaissance",
    name: "German Renaissance (Dürer Anthropometry)",
    region: "Nuremberg, Germany",
    flag: "🇩🇪",
    era: "c. 1500 – 1528 (Albrecht Dürer)",
    defaultHeads: 8.0,
    goldenRatioWeight: 1.618,
    description:
      "Analytical coordinate grids, stereometric volumetric projections, and strict geometric analysis.",
    aestheticNotes:
      "Crisp black woodcut-inspired hatch lines and architectural projection coordinates.",
    strokeColor: "#e2e8f0", // Bone chalk
    hatchStyle: "coordinate-grid",
    paperBg: "bg-[#18181b]",
    paperName: "Nuremberg Charcoal Press",
  },
];

type PoseType = "contrapposto" | "vitruvian" | "cranium" | "athletic";

interface ClassicalStudy {
  id: string;
  title: string;
  artist: string;
  year: string;
  tradition: string;
  heads: number;
  pose: PoseType;
  description: string;
  thumbnailTag: string;
}

const CLASSICAL_STUDIES: ClassicalStudy[] = [
  {
    id: "study-vitruvian",
    title: "Vitruvian Proportions & Harmonic Geometries",
    artist: "Leonardo da Vinci",
    year: "1490",
    tradition: "italian-renaissance",
    heads: 8.0,
    pose: "vitruvian",
    description:
      "The golden ratio human coordinate system inscribed within circle and square geometries.",
    thumbnailTag: "Vitruvian Harmonics",
  },
  {
    id: "study-doryphoros",
    title: "Contrapposto Weight Shift & The Spearbearer",
    artist: "Polykleitos of Argos",
    year: "440 BCE",
    tradition: "greek-classical",
    heads: 8.5,
    pose: "contrapposto",
    description:
      "The definitive canon of dynamic physical equilibrium: weight-bearing leg paired with relaxed arm.",
    thumbnailTag: "Dynamic Equilibrium",
  },
  {
    id: "study-bargue",
    title: "École des Beaux-Arts Block-In Plates",
    artist: "Charles Bargue & Gérôme",
    year: "1868",
    tradition: "french-academic",
    heads: 7.5,
    pose: "contrapposto",
    description:
      "Sight-size anatomical reduction decomposing muscular topography into pristine planes.",
    thumbnailTag: "Sight-Size Method",
  },
  {
    id: "study-durer-grid",
    title: "Proportion Coordinates of the Cranium & Thorax",
    artist: "Albrecht Dürer",
    year: "1528",
    tradition: "german-renaissance",
    heads: 8.0,
    pose: "cranium",
    description:
      "Spatial stereometric projection of bone landmarks across Cartesian proportion planes.",
    thumbnailTag: "Geometric Projection",
  },
  {
    id: "study-michelangelo",
    title: "Pectoral & Torso Muscular Studies",
    artist: "Michelangelo Buonarroti",
    year: "1511",
    tradition: "italian-renaissance",
    heads: 8.2,
    pose: "athletic",
    description:
      "Heroic muscular volumes emphasizing the latissimus, thoracic cage, and iliac crest articulation.",
    thumbnailTag: "Muscular Tension",
  },
];

function AnatomySimulator() {
  // State configuration
  const [selectedSchoolId, setSelectedSchoolId] = useState<string>("italian-renaissance");
  const [pose, setPose] = useState<PoseType>("contrapposto");

  // Anatomical Sliders
  const [headUnits, setHeadUnits] = useState<number>(8.0);
  const [goldenRatioFactor, setGoldenRatioFactor] = useState<number>(1.618);
  const [shoulderWidth, setShoulderWidth] = useState<number>(1.1); // relative scale
  const [torsoLength, setTorsoLength] = useState<number>(1.0);
  const [perspectiveAngle, setPerspectiveAngle] = useState<number>(0); // -20 to +20 degrees tilt
  const [muscleVolume, setMuscleVolume] = useState<number>(1.0); // 0.7 to 1.3

  // Layer Visibility
  const [showSkeleton, setShowSkeleton] = useState<boolean>(true);
  const [showMuscles, setShowMuscles] = useState<boolean>(true);
  const [showGrid, setShowGrid] = useState<boolean>(true);
  const [showContours, setShowContours] = useState<boolean>(true);
  const [showLabels, setShowLabels] = useState<boolean>(true);
  const [paperTheme, setPaperTheme] = useState<"sepia" | "charcoal" | "blueprint" | "slate">(
    "sepia",
  );

  const [copiedCoords, setCopiedCoords] = useState(false);
  const svgRef = useRef<SVGSVGElement | null>(null);

  const activeSchool = useMemo(
    () => CLASSICAL_SCHOOLS.find((s) => s.id === selectedSchoolId) || CLASSICAL_SCHOOLS[0],
    [selectedSchoolId],
  );

  const handleApplyStudy = (study: ClassicalStudy) => {
    setSelectedSchoolId(study.tradition);
    setPose(study.pose);
    setHeadUnits(study.heads);
  };

  const handleResetSliders = () => {
    setHeadUnits(activeSchool.defaultHeads);
    setGoldenRatioFactor(activeSchool.goldenRatioWeight);
    setShoulderWidth(1.1);
    setTorsoLength(1.0);
    setPerspectiveAngle(0);
    setMuscleVolume(1.0);
  };

  const handleCopyCoordinates = () => {
    const coordsData = `=== AnatomaArt Classical Proportions ===
Style Tradition: ${activeSchool.name} (${activeSchool.region})
Canon Height: ${headUnits.toFixed(2)} Heads
Golden Ratio Factor (φ): ${goldenRatioFactor.toFixed(3)}
Shoulder/Hip Factor: ${shoulderWidth.toFixed(2)}x
Torso Scaling: ${torsoLength.toFixed(2)}x
Perspective Tilt: ${perspectiveAngle}°
Muscle Massing: ${muscleVolume.toFixed(2)}x
Pose: ${pose.toUpperCase()}
Generated via AnatomaArt Studio (AuraCraft.ai)`;

    navigator.clipboard.writeText(coordsData).then(() => {
      setCopiedCoords(true);
      setTimeout(() => setCopiedCoords(false), 3000);
    });
  };

  const handleDownloadSVG = () => {
    if (!svgRef.current) return;
    const serializer = new XMLSerializer();
    const source = serializer.serializeToString(svgRef.current);
    const blob = new Blob([source], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `anatoma-art-${pose}-${activeSchool.id}.svg`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  // Background visual themes
  const paperStyles = {
    sepia: "bg-[#181411] border-[#3f2e1e] text-[#d97706]",
    charcoal: "bg-[#111318] border-[#222734] text-[#94a3b8]",
    blueprint: "bg-[#0b172a] border-[#1e3a8a] text-[#38bdf8]",
    slate: "bg-[#131316] border-[#27272a] text-[#e2e8f0]",
  };

  // Canvas Geometry Math based on Sliders
  const canvasHeight = 640;
  const canvasWidth = 460;
  const cx = canvasWidth / 2;

  // Head height dynamically computed based on head count
  const headSize = Math.max(34, Math.min(54, (canvasHeight - 120) / headUnits));
  const headTop = 50 + perspectiveAngle * 1.2;
  const chinY = headTop + headSize;

  // Key proportional landmarks along the golden ratio spinal axis
  const shoulderY = chinY + headSize * 0.45;
  const nippleY = chinY + headSize * 1.05 * torsoLength;
  const navelY = chinY + headSize * 1.95 * torsoLength;
  const pelvisY = chinY + headSize * 2.85 * torsoLength;
  const kneeY = pelvisY + headSize * 2.1 * (goldenRatioFactor / 1.618);
  const ankleY = kneeY + headSize * 1.9 * (goldenRatioFactor / 1.618);

  const sw = 58 * shoulderWidth;
  const pw = 42 * (shoulderWidth * 0.85);

  return (
    <div className="bg-slate-950 text-slate-100 min-h-screen font-sans">
      {/* Top Header */}
      <header className="border-b border-slate-800 bg-slate-900/90 backdrop-blur sticky top-0 z-50 px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Link
            to="/"
            className="w-10 h-10 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 flex items-center justify-center transition border border-slate-700"
            title="Back to AuraCraft Studio"
          >
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <div>
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-amber-500 animate-pulse" />
              <h1 className="font-extrabold text-lg text-white tracking-tight flex items-center gap-2">
                AnatomaArt
                <span className="text-xs px-2 py-0.5 rounded-md bg-amber-500/20 text-amber-300 font-mono border border-amber-500/30">
                  Academic Canon
                </span>
              </h1>
            </div>
            <p className="text-xs text-slate-400">
              Classical Figure Drawing & Anatomy Simulator • Renaissance Proportions & Golden Ratio
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <Link
            to="/gallery"
            className="px-3.5 py-1.5 rounded-xl border border-slate-800 bg-slate-900 text-slate-300 text-xs hover:text-white transition flex items-center gap-1.5"
          >
            <span>🖼️ Gallery</span>
          </Link>
          <Link
            to="/workspace"
            className="px-3.5 py-1.5 rounded-xl border border-slate-800 bg-slate-900 text-slate-300 text-xs hover:text-white transition flex items-center gap-1.5"
          >
            <span>🎨 Workspace</span>
          </Link>
          <button
            onClick={handleCopyCoordinates}
            className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs text-amber-300 border border-amber-500/30 font-mono flex items-center gap-1.5 transition"
          >
            {copiedCoords ? (
              <Check className="w-3.5 h-3.5 text-emerald-400" />
            ) : (
              <Copy className="w-3.5 h-3.5" />
            )}
            <span>{copiedCoords ? "Coords Copied" : "Copy φ Coordinates"}</span>
          </button>
          <button
            onClick={handleDownloadSVG}
            className="px-4 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold shadow-md transition flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export SVG</span>
          </button>
        </div>
      </header>

      {/* Main Workspace Layout */}
      <main className="max-w-7xl mx-auto px-6 py-8 space-y-8">
        {/* Intro Banner */}
        <section className="p-6 rounded-2xl bg-gradient-to-r from-amber-950/40 via-slate-900 to-slate-950 border border-amber-900/40 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <div className="flex items-center gap-2">
              <Compass className="w-4 h-4 text-amber-400" />
              <span className="text-xs font-mono font-semibold text-amber-400 uppercase tracking-wider">
                V_Anatomy • Spatial Golden Ratio Coordinates
              </span>
            </div>
            <h2 className="text-2xl font-bold text-white tracking-tight">
              Classical Academic Figure Drawing & Anatomy Simulator
            </h2>
            <p className="text-xs text-slate-300 leading-relaxed">
              Explore historic human proportion canons from the Italian Renaissance to French
              Academic workshops. Adjust harmonic cranial units, skeletal armatures, and muscular
              volumes on an interactive vector canvas.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 bg-slate-950/80 p-3 rounded-xl border border-slate-800 text-xs">
            <div className="flex items-center gap-1.5 text-amber-300 font-mono font-bold pr-2 border-r border-slate-800">
              <Zap className="w-3.5 h-3.5 text-amber-400" />
              <span>φ = {goldenRatioFactor.toFixed(3)}</span>
            </div>
            <div className="text-slate-400 font-mono">
              Canon: <span className="text-white font-bold">{headUnits.toFixed(1)} Heads</span>
            </div>
            <div className="text-slate-400 font-mono">
              Tradition:{" "}
              <span className="text-white font-bold">
                {activeSchool.flag} {activeSchool.name.split(" ")[0]}
              </span>
            </div>
          </div>
        </section>

        {/* 3-Column Core Sandbox Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Column: Classical Schools & Historical Styles (3 cols) */}
          <div className="lg:col-span-3 space-y-5">
            <div className="p-4 rounded-2xl bg-slate-900/90 border border-slate-800 space-y-4">
              <div className="flex items-center gap-2 text-white font-bold text-sm">
                <Globe className="w-4 h-4 text-amber-400" />
                <span>Country of Origin & Tradition</span>
              </div>
              <p className="text-xs text-slate-400">
                Select a classical academic tradition to configure anatomical canons, hatching, and
                palette.
              </p>

              <div className="space-y-2">
                {CLASSICAL_SCHOOLS.map((school) => {
                  const isSelected = school.id === selectedSchoolId;
                  return (
                    <button
                      key={school.id}
                      onClick={() => {
                        setSelectedSchoolId(school.id);
                        setHeadUnits(school.defaultHeads);
                        setGoldenRatioFactor(school.goldenRatioWeight);
                      }}
                      className={`w-full text-left p-3 rounded-xl border transition flex flex-col gap-1.5 ${
                        isSelected
                          ? "bg-amber-950/40 border-amber-500/60 shadow-md shadow-amber-950/30"
                          : "bg-slate-950/60 border-slate-800/80 hover:border-slate-700 hover:bg-slate-900"
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2 font-semibold text-xs text-white">
                          <span className="text-base">{school.flag}</span>
                          <span>{school.name}</span>
                        </div>
                        {isSelected && <Check className="w-3.5 h-3.5 text-amber-400" />}
                      </div>
                      <span className="text-[10px] text-amber-400 font-mono">{school.era}</span>
                      <p className="text-[11px] text-slate-400 leading-snug line-clamp-2">
                        {school.description}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Pose & Archetype Selection */}
            <div className="p-4 rounded-2xl bg-slate-900/90 border border-slate-800 space-y-3">
              <div className="flex items-center justify-between text-white font-bold text-sm">
                <div className="flex items-center gap-2">
                  <Ruler className="w-4 h-4 text-amber-400" />
                  <span>Classical Pose</span>
                </div>
                <span className="text-[10px] text-amber-400 font-mono uppercase">{pose}</span>
              </div>

              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    { id: "contrapposto", label: "Contrapposto", desc: "Weight-shift S-curve" },
                    { id: "vitruvian", label: "Vitruvian", desc: "Circle & square canon" },
                    { id: "cranium", label: "Cranium & Head", desc: "Planes & cranial axis" },
                    { id: "athletic", label: "Athletic Dynamic", desc: "Muscular tension" },
                  ] as const
                ).map((p) => (
                  <button
                    key={p.id}
                    onClick={() => setPose(p.id)}
                    className={`p-2.5 rounded-xl border text-left transition ${
                      pose === p.id
                        ? "bg-amber-600/20 border-amber-500 text-white font-bold"
                        : "bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200"
                    }`}
                  >
                    <div className="text-xs font-semibold">{p.label}</div>
                    <div className="text-[10px] text-slate-500">{p.desc}</div>
                  </button>
                ))}
              </div>
            </div>

            {/* Canvas Ground Theme */}
            <div className="p-4 rounded-2xl bg-slate-900/90 border border-slate-800 space-y-3">
              <div className="flex items-center gap-2 text-white font-bold text-sm">
                <Palette className="w-4 h-4 text-amber-400" />
                <span>Paper & Ground Texture</span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    { id: "sepia", name: "Sepia Parchment" },
                    { id: "charcoal", name: "Slate Charcoal" },
                    { id: "blueprint", name: "Academic Indigo" },
                    { id: "slate", name: "Dark Marble" },
                  ] as const
                ).map((t) => (
                  <button
                    key={t.id}
                    onClick={() => setPaperTheme(t.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition ${
                      paperTheme === t.id
                        ? "border-amber-500 bg-amber-500/10 text-amber-300"
                        : "border-slate-800 bg-slate-950 text-slate-400 hover:text-slate-200"
                    }`}
                  >
                    {t.name}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Center Column: Interactive Vector Canvas Simulator (6 cols) */}
          <div className="lg:col-span-6 space-y-4">
            <div
              className={`rounded-2xl border p-5 shadow-2xl relative overflow-hidden transition-all duration-300 flex flex-col items-center justify-center ${paperStyles[paperTheme]}`}
            >
              {/* Canvas Upper Toolbar */}
              <div className="w-full flex items-center justify-between pb-3 border-b border-slate-800/80 mb-2">
                <div className="flex items-center gap-2 text-xs font-mono">
                  <span className="font-bold text-white tracking-wide">
                    {activeSchool.name.split("(")[0]}
                  </span>
                  <span className="text-slate-500">•</span>
                  <span className="text-amber-400">{headUnits.toFixed(1)} Heads Canon</span>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => setShowGrid(!showGrid)}
                    className={`p-1.5 rounded-lg text-xs transition border ${
                      showGrid
                        ? "bg-amber-500/20 text-amber-300 border-amber-500/40"
                        : "bg-slate-900 text-slate-500 border-slate-800"
                    }`}
                    title="Toggle Proportional Grid"
                  >
                    <Ruler className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => setShowSkeleton(!showSkeleton)}
                    className={`p-1.5 rounded-lg text-xs transition border ${
                      showSkeleton
                        ? "bg-amber-500/20 text-amber-300 border-amber-500/40"
                        : "bg-slate-900 text-slate-500 border-slate-800"
                    }`}
                    title="Toggle Skeletal Armature"
                  >
                    <Compass className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => setShowMuscles(!showMuscles)}
                    className={`p-1.5 rounded-lg text-xs transition border ${
                      showMuscles
                        ? "bg-amber-500/20 text-amber-300 border-amber-500/40"
                        : "bg-slate-900 text-slate-500 border-slate-800"
                    }`}
                    title="Toggle Muscular Volumes"
                  >
                    <Layers className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => setShowLabels(!showLabels)}
                    className={`p-1.5 rounded-lg text-xs transition border ${
                      showLabels
                        ? "bg-amber-500/20 text-amber-300 border-amber-500/40"
                        : "bg-slate-900 text-slate-500 border-slate-800"
                    }`}
                    title="Toggle Anatomical Landmarks"
                  >
                    {showLabels ? (
                      <Eye className="w-3.5 h-3.5" />
                    ) : (
                      <EyeOff className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>
              </div>

              {/* Responsive SVG Canvas */}
              <div className="w-full flex justify-center py-2 relative">
                <svg
                  ref={svgRef}
                  viewBox={`0 0 ${canvasWidth} ${canvasHeight}`}
                  className="w-full max-w-[460px] h-auto select-none"
                  style={{
                    filter: "drop-shadow(0 10px 15px rgba(0,0,0,0.4))",
                  }}
                >
                  <defs>
                    {/* Cross-hatch pattern */}
                    <pattern
                      id="hatch-pattern"
                      width="8"
                      height="8"
                      patternTransform="rotate(45 0 0)"
                      patternUnits="userSpaceOnUse"
                    >
                      <line
                        x1="0"
                        y1="0"
                        x2="0"
                        y2="8"
                        stroke={activeSchool.strokeColor}
                        strokeWidth="0.75"
                        strokeOpacity="0.25"
                      />
                    </pattern>

                    {/* Radial muscle shader */}
                    <radialGradient id="muscle-gradient" cx="50%" cy="50%" r="50%">
                      <stop offset="0%" stopColor={activeSchool.strokeColor} stopOpacity="0.28" />
                      <stop offset="100%" stopColor={activeSchool.strokeColor} stopOpacity="0.04" />
                    </radialGradient>

                    {/* Vitruvian circle/square stroke */}
                    <linearGradient id="gold-stroke" x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" stopColor="#f59e0b" stopOpacity="0.8" />
                      <stop offset="100%" stopColor="#d97706" stopOpacity="0.3" />
                    </linearGradient>
                  </defs>

                  {/* Vitruvian Circle & Square (when Vitruvian pose is active) */}
                  {pose === "vitruvian" && (
                    <g className="transition-opacity duration-300">
                      {/* Harmonic Circle */}
                      <circle
                        cx={cx}
                        cy={navelY}
                        r={canvasHeight * 0.44}
                        fill="none"
                        stroke="url(#gold-stroke)"
                        strokeWidth="1.2"
                        strokeDasharray="4 3"
                        opacity="0.6"
                      />
                      {/* Harmonic Square */}
                      <rect
                        x={cx - canvasHeight * 0.4}
                        y={headTop}
                        width={canvasHeight * 0.8}
                        height={ankleY - headTop + 30}
                        fill="none"
                        stroke="url(#gold-stroke)"
                        strokeWidth="1"
                        strokeDasharray="6 4"
                        opacity="0.45"
                      />
                    </g>
                  )}

                  {/* Background Golden Ratio Proportion Lines (8-Head Divisions) */}
                  {showGrid && (
                    <g className="font-mono text-[9px]" opacity="0.7">
                      {Array.from({ length: Math.round(headUnits) + 1 }).map((_, i) => {
                        const y = headTop + i * headSize;
                        const labels = [
                          "0. Cranium Vertex",
                          "1. Chin & Jawline",
                          "2. Pectoral line / Nipples",
                          "3. Navel / Waist (φ ratio)",
                          "4. Pubic Symphysis (Midpoint)",
                          "5. Mid-Thigh",
                          "6. Inferior Patella (Knee)",
                          "7. Lower Tibia",
                          "8. Sole of Heel",
                          "9. Heroic Extended Axis",
                        ];
                        return (
                          <g key={i} className="transition-all duration-300">
                            <line
                              x1={20}
                              y1={y}
                              x2={canvasWidth - 20}
                              y2={y}
                              stroke="#64748b"
                              strokeWidth="0.6"
                              strokeDasharray="2 4"
                              opacity={i === 4 || i === 0 ? "0.8" : "0.35"}
                            />
                            <text
                              x={24}
                              y={y - 3}
                              fill="#94a3b8"
                              className="text-[8px] font-mono tracking-tighter"
                            >
                              H{i} • {labels[i] || `Head Unit ${i}`}
                            </text>
                          </g>
                        );
                      })}

                      {/* Golden Ratio φ Horizontal Indicator */}
                      <line
                        x1={20}
                        y1={navelY}
                        x2={canvasWidth - 20}
                        y2={navelY}
                        stroke="#f59e0b"
                        strokeWidth="1.2"
                        strokeDasharray="3 3"
                      />
                      <text
                        x={canvasWidth - 95}
                        y={navelY - 4}
                        fill="#f59e0b"
                        className="text-[9px] font-bold font-mono"
                      >
                        Golden Section (φ)
                      </text>
                    </g>
                  )}

                  {/* ================= SKELETAL ARMATURE LAYER ================= */}
                  {showSkeleton && (
                    <g stroke={activeSchool.strokeColor} strokeWidth="1.5" fill="none">
                      {/* Spine Curvature (Dynamic Contrapposto S-Curve) */}
                      {pose === "contrapposto" ? (
                        <path
                          d={`M ${cx} ${chinY} Q ${cx - 12} ${(chinY + pelvisY) / 2}, ${cx + 8} ${pelvisY}`}
                          strokeWidth="2"
                          strokeDasharray="3 2"
                          opacity="0.8"
                        />
                      ) : (
                        <line
                          x1={cx}
                          y1={chinY}
                          x2={cx}
                          y2={pelvisY}
                          strokeWidth="2"
                          strokeDasharray="3 2"
                          opacity="0.8"
                        />
                      )}

                      {/* Cranium & Jaw Skeleton */}
                      <ellipse
                        cx={cx}
                        cy={headTop + headSize * 0.45}
                        rx={headSize * 0.38}
                        ry={headSize * 0.48}
                        strokeWidth="1.5"
                        opacity="0.9"
                      />
                      {/* Jawline contour */}
                      <path
                        d={`M ${cx - headSize * 0.3} ${headTop + headSize * 0.55} 
                            L ${cx - headSize * 0.2} ${chinY} 
                            L ${cx + headSize * 0.2} ${chinY} 
                            L ${cx + headSize * 0.3} ${headTop + headSize * 0.55}`}
                        strokeWidth="1.2"
                      />

                      {/* Clavicle & Shoulder Axis */}
                      <line
                        x1={cx - sw}
                        y1={shoulderY + (pose === "contrapposto" ? 6 : 0)}
                        x2={cx + sw}
                        y2={shoulderY - (pose === "contrapposto" ? 6 : 0)}
                        strokeWidth="2.2"
                      />

                      {/* Ribcage / Thorax Oval */}
                      <ellipse
                        cx={cx + (pose === "contrapposto" ? -4 : 0)}
                        cy={(shoulderY + navelY) / 2}
                        rx={sw * 0.72}
                        ry={(navelY - shoulderY) * 0.52}
                        strokeWidth="1.3"
                        strokeDasharray="4 2"
                        opacity="0.65"
                      />

                      {/* Pelvic Basin (Tilted opposite to shoulders in Contrapposto) */}
                      <path
                        d={`M ${cx - pw} ${pelvisY - (pose === "contrapposto" ? 6 : 0)}
                            Q ${cx} ${pelvisY + 18}, ${cx + pw} ${pelvisY + (pose === "contrapposto" ? 6 : 0)}
                            L ${cx} ${pelvisY + 28} Z`}
                        strokeWidth="1.4"
                        opacity="0.75"
                      />

                      {/* Leg Bone Vectors */}
                      {pose === "contrapposto" ? (
                        <>
                          {/* Weight-bearing Left Leg (straight, carrying load) */}
                          <line
                            x1={cx - pw * 0.6}
                            y1={pelvisY + 12}
                            x2={cx - 16}
                            y2={kneeY}
                            strokeWidth="2"
                          />
                          <line
                            x1={cx - 16}
                            y1={kneeY}
                            x2={cx - 18}
                            y2={ankleY}
                            strokeWidth="1.8"
                          />
                          {/* Relaxed Right Leg (bent outward, relaxed) */}
                          <line
                            x1={cx + pw * 0.6}
                            y1={pelvisY + 4}
                            x2={cx + 36}
                            y2={kneeY + 8}
                            strokeWidth="1.8"
                            strokeDasharray="3 2"
                          />
                          <line
                            x1={cx + 36}
                            y1={kneeY + 8}
                            x2={cx + 44}
                            y2={ankleY}
                            strokeWidth="1.6"
                          />
                        </>
                      ) : (
                        <>
                          {/* Symmetrical / Vitruvian Legs */}
                          <line
                            x1={cx - pw * 0.6}
                            y1={pelvisY + 14}
                            x2={pose === "vitruvian" ? cx - 64 : cx - 26}
                            y2={kneeY}
                            strokeWidth="2"
                          />
                          <line
                            x1={pose === "vitruvian" ? cx - 64 : cx - 26}
                            y1={kneeY}
                            x2={pose === "vitruvian" ? cx - 96 : cx - 28}
                            y2={ankleY}
                            strokeWidth="1.8"
                          />
                          <line
                            x1={cx + pw * 0.6}
                            y1={pelvisY + 14}
                            x2={pose === "vitruvian" ? cx + 64 : cx + 26}
                            y2={kneeY}
                            strokeWidth="2"
                          />
                          <line
                            x1={pose === "vitruvian" ? cx + 64 : cx + 26}
                            y1={kneeY}
                            x2={pose === "vitruvian" ? cx + 96 : cx + 28}
                            y2={ankleY}
                            strokeWidth="1.8"
                          />
                        </>
                      )}

                      {/* Arm Bone Vectors */}
                      {pose === "vitruvian" ? (
                        <>
                          {/* Outstretched Arms in Da Vinci Proportions */}
                          <line
                            x1={cx - sw}
                            y1={shoulderY}
                            x2={cx - sw - 75}
                            y2={shoulderY - 24}
                            strokeWidth="1.8"
                          />
                          <line
                            x1={cx - sw - 75}
                            y1={shoulderY - 24}
                            x2={cx - sw - 145}
                            y2={shoulderY - 48}
                            strokeWidth="1.6"
                          />
                          <line
                            x1={cx + sw}
                            y1={shoulderY}
                            x2={cx + sw + 75}
                            y2={shoulderY - 24}
                            strokeWidth="1.8"
                          />
                          <line
                            x1={cx + sw + 75}
                            y1={shoulderY - 24}
                            x2={cx + sw + 145}
                            y2={shoulderY - 48}
                            strokeWidth="1.6"
                          />
                        </>
                      ) : (
                        <>
                          {/* Classical Relaxed Arms */}
                          <line
                            x1={cx - sw}
                            y1={shoulderY}
                            x2={cx - sw - 14}
                            y2={(shoulderY + navelY) / 2 + 10}
                            strokeWidth="1.8"
                          />
                          <line
                            x1={cx - sw - 14}
                            y1={(shoulderY + navelY) / 2 + 10}
                            x2={cx - sw - 12}
                            y2={pelvisY + 24}
                            strokeWidth="1.6"
                          />
                          <line
                            x1={cx + sw}
                            y1={shoulderY}
                            x2={cx + sw + 14}
                            y2={(shoulderY + navelY) / 2 + 10}
                            strokeWidth="1.8"
                          />
                          <line
                            x1={cx + sw + 14}
                            y1={(shoulderY + navelY) / 2 + 10}
                            x2={cx + sw + 12}
                            y2={pelvisY + 24}
                            strokeWidth="1.6"
                          />
                        </>
                      )}
                    </g>
                  )}

                  {/* ================= MUSCULAR VOLUMES LAYER ================= */}
                  {showMuscles && (
                    <g
                      fill="url(#muscle-gradient)"
                      stroke={activeSchool.strokeColor}
                      strokeWidth="1.2"
                    >
                      {/* Pectoralis Major Plates */}
                      <path
                        d={`M ${cx - sw * 0.75} ${shoulderY + 6}
                            Q ${cx - sw * 0.3} ${nippleY + 4 * muscleVolume}, ${cx - 4} ${nippleY - 6}
                            L ${cx - 4} ${shoulderY + 12}
                            Z`}
                        opacity="0.7"
                      />
                      <path
                        d={`M ${cx + sw * 0.75} ${shoulderY + 6}
                            Q ${cx + sw * 0.3} ${nippleY + 4 * muscleVolume}, ${cx + 4} ${nippleY - 6}
                            L ${cx + 4} ${shoulderY + 12}
                            Z`}
                        opacity="0.7"
                      />

                      {/* Deltoids (Shoulder Muscular Caps) */}
                      <ellipse
                        cx={cx - sw}
                        cy={shoulderY + 10}
                        rx={14 * muscleVolume}
                        ry={20 * muscleVolume}
                        opacity="0.65"
                      />
                      <ellipse
                        cx={cx + sw}
                        cy={shoulderY + 10}
                        rx={14 * muscleVolume}
                        ry={20 * muscleVolume}
                        opacity="0.65"
                      />

                      {/* Rectus Abdominis (6-Pack Geometric Facets) */}
                      <rect
                        x={cx - 16 * muscleVolume}
                        y={nippleY}
                        width={32 * muscleVolume}
                        height={(navelY - nippleY) * 0.9}
                        rx="4"
                        fill="url(#hatch-pattern)"
                        stroke={activeSchool.strokeColor}
                        strokeWidth="1"
                        opacity="0.75"
                      />

                      {/* Quadriceps Femoris (Thigh muscle volume) */}
                      <ellipse
                        cx={cx - 22}
                        cy={(pelvisY + kneeY) / 2}
                        rx={18 * muscleVolume}
                        ry={(kneeY - pelvisY) * 0.38}
                        opacity="0.55"
                      />
                      <ellipse
                        cx={cx + 26}
                        cy={(pelvisY + kneeY) / 2}
                        rx={18 * muscleVolume}
                        ry={(kneeY - pelvisY) * 0.38}
                        opacity="0.55"
                      />
                    </g>
                  )}

                  {/* ================= CONTOUR & CROSS-HATCHING ================= */}
                  {showContours && (
                    <g
                      stroke={activeSchool.strokeColor}
                      strokeWidth="1.4"
                      fill="none"
                      opacity="0.85"
                    >
                      {/* Torso Silhouette Contour Line */}
                      <path
                        d={`M ${cx - sw} ${shoulderY}
                            C ${cx - sw - 4} ${(shoulderY + nippleY) / 2}, ${cx - pw * 0.8} ${navelY}, ${cx - pw} ${pelvisY}
                            Q ${cx - 30} ${kneeY}, ${cx - 22} ${ankleY}
                            M ${cx + sw} ${shoulderY}
                            C ${cx + sw + 4} ${(shoulderY + nippleY) / 2}, ${cx + pw * 0.8} ${navelY}, ${cx + pw} ${pelvisY}
                            Q ${cx + 34} ${kneeY}, ${cx + 24} ${ankleY}`}
                        strokeWidth="1.6"
                      />
                    </g>
                  )}

                  {/* ================= ANATOMICAL LANDMARK PINS ================= */}
                  {showLabels && (
                    <g className="font-mono text-[8px]" fill="#f59e0b">
                      {[
                        { label: "Cranium", x: cx + headSize * 0.45, y: headTop + headSize * 0.4 },
                        { label: "Acromion", x: cx + sw + 4, y: shoulderY },
                        { label: "Sternum", x: cx + 8, y: (shoulderY + nippleY) / 2 },
                        { label: "Iliac Crest", x: cx + pw + 6, y: pelvisY },
                        { label: "Patella", x: cx - 38, y: kneeY },
                        { label: "Malleolus", x: cx - 40, y: ankleY },
                      ].map((pin, idx) => (
                        <g key={idx} className="transition-all duration-300">
                          <circle cx={pin.x} cy={pin.y} r="2.5" fill="#f59e0b" />
                          <line
                            x1={pin.x}
                            y1={pin.y}
                            x2={pin.x + 12}
                            y2={pin.y - 6}
                            stroke="#f59e0b"
                            strokeWidth="0.75"
                          />
                          <text x={pin.x + 16} y={pin.y - 4} fill="#fbbf24">
                            {pin.label}
                          </text>
                        </g>
                      ))}
                    </g>
                  )}
                </svg>
              </div>

              {/* Bottom Canvas Footer / Ratio Metric */}
              <div className="w-full flex items-center justify-between pt-3 border-t border-slate-800/80 mt-2 text-[11px] text-slate-400 font-mono">
                <span>Tradition: {activeSchool.region}</span>
                <span className="text-amber-400 font-semibold">
                  M_proportions: [φ={goldenRatioFactor.toFixed(3)}, 1/φ=
                  {(1 / goldenRatioFactor).toFixed(3)}]
                </span>
              </div>
            </div>
          </div>

          {/* Right Column: Anatomical Sliders & Live Modifiers (3 cols) */}
          <div className="lg:col-span-3 space-y-5">
            <div className="p-4 rounded-2xl bg-slate-900/90 border border-slate-800 space-y-4">
              <div className="flex items-center justify-between text-white font-bold text-sm">
                <div className="flex items-center gap-2">
                  <Sliders className="w-4 h-4 text-amber-400" />
                  <span>Anatomical Sliders</span>
                </div>
                <button
                  onClick={handleResetSliders}
                  className="text-[10px] text-slate-400 hover:text-amber-300 transition flex items-center gap-1"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Reset</span>
                </button>
              </div>

              {/* Height / Canon Head Units Slider */}
              <div className="space-y-1.5">
                <div className="flex justify-between text-xs">
                  <span className="text-slate-300 font-medium">Height (Head Canon):</span>
                  <span className="font-mono text-amber-400 font-bold">
                    {headUnits.toFixed(1)} Heads
                  </span>
                </div>
                <input
                  type="range"
                  min="7.0"
                  max="9.0"
                  step="0.1"
                  value={headUnits}
                  onChange={(e) => setHeadUnits(parseFloat(e.target.value))}
                  className="w-full accent-amber-500 bg-slate-950 rounded-lg cursor-pointer h-1.5"
                />
                <div className="flex justify-between text-[10px] text-slate-500 font-mono">
                  <span>7.0 (Realistic)</span>
                  <span>8.0 (Renaissance)</span>
                  <span>9.0 (Heroic)</span>
                </div>
              </div>

              {/* Golden Ratio φ Proportion Factor */}
              <div className="space-y-1.5">
                <div className="flex justify-between text-xs">
                  <span className="text-slate-300 font-medium">Golden Ratio (φ):</span>
                  <span className="font-mono text-amber-400 font-bold">
                    {goldenRatioFactor.toFixed(3)}
                  </span>
                </div>
                <input
                  type="range"
                  min="1.450"
                  max="1.750"
                  step="0.005"
                  value={goldenRatioFactor}
                  onChange={(e) => setGoldenRatioFactor(parseFloat(e.target.value))}
                  className="w-full accent-amber-500 bg-slate-950 rounded-lg cursor-pointer h-1.5"
                />
                <p className="text-[10px] text-slate-400 leading-tight">
                  Navel to height ratio optimization ensuring golden harmonic coordinates.
                </p>
              </div>

              {/* Shoulder to Hip Ratio */}
              <div className="space-y-1.5">
                <div className="flex justify-between text-xs">
                  <span className="text-slate-300 font-medium">Shoulder / Thorax Width:</span>
                  <span className="font-mono text-amber-400 font-bold">
                    {shoulderWidth.toFixed(2)}x
                  </span>
                </div>
                <input
                  type="range"
                  min="0.80"
                  max="1.40"
                  step="0.05"
                  value={shoulderWidth}
                  onChange={(e) => setShoulderWidth(parseFloat(e.target.value))}
                  className="w-full accent-amber-500 bg-slate-950 rounded-lg cursor-pointer h-1.5"
                />
              </div>

              {/* Torso Length Scaling */}
              <div className="space-y-1.5">
                <div className="flex justify-between text-xs">
                  <span className="text-slate-300 font-medium">Torso Scaling:</span>
                  <span className="font-mono text-amber-400 font-bold">
                    {torsoLength.toFixed(2)}x
                  </span>
                </div>
                <input
                  type="range"
                  min="0.85"
                  max="1.25"
                  step="0.05"
                  value={torsoLength}
                  onChange={(e) => setTorsoLength(parseFloat(e.target.value))}
                  className="w-full accent-amber-500 bg-slate-950 rounded-lg cursor-pointer h-1.5"
                />
              </div>

              {/* Perspective Angle / Tilt */}
              <div className="space-y-1.5">
                <div className="flex justify-between text-xs">
                  <span className="text-slate-300 font-medium">Perspective Tilt:</span>
                  <span className="font-mono text-amber-400 font-bold">{perspectiveAngle}°</span>
                </div>
                <input
                  type="range"
                  min="-15"
                  max="15"
                  step="1"
                  value={perspectiveAngle}
                  onChange={(e) => setPerspectiveAngle(parseInt(e.target.value))}
                  className="w-full accent-amber-500 bg-slate-950 rounded-lg cursor-pointer h-1.5"
                />
                <div className="flex justify-between text-[10px] text-slate-500 font-mono">
                  <span>Worm's Eye (-15°)</span>
                  <span>Level (0°)</span>
                  <span>Bird's Eye (+15°)</span>
                </div>
              </div>

              {/* Muscular Massing / Myology */}
              <div className="space-y-1.5">
                <div className="flex justify-between text-xs">
                  <span className="text-slate-300 font-medium">Muscular Massing:</span>
                  <span className="font-mono text-amber-400 font-bold">
                    {muscleVolume.toFixed(2)}x
                  </span>
                </div>
                <input
                  type="range"
                  min="0.70"
                  max="1.30"
                  step="0.05"
                  value={muscleVolume}
                  onChange={(e) => setMuscleVolume(parseFloat(e.target.value))}
                  className="w-full accent-amber-500 bg-slate-950 rounded-lg cursor-pointer h-1.5"
                />
              </div>
            </div>

            {/* Academic Notes Card */}
            <div className="p-4 rounded-2xl bg-amber-950/20 border border-amber-900/40 space-y-2">
              <div className="flex items-center gap-2 text-amber-400 font-bold text-xs">
                <BookOpen className="w-3.5 h-3.5" />
                <span>Academic Canon Insights</span>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">
                {activeSchool.aestheticNotes}
              </p>
              <div className="pt-2 border-t border-amber-900/40 flex items-center justify-between text-[10px] text-amber-400 font-mono">
                <span>Tradition: {activeSchool.region}</span>
                <span>φ Factor: {activeSchool.goldenRatioWeight}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Gallery Section: Classical Academic Anatomy Studies */}
        <section className="space-y-4 pt-6 border-t border-slate-800">
          <div className="flex items-center justify-between">
            <div className="space-y-1">
              <h3 className="text-xl font-bold text-white tracking-tight flex items-center gap-2">
                <BookOpen className="w-5 h-5 text-amber-400" />
                <span>Gallery of Classical Academic Anatomy Studies</span>
              </h3>
              <p className="text-xs text-slate-400">
                Master plates from Renaissance workshops and academic ateliers. Click any study to
                load its parameters.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            {CLASSICAL_STUDIES.map((study) => {
              const matchedSchool = CLASSICAL_SCHOOLS.find((s) => s.id === study.tradition);
              return (
                <div
                  key={study.id}
                  className="p-4 rounded-xl bg-slate-900/70 border border-slate-800 hover:border-amber-500/60 transition group flex flex-col justify-between space-y-3 cursor-pointer"
                  onClick={() => handleApplyStudy(study)}
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-amber-500/10 text-amber-300 border border-amber-500/20">
                        {study.thumbnailTag}
                      </span>
                      <span className="text-xs">{matchedSchool?.flag}</span>
                    </div>
                    <h4 className="font-bold text-sm text-white group-hover:text-amber-300 transition line-clamp-2">
                      {study.title}
                    </h4>
                    <p className="text-[11px] text-slate-400 font-medium">
                      {study.artist}, <span className="text-slate-500">{study.year}</span>
                    </p>
                    <p className="text-[11px] text-slate-400 leading-snug line-clamp-3">
                      {study.description}
                    </p>
                  </div>

                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      handleApplyStudy(study);
                    }}
                    className="w-full py-1.5 rounded-lg bg-slate-800 group-hover:bg-amber-600 text-slate-200 group-hover:text-white text-xs font-semibold transition flex items-center justify-center gap-1"
                  >
                    <span>Load Canon</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      </main>
    </div>
  );
}
