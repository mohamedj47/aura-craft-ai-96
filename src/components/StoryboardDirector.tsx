import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  Activity,
  Camera,
  Check,
  ChevronDown,
  ChevronUp,
  Clapperboard,
  Eye,
  Film,
  Image as ImageIcon,
  Layers,
  Loader2,
  Play,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
  Users,
} from "lucide-react";
import {
  applyCinematographyToPrompt,
  LENS_PRESETS,
  LIGHTING_PRESETS,
} from "@/lib/cinematography-presets";
import {
  getCharacterPresets,
  stagePendingStudioScene,
  type CharacterPreset,
} from "@/lib/character-bible";
import { autoSaveGeneratedImage, getGalleryImages, type SavedImage } from "@/lib/gallery-store";
import { runEpisodeDirectorRequest } from "@/lib/episode-helpers";
import { evaluateLocalContentPolicy } from "@/lib/prompt-policy";
import CompliantAlternativeCard from "@/components/CompliantAlternativeCard";
import type { ImageGenerationDiagnostics } from "@/server/image-diagnostics";

export interface StoryboardShot {
  id: string;
  titleAr: string;
  beatLabel: string;
  promptEn: string;
  speechText: string;
  lensId: string;
  lightingId: string;
  cameraMotion: string;
  renderedUrl?: string;
  rendering?: boolean;
  error?: string;
  diagnostics?: ImageGenerationDiagnostics;
  isCompliantAlternative?: boolean;
}

interface StoryboardDirectorProps {
  sessionCreations?: Array<{ id: number; url: string; prompt: string; ratio: string }>;
  onFrameGenerated?: (item: {
    id: number;
    url: string;
    prompt: string;
    ratio: "1:1" | "16:9" | "9:16";
  }) => void;
}

const STORYBOARD_DRAFT_KEY = "auracraft_storyboard_draft_v1";

const DEFAULT_SHOTS: StoryboardShot[] = [
  {
    id: "shot_1",
    titleAr: "اللقطة التأسيسية (Establishing)",
    beatLabel: "01 · التأسيس والمكان",
    promptEn:
      "entering a sunlit stone courtyard with ancient carved arches and warm Mediterranean breeze, full figure environment view",
    speechText: "هنا بدأت القصة عند بوابة المدينة القديمة...",
    lensId: "24mm-wide",
    lightingId: "golden-rim",
    cameraMotion: "Zoom In Slowly",
  },
  {
    id: "shot_2",
    titleAr: "لقطة التركيز والملامح (Portrait Close-Up)",
    beatLabel: "02 · التركيز والشخصية",
    promptEn:
      "medium close-up portrait pausing beside an arched wooden doorway, calm thoughtful expression looking softly toward the light",
    speechText: "كل تفصيلة في هذا المكان تروي ذكريات قديمة.",
    lensId: "85mm-f14",
    lightingId: "rembrandt",
    cameraMotion: "Static Portrait Breathing",
  },
  {
    id: "shot_3",
    titleAr: "ذروة التفاعل (Action & Movement)",
    beatLabel: "03 · الحركة والتفاعل",
    promptEn:
      "examining an ornate brass compass and parchment map on a wooden table surrounded by warm lantern glow",
    speechText: "الطريق واضح الآن نحو الخطوة القادمة.",
    lensId: "35mm-anamorphic",
    lightingId: "atelier-softbox",
    cameraMotion: "Orbit Left",
  },
  {
    id: "shot_4",
    titleAr: "اللقطة الختامية (Atmospheric Finale)",
    beatLabel: "04 · الختام البصري",
    promptEn:
      "standing at the panoramic stone balcony overlooking twilight rooftops as soft mist rises in the distance",
    speechText: "ومع غروب الشمس، تبدأ رحلة جديدة.",
    lensId: "135mm-tele",
    lightingId: "volumetric-noir",
    cameraMotion: "Pull Back Reveal",
  },
];

const STORY_TEMPLATES = [
  {
    id: "ancient-traveler",
    label: "رحالة المدينة القديمة",
    storyIdea: "مستكشف يتجول في مدينة حجرية تاريخية عند الغروب حاملاً خريطة قديمة",
    anchor:
      "distinguished traveler wearing a tailored olive linen coat and leather satchel, calm expressive features",
  },
  {
    id: "atelier-painter",
    label: "استوديو الرسام الكلاسيكي",
    storyIdea: "فنان تشكيلي يعمل على لوحة زيتية في مرسم كلاسيكي مضاء بضوء نافذة الشمال",
    anchor:
      "focused classical painter in an ivory linen shirt rolled to the elbows inside a sunlit artist studio",
  },
  {
    id: "nocturne-cafe",
    label: "أمسية في مقهى دافئ",
    storyIdea: "لقاء تأملي هادئ في مقهى كلاسيكي ليلاً مع انعكاس أضواء المدينة بعد المطر",
    anchor:
      "elegant storyteller in a charcoal wool jacket seated beneath warm vintage pendant lamps",
  },
];

function getStoredHfTokens(): { raw: string; header: string } {
  if (typeof window === "undefined") return { raw: "", header: "" };
  try {
    const raw = (localStorage.getItem("auracraft_hf_token") || "").trim();
    const header = raw
      .split(/[\s,;]+/)
      .map((s) => s.trim())
      .filter((s) => s.length >= 8)
      .join(",");
    return { raw, header };
  } catch {
    return { raw: "", header: "" };
  }
}

export default function StoryboardDirector({ onFrameGenerated }: StoryboardDirectorProps) {
  const [storyTitle, setStoryTitle] = useState("رحلة عبر المدينة القديمة عند الغروب");
  const [characterAnchor, setCharacterAnchor] = useState(STORY_TEMPLATES[0]!.anchor);
  const [aspectRatio, setAspectRatio] = useState<"16:9" | "1:1" | "9:16">("16:9");
  const [shots, setShots] = useState<StoryboardShot[]>(DEFAULT_SHOTS);

  const [characters, setCharacters] = useState<CharacterPreset[]>([]);
  const [selectedCharId, setSelectedCharId] = useState<string>("");
  const [galleryPreview, setGalleryPreview] = useState<SavedImage[]>([]);

  const [planningAi, setPlanningAi] = useState(false);
  const [autoEnhanceShots, setAutoEnhanceShots] = useState(false);
  const [openPromptPreviewIds, setOpenPromptPreviewIds] = useState<Record<string, boolean>>({});
  const [openDiagnosticsIds, setOpenDiagnosticsIds] = useState<Record<string, boolean>>({});
  const [batchRunning, setBatchRunning] = useState(false);
  const [batchProgress, setBatchProgress] = useState<{ done: number; total: number } | null>(null);
  const [globalError, setGlobalError] = useState<string | null>(null);
  const [stagedNotice, setStagedNotice] = useState<string | null>(null);

  // Hydrate saved characters & persisted storyboard draft
  useEffect(() => {
    void getCharacterPresets().then((list) => setCharacters(list));
    void getGalleryImages().then((imgs) => setGalleryPreview(imgs.slice(0, 6)));

    try {
      const savedRaw = localStorage.getItem(STORYBOARD_DRAFT_KEY);
      if (savedRaw) {
        const parsed = JSON.parse(savedRaw) as {
          storyTitle?: string;
          characterAnchor?: string;
          aspectRatio?: "16:9" | "1:1" | "9:16";
          shots?: StoryboardShot[];
        };
        if (parsed.storyTitle) setStoryTitle(parsed.storyTitle);
        if (parsed.characterAnchor) setCharacterAnchor(parsed.characterAnchor);
        if (parsed.aspectRatio) setAspectRatio(parsed.aspectRatio);
        if (Array.isArray(parsed.shots) && parsed.shots.length >= 2) {
          setShots(
            parsed.shots.map((s) => ({
              ...s,
              rendering: false,
            })),
          );
        }
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  // Auto-save storyboard sequence metadata cleanly (strip transient flags/large errors)
  useEffect(() => {
    try {
      const slimShots = shots.map((s) => ({
        ...s,
        rendering: false,
        error: undefined,
        diagnostics: undefined,
        // Avoid blowing localStorage quota if image URL is huge base64; URLs stay in Gallery IndexedDB
        renderedUrl: s.renderedUrl && s.renderedUrl.length < 120000 ? s.renderedUrl : undefined,
      }));
      localStorage.setItem(
        STORYBOARD_DRAFT_KEY,
        JSON.stringify({
          storyTitle,
          characterAnchor,
          aspectRatio,
          shots: slimShots,
        }),
      );
    } catch {
      // ignore quota limits
    }
  }, [storyTitle, characterAnchor, aspectRatio, shots]);

  const selectedCharacter = characters.find((c) => c.id === selectedCharId) || null;

  const handleSelectCharacter = (charId: string) => {
    setSelectedCharId(charId);
    const char = characters.find((c) => c.id === charId);
    if (char) {
      const notes = char.notes?.trim() ? `, ${char.notes.trim()}` : "";
      setCharacterAnchor(`${char.name}, ${char.style} style character${notes}`);
      if (char.aspectRatio) setAspectRatio(char.aspectRatio);
    }
  };

  const updateShot = (shotId: string, patch: Partial<StoryboardShot>) => {
    setShots((prev) => prev.map((s) => (s.id === shotId ? { ...s, ...patch } : s)));
  };

  const handleAddShot = () => {
    if (shots.length >= 6) return;
    const nextNum = shots.length + 1;
    setShots((prev) => [
      ...prev,
      {
        id: `shot_${Date.now()}`,
        titleAr: `المشهد ${nextNum}`,
        beatLabel: `${String(nextNum).padStart(2, "0")} · لقطة إضافية`,
        promptEn: "continuing the visual journey with balanced lighting and expressive composition",
        speechText: "",
        lensId: "50mm-leica",
        lightingId: "atelier-softbox",
        cameraMotion: "Slow Pan Right",
      },
    ]);
  };

  const handleRemoveShot = (shotId: string) => {
    if (shots.length <= 2) return;
    setShots((prev) => prev.filter((s) => s.id !== shotId));
  };

  const handleResetTemplate = (tplId?: string) => {
    const tpl = STORY_TEMPLATES.find((t) => t.id === tplId) || STORY_TEMPLATES[0]!;
    setStoryTitle(tpl.storyIdea);
    setCharacterAnchor(tpl.anchor);
    setShots(
      DEFAULT_SHOTS.map((s) => ({
        ...s,
        renderedUrl: undefined,
        error: undefined,
        diagnostics: undefined,
      })),
    );
    setGlobalError(null);
  };

  const handleClearAllShotPresets = () => {
    setShots((prev) => prev.map((s) => ({ ...s, lensId: "none", lightingId: "none" })));
  };

  const handleAiPlanStoryboard = async () => {
    if (!storyTitle.trim() || planningAi) return;
    setPlanningAi(true);
    setGlobalError(null);

    if (characterAnchor.includes("distinguished traveler wearing a tailored olive linen coat")) {
      setCharacterAnchor(
        `expressive cinematic protagonist in scene reflecting: ${storyTitle.trim()}`,
      );
    }

    try {
      const res = await runEpisodeDirectorRequest({
        idea: storyTitle.trim(),
        sceneCount: Math.min(6, Math.max(2, shots.length)),
        characterName: selectedCharacter?.name || storyTitle.trim().slice(0, 60),
        dialect: "egyptian",
        tone: "dramatic",
        durationPerScene: 5,
      });

      if (res.scenes && res.scenes.length > 0) {
        const defaultLenses = [
          "24mm-wide",
          "85mm-f14",
          "35mm-anamorphic",
          "135mm-tele",
          "50mm-leica",
          "85mm-f14",
        ];
        const defaultLights = [
          "golden-rim",
          "rembrandt",
          "atelier-softbox",
          "volumetric-noir",
          "butterfly-studio",
          "golden-rim",
        ];
        setShots(
          res.scenes.map((sc, i) => ({
            id: `shot_${Date.now()}_${i}`,
            titleAr: sc.titleAr || `المشهد ${sc.sceneNumber}`,
            beatLabel: `${String(sc.sceneNumber).padStart(2, "0")} · مشهد مخطط`,
            promptEn: sc.motionPromptEn,
            speechText: sc.speechText || "",
            lensId: defaultLenses[i % defaultLenses.length]!,
            lightingId: defaultLights[i % defaultLights.length]!,
            cameraMotion: sc.cameraMotion || "Slow Pan Right",
          })),
        );
      }
    } catch (err) {
      setGlobalError((err as Error)?.message || "تعذر تخطيط اللوحة تلقائياً.");
    } finally {
      setPlanningAi(false);
    }
  };

  const buildFullShotPrompt = (shot: StoryboardShot): string => {
    const anchor = characterAnchor.trim();
    const base = anchor ? `${anchor}, ${shot.promptEn.trim()}` : shot.promptEn.trim();
    return applyCinematographyToPrompt(base, shot.lensId, shot.lightingId);
  };

  const renderSingleShot = async (shot: StoryboardShot): Promise<boolean> => {
    const finalPrompt = buildFullShotPrompt(shot);
    if (!finalPrompt) {
      updateShot(shot.id, { error: "يرجى كتابة وصف اللقطة أولاً." });
      return false;
    }

    const preflight = evaluateLocalContentPolicy(shot.promptEn.trim() || finalPrompt);
    if (!preflight.allowed) {
      updateShot(shot.id, {
        error: `${preflight.reason} لم يتم التوليد أو خصم الرصيد — يُرجى مراجعة بديل متوافق أو تعديل الوصف أولاً.`,
        diagnostics: {
          traceId: `preflight_${Date.now().toString(36)}`,
          stoppedStage: "preflight_safety",
          errorCategory: "safety_block",
          enhancedApplied: false,
          finalPromptUsed: shot.promptEn,
          attempts: [],
        },
      });
      return false;
    }

    updateShot(shot.id, { rendering: true, error: undefined, diagnostics: undefined });
    const dims =
      aspectRatio === "16:9"
        ? { width: 1024, height: 576 }
        : aspectRatio === "9:16"
          ? { width: 576, height: 1024 }
          : { width: 1024, height: 1024 };

    const { raw, header } = getStoredHfTokens();

    try {
      const res = await fetch("/api/image/generate", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(header ? { "x-hf-token": header } : {}),
        },
        body: JSON.stringify({
          prompt: finalPrompt,
          width: dims.width,
          height: dims.height,
          ratio: aspectRatio,
          style: autoEnhanceShots ? "cinematic" : "raw",
          direct: !autoEnhanceShots,
          ...(raw ? { hfToken: raw } : {}),
        }),
      });

      const data = await res.json().catch(() => ({}));
      const diagnostics = data?.diagnostics as ImageGenerationDiagnostics | undefined;
      if (!res.ok || !data?.ok || !data?.imageUrl) {
        updateShot(shot.id, {
          rendering: false,
          error: data?.error || `تعذر توليد اللقطة (${res.status})`,
          diagnostics,
        });
        setOpenDiagnosticsIds((prev) => ({ ...prev, [shot.id]: true }));
        return false;
      }

      const imageUrl: string = data.imageUrl;
      updateShot(shot.id, {
        rendering: false,
        renderedUrl: imageUrl,
        error: undefined,
        diagnostics,
      });

      const creationId = Date.now() + Math.floor(Math.random() * 999);
      try {
        await autoSaveGeneratedImage({
          id: `img_${creationId}`,
          image_url: imageUrl,
          prompt: `[Storyboard: ${shot.titleAr}] ${finalPrompt}`,
          ratio: aspectRatio,
          width: dims.width,
          height: dims.height,
          source: "storyboard-director",
        });
      } catch (saveErr) {
        console.warn("[Storyboard] Gallery auto-save warning:", saveErr);
      }

      onFrameGenerated?.({
        id: creationId,
        url: imageUrl,
        prompt: `[Storyboard: ${shot.titleAr}] ${finalPrompt}`,
        ratio: aspectRatio,
      });

      return true;
    } catch (err) {
      updateShot(shot.id, {
        rendering: false,
        error: (err as Error)?.message || "خطأ في الاتصال بخادم توليد الصور",
      });
      return false;
    }
  };

  const handleRenderAllBatch = async () => {
    if (batchRunning) return;
    setBatchRunning(true);
    setGlobalError(null);
    setBatchProgress({ done: 0, total: shots.length });

    for (let i = 0; i < shots.length; i += 1) {
      const shot = shots[i]!;
      await renderSingleShot(shot);
      setBatchProgress({ done: i + 1, total: shots.length });
    }

    setBatchRunning(false);
  };

  const handleSendShotToVideo = (shot: StoryboardShot) => {
    const portraitUrl = shot.renderedUrl || selectedCharacter?.portraitDataUrl;
    stagePendingStudioScene({
      userPrompt: buildFullShotPrompt(shot),
      speechText: shot.speechText,
      cameraMotion: shot.cameraMotion,
      voice: selectedCharacter?.voice || "auto",
      dialectMode: selectedCharacter?.dialectMode || "egyptian",
      duration: 5,
      style: "cinematic",
      aspectRatio,
      portraitDataUrl: portraitUrl,
      characterName: selectedCharacter?.name,
      sceneLabel: shot.titleAr,
    });
    window.dispatchEvent(new CustomEvent("auracraft:studio-scene-staged"));
    setStagedNotice(`تم إرسال "${shot.titleAr}" إلى استوديو تحريك الفيديو أسفل الصفحة ✓`);
    const target = document.getElementById("living-portrait");
    if (target) {
      target.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  const renderedCount = shots.filter((s) => Boolean(s.renderedUrl)).length;

  return (
    <section className="space-y-6 text-right" dir="rtl">
      {/* Top Story Setup & Continuity Anchor Panel */}
      <div className="p-5 md:p-6 rounded-2xl bg-slate-900 border border-slate-800 space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-800 pb-4">
          <div className="space-y-1">
            <h2 className="text-base md:text-lg font-bold text-white flex items-center gap-2">
              <Clapperboard className="w-5 h-5 text-indigo-400" />
              <span>مخرج القصص واللوحات السينمائية (Storyboard Director)</span>
            </h2>
            <p className="text-xs text-slate-400">
              صمّم تسلسلاً من {shots.length} لقطات مترابطة بنفس هوية الشخصية والعدسة والإضاءة، ثم
              ولّد اللوحة وحوّل أي لقطة لفيديو متصل.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-mono tabular-nums text-slate-400 ml-2">
              الإطارات المولدة: <strong className="text-white">{renderedCount}</strong> /{" "}
              {shots.length}
            </span>
            <Link
              to="/gallery"
              className="px-3.5 py-2 rounded-xl border border-slate-700 bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-200 flex items-center gap-1.5 transition whitespace-nowrap shrink-0"
            >
              <Film className="w-3.5 h-3.5 text-indigo-400" />
              <span>استوديو الحلقات</span>
            </Link>
            <button
              type="button"
              onClick={() => void handleRenderAllBatch()}
              disabled={batchRunning}
              className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs font-bold flex items-center gap-2 transition whitespace-nowrap shrink-0 cursor-pointer"
            >
              {batchRunning ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span className="font-mono tabular-nums">
                    جاري التوليد ({batchProgress?.done ?? 0}/{batchProgress?.total ?? shots.length})
                  </span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  <span>توليد جميع مشاهد اللوحة ({shots.length})</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Templates + Story Premise + Character Anchor */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-7 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="text-xs font-semibold text-slate-300">
                فكرة القصة والمشهد العام (Story Premise)
              </label>
              <div className="flex flex-wrap items-center gap-1.5">
                {STORY_TEMPLATES.map((tpl) => (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => handleResetTemplate(tpl.id)}
                    className="px-2.5 py-1 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-800 text-[11px] text-slate-300 hover:text-white transition whitespace-nowrap cursor-pointer"
                  >
                    {tpl.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={storyTitle}
                onChange={(e) => setStoryTitle(e.target.value)}
                placeholder="اكتب موضوع القصة هنا لتقسيمها إلى مشاهد..."
                className="flex-1 px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none focus:border-indigo-500"
              />
              <button
                type="button"
                onClick={() => void handleAiPlanStoryboard()}
                disabled={planningAi || !storyTitle.trim()}
                className="px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-slate-950 text-xs font-bold flex items-center justify-center gap-1.5 transition whitespace-nowrap shrink-0 cursor-pointer"
              >
                {planningAi ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>جاري تقسيم القصة...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>تخطيط المشاهد تلقائياً</span>
                  </>
                )}
              </button>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-300 flex items-center justify-between">
                <span>ثابت وصف الشخصية في كل اللقطات (Character Continuity Anchor)</span>
                <span className="text-[11px] text-slate-500 font-mono">
                  يُدمج تلقائياً في كل مشهد
                </span>
              </label>
              <textarea
                rows={2}
                dir="ltr"
                value={characterAnchor}
                onChange={(e) => setCharacterAnchor(e.target.value)}
                placeholder="Describe character attire, hair, age, and distinctive look once to lock consistency..."
                className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-100 font-mono focus:outline-none focus:border-indigo-500 resize-none"
              />
            </div>
          </div>

          {/* Saved Character Presets + Format Controls */}
          <div className="lg:col-span-5 p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-3.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-200 flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5 text-indigo-400" />
                <span>استيراد شخصية محفوظة</span>
              </span>
              <span className="text-[11px] font-mono tabular-nums text-slate-500">
                {characters.length} متاحة
              </span>
            </div>

            {characters.length > 0 ? (
              <select
                value={selectedCharId}
                onChange={(e) => handleSelectCharacter(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-800 text-xs text-white focus:outline-none focus:border-indigo-500"
              >
                <option value="">وصف حر (بدون شخصية مرتبطة)</option>
                {characters.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} · {c.style} ({c.aspectRatio})
                  </option>
                ))}
              </select>
            ) : (
              <p className="text-[11px] text-slate-500 leading-relaxed">
                يمكنك حفظ الشخصيات من استوديو الفيديو، أو كتابة وصف ثابت للشخصية مباشرة في الحقل
                المقابل.
              </p>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-800/80">
              <span className="text-xs text-slate-400">أبعاد اللوحة:</span>
              <div className="flex items-center gap-1.5">
                {(["16:9", "1:1", "9:16"] as const).map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setAspectRatio(r)}
                    className={`px-3 py-1 rounded-lg text-xs font-mono font-bold border transition cursor-pointer ${
                      aspectRatio === r
                        ? "bg-indigo-600 border-indigo-500 text-white"
                        : "bg-slate-900 border-slate-800 text-slate-300 hover:bg-slate-800"
                    }`}
                  >
                    {r}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-800/80">
              <label className="flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={autoEnhanceShots}
                  onChange={(e) => setAutoEnhanceShots(e.target.checked)}
                  className="rounded border-slate-700 bg-slate-900 text-indigo-500 focus:ring-0 w-3.5 h-3.5"
                />
                <span className="text-[11px] font-semibold text-slate-300">
                  تحسين الوصف تلقائياً (اختياري)
                </span>
              </label>
              <button
                type="button"
                onClick={handleClearAllShotPresets}
                className="text-[11px] text-indigo-300 hover:text-indigo-200 underline cursor-pointer"
              >
                بدون إعداد إضافي للعدسة والإضاءة
              </button>
            </div>

            <div className="flex items-center justify-between gap-2 pt-1">
              <button
                type="button"
                onClick={handleAddShot}
                disabled={shots.length >= 6}
                className="px-3 py-1.5 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 disabled:opacity-40 text-xs text-slate-200 flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>إضافة لقطة ({shots.length}/6)</span>
              </button>
              <button
                type="button"
                onClick={() => handleResetTemplate()}
                className="px-3 py-1.5 rounded-lg text-xs text-slate-400 hover:text-white flex items-center gap-1 transition cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>إعادة ضبط</span>
              </button>
            </div>
          </div>
        </div>

        {globalError && (
          <div className="p-3 rounded-xl border border-rose-500/40 bg-rose-950/30 text-xs text-rose-200">
            {globalError}
          </div>
        )}

        {stagedNotice && (
          <div className="p-3 rounded-xl border border-emerald-500/40 bg-emerald-950/30 text-xs text-emerald-300 flex items-center gap-2">
            <Check className="w-4 h-4 shrink-0" />
            <span>{stagedNotice}</span>
          </div>
        )}
      </div>

      {/* Storyboard Multi-Shot Visual Sequence Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {shots.map((shot, idx) => (
          <article
            key={shot.id}
            className="rounded-2xl bg-slate-900 border border-slate-800 overflow-hidden flex flex-col"
          >
            {/* Card Header */}
            <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between gap-2 bg-slate-950/60">
              <div className="flex items-center gap-2 min-w-0">
                <span className="font-mono tabular-nums text-xs font-bold text-indigo-400 shrink-0">
                  {String(idx + 1).padStart(2, "0")}.
                </span>
                <input
                  type="text"
                  value={shot.titleAr}
                  onChange={(e) => updateShot(shot.id, { titleAr: e.target.value })}
                  className="bg-transparent text-xs font-bold text-white focus:outline-none border-b border-transparent focus:border-indigo-500 min-w-0 truncate"
                />
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <span className="text-[11px] font-mono text-slate-400">{aspectRatio}</span>
                {shots.length > 2 && (
                  <button
                    type="button"
                    onClick={() => handleRemoveShot(shot.id)}
                    title="حذف اللقطة"
                    className="p-1 rounded text-slate-500 hover:text-rose-400 transition cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            {/* Preview Frame Canvas */}
            <div
              className={`relative bg-slate-950 border-b border-slate-800 flex items-center justify-center overflow-hidden ${
                aspectRatio === "16:9"
                  ? "aspect-video"
                  : aspectRatio === "9:16"
                    ? "aspect-[9/12] max-h-80 mx-auto w-full"
                    : "aspect-square max-h-72 w-full"
              }`}
            >
              {shot.rendering ? (
                <div className="flex flex-col items-center gap-2 text-slate-300">
                  <Loader2 className="w-7 h-7 text-indigo-400 animate-spin" />
                  <span className="text-xs">جاري رسم الإطار السينمائي...</span>
                </div>
              ) : shot.renderedUrl ? (
                <img
                  src={shot.renderedUrl}
                  alt={shot.titleAr}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="p-6 text-center space-y-1.5">
                  <ImageIcon className="w-7 h-7 text-slate-700 mx-auto" />
                  <p className="text-xs text-slate-400">{shot.beatLabel}</p>
                  <p className="text-[11px] text-slate-600 max-w-xs">
                    اضبط العدسة والإضاءة وأوصاف اللقطة بالأسفل ثم اضغط توليد الإطار.
                  </p>
                </div>
              )}
            </div>

            {/* Controls Body */}
            <div className="p-4 space-y-3 flex-1 flex flex-col justify-between">
              <div className="space-y-3">
                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <label className="block text-[11px] font-semibold text-slate-400">
                      وصف اللقطة والمشهد (Shot Prompt)
                    </label>
                    {shot.isCompliantAlternative && (
                      <span className="px-2 py-0.5 rounded bg-amber-950/80 border border-amber-500/40 text-[10px] font-bold text-amber-300">
                        بديل متوافق (غير مطابق للأصل)
                      </span>
                    )}
                  </div>
                  <textarea
                    rows={2}
                    dir="ltr"
                    value={shot.promptEn}
                    onChange={(e) =>
                      updateShot(shot.id, {
                        promptEn: e.target.value,
                        isCompliantAlternative: false,
                      })
                    }
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-100 focus:outline-none focus:border-indigo-500 resize-none leading-relaxed"
                  />
                </div>

                {shot.promptEn.trim() && !evaluateLocalContentPolicy(shot.promptEn).allowed && (
                  <div className="p-2.5 rounded-lg border border-amber-500/45 bg-amber-950/30 text-[11px] text-amber-100 leading-snug space-y-2">
                    <p className="font-bold text-amber-300">
                      تعذر تنفيذ وصف اللقطة بصيغته الحالية قبل التوليد (لن يُخصم رصيد)
                    </p>
                    <p>{evaluateLocalContentPolicy(shot.promptEn).reason}</p>
                    <CompliantAlternativeCard
                      compact
                      originalPrompt={shot.promptEn}
                      onApprovePrompt={(approvedPrompt) => {
                        updateShot(shot.id, {
                          promptEn: approvedPrompt,
                          isCompliantAlternative: true,
                          error: undefined,
                          diagnostics: undefined,
                        });
                        setOpenPromptPreviewIds((prev) => ({ ...prev, [shot.id]: true }));
                      }}
                    />
                  </div>
                )}

                {/* Lens & Lighting Per Shot */}
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="space-y-1">
                    <label className="text-[11px] text-slate-400 flex items-center gap-1">
                      <Camera className="w-3 h-3 text-indigo-400" />
                      <span>العدسة (Lens)</span>
                    </label>
                    <select
                      value={shot.lensId}
                      onChange={(e) => updateShot(shot.id, { lensId: e.target.value })}
                      className="w-full px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-[11px] text-white"
                    >
                      {LENS_PRESETS.map((l) => (
                        <option key={l.id} value={l.id}>
                          {l.labelAr}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="text-[11px] text-slate-400 flex items-center gap-1">
                      <Layers className="w-3 h-3 text-amber-400" />
                      <span>الإضاءة (Lighting)</span>
                    </label>
                    <select
                      value={shot.lightingId}
                      onChange={(e) => updateShot(shot.id, { lightingId: e.target.value })}
                      className="w-full px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-[11px] text-white"
                    >
                      {LIGHTING_PRESETS.map((lt) => (
                        <option key={lt.id} value={lt.id}>
                          {lt.labelAr}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="block text-[11px] text-slate-400">
                    التعليق / الحوار المرافق للفيديو (اختياري)
                  </label>
                  <input
                    type="text"
                    value={shot.speechText}
                    onChange={(e) => updateShot(shot.id, { speechText: e.target.value })}
                    placeholder="سطر حواري أو تعليق صوتي للمشهد..."
                    className="w-full px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-xs text-slate-200 focus:outline-none focus:border-indigo-500"
                  />
                </div>

                {/* Pre-generation Final Shot Prompt Preview */}
                <div className="rounded-lg border border-slate-800 bg-slate-950 p-2 space-y-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      setOpenPromptPreviewIds((prev) => ({ ...prev, [shot.id]: !prev[shot.id] }))
                    }
                    className="w-full flex items-center justify-between text-[11px] font-semibold text-slate-300 hover:text-indigo-300 transition cursor-pointer"
                  >
                    <span className="flex items-center gap-1.5">
                      <Eye className="w-3 h-3 text-indigo-400" />
                      <span>معاينة النص النهائي قبل التوليد</span>
                    </span>
                    {openPromptPreviewIds[shot.id] ? (
                      <ChevronUp className="w-3.5 h-3.5 text-slate-400" />
                    ) : (
                      <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                    )}
                  </button>
                  {openPromptPreviewIds[shot.id] && (
                    <div
                      dir="auto"
                      className="p-2 rounded bg-slate-900 border border-slate-800 text-[10px] font-mono text-slate-300 leading-relaxed break-words max-h-28 overflow-y-auto"
                    >
                      {buildFullShotPrompt(shot) || "—"}
                    </div>
                  )}
                </div>

                {shot.error && (
                  <div className="p-2.5 rounded-lg border border-rose-500/40 bg-rose-950/30 text-[11px] text-rose-200 leading-snug space-y-2">
                    <p>{shot.error}</p>
                    {shot.diagnostics?.errorCategory === "safety_block" &&
                      evaluateLocalContentPolicy(shot.promptEn).allowed && (
                        <CompliantAlternativeCard
                          compact
                          originalPrompt={shot.promptEn}
                          onApprovePrompt={(approvedPrompt) => {
                            updateShot(shot.id, {
                              promptEn: approvedPrompt,
                              isCompliantAlternative: true,
                              error: undefined,
                              diagnostics: undefined,
                            });
                            setOpenPromptPreviewIds((prev) => ({ ...prev, [shot.id]: true }));
                          }}
                        />
                      )}
                  </div>
                )}

                {shot.diagnostics && (
                  <div className="rounded-lg border border-slate-800 bg-slate-950 p-2 space-y-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        setOpenDiagnosticsIds((prev) => ({ ...prev, [shot.id]: !prev[shot.id] }))
                      }
                      className="w-full flex items-center justify-between text-[11px] font-semibold text-slate-300 hover:text-white transition cursor-pointer"
                    >
                      <span className="flex items-center gap-1.5">
                        <Activity className="w-3 h-3 text-amber-400" />
                        <span>تشخيص التطوير</span>
                      </span>
                      <span className="font-mono text-[10px] text-slate-400">
                        {shot.diagnostics.traceId}
                      </span>
                    </button>
                    {openDiagnosticsIds[shot.id] && (
                      <div
                        className="space-y-1.5 pt-1 border-t border-slate-800 text-[10px] font-mono text-slate-300"
                        dir="ltr"
                      >
                        <div className="grid grid-cols-2 gap-1 bg-slate-900 p-1.5 rounded border border-slate-800">
                          <div>stage: {shot.diagnostics.stoppedStage}</div>
                          <div>cat: {shot.diagnostics.errorCategory || "ok"}</div>
                          <div>
                            code: {shot.diagnostics.httpStatus ?? "-"} /{" "}
                            {shot.diagnostics.errorCode || "-"}
                          </div>
                          <div className="truncate">
                            model: {shot.diagnostics.actualModel || "-"}
                          </div>
                          {(shot.diagnostics.finishReason || shot.diagnostics.blockReason) && (
                            <div className="col-span-2 text-amber-300">
                              finish: {shot.diagnostics.finishReason || "-"} · block:{" "}
                              {shot.diagnostics.blockReason || "-"}
                            </div>
                          )}
                        </div>
                        {shot.diagnostics.attempts.length > 0 && (
                          <div className="space-y-1 max-h-24 overflow-y-auto">
                            {shot.diagnostics.attempts.map((att, aIdx) => (
                              <div
                                key={aIdx}
                                className="px-1.5 py-0.5 rounded bg-slate-900/70 border border-slate-800/80 flex items-center justify-between gap-2"
                              >
                                <span className="truncate">{att.model}</span>
                                <span className={att.ok ? "text-emerald-400" : "text-rose-400"}>
                                  {att.ok
                                    ? "200"
                                    : `${att.errorCategory} (${att.httpStatus ?? "-"})`}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Card Action Buttons */}
              <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-800/80">
                <button
                  type="button"
                  disabled={
                    shot.rendering ||
                    batchRunning ||
                    (Boolean(shot.promptEn.trim()) &&
                      !evaluateLocalContentPolicy(shot.promptEn).allowed)
                  }
                  onClick={() => void renderSingleShot(shot)}
                  className="flex-1 py-2 px-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs font-bold flex items-center justify-center gap-1.5 transition whitespace-nowrap cursor-pointer"
                >
                  {shot.rendering ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="w-3.5 h-3.5" />
                  )}
                  <span>{shot.renderedUrl ? "إعادة توليد الإطار" : "توليد الإطار"}</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleSendShotToVideo(shot)}
                  className="py-2 px-3.5 rounded-xl border border-slate-700 bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs font-bold flex items-center justify-center gap-1.5 transition whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5 text-emerald-400" />
                  <span>تحريك بالفيديو</span>
                </button>
              </div>
            </div>
          </article>
        ))}
      </div>

      {/* Reference Recent Gallery Snapshots (optional visual inspiration strip) */}
      {galleryPreview.length > 0 && (
        <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 space-y-3">
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold text-slate-200">
              آخر الصور المحفوظة في معرضك ({galleryPreview.length})
            </span>
            <Link to="/gallery" className="text-indigo-400 hover:text-indigo-300 font-semibold">
              فتح المعرض الكامل ←
            </Link>
          </div>
          <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5">
            {galleryPreview.map((img) => (
              <div
                key={img.id}
                className="aspect-square rounded-lg overflow-hidden border border-slate-800 bg-slate-950"
              >
                <img
                  src={img.local_data_url || img.image_url}
                  alt={img.prompt}
                  className="w-full h-full object-cover"
                />
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
