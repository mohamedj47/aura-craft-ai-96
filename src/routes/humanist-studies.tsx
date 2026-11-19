import { createFileRoute, Link } from "@tanstack/react-router";
import { useState, useRef, type PointerEvent } from "react";
import { ZoomIn, ZoomOut, RotateCcw, Eye, EyeOff, BookOpen, Crosshair } from "lucide-react";
import elegyMainImg from "@/assets/images/humanist_elegy_main_1794935325139.jpg";
import draperyDetailImg from "@/assets/images/humanist_drapery_detail_1794935326116.jpg";
import vanitasMotifImg from "@/assets/images/humanist_vanitas_motif_1794935326198.jpg";

export const Route = createFileRoute("/humanist-studies")({
  head: () => ({
    meta: [
      { title: "Humanist Artistry Studies — Classical Figure & Chiaroscuro Archive | AuraCraft" },
      {
        name: "description",
        content:
          "Archival exhibition canvas for humanist figure studies, classical drapery proportions, tenebrist chiaroscuro lighting, and Renaissance art history notes.",
      },
      { property: "og:title", content: "Humanist Artistry Studies — AuraCraft" },
      {
        property: "og:description",
        content:
          "Inspect classical draped figure studies with interactive detail zoom, anatomical landmark highlights, and contextual art history notes.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: HumanistStudiesPage,
});

interface AnatomicalLandmark {
  id: string;
  label: string;
  category: string;
  xPercent: number;
  yPercent: number;
  summary: string;
  artHistoryNote: string;
  periodReference: string;
  lightingTechnique: string;
}

interface ArchivalPlate {
  id: string;
  romanIndex: string;
  accessionNumber: string;
  title: string;
  subtitle: string;
  medium: string;
  dimensions: string;
  provenance: string;
  imageSrc: string;
  imageAlt: string;
  curatorialEssay: string;
  pullQuote: string;
  landmarks: AnatomicalLandmark[];
}

const ARCHIVAL_PLATES: ArchivalPlate[] = [
  {
    id: "elegy",
    romanIndex: "Plate I",
    accessionNumber: "ACC. 2026.11.01",
    title: "Elegy in Introspective Repose",
    subtitle: "Classical Draped Figure with Cracked Hourglass & Wilting Rose",
    medium: "Oil glazes and chalk underdrawing on aged linen",
    dimensions: "120.5 × 90.4 cm",
    provenance: "Humanist Figure Study Archive · Gallery IV",
    imageSrc: elegyMainImg,
    imageAlt:
      "Classical Renaissance oil study of a draped contemplative figure seated beneath a warm amber shaft of chiaroscuro light beside a cracked hourglass and wilting rose.",
    curatorialEssay:
      "Suspended between Hellenistic sculptural gravitas and late Baroque tenebrism, the figure turns inward in measured stillness. Heavy dark wool drapery absorbs surrounding shadow while a single diagonal shaft of amber twilight carves the brow, folded hands, and stone plinth from obsidian depth.",
    pullQuote:
      "True pathos resides not in spectacle, but in the quiet weight of a bowed head and fading evening light.",
    landmarks: [
      {
        id: "cranial-tilt",
        label: "Cranial Inclination & Chiaroscuro Brow",
        category: "Head & Expression",
        xPercent: 54,
        yPercent: 27,
        summary: "Three-quarter downward gaze modeling emotional vulnerability through lost edges.",
        artHistoryNote:
          "Following the High Renaissance sfumato discipline of Leonardo and the stark raking illumination of Caravaggio, the shadowed orbital socket recedes into warm umber while the bridge of the nose and cheekbone catch a deliberate half-tone highlight.",
        periodReference: "Roman Baroque Chiaroscuro · c. 1605",
        lightingTechnique: "High-angle directional raking key light (38 deg)",
      },
      {
        id: "folded-hands",
        label: "Clasped Hands & Spinal Axis Anchor",
        category: "Posture & Gesture",
        xPercent: 49,
        yPercent: 58,
        summary: "Centripetal hand lock grounding the seated torso silhouette.",
        artHistoryNote:
          "In classical funerary sculpture and academic life drawing, interlocked fingers placed near the center of gravity arrest outward motion and direct the viewer's eye inward. Subtle tendon tension across the knuckles communicates quiet endurance without theatricality.",
        periodReference: "Florentine Academic Life Study · c. 1540",
        lightingTechnique: "Diffused reflected bounce off warm ivory tunic",
      },
      {
        id: "amber-beam",
        label: "Oblique Light Shaft & Tenebrist Void",
        category: "Compositional Light",
        xPercent: 24,
        yPercent: 25,
        summary: "Geometric diagonal separating temporal memory from deep basalt shadow.",
        artHistoryNote:
          "Known in Italian treatises as luce di cantina (cellar light), the steep upper-left beam establishes both spatial depth and narrative finality: warmth narrows toward evening while the dark stone enclosure frames the solitary human silhouette.",
        periodReference: "Tenebrist School · Naples & Rome",
        lightingTechnique: "Warm ochre glazing over burnt umber ground",
      },
      {
        id: "cracked-hourglass",
        label: "Cracked Hourglass — Temporal Rupture",
        category: "Symbolic Motif",
        xPercent: 76,
        yPercent: 49,
        summary: "Fractured glass vessel halting measured time on a carved plinth.",
        artHistoryNote:
          "Borrowed from seventeenth-century European vanitas allegories, a hairline crack across blown glass interrupts the orderly descent of sand. Positioned in secondary half-shadow beside the figure, it anchors the tragic ending in stillness rather than melodrama.",
        periodReference: "Netherlandish Vanitas Canon · c. 1640",
        lightingTechnique: "Specular brass rim glint against basalt matte",
      },
      {
        id: "wilting-rose",
        label: "Wilting Ivory Rose & Shed Petals",
        category: "Organic Motif",
        xPercent: 71,
        yPercent: 57,
        summary: "Organic Counterpoint echoing the transience of earthly form.",
        artHistoryNote:
          "Classical elegies repeatedly pair carved marble permanence with botanical ephemerality. The drooping stem drapes over the cold stone cornice edge, creating an intentional downward vector that closes the painting's triangular composition.",
        periodReference: "Classical Elegiac Still Life",
        lightingTechnique: "Thin lead-tin yellow and chalk impasto",
      },
    ],
  },
  {
    id: "drapery",
    romanIndex: "Plate II",
    accessionNumber: "ACC. 2026.11.02",
    title: "Hellenistic Drapery & Fold Tension",
    subtitle: "Anatomical Relief Beneath Layered Linen & Stone",
    medium: "Sculpted marble study and ochre oil glaze",
    dimensions: "96.0 × 72.0 cm",
    provenance: "Classical Form Reference Collection · Folio B",
    imageSrc: draperyDetailImg,
    imageAlt:
      "Close archival detail of classical sculpted stone and ochre-lit pleated drapery resting over serene folded hands.",
    curatorialEssay:
      "Drapery in classical humanism is never mere ornament; it translates invisible anatomical volumes into rhythmic ridges of light and valley shadows. Across the collarbone and forearm, cloth compression reveals weight, posture, and quiet restraint.",
    pullQuote:
      "Every fold obeys the bone beneath it; cloth is the silent architecture of human gesture.",
    landmarks: [
      {
        id: "clavicle-folds",
        label: "Sternocleidomastoid & Chiton Neckline",
        category: "Structural Anatomy",
        xPercent: 45,
        yPercent: 24,
        summary: "Radial catenary folds anchored from shoulder acromion to sternum.",
        artHistoryNote:
          "As seen in Hellenistic Pergamene marbles and Pheidian pediment drapery, wet-fold ridges converge toward structural bone landmarks. Here the slate-toned chiton preserves dignity while articulating clavicle inclination.",
        periodReference: "Hellenistic Marble Tradition · 2nd Century BCE",
        lightingTechnique: "Grazing lateral illumination across slate ridges",
      },
      {
        id: "ochre-cascade",
        label: "Ochre Forearm Sleeve Compression",
        category: "Drapery Rhythm",
        xPercent: 52,
        yPercent: 48,
        summary: "Deep pipe-folds compressing across the bent elbow joint.",
        artHistoryNote:
          "Academic masters separated primary structural ridges from secondary accordion creases at joints. The warm amber-ochre mantle isolates the arm volume in the foreground, guiding the eye gently toward the resting hands.",
        periodReference: "Renaissance Studio Cartoons · Florence",
        lightingTechnique: "Translucent raw sienna over warm stone undertone",
      },
      {
        id: "marble-phalanges",
        label: "Interlocked Phalanges at Rest",
        category: "Hand Anatomy",
        xPercent: 71,
        yPercent: 49,
        summary: "Balanced metacarpal arc demonstrating relaxed flexor poise.",
        artHistoryNote:
          "Unlike rigid heroic gestures, gentle palmar flexion softens knuckle planes into continuous curves. Renaissance draftsmen treated folded hands as a secondary portrait capable of expressing resignation without facial proximity.",
        periodReference: "Academic Extremity Studies",
        lightingTechnique: "Soft alabaster mid-tone gradation",
      },
    ],
  },
  {
    id: "vanitas",
    romanIndex: "Plate III",
    accessionNumber: "ACC. 2026.11.03",
    title: "Vanitas & The Ephemeral Hour",
    subtitle: "Symbolic Meditation on Time, Stone & Expiring Light",
    medium: "Oil on dark primed oak panel",
    dimensions: "84.0 × 63.0 cm",
    provenance: "Curatorial Motif Archive · Cabinet III",
    imageSrc: vanitasMotifImg,
    imageAlt:
      "Classical chiaroscuro vanitas painting of a cracked brass hourglass, wilting ivory rose, and smoking taper candle on dark obsidian stone.",
    curatorialEssay:
      "Isolated from the figure for closer iconographic study, three muted instruments carry the closing stanza of the narrative: fractured glass holding slipping amber sand, a pale bloom yielding its petals to stone, and a candle thread turning to twilight smoke.",
    pullQuote: "Light lingers longest on what is already passing.",
    landmarks: [
      {
        id: "fractured-bulb",
        label: "Cracked Glass Bulb & Falling Sand",
        category: "Vanitas Symbol",
        xPercent: 27,
        yPercent: 45,
        summary: "Spiderweb fracture interrupting an antique bronze clepsydra.",
        artHistoryNote:
          "Seventeenth-century still-life painters used crisp white hairline highlights on glass to display optical mastery while simultaneously undermining permanence. The warm sand cone mirrors the pyramid of classical composition.",
        periodReference: "Leiden Vanitas School · c. 1635",
        lightingTechnique: "Razor-fine lead white specular highlights",
      },
      {
        id: "fallen-petals",
        label: "Wilting Bloom & Detached Petals",
        category: "Botanical Decay",
        xPercent: 56,
        yPercent: 63,
        summary: "Three ivory petals resting across cracked obsidian ledge.",
        artHistoryNote:
          "The spacing of detached petals creates a slow horizontal cadence across the foreground slab, contrasting soft organic translucency with the brutal fracture plane of dark basalt.",
        periodReference: "Baroque Allegorical Still Life",
        lightingTechnique: "Warm cream scumbling over dark umber",
      },
      {
        id: "guttering-flame",
        label: "Expiring Taper & Rising Smoke Thread",
        category: "Nocturne Light",
        xPercent: 79,
        yPercent: 38,
        summary: "Last amber ember dissolving into pale vertical vapor.",
        artHistoryNote:
          "Following Georges de La Tour's nocturnal candle studies, a single dying flame serves simultaneously as light source and elegiac clock—casting warm gold across tarnished brass while dissolving upward into shadow.",
        periodReference: "Lorraine Nocturne School · c. 1645",
        lightingTechnique: "Luminous ember core with soft slate-gray veil",
      },
    ],
  },
];

function HumanistStudiesPage() {
  const [activePlateId, setActivePlateId] = useState<string>("elegy");
  const [zoomScale, setZoomScale] = useState<number>(1);
  const [panOffset, setPanOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [hoveredLandmarkId, setHoveredLandmarkId] = useState<string | null>(null);
  const [selectedLandmarkId, setSelectedLandmarkId] = useState<string>("cranial-tilt");
  const [showLandmarks, setShowLandmarks] = useState<boolean>(true);
  const [imageError, setImageError] = useState<boolean>(false);

  const dragStartRef = useRef<{ x: number; y: number; panX: number; panY: number } | null>(null);

  const activePlate = ARCHIVAL_PLATES.find((p) => p.id === activePlateId) || ARCHIVAL_PLATES[0]!;

  const activeLandmark =
    activePlate.landmarks.find((l) => l.id === selectedLandmarkId) || activePlate.landmarks[0]!;

  const hoveredLandmark = hoveredLandmarkId
    ? activePlate.landmarks.find((l) => l.id === hoveredLandmarkId) || null
    : null;

  const displayedNoteLandmark = hoveredLandmark || activeLandmark;

  const handleSelectPlate = (plateId: string) => {
    const nextPlate = ARCHIVAL_PLATES.find((p) => p.id === plateId);
    if (!nextPlate) return;
    setActivePlateId(plateId);
    if (nextPlate.landmarks[0]) {
      setSelectedLandmarkId(nextPlate.landmarks[0].id);
    }
    setHoveredLandmarkId(null);
    setZoomScale(1);
    setPanOffset({ x: 0, y: 0 });
    setImageError(false);
  };

  const handleResetCanvas = () => {
    setZoomScale(1);
    setPanOffset({ x: 0, y: 0 });
  };

  const handleZoomTo = (nextScale: number) => {
    const clamped = Math.max(1, Math.min(3, Number(nextScale.toFixed(2))));
    setZoomScale(clamped);
    if (clamped === 1) {
      setPanOffset({ x: 0, y: 0 });
    }
  };

  const handleInspectLandmark = (landmark: AnatomicalLandmark) => {
    setSelectedLandmarkId(landmark.id);
    const targetZoom = Math.max(zoomScale, 1.75);
    setZoomScale(targetZoom);
    // Center viewport gently toward the selected landmark coordinate
    const offsetX = (50 - landmark.xPercent) * (targetZoom - 1) * 1.4;
    const offsetY = (50 - landmark.yPercent) * (targetZoom - 1) * 1.4;
    setPanOffset({
      x: Math.max(-35, Math.min(35, offsetX)),
      y: Math.max(-35, Math.min(35, offsetY)),
    });
  };

  const handlePointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (zoomScale <= 1) return;
    if ((e.target as HTMLElement).closest("button")) return;
    setIsDragging(true);
    dragStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      panX: panOffset.x,
      panY: panOffset.y,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!isDragging || !dragStartRef.current) return;
    const dx = ((e.clientX - dragStartRef.current.x) / 600) * 100;
    const dy = ((e.clientY - dragStartRef.current.y) / 450) * 100;
    const limit = (zoomScale - 1) * 32;
    setPanOffset({
      x: Math.max(-limit, Math.min(limit, dragStartRef.current.panX + dx)),
      y: Math.max(-limit, Math.min(limit, dragStartRef.current.panY + dy)),
    });
  };

  const handlePointerUp = () => {
    setIsDragging(false);
    dragStartRef.current = null;
  };

  return (
    <div className="min-h-screen bg-stone-900 text-stone-200 accent-amber-700 font-classical flex flex-col selection:bg-amber-700/40 selection:text-stone-100">
      {/* Three-Zone Top Bar Contract */}
      <header className="border-b border-stone-800 bg-stone-900/95 backdrop-blur-sm sticky top-0 z-30 px-6 lg:px-10 py-4 flex items-center justify-between gap-8">
        <Link
          to="/humanist-studies"
          className="text-lg font-bold tracking-wide text-stone-100 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-700 rounded"
        >
          Humanist Artistry Studies
        </Link>

        <nav
          aria-label="Primary studio navigation"
          className="hidden md:flex items-center gap-6 text-sm text-stone-400"
        >
          <Link
            to="/"
            className="hover:text-stone-100 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            Image Studio
          </Link>
          <Link
            to="/gallery"
            className="hover:text-stone-100 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            Gallery & Episodes
          </Link>
          <Link
            to="/anatomy"
            className="hover:text-stone-100 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            AnatomaArt
          </Link>
          <Link
            to="/enhance"
            className="hover:text-stone-100 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            4K Enhance
          </Link>
        </nav>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={handleResetCanvas}
            className="px-4 py-2 rounded-md bg-amber-700 text-stone-100 text-xs font-semibold tracking-wide hover:bg-amber-600 transition-colors duration-200 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500"
          >
            Reset View
          </button>
        </div>
      </header>

      {/* Curatorial Header & Study Selector */}
      <section className="max-w-[1380px] w-full mx-auto px-6 lg:px-10 pt-8 pb-6 border-b border-stone-800">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <div className="flex flex-wrap items-center gap-2 text-xs text-stone-400 tracking-widest uppercase tabular-nums">
              <span>{activePlate.accessionNumber}</span>
              <span aria-hidden="true">·</span>
              <span>Renaissance & Baroque Canon</span>
              <span aria-hidden="true">·</span>
              <span>Chiaroscuro Figure Archive</span>
            </div>
            <h1 className="text-3xl sm:text-4xl font-bold text-stone-100 tracking-tight leading-tight text-balance">
              {activePlate.title}
            </h1>
            <p className="text-sm sm:text-base text-stone-400 leading-relaxed">
              {activePlate.subtitle}
            </p>
          </div>

          {/* Functional Segmented Study Selector */}
          <div
            role="tablist"
            aria-label="Exhibition archival plates"
            className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-stone-950 border border-stone-800 self-start lg:self-end"
          >
            {ARCHIVAL_PLATES.map((plate) => {
              const isSelected = plate.id === activePlate.id;
              return (
                <button
                  key={plate.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => handleSelectPlate(plate.id)}
                  className={`px-3.5 py-2 rounded-md text-xs font-medium transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-700 ${
                    isSelected
                      ? "bg-amber-700 text-stone-100"
                      : "text-stone-400 hover:text-stone-200 hover:bg-stone-800/70"
                  }`}
                >
                  {plate.romanIndex}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Main Two-Column Asymmetric Museum Exhibition Canvas */}
      <main className="flex-1 max-w-[1380px] w-full mx-auto px-6 lg:px-10 py-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left 8 Columns: Interactive Artistic Render Canvas with Detail Zoom */}
        <section className="lg:col-span-8 space-y-4">
          <div className="rounded-xl bg-stone-950 border border-stone-800 overflow-hidden">
            {/* Canvas Inspection Toolbar */}
            <div className="px-4 py-3 border-b border-stone-800 flex flex-wrap items-center justify-between gap-4 bg-stone-900/60">
              <div className="flex items-center gap-3 text-xs text-stone-300">
                <span className="font-semibold text-stone-100">Detail Zoom</span>
                <span aria-hidden="true" className="text-stone-600">
                  ·
                </span>
                <span className="tabular-nums text-amber-500 font-semibold">
                  {Math.round(zoomScale * 100)}%
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleZoomTo(zoomScale - 0.35)}
                  disabled={zoomScale <= 1}
                  aria-label="Zoom out"
                  className="p-2 rounded-md border border-stone-800 bg-stone-900 text-stone-300 hover:text-stone-100 hover:border-stone-700 disabled:opacity-40 transition-colors cursor-pointer"
                >
                  <ZoomOut className="w-4 h-4" />
                </button>

                <input
                  type="range"
                  aria-label="Canvas magnification level"
                  min={1}
                  max={3}
                  step={0.05}
                  value={zoomScale}
                  onChange={(e) => handleZoomTo(Number(e.target.value))}
                  className="w-28 sm:w-36 accent-amber-700 cursor-pointer"
                />

                <button
                  type="button"
                  onClick={() => handleZoomTo(zoomScale + 0.35)}
                  disabled={zoomScale >= 3}
                  aria-label="Zoom in"
                  className="p-2 rounded-md border border-stone-800 bg-stone-900 text-stone-300 hover:text-stone-100 hover:border-stone-700 disabled:opacity-40 transition-colors cursor-pointer"
                >
                  <ZoomIn className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  onClick={() => setShowLandmarks((prev) => !prev)}
                  className={`px-3 py-2 rounded-md border text-xs font-medium transition-colors duration-150 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                    showLandmarks
                      ? "bg-amber-700/20 border-amber-700/60 text-amber-300"
                      : "bg-stone-900 border-stone-800 text-stone-400 hover:text-stone-200"
                  }`}
                >
                  {showLandmarks ? (
                    <Eye className="w-3.5 h-3.5" />
                  ) : (
                    <EyeOff className="w-3.5 h-3.5" />
                  )}
                  <span>{showLandmarks ? "Hide Landmarks" : "Show Landmarks"}</span>
                </button>

                {zoomScale > 1 && (
                  <button
                    type="button"
                    onClick={handleResetCanvas}
                    className="px-3 py-2 rounded-md border border-stone-800 bg-stone-900 text-xs text-stone-300 hover:text-stone-100 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Fit Canvas</span>
                  </button>
                )}
              </div>
            </div>

            {/* Interactive Artwork Viewport */}
            <div
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              className={`relative aspect-[4/3] w-full overflow-hidden bg-stone-950 select-none ${
                zoomScale > 1 ? (isDragging ? "cursor-grabbing" : "cursor-grab") : "cursor-default"
              }`}
            >
              <div
                className="relative w-full h-full transition-transform duration-200 ease-out origin-center"
                style={{
                  transform: `translate(${panOffset.x}%, ${panOffset.y}%) scale(${zoomScale})`,
                }}
              >
                {!imageError ? (
                  <img
                    src={activePlate.imageSrc}
                    alt={activePlate.imageAlt}
                    referrerPolicy="no-referrer"
                    draggable={false}
                    onError={() => setImageError(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center bg-gradient-to-b from-stone-900 to-stone-950">
                    <BookOpen className="w-10 h-10 text-amber-700 mb-3" />
                    <p className="text-base font-semibold text-stone-200">{activePlate.title}</p>
                    <p className="text-xs text-stone-400 mt-1 max-w-md">
                      Archival canvas plate unavailable in current view. Select another plate or
                      reload the gallery archive.
                    </p>
                  </div>
                )}

                {/* Measured bottom gradient scrim for legible optical depth */}
                <div className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-stone-950/80 via-stone-950/30 to-transparent" />

                {/* Interactive Anatomical & Symbolic Landmark Markers */}
                {showLandmarks &&
                  !imageError &&
                  activePlate.landmarks.map((landmark, index) => {
                    const isSelected = landmark.id === activeLandmark.id;
                    const isHovered = landmark.id === hoveredLandmarkId;
                    const isHighlighted = isSelected || isHovered;

                    return (
                      <button
                        key={landmark.id}
                        type="button"
                        onClick={() => handleInspectLandmark(landmark)}
                        onMouseEnter={() => setHoveredLandmarkId(landmark.id)}
                        onMouseLeave={() => setHoveredLandmarkId(null)}
                        onFocus={() => setHoveredLandmarkId(landmark.id)}
                        onBlur={() => setHoveredLandmarkId(null)}
                        aria-label={`Inspect landmark ${index + 1}: ${landmark.label}`}
                        style={{
                          left: `${landmark.xPercent}%`,
                          top: `${landmark.yPercent}%`,
                        }}
                        className="absolute -translate-x-1/2 -translate-y-1/2 group focus-visible:outline-none cursor-pointer z-10"
                      >
                        <span
                          className={`flex items-center justify-center w-8 h-8 rounded-full border transition-transform duration-150 ${
                            isHighlighted
                              ? "scale-115 bg-amber-700/90 border-amber-300 text-stone-100 shadow-lg"
                              : "scale-100 bg-stone-900/75 border-stone-400/70 text-stone-200 hover:scale-110 hover:border-amber-500"
                          }`}
                        >
                          <span className="text-[11px] font-bold tabular-nums">{index + 1}</span>
                        </span>

                        {/* Hover Landmark Highlight Callout */}
                        <span
                          className={`pointer-events-none absolute left-1/2 bottom-full mb-2 -translate-x-1/2 px-2.5 py-1 rounded bg-stone-950/95 border border-amber-700/60 text-stone-100 text-[11px] whitespace-nowrap transition-opacity duration-150 ${
                            isHovered ? "opacity-100" : "opacity-0"
                          }`}
                        >
                          {landmark.label}
                        </span>
                      </button>
                    );
                  })}
              </div>

              {/* Subtle Bottom-Left Inspection Hint */}
              <div className="pointer-events-none absolute bottom-3 left-4 right-4 flex items-center justify-between text-xs text-stone-300">
                <span>
                  {zoomScale > 1
                    ? "Drag canvas to inspect brushstrokes and drapery textures"
                    : "Hover any numbered point to highlight anatomical landmarks · Click for history notes"}
                </span>
                <span className="hidden sm:inline tabular-nums text-stone-400">
                  {activePlate.dimensions}
                </span>
              </div>
            </div>
          </div>

          {/* Figure Caption & Editorial Curatorial Essay */}
          <div className="pt-2 space-y-5">
            <p className="text-xs italic text-stone-400">
              Fig. {activePlate.romanIndex.replace("Plate ", "")} — {activePlate.title}.{" "}
              {activePlate.medium}.
            </p>

            <blockquote className="py-4 border-y border-stone-800 text-xl sm:text-2xl italic text-stone-200 leading-relaxed">
              “{activePlate.pullQuote}”
            </blockquote>

            <p className="max-w-prose text-base text-stone-300 leading-relaxed first-letter:text-5xl first-letter:font-bold first-letter:float-left first-letter:mr-3 first-letter:leading-none first-letter:text-amber-600">
              {activePlate.curatorialEssay}
            </p>
          </div>
        </section>

        {/* Right 4 Columns: Contextual Art History Notes & Accession Catalog */}
        <aside className="lg:col-span-4 space-y-6">
          {/* Active Landmark Contextual Art History Panel */}
          <div className="p-6 rounded-xl bg-stone-950 border border-stone-800 space-y-4">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-stone-800">
              <div className="flex items-center gap-2 text-amber-500">
                <Crosshair className="w-4 h-4 shrink-0" />
                <span className="text-xs uppercase tracking-widest font-semibold">
                  {hoveredLandmark ? "Hovered Landmark Preview" : "Art History Margin Note"}
                </span>
              </div>
              <span className="text-xs text-stone-400 tabular-nums">
                {displayedNoteLandmark.category}
              </span>
            </div>

            <div className="space-y-2">
              <h2 className="text-xl font-bold text-stone-100 leading-snug">
                {displayedNoteLandmark.label}
              </h2>
              <p className="text-sm text-amber-400/90 leading-relaxed">
                {displayedNoteLandmark.summary}
              </p>
            </div>

            <p className="text-sm text-stone-300 leading-relaxed">
              {displayedNoteLandmark.artHistoryNote}
            </p>

            <dl className="pt-3 border-t border-stone-800 space-y-2.5 text-xs">
              <div className="flex items-start justify-between gap-4">
                <dt className="text-stone-500 shrink-0">Canon Reference</dt>
                <dd className="text-stone-300 text-right">
                  {displayedNoteLandmark.periodReference}
                </dd>
              </div>
              <div className="flex items-start justify-between gap-4">
                <dt className="text-stone-500 shrink-0">Lighting & Texture</dt>
                <dd className="text-stone-300 text-right">
                  {displayedNoteLandmark.lightingTechnique}
                </dd>
              </div>
            </dl>
          </div>

          {/* Landmark Index Selector List */}
          <div className="p-6 rounded-xl bg-stone-950 border border-stone-800 space-y-3">
            <div className="flex items-center justify-between pb-2 border-b border-stone-800">
              <h3 className="text-sm font-bold text-stone-100 tracking-wide">
                Annotated Landmarks
              </h3>
              <span className="text-xs text-stone-400 tabular-nums">
                {activePlate.landmarks.length} points
              </span>
            </div>

            <div className="divide-y divide-stone-800/80">
              {activePlate.landmarks.map((landmark, idx) => {
                const isSelected = landmark.id === activeLandmark.id;
                const isHovered = landmark.id === hoveredLandmarkId;
                return (
                  <button
                    key={landmark.id}
                    type="button"
                    onClick={() => handleInspectLandmark(landmark)}
                    onMouseEnter={() => setHoveredLandmarkId(landmark.id)}
                    onMouseLeave={() => setHoveredLandmarkId(null)}
                    className={`w-full text-left py-3 px-2.5 rounded-md transition-colors duration-150 flex items-start gap-3 cursor-pointer ${
                      isSelected
                        ? "bg-amber-700/15 text-stone-100"
                        : isHovered
                          ? "bg-stone-900 text-stone-200"
                          : "text-stone-400 hover:text-stone-200"
                    }`}
                  >
                    <span
                      className={`mt-0.5 w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold tabular-nums shrink-0 border ${
                        isSelected
                          ? "bg-amber-700 border-amber-500 text-stone-100"
                          : "bg-stone-900 border-stone-700 text-stone-300"
                      }`}
                    >
                      {idx + 1}
                    </span>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-stone-200 truncate">
                        {landmark.label}
                      </div>
                      <div className="text-xs text-stone-400 mt-0.5">{landmark.category}</div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Museum Accession Record */}
          <div className="p-6 rounded-xl bg-stone-950 border border-stone-800 space-y-3">
            <h3 className="text-sm font-bold text-stone-100 tracking-wide pb-2 border-b border-stone-800">
              Accession Metadata
            </h3>
            <dl className="divide-y divide-stone-800/70 text-xs">
              <div className="py-2.5 flex justify-between gap-4">
                <dt className="text-stone-500">Accession</dt>
                <dd className="text-stone-200 tabular-nums">{activePlate.accessionNumber}</dd>
              </div>
              <div className="py-2.5 flex justify-between gap-4">
                <dt className="text-stone-500">Medium</dt>
                <dd className="text-stone-200 text-right">{activePlate.medium}</dd>
              </div>
              <div className="py-2.5 flex justify-between gap-4">
                <dt className="text-stone-500">Dimensions</dt>
                <dd className="text-stone-200 tabular-nums">{activePlate.dimensions}</dd>
              </div>
              <div className="py-2.5 flex justify-between gap-4">
                <dt className="text-stone-500">Archive</dt>
                <dd className="text-stone-200 text-right">{activePlate.provenance}</dd>
              </div>
            </dl>
          </div>
        </aside>
      </main>
    </div>
  );
}
