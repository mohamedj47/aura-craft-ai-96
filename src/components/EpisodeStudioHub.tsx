import { useEffect, useState, type ChangeEvent } from "react";
import {
  Clapperboard,
  Users,
  Sliders,
  Sparkles,
  Loader2,
  Play,
  Trash2,
  Download,
  CheckCircle2,
  Gauge,
  Music,
  Captions,
  Ratio,
  Copy,
  Check,
  Image as ImageIcon,
  History,
  Plus,
  KeyRound,
} from "lucide-react";
import { autoSaveGeneratedVideo, type SavedVideo } from "@/lib/gallery-store";
import {
  deleteCharacterPreset,
  getCharacterPresets,
  stagePendingStudioScene,
  type CharacterPreset,
} from "@/lib/character-bible";
import {
  deleteEpisodeFromHistory,
  fetchZeroGpuPoolQuotaSummary,
  getEpisodeHistory,
  loadActiveEpisodeDraft,
  loadEpisodeStudioSection,
  postProduceVideoRequest,
  runEpisodeDirectorRequest,
  saveActiveEpisodeDraft,
  saveEpisodeStudioSection,
  saveEpisodeToHistory,
  type EpisodePlanData,
  type QuotaSummaryResult,
  type SavedEpisodeDraft,
} from "@/lib/episode-helpers";

interface EpisodeStudioHubProps {
  videos: SavedVideo[];
  onRefreshGallery?: () => Promise<void> | void;
}

export default function EpisodeStudioHub({ videos, onRefreshGallery }: EpisodeStudioHubProps) {
  const [section, setSection] = useState<"director" | "postprod" | "characters">("director");

  // --- Quota Estimator & Multi-Account HF Tokens ---
  const [quotaInfo, setQuotaInfo] = useState<QuotaSummaryResult | null>(null);
  const [loadingQuota, setLoadingQuota] = useState(false);
  const [hfTokenInput, setHfTokenInput] = useState("");
  const [showTokenDrawer, setShowTokenDrawer] = useState(false);

  const loadQuota = async (tokenOverride?: string) => {
    setLoadingQuota(true);
    try {
      const q = await fetchZeroGpuPoolQuotaSummary(tokenOverride);
      setQuotaInfo(q);
    } catch {
      setQuotaInfo(null);
    } finally {
      setLoadingQuota(false);
    }
  };

  // --- Character Bible ---
  const [characters, setCharacters] = useState<CharacterPreset[]>([]);
  const [selectedCharId, setSelectedCharId] = useState<string>("");

  const loadCharacters = async () => {
    const list = await getCharacterPresets();
    setCharacters(list);
  };

  useEffect(() => {
    try {
      const stored = localStorage.getItem("auracraft_hf_token") || "";
      setHfTokenInput(stored);
      loadQuota(stored);
    } catch {
      loadQuota();
    }
    loadCharacters();

    const handleStorage = (e: StorageEvent) => {
      if (e.key === "auracraft_hf_token") {
        const nextVal = e.newValue || "";
        setHfTokenInput(nextVal);
        void loadQuota(nextVal);
      }
    };
    window.addEventListener("storage", handleStorage);
    return () => window.removeEventListener("storage", handleStorage);
  }, []);

  const selectedCharacter = characters.find((c) => c.id === selectedCharId) || null;

  // --- AI Episode Director State ---
  const [hasHydratedDirector, setHasHydratedDirector] = useState(false);
  const [activeDraftId, setActiveDraftId] = useState<string>("");
  const [idea, setIdea] = useState("");
  const [sceneCount, setSceneCount] = useState<number>(4);
  const [dialect, setDialect] = useState<"fusha" | "egyptian" | "gulf" | "levantine" | "english">(
    "egyptian",
  );
  const [tone, setTone] = useState<"dramatic" | "epic" | "calm" | "interview">("dramatic");
  const [durationPerScene, setDurationPerScene] = useState<5 | 10>(5);
  const [directing, setDirecting] = useState(false);
  const [directorError, setDirectorError] = useState<string | null>(null);
  const [plan, setPlan] = useState<EpisodePlanData | null>(null);
  const [launchedSceneNumbers, setLaunchedSceneNumbers] = useState<number[]>([]);
  const [episodeHistory, setEpisodeHistory] = useState<SavedEpisodeDraft[]>([]);
  const [copiedSceneNum, setCopiedSceneNum] = useState<number | null>(null);

  useEffect(() => {
    const savedSection = loadEpisodeStudioSection();
    if (savedSection) {
      setSection(savedSection);
    }
    const history = getEpisodeHistory();
    setEpisodeHistory(history);

    const savedDraft = loadActiveEpisodeDraft();
    if (savedDraft) {
      setActiveDraftId(savedDraft.id);
      setIdea(savedDraft.idea);
      setSceneCount(savedDraft.sceneCount);
      setDialect(savedDraft.dialect);
      setTone(savedDraft.tone);
      setDurationPerScene(savedDraft.durationPerScene);
      setSelectedCharId(savedDraft.selectedCharId);
      setPlan(savedDraft.plan);
      setLaunchedSceneNumbers(savedDraft.launchedSceneNumbers || []);
    } else if (history[0]) {
      const latest = history[0];
      setActiveDraftId(latest.id);
      setIdea(latest.idea);
      setSceneCount(latest.sceneCount);
      setDialect(latest.dialect);
      setTone(latest.tone);
      setDurationPerScene(latest.durationPerScene);
      setSelectedCharId(latest.selectedCharId);
      setPlan(latest.plan);
      setLaunchedSceneNumbers(latest.launchedSceneNumbers || []);
    }
    setHasHydratedDirector(true);
  }, []);

  useEffect(() => {
    if (!hasHydratedDirector) return;
    saveEpisodeStudioSection(section);
  }, [section, hasHydratedDirector]);

  useEffect(() => {
    if (!hasHydratedDirector) return;
    if (!idea.trim() && !plan) {
      saveActiveEpisodeDraft(null);
      return;
    }
    const draft: SavedEpisodeDraft = {
      id: activeDraftId || `ep_${Date.now()}`,
      idea,
      sceneCount,
      dialect,
      tone,
      durationPerScene,
      selectedCharId,
      plan,
      launchedSceneNumbers,
      updatedAt: new Date().toISOString(),
    };
    saveActiveEpisodeDraft(draft);
  }, [
    hasHydratedDirector,
    activeDraftId,
    idea,
    sceneCount,
    dialect,
    tone,
    durationPerScene,
    selectedCharId,
    plan,
    launchedSceneNumbers,
  ]);

  const handleLoadSavedDraft = (draft: SavedEpisodeDraft) => {
    setActiveDraftId(draft.id);
    setIdea(draft.idea);
    setSceneCount(draft.sceneCount);
    setDialect(draft.dialect);
    setTone(draft.tone);
    setDurationPerScene(draft.durationPerScene);
    setSelectedCharId(draft.selectedCharId);
    setPlan(draft.plan);
    setLaunchedSceneNumbers(draft.launchedSceneNumbers || []);
    setDirectorError(null);
  };

  const handleStartNewStory = () => {
    setActiveDraftId(`ep_${Date.now()}`);
    setIdea("");
    setPlan(null);
    setLaunchedSceneNumbers([]);
    setDirectorError(null);
    saveActiveEpisodeDraft(null);
  };

  const handleDeleteSavedDraft = (id: string) => {
    const next = deleteEpisodeFromHistory(id);
    setEpisodeHistory(next);
    if (activeDraftId === id) {
      if (next[0]) {
        handleLoadSavedDraft(next[0]);
      } else {
        handleStartNewStory();
      }
    }
  };

  const handleGeneratePlan = async () => {
    if (!idea.trim() || directing) return;
    setDirecting(true);
    setDirectorError(null);
    try {
      const res = await runEpisodeDirectorRequest({
        idea: idea.trim(),
        sceneCount,
        characterName: selectedCharacter?.name,
        dialect,
        tone,
        durationPerScene,
      });
      const draftId = `ep_${Date.now()}`;
      const newDraft: SavedEpisodeDraft = {
        id: draftId,
        idea: idea.trim(),
        sceneCount,
        dialect,
        tone,
        durationPerScene,
        selectedCharId,
        plan: res,
        launchedSceneNumbers: [],
        updatedAt: new Date().toISOString(),
      };
      setActiveDraftId(draftId);
      setLaunchedSceneNumbers([]);
      setPlan(res);
      saveActiveEpisodeDraft(newDraft);
      setEpisodeHistory(saveEpisodeToHistory(newDraft));
    } catch (err) {
      setDirectorError((err as Error)?.message || "تعذر إنشاء خطة المشاهد.");
    } finally {
      setDirecting(false);
    }
  };

  const persistSceneLaunch = (sceneNumber: number) => {
    const nextLaunched = launchedSceneNumbers.includes(sceneNumber)
      ? launchedSceneNumbers
      : [...launchedSceneNumbers, sceneNumber];
    setLaunchedSceneNumbers(nextLaunched);
    if (plan) {
      const updatedDraft: SavedEpisodeDraft = {
        id: activeDraftId || `ep_${Date.now()}`,
        idea,
        sceneCount,
        dialect,
        tone,
        durationPerScene,
        selectedCharId,
        plan,
        launchedSceneNumbers: nextLaunched,
        updatedAt: new Date().toISOString(),
      };
      saveActiveEpisodeDraft(updatedDraft);
      setEpisodeHistory(saveEpisodeToHistory(updatedDraft));
    }
  };

  const handleLaunchScene = (sceneIdx: number, mode: "video" | "image" = "video") => {
    const scene = plan?.scenes?.[sceneIdx];
    if (!scene) return;
    persistSceneLaunch(scene.sceneNumber);
    stagePendingStudioScene({
      userPrompt: scene.motionPromptEn,
      speechText: scene.speechText,
      cameraMotion: scene.cameraMotion,
      voice: selectedCharacter?.voice || scene.voiceRole || "auto",
      dialectMode: selectedCharacter?.dialectMode || (dialect === "english" ? "original" : dialect),
      duration: scene.durationSeconds,
      style: selectedCharacter?.style || "cinematic",
      aspectRatio: selectedCharacter?.aspectRatio || "1:1",
      portraitDataUrl: selectedCharacter?.portraitDataUrl,
      characterName: selectedCharacter?.name,
      sceneLabel: `المشهد ${scene.sceneNumber}: ${scene.titleAr}`,
    });
    if (mode === "image") {
      window.location.href = `/?scenePrompt=${encodeURIComponent(scene.motionPromptEn)}`;
    } else {
      window.location.href = "/#living-portrait";
    }
  };

  // --- Post-Production Studio State ---
  const [selectedVideoId, setSelectedVideoId] = useState<string>(() => videos[0]?.id || "");
  const activeVideo =
    videos.find((v) => v.id === selectedVideoId) || (videos.length > 0 ? videos[0] : null);

  const [exportRatio, setExportRatio] = useState<"original" | "9:16" | "16:9" | "1:1">("original");
  const [speed, setSpeed] = useState<0.75 | 1 | 1.25>(1);
  const [musicMood, setMusicMood] = useState<"none" | "epic" | "calm" | "mystery" | "uploaded">(
    "none",
  );
  const [customMusicBase64, setCustomMusicBase64] = useState<string>("");
  const [customMusicName, setCustomMusicName] = useState<string>("");
  const [musicVolume, setMusicVolume] = useState<number>(0.25);
  const [titleOverlay, setTitleOverlay] = useState("");
  const [watermarkText, setWatermarkText] = useState("");
  const [subtitleText, setSubtitleText] = useState("");
  const [subStart, setSubStart] = useState("0");
  const [subEnd, setSubEnd] = useState("5");

  const [processingPost, setProcessingPost] = useState(false);
  const [postError, setPostError] = useState<string | null>(null);
  const [producedUrl, setProducedUrl] = useState<string | null>(null);
  const [producedBlob, setProducedBlob] = useState<Blob | null>(null);
  const [producedMeta, setProducedMeta] = useState<{
    duration: number;
    width: number;
    height: number;
  } | null>(null);
  const [savingPost, setSavingPost] = useState(false);
  const [savedPost, setSavedPost] = useState(false);

  const handleUploadCustomAudio = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCustomMusicName(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      setCustomMusicBase64(String(reader.result || ""));
      setMusicMood("uploaded");
    };
    reader.readAsDataURL(file);
  };

  const handleRunPostProduction = async () => {
    if (!activeVideo || processingPost) return;
    setProcessingPost(true);
    setPostError(null);
    setSavedPost(false);
    if (producedUrl) {
      URL.revokeObjectURL(producedUrl);
      setProducedUrl(null);
    }
    setProducedBlob(null);

    try {
      const cues = subtitleText.trim()
        ? [
            {
              startSec: Math.max(0, parseFloat(subStart) || 0),
              endSec: Math.max(0.5, parseFloat(subEnd) || 5),
              text: subtitleText.trim(),
            },
          ]
        : [];

      const res = await postProduceVideoRequest({
        source: {
          blob: activeVideo.video_blob,
          localDataUrl: activeVideo.local_data_url,
          videoUrl: activeVideo.video_url,
        },
        exportRatio,
        speed,
        musicMood,
        customMusicBase64: musicMood === "uploaded" ? customMusicBase64 : undefined,
        musicVolume,
        subtitles: cues,
        titleOverlay: titleOverlay.trim() || undefined,
        watermarkText: watermarkText.trim() || undefined,
      });

      setProducedUrl(res.url);
      setProducedBlob(res.blob);
      setProducedMeta({ duration: res.duration, width: res.width, height: res.height });
    } catch (err) {
      setPostError((err as Error)?.message || "تعذر إخراج الفيديو النهائي.");
    } finally {
      setProcessingPost(false);
    }
  };

  const handleSaveProducedToGallery = async () => {
    if (!producedBlob || !producedUrl || !activeVideo || savingPost || savedPost) return;
    setSavingPost(true);
    try {
      await autoSaveGeneratedVideo({
        video_url: producedUrl,
        source_image_url: activeVideo.source_image_url,
        prompt: titleOverlay.trim()
          ? `مونتاج نهائي: ${titleOverlay.trim()}`
          : `مونتاج (${exportRatio}): ${activeVideo.prompt}`,
        duration: `${Math.max(1, Math.round(producedMeta?.duration || 5))}s`,
        camera_motion: activeVideo.camera_motion || "Post-Production",
        motion_level: activeVideo.motion_level || "medium",
        style: activeVideo.style || "cinematic",
        aspect_ratio: exportRatio === "original" ? activeVideo.aspect_ratio || "1:1" : exportRatio,
        video_blob: producedBlob,
      });
      setSavedPost(true);
      await onRefreshGallery?.();
    } catch (err) {
      setPostError((err as Error)?.message || "تعذر حفظ الفيديو المعدل.");
    } finally {
      setSavingPost(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Sub-Navigation + ZeroGPU Quota Estimator Strip */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 p-4 rounded-xl border border-slate-800 bg-slate-900">
        <div className="flex flex-wrap items-center gap-1.5 bg-slate-950 p-1 rounded-lg border border-slate-800">
          <button
            type="button"
            onClick={() => setSection("director")}
            className={`px-3.5 py-2 rounded-md text-xs font-bold flex items-center gap-1.5 transition whitespace-nowrap shrink-0 ${
              section === "director"
                ? "bg-indigo-600 text-white"
                : "text-slate-400 hover:text-white"
            }`}
          >
            <Clapperboard className="w-3.5 h-3.5" />
            <span>المخرج الذكي (السيناريو)</span>
          </button>

          <button
            type="button"
            onClick={() => setSection("postprod")}
            className={`px-3.5 py-2 rounded-md text-xs font-bold flex items-center gap-1.5 transition whitespace-nowrap shrink-0 ${
              section === "postprod"
                ? "bg-indigo-600 text-white"
                : "text-slate-400 hover:text-white"
            }`}
          >
            <Sliders className="w-3.5 h-3.5" />
            <span>استوديو المونتاج والتصدير</span>
          </button>

          <button
            type="button"
            onClick={() => setSection("characters")}
            className={`px-3.5 py-2 rounded-md text-xs font-bold flex items-center gap-1.5 transition whitespace-nowrap shrink-0 ${
              section === "characters"
                ? "bg-indigo-600 text-white"
                : "text-slate-400 hover:text-white"
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            <span>سجل الشخصيات ({characters.length})</span>
          </button>
        </div>

        {/* Real-time ZeroGPU Pre-Flight Quota Meter */}
        <div className="flex flex-wrap items-center gap-2.5 text-xs text-slate-300 font-mono tabular-nums">
          <Gauge className="w-4 h-4 text-indigo-400 shrink-0" />
          {loadingQuota ? (
            <span className="text-slate-400">جاري فحص حصة جميع الحسابات...</span>
          ) : quotaInfo && quotaInfo.remainingSeconds !== null ? (
            <div className="flex flex-wrap items-center gap-2">
              <span>
                رصيد التوكنات ({Math.max(1, quotaInfo.accountCount)} حساب):{" "}
                <strong className="text-white">{quotaInfo.remainingSeconds}s</strong>
              </span>
              <span aria-hidden="true" className="text-slate-600">
                ·
              </span>
              <span className="text-emerald-400">
                يكفي ~{quotaInfo.estimated5sScenes} مشاهد (5ث)
              </span>
              <span aria-hidden="true" className="text-slate-600">
                /
              </span>
              <span className="text-slate-400">{quotaInfo.estimated3sScenes} مشاهد (3ث)</span>
            </div>
          ) : (
            <span className="text-slate-400">
              التوكنات النشطة: {quotaInfo?.usableTokens ?? 0} / {quotaInfo?.tokenPoolSize ?? 0}
            </span>
          )}
          <button
            type="button"
            onClick={() => void loadQuota(hfTokenInput)}
            className="px-2.5 py-1 rounded border border-slate-700 bg-slate-800 hover:bg-slate-700 text-[11px] text-slate-200 whitespace-nowrap"
          >
            تحديث
          </button>
          <button
            type="button"
            onClick={() => setShowTokenDrawer((prev) => !prev)}
            className={`px-2.5 py-1 rounded border text-[11px] flex items-center gap-1 whitespace-nowrap transition ${
              showTokenDrawer
                ? "border-indigo-500 bg-indigo-600/20 text-indigo-200"
                : "border-slate-700 bg-slate-800 hover:bg-slate-700 text-slate-200"
            }`}
          >
            <KeyRound className="w-3 h-3 text-indigo-400" />
            <span>مفاتيح HF ({quotaInfo?.tokenPoolSize ?? 0})</span>
          </button>
        </div>
      </div>

      {/* Inline Multi-Account Hugging Face Token Manager & Account Breakdown */}
      {showTokenDrawer && (
        <div className="p-4 rounded-xl border border-indigo-500/30 bg-slate-900/95 space-y-3 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-bold text-white flex items-center gap-1.5">
                <KeyRound className="w-3.5 h-3.5 text-indigo-400" />
                <span>إدارة مفاتيح Hugging Face المتعددة (بالتوالي + جمع الرصيد)</span>
              </h3>
              <p className="text-[11px] text-slate-400 mt-0.5">
                أضف توكن كل حساب في سطر جديد (أو مفصولاً بفاصلة)، وسيجمع النظام رصيد كل الحسابات
                المختلفة ويشغّلها بالتوالي تلقائياً.
              </p>
            </div>
          </div>

          <textarea
            rows={3}
            dir="ltr"
            value={hfTokenInput}
            onChange={(e) => {
              const val = e.target.value;
              setHfTokenInput(val);
              try {
                localStorage.setItem("auracraft_hf_token", val);
              } catch {
                // ignore
              }
            }}
            placeholder={"hf_account1_token...\nhf_account2_token..."}
            className="w-full rounded-lg border border-slate-700 bg-slate-950 p-2.5 text-xs text-white font-mono placeholder:text-slate-600 focus:border-indigo-500 outline-none"
          />

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  try {
                    localStorage.setItem("auracraft_hf_token", hfTokenInput);
                  } catch {
                    // ignore
                  }
                  void loadQuota(hfTokenInput);
                }}
                className="px-3.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-[11px] transition"
              >
                حفظ وتحديث الرصيد
              </button>
              {hfTokenInput.trim() && (
                <button
                  type="button"
                  onClick={() => {
                    setHfTokenInput("");
                    try {
                      localStorage.removeItem("auracraft_hf_token");
                    } catch {
                      // ignore
                    }
                    void loadQuota("");
                  }}
                  className="px-2.5 py-1.5 rounded-lg border border-slate-700 text-slate-400 hover:text-rose-300 text-[11px] transition"
                >
                  مسح المفاتيح المضافة
                </button>
              )}
            </div>
          </div>

          {quotaInfo && quotaInfo.accounts.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 pt-2 border-t border-slate-800">
              {quotaInfo.accounts.map((acc, i) => (
                <div
                  key={`${acc.source}-${acc.masked}-${i}`}
                  className={`p-2.5 rounded-lg border text-[11px] space-y-1 ${
                    !acc.valid
                      ? "border-rose-500/30 bg-rose-950/20 text-rose-200"
                      : acc.duplicateOfAccount
                        ? "border-amber-500/30 bg-amber-950/20 text-amber-200"
                        : "border-slate-800 bg-slate-950 text-slate-200"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 font-mono">
                    <span className="font-bold text-indigo-300">
                      {acc.accountName ? `@${acc.accountName}` : acc.source}
                    </span>
                    <span className="text-slate-500">{acc.masked}</span>
                  </div>
                  <div className="flex items-center justify-between gap-2 text-[10px]">
                    {!acc.valid ? (
                      <span className="text-rose-300">مفتاح غير صالح (401/403)</span>
                    ) : acc.duplicateOfAccount ? (
                      <span className="text-amber-300">
                        مكرر لنفس الحساب (لا يضيف رصيداً جديداً)
                      </span>
                    ) : (
                      <span className="text-emerald-400">
                        متاح: {acc.remainingSeconds ?? "?"}s / {acc.baseSeconds ?? 300}s
                      </span>
                    )}
                    <span className="text-slate-500">{acc.source}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* SECTION 1: AI EPISODE DIRECTOR */}
      {section === "director" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-5 space-y-4 rounded-xl border border-slate-800 bg-slate-900 p-5">
            <div className="border-b border-slate-800 pb-3">
              <h2 className="text-sm font-bold text-white">تخطيط الحلقة بالذكاء الاصطناعي</h2>
              <p className="text-xs text-slate-400 mt-1">
                اكتب فكرة الحلقة، وسيقسمها المخرج إلى مشاهد متصلة بوصف حركة لـ Wan 2.2 وحوار جاهز
                باللهجة المختارة.
              </p>
            </div>

            {characters.length > 0 && (
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-slate-300 block">
                  ربط بشخصية محفوظة (اختياري)
                </label>
                <select
                  value={selectedCharId}
                  onChange={(e) => setSelectedCharId(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                >
                  <option value="">بدون شخصية محددة (تلقائي)</option>
                  {characters.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.dialectMode} · {c.style})
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-300 block">فكرة أو قصة الحلقة</label>
              <textarea
                rows={4}
                value={idea}
                onChange={(e) => setIdea(e.target.value)}
                placeholder="مثال: محارب يدخل معبداً قديماً في الليل بحثاً عن السيف المفقود ثم يواجه حارس المعبد..."
                className="w-full rounded-lg border border-slate-700 bg-slate-950 p-3 text-xs text-white placeholder:text-slate-600 focus:border-indigo-500 outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-slate-300 block">عدد المشاهد</label>
                <select
                  value={sceneCount}
                  onChange={(e) => setSceneCount(Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                >
                  {[2, 3, 4, 5, 6].map((n) => (
                    <option key={n} value={n}>
                      {n} مشاهد
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-slate-300 block">مدة كل مشهد</label>
                <select
                  value={durationPerScene}
                  onChange={(e) => setDurationPerScene(Number(e.target.value) === 10 ? 10 : 5)}
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                >
                  <option value={5}>5 ثواني (موصى به)</option>
                  <option value={10}>10 ثواني</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-slate-300 block">لهجة الحوار</label>
                <select
                  value={dialect}
                  onChange={(e) =>
                    setDialect(
                      e.target.value as "fusha" | "egyptian" | "gulf" | "levantine" | "english",
                    )
                  }
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                >
                  <option value="egyptian">عامية مصرية</option>
                  <option value="fusha">عربية فصحى</option>
                  <option value="gulf">لهجة خليجية</option>
                  <option value="levantine">لهجة شامية</option>
                  <option value="english">English</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-slate-300 block">الطابع الدرامي</label>
                <select
                  value={tone}
                  onChange={(e) =>
                    setTone(e.target.value as "dramatic" | "epic" | "calm" | "interview")
                  }
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                >
                  <option value="dramatic">درامي / تشويق</option>
                  <option value="epic">ملحمي / حربي</option>
                  <option value="calm">هادئ / تأملي</option>
                  <option value="interview">حواري / بودكاست</option>
                </select>
              </div>
            </div>

            {directorError && (
              <div className="p-3 rounded-lg border border-rose-500/40 bg-rose-950/30 text-xs text-rose-200">
                {directorError}
              </div>
            )}

            <button
              type="button"
              onClick={handleGeneratePlan}
              disabled={!idea.trim() || directing}
              className="w-full py-3 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 text-white text-xs font-bold flex items-center justify-center gap-2 transition whitespace-nowrap"
            >
              {directing ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>جاري إخراج وتقسيم المشاهد...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  <span>كتابة سيناريو ومشاهد الحلقة</span>
                </>
              )}
            </button>
          </div>

          <div className="lg:col-span-7 space-y-4">
            {/* Saved Stories History Bar */}
            {episodeHistory.length > 0 && (
              <div className="p-3.5 rounded-xl border border-slate-800 bg-slate-900/90 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-bold text-slate-200">
                    <History className="w-3.5 h-3.5 text-indigo-400" />
                    <span>القصص المحفوظة ({episodeHistory.length})</span>
                    <span className="text-[10px] font-normal px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                      حفظ تلقائي مستمر ✓
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={handleStartNewStory}
                    className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-[11px] font-semibold text-slate-200 flex items-center gap-1 transition"
                  >
                    <Plus className="w-3 h-3" />
                    <span>قصة جديدة</span>
                  </button>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {episodeHistory.map((item) => {
                    const isCurrent = item.id === activeDraftId;
                    return (
                      <div
                        key={item.id}
                        className={`inline-flex items-center gap-1.5 rounded-lg border text-[11px] transition ${
                          isCurrent
                            ? "border-indigo-500 bg-indigo-600/20 text-white font-semibold"
                            : "border-slate-800 bg-slate-950 text-slate-300 hover:border-slate-700"
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => handleLoadSavedDraft(item)}
                          className="px-2.5 py-1.5 text-right truncate max-w-[200px]"
                          title={item.plan?.title || item.idea}
                        >
                          {item.plan?.title || item.idea.slice(0, 32)}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteSavedDraft(item.id)}
                          className="pl-2 pr-1.5 py-1.5 text-slate-500 hover:text-rose-400 transition"
                          title="حذف القصة"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {!plan ? (
              <div className="py-20 px-6 rounded-xl border border-dashed border-slate-800 bg-slate-900/30 text-center space-y-2">
                <Clapperboard className="w-8 h-8 text-slate-500 mx-auto" />
                <h3 className="text-sm font-bold text-white">لوحة المشاهد ستظهر هنا</h3>
                <p className="text-xs text-slate-400 max-w-md mx-auto">
                  بعد كتابة الفكرة، يمكنك إرسال أي مشهد مباشرة بضغطة واحدة إلى استوديو توليد الصور
                  أو Wan 2.2، مع بقاء القصة كاملة محفوظة تلقائياً هنا.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="p-4 rounded-xl border border-slate-800 bg-slate-900 space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-base font-bold text-white">{plan.title}</h3>
                    <span className="text-[11px] text-emerald-300 bg-emerald-500/10 border border-emerald-500/30 px-2 py-0.5 rounded-full">
                      القصة محفوظة تلقائياً
                    </span>
                  </div>
                  <p className="text-xs text-slate-300">{plan.logline}</p>
                  {plan.visualStyleSummary && (
                    <p className="text-[11px] text-indigo-300 pt-1 border-t border-slate-800">
                      تثبيت النمط البصري: {plan.visualStyleSummary}
                    </p>
                  )}
                </div>

                <div className="space-y-3">
                  {(plan.scenes || []).map((scene, idx) => {
                    const isLaunched = launchedSceneNumbers.includes(scene.sceneNumber);
                    return (
                      <div
                        key={scene.sceneNumber}
                        className={`p-4 rounded-xl border bg-slate-900 space-y-3 ${
                          isLaunched ? "border-emerald-500/40" : "border-slate-800"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-3">
                          <div className="flex items-center gap-2 text-xs font-bold text-white">
                            <span className="font-mono tabular-nums text-indigo-400">
                              {String(scene.sceneNumber).padStart(2, "0")}.
                            </span>
                            <span>{scene.titleAr}</span>
                            {isLaunched && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                                <CheckCircle2 className="w-3 h-3" />
                                <span>تم الإرسال</span>
                              </span>
                            )}
                          </div>
                          <span className="text-[11px] font-mono tabular-nums text-slate-400">
                            {scene.durationSeconds}s · {scene.cameraMotion} · {scene.voiceRole}
                          </span>
                        </div>

                        <div className="space-y-1.5 text-xs">
                          <p className="text-slate-300 leading-relaxed">
                            <span className="text-slate-500">الحوار: </span>
                            &quot;{scene.speechText}&quot;
                          </p>
                          <p className="text-[11px] text-slate-400 font-mono leading-relaxed bg-slate-950 p-2.5 rounded-lg border border-slate-800/80">
                            {scene.motionPromptEn}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => handleLaunchScene(idx, "image")}
                            className="px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1.5 transition whitespace-nowrap"
                          >
                            <ImageIcon className="w-3.5 h-3.5" />
                            <span>توليد صورة للمشهد</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleLaunchScene(idx, "video")}
                            className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold flex items-center gap-1.5 transition whitespace-nowrap"
                          >
                            <Play className="w-3.5 h-3.5" />
                            <span>توليد فيديو للمشهد في الاستوديو</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              navigator.clipboard.writeText(
                                `${scene.motionPromptEn}\n\n${scene.speechText}`,
                              );
                              setCopiedSceneNum(scene.sceneNumber);
                              setTimeout(() => setCopiedSceneNum(null), 1800);
                            }}
                            className="px-3 py-2 rounded-lg border border-slate-700 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs flex items-center gap-1.5 transition whitespace-nowrap"
                          >
                            {copiedSceneNum === scene.sceneNumber ? (
                              <Check className="w-3.5 h-3.5 text-emerald-400" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                            <span>نسخ التفاصيل</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* SECTION 2: POST-PRODUCTION AUDIO, SUBTITLES & MULTI-RATIO EXPORT */}
      {section === "postprod" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-6 space-y-4 rounded-xl border border-slate-800 bg-slate-900 p-5">
            <div className="border-b border-slate-800 pb-3">
              <h2 className="text-sm font-bold text-white">
                استوديو المونتاج والترجمة والموسيقى (بدون كوتا)
              </h2>
              <p className="text-xs text-slate-400 mt-1">
                أضف موسيقى تنخفض تلقائياً وقت الكلام، وترجمة مطبوعة على الفيديو، وصدّر بمقاس أي
                منصة.
              </p>
            </div>

            {videos.length === 0 ? (
              <p className="text-xs text-amber-300">
                لا توجد فيديوهات في المعرض حالياً. أنشئ فيديو أو حلقة أولاً ثم عد لتطبيق المونتاج.
              </p>
            ) : (
              <>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-slate-300 block">
                    1. اختر الفيديو أو الحلقة من المعرض
                  </label>
                  <select
                    value={activeVideo?.id || ""}
                    onChange={(e) => setSelectedVideoId(e.target.value)}
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                  >
                    {videos.map((v) => (
                      <option key={v.id} value={v.id}>
                        {(v.prompt || "فيديو").slice(0, 65)} ({v.duration} · {v.aspect_ratio})
                      </option>
                    ))}
                  </select>
                </div>

                {/* Aspect Ratio & Speed */}
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-slate-300 flex items-center gap-1.5">
                      <Ratio className="w-3.5 h-3.5 text-indigo-400" />
                      <span>مقاس التصدير</span>
                    </label>
                    <select
                      value={exportRatio}
                      onChange={(e) =>
                        setExportRatio(e.target.value as "original" | "9:16" | "16:9" | "1:1")
                      }
                      className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                    >
                      <option value="original">المقاس الأصلي</option>
                      <option value="9:16">9:16 (Reels / TikTok / Shorts)</option>
                      <option value="16:9">16:9 (YouTube عرضي)</option>
                      <option value="1:1">1:1 (Instagram مربع)</option>
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-slate-300 block">سرعة العرض</label>
                    <select
                      value={speed}
                      onChange={(e) => setSpeed(Number(e.target.value) as 0.75 | 1 | 1.25)}
                      className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                    >
                      <option value={1}>1.0x (عادي)</option>
                      <option value={0.75}>0.75x (إبطاء درامي)</option>
                      <option value={1.25}>1.25x (سريع)</option>
                    </select>
                  </div>
                </div>

                {/* Background Music & Audio Ducking */}
                <div className="space-y-2 pt-2 border-t border-slate-800">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-medium text-slate-300 flex items-center gap-1.5">
                      <Music className="w-3.5 h-3.5 text-indigo-400" />
                      <span>موسيقى تصويرية (مع خفض تلقائي وقت الكلام)</span>
                    </label>
                    <label className="text-[11px] text-indigo-400 hover:text-indigo-300 cursor-pointer underline">
                      <input
                        type="file"
                        accept="audio/*"
                        onChange={handleUploadCustomAudio}
                        className="hidden"
                      />
                      {customMusicName ? `ملف: ${customMusicName}` : "رفع ملف MP3 خاص"}
                    </label>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <select
                      value={musicMood}
                      onChange={(e) =>
                        setMusicMood(
                          e.target.value as "none" | "epic" | "calm" | "mystery" | "uploaded",
                        )
                      }
                      className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                    >
                      <option value="none">بدون موسيقى إضافية</option>
                      <option value="epic">ملحمية / درامية (مدمجة)</option>
                      <option value="calm">هادئة / تأملية (مدمجة)</option>
                      <option value="mystery">تشويق وغموض (مدمجة)</option>
                      {customMusicBase64 && <option value="uploaded">الملف الصوتي المرفوع</option>}
                    </select>

                    <div className="flex items-center gap-2">
                      <span className="text-[11px] text-slate-400 whitespace-nowrap">المستوى</span>
                      <input
                        type="range"
                        min={0.1}
                        max={0.65}
                        step={0.05}
                        value={musicVolume}
                        onChange={(e) => setMusicVolume(parseFloat(e.target.value))}
                        className="w-full accent-indigo-500"
                      />
                      <span className="text-[11px] font-mono tabular-nums text-slate-300">
                        {Math.round(musicVolume * 100)}%
                      </span>
                    </div>
                  </div>
                </div>

                {/* Subtitles & Titles */}
                <div className="space-y-2.5 pt-2 border-t border-slate-800">
                  <label className="text-xs font-medium text-slate-300 flex items-center gap-1.5">
                    <Captions className="w-3.5 h-3.5 text-indigo-400" />
                    <span>الترجمة والعناوين المطبوعة على الفيديو</span>
                  </label>
                  <input
                    type="text"
                    value={subtitleText}
                    onChange={(e) => setSubtitleText(e.target.value)}
                    placeholder="نص الترجمة أسفل الشاشة (عربي أو إنجليزي)..."
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white placeholder:text-slate-600"
                  />
                  {subtitleText.trim() && (
                    <div className="grid grid-cols-2 gap-3">
                      <div className="flex items-center gap-2">
                        <span className="text-[11px] text-slate-400 whitespace-nowrap">
                          من الثانية
                        </span>
                        <input
                          type="number"
                          min={0}
                          step={0.5}
                          value={subStart}
                          onChange={(e) => setSubStart(e.target.value)}
                          className="w-full rounded border border-slate-700 bg-slate-950 px-2 py-1 text-xs font-mono text-white"
                        />
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-[11px] text-slate-400 whitespace-nowrap">
                          إلى الثانية
                        </span>
                        <input
                          type="number"
                          min={0.5}
                          step={0.5}
                          value={subEnd}
                          onChange={(e) => setSubEnd(e.target.value)}
                          className="w-full rounded border border-slate-700 bg-slate-950 px-2 py-1 text-xs font-mono text-white"
                        />
                      </div>
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-3">
                    <input
                      type="text"
                      value={titleOverlay}
                      onChange={(e) => setTitleOverlay(e.target.value)}
                      placeholder="عنوان افتتاحي للحلقة (اختياري)"
                      className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white placeholder:text-slate-600"
                    />
                    <input
                      type="text"
                      value={watermarkText}
                      onChange={(e) => setWatermarkText(e.target.value)}
                      placeholder="شعار / علامة مائية في الزاوية"
                      className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white placeholder:text-slate-600"
                    />
                  </div>
                </div>

                {postError && (
                  <div className="p-3 rounded-lg border border-rose-500/40 bg-rose-950/30 text-xs text-rose-200">
                    {postError}
                  </div>
                )}

                <button
                  type="button"
                  onClick={handleRunPostProduction}
                  disabled={!activeVideo || processingPost}
                  className="w-full py-3 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 text-white text-xs font-bold flex items-center justify-center gap-2 transition whitespace-nowrap"
                >
                  {processingPost ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>جاري تطبيق المونتاج وتصدير الفيديو...</span>
                    </>
                  ) : (
                    <>
                      <Sliders className="w-4 h-4" />
                      <span>تطبيق المونتاج وإخراج MP4</span>
                    </>
                  )}
                </button>
              </>
            )}
          </div>

          <div className="lg:col-span-6 space-y-4 rounded-xl border border-slate-800 bg-slate-900 p-5">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="text-sm font-bold text-white">معاينة الإخراج النهائي</h3>
              {producedMeta && (
                <span className="text-xs font-mono tabular-nums text-emerald-400">
                  {producedMeta.width}x{producedMeta.height} · {producedMeta.duration.toFixed(1)}s
                </span>
              )}
            </div>

            {producedUrl ? (
              <div className="space-y-3">
                <video
                  src={producedUrl}
                  controls
                  playsInline
                  className="w-full max-h-[420px] rounded-xl border border-slate-800 bg-black object-contain"
                />
                <div className="grid grid-cols-2 gap-2">
                  <a
                    href={producedUrl}
                    download={`auracraft-master-${Date.now()}.mp4`}
                    className="py-2.5 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center justify-center gap-1.5 transition whitespace-nowrap"
                  >
                    <Download className="w-4 h-4" />
                    <span>تنزيل الفيديو النهائي</span>
                  </a>
                  <button
                    type="button"
                    onClick={handleSaveProducedToGallery}
                    disabled={savingPost || savedPost}
                    className="py-2.5 px-3 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-60 text-white text-xs font-bold border border-slate-700 flex items-center justify-center gap-1.5 transition whitespace-nowrap"
                  >
                    {savingPost ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : savedPost ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                    ) : (
                      <Sparkles className="w-4 h-4 text-indigo-400" />
                    )}
                    <span>{savedPost ? "تم الحفظ ✓" : "حفظ في المعرض"}</span>
                  </button>
                </div>
              </div>
            ) : activeVideo?.local_data_url || activeVideo?.video_url ? (
              <div className="space-y-2">
                <video
                  src={activeVideo.local_data_url || activeVideo.video_url}
                  controls
                  playsInline
                  className="w-full max-h-[360px] rounded-xl border border-slate-800 bg-black object-contain"
                />
                <p className="text-[11px] text-slate-400 text-center">
                  معاينة الفيديو الأصلي المختار قبل تطبيق المونتاج.
                </p>
              </div>
            ) : (
              <div className="py-20 text-center text-xs text-slate-500">
                اختر فيديو من المعرض لمعاينته وتجهيزه للنشر.
              </div>
            )}
          </div>
        </div>
      )}

      {/* SECTION 3: CHARACTER BIBLE */}
      {section === "characters" && (
        <div className="space-y-4">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <div>
              <h2 className="text-sm font-bold text-white">
                سجل الشخصيات الثابتة (Character Bible)
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                احفظ أي شخصية من قسم Living Portrait (صورة + صوت + لهجة + نمط) لاستدعائها في أي حلقة
                قادمة بضغطة واحدة.
              </p>
            </div>
          </div>

          {characters.length === 0 ? (
            <div className="py-16 px-6 rounded-xl border border-dashed border-slate-800 bg-slate-900/30 text-center space-y-2">
              <Users className="w-8 h-8 text-slate-500 mx-auto" />
              <h3 className="text-sm font-bold text-white">لا توجد شخصيات محفوظة بعد</h3>
              <p className="text-xs text-slate-400 max-w-md mx-auto">
                افتح قسم Living Portrait، ارفع صورة الشخصية وحدد صوتها ولهجتها ثم اضغط &quot;حفظ
                كشخصية ثابتة&quot;.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {characters.map((char) => (
                <div
                  key={char.id}
                  className="rounded-xl border border-slate-800 bg-slate-900 overflow-hidden flex flex-col"
                >
                  <div className="aspect-square bg-black overflow-hidden">
                    <img
                      src={char.portraitDataUrl}
                      alt={char.name}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="p-4 space-y-3 flex-1 flex flex-col justify-between">
                    <div className="space-y-1">
                      <h3 className="text-sm font-bold text-white">{char.name}</h3>
                      <p className="text-[11px] text-slate-400 font-mono">
                        {char.voice} · {char.dialectMode} · {char.style} · {char.aspectRatio}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          stagePendingStudioScene({
                            userPrompt: "",
                            speechText: "",
                            cameraMotion: "none",
                            voice: char.voice,
                            dialectMode: char.dialectMode,
                            duration: 5,
                            style: char.style,
                            aspectRatio: char.aspectRatio,
                            portraitDataUrl: char.portraitDataUrl,
                            characterName: char.name,
                          });
                          window.location.href = "/#living-portrait";
                        }}
                        className="flex-1 py-2 px-3 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold flex items-center justify-center gap-1.5 transition whitespace-nowrap"
                      >
                        <Play className="w-3.5 h-3.5" />
                        <span>استخدام في الاستوديو</span>
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await deleteCharacterPreset(char.id);
                          await loadCharacters();
                        }}
                        className="p-2 rounded-lg border border-slate-700 bg-slate-800 hover:bg-rose-600 text-slate-300 hover:text-white transition"
                        title="حذف الشخصية"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
