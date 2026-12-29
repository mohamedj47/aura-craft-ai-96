import { useState, useRef, useEffect, useCallback, type ChangeEvent } from "react";
import {
  Upload,
  Video,
  Download,
  Loader2,
  Sparkles,
  Film,
  Camera,
  Layers,
  Ratio,
  Clock,
  Play,
  Pause,
  RotateCcw,
  CheckCircle2,
  Sliders,
  Trash2,
  Info,
  ChevronDown,
  ChevronUp,
  Users,
  BookmarkPlus,
  ListChecks,
  AlertCircle,
  Share2,
} from "lucide-react";
import SocialPublishHubModal from "./SocialPublishHubModal";
import {
  type CameraMotion,
  type MotionLevel,
  type CinematicStyle,
  type AspectRatio,
  type VideoSettings,
  type ImageAnalysisData,
  CAMERA_MOTION_LABELS,
  MOTION_LEVEL_LABELS,
  CINEMATIC_STYLE_LABELS,
  buildVideoPrompt,
  inferAnalysisFromContext,
} from "@/lib/video-prompt";
import {
  autoSaveGeneratedVideo,
  downloadGeneratedVideo,
  type SavedVideo,
} from "@/lib/gallery-store";
import { isSupportedImageFile, normalizeImageFileToDataUrl } from "@/lib/image-normalize";
import {
  getCharacterPresets,
  saveCharacterPreset,
  type CharacterPreset,
} from "@/lib/character-bible";
import {
  clearFinishedRenderJobs,
  deleteRenderJob,
  getRenderJobs,
  upsertRenderJob,
  type RenderQueueJob,
} from "@/lib/render-queue-store";

interface ImageToVideoProps {
  stagedImageDataUrl?: string | null;
  stagedImageLabel?: string | null;
  onStagedImageConsumed?: () => void;
}

export default function ImageToVideo({
  stagedImageDataUrl,
  stagedImageLabel,
  onStagedImageConsumed,
}: ImageToVideoProps) {
  // Image State
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [imageDataUrl, setImageDataUrl] = useState<string | null>(null);
  const [imageMimeType, setImageMimeType] = useState<string>("image/jpeg");
  const [imageLabel, setImageLabel] = useState<string>("");
  const [imageDimensions, setImageDimensions] = useState<{ width: number; height: number } | null>(
    null,
  );
  const [imageAnalysis, setImageAnalysis] = useState<ImageAnalysisData | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState<boolean>(false);

  // Character References (from character-bible.ts)
  const [characters, setCharacters] = useState<CharacterPreset[]>([]);
  const [selectedCharId, setSelectedCharId] = useState<string>("");
  const [newCharName, setNewCharName] = useState<string>("");
  const [savingChar, setSavingChar] = useState<boolean>(false);
  const [charNotice, setCharNotice] = useState<string | null>(null);

  // Persistent Browser Render Queue (IndexedDB)
  const [renderJobs, setRenderJobs] = useState<RenderQueueJob[]>([]);
  const activePollersRef = useRef<Set<string>>(new Set());
  const mountedRef = useRef<boolean>(true);

  // Settings State
  const [duration, setDuration] = useState<"5" | "8">("5");
  const [cameraMotion, setCameraMotion] = useState<CameraMotion>("dolly_in");
  const [motionLevel, setMotionLevel] = useState<MotionLevel>("medium");
  const [style, setStyle] = useState<CinematicStyle>("cinematic_realistic");
  const [aspectRatio, setAspectRatio] = useState<AspectRatio>("16:9");
  const [isAuto, setIsAuto] = useState<boolean>(false);
  const [userPrompt, setUserPrompt] = useState<string>("");
  const [showAdvanced, setShowAdvanced] = useState<boolean>(true);

  // Generation & Player State
  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const [progress, setProgress] = useState<number>(0);
  const [currentStepText, setCurrentStepText] = useState<string>("");
  const [generatedVideoUrl, setGeneratedVideoUrl] = useState<string | null>(null);
  const [generatedVideoBlob, setGeneratedVideoBlob] = useState<Blob | null>(null);
  const [lastSavedRecord, setLastSavedRecord] = useState<SavedVideo | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState<boolean>(true);
  const [usedProvider, setUsedProvider] = useState<"wan" | null>(null);
  const [hfToken, setHfToken] = useState<string>("");
  const [showHfTokenSettings, setShowHfTokenSettings] = useState<boolean>(false);
  const [showSocialModal, setShowSocialModal] = useState<boolean>(false);
  const [fallbackOffer, setFallbackOffer] = useState<{
    requestedDuration: number;
    requestedGpuSeconds: number;
    availableGpuSeconds: number;
    fallbackDuration: number;
    fallbackGpuSeconds: number;
  } | null>(null);

  // Refs
  const fileInputRef = useRef<HTMLInputElement>(null);
  const videoPlayerRef = useRef<HTMLVideoElement>(null);

  const loadCharacters = useCallback(async () => {
    try {
      const list = await getCharacterPresets();
      if (mountedRef.current) setCharacters(list);
    } catch {
      // ignore
    }
  }, []);

  // Poll a single Wan 2.2 operation and update IndexedDB Render Queue
  const watchRenderOperation = useCallback(async (job: RenderQueueJob, showInPlayer = true) => {
    if (activePollersRef.current.has(job.operationName)) return;
    activePollersRef.current.add(job.operationName);

    let attempts = 0;
    const maxAttempts = 60;
    let latestJob = { ...job };

    try {
      while (attempts < maxAttempts && mountedRef.current) {
        await new Promise((r) => setTimeout(r, 3000));
        attempts++;

        const statusRes = await fetch("/api/video/status", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ operationName: job.operationName }),
        });

        const statusData = await statusRes.json().catch(() => ({}));
        const nextProgress =
          typeof statusData.progress === "number"
            ? Math.max(latestJob.progress, statusData.progress)
            : Math.min(20 + attempts * 1.4, 92);

        if (statusData.error) {
          const isQuota = statusData.isQuota || statusData.errorCode === "QUOTA_EXHAUSTED";
          const isUnavailable =
            statusData.isZeroGpuUnavailable || statusData.errorCode === "ZEROGPU_UNAVAILABLE";
          const formattedError = isQuota
            ? "حصة مولد الفيديو المجاني Wan 2.2 مستنفدة حاليًا. حاول مرة أخرى لاحقًا."
            : isUnavailable
              ? "خدمة Wan 2.2 المجانية غير متاحة حاليًا. حاول مرة أخرى لاحقًا."
              : String(statusData.error);

          latestJob = {
            ...latestJob,
            status: "failed",
            progress: nextProgress,
            error: formattedError,
          };
          const updatedList = await upsertRenderJob(latestJob);
          if (mountedRef.current) {
            setRenderJobs(updatedList);
            if (showInPlayer) {
              setErrorMessage(formattedError);
              setCurrentStepText("فشل توليد الفيديو");
              setIsGenerating(false);
            }
          }
          return;
        }

        if (statusData.done && statusData.videoUri) {
          const streamUrl = statusData.videoUri.startsWith("/")
            ? statusData.videoUri
            : `/api/video/stream?uri=${encodeURIComponent(statusData.videoUri)}`;

          let videoBlobResult: Blob | null = null;
          let finalVideoUrl: string | null = null;
          try {
            const dlRes = await fetch(streamUrl);
            if (dlRes.ok) {
              videoBlobResult = await dlRes.blob();
              finalVideoUrl = URL.createObjectURL(videoBlobResult);
            }
          } catch {
            // fallback to direct streamUrl if fetch fails transiently
          }

          let saved: SavedVideo | null = null;
          if (!latestJob.savedToGallery) {
            try {
              saved = await autoSaveGeneratedVideo({
                video_url: finalVideoUrl || streamUrl,
                source_image_url: latestJob.sourceImagePreview || "",
                prompt: latestJob.prompt,
                duration: `${latestJob.duration} ثوانٍ`,
                camera_motion:
                  CAMERA_MOTION_LABELS[latestJob.cameraMotion as CameraMotion]?.ar ||
                  latestJob.cameraMotion,
                motion_level:
                  MOTION_LEVEL_LABELS[latestJob.motionLevel as MotionLevel]?.ar ||
                  latestJob.motionLevel,
                style:
                  CINEMATIC_STYLE_LABELS[latestJob.style as CinematicStyle]?.ar || latestJob.style,
                aspect_ratio: latestJob.aspectRatio,
                video_blob: videoBlobResult || undefined,
              });
            } catch {
              // ignore gallery duplicate/save issues
            }
          }

          latestJob = {
            ...latestJob,
            status: "done",
            progress: 100,
            videoUri: streamUrl,
            savedToGallery: Boolean(saved) || latestJob.savedToGallery,
            error: undefined,
          };
          const updatedList = await upsertRenderJob(latestJob);

          if (mountedRef.current) {
            setRenderJobs(updatedList);
            if (showInPlayer) {
              setProgress(100);
              setUsedProvider("wan");
              setCurrentStepText("تم إنشاء الفيديو بواسطة Wan 2.2 وحفظه بنجاح!");
              if (videoBlobResult) setGeneratedVideoBlob(videoBlobResult);
              setGeneratedVideoUrl(finalVideoUrl || streamUrl);
              if (saved) setLastSavedRecord(saved);
              setIsGenerating(false);
            }
          }
          return;
        }

        latestJob = {
          ...latestJob,
          progress: Math.round(nextProgress),
        };
        const updatedList = await upsertRenderJob(latestJob);
        if (mountedRef.current) {
          setRenderJobs(updatedList);
          if (showInPlayer) {
            setProgress(Math.round(nextProgress));
          }
        }
      }

      if (mountedRef.current && attempts >= maxAttempts) {
        latestJob = {
          ...latestJob,
          status: "failed",
          error: "انتهت مهلة انتظار المعالجة دون اكتمال.",
        };
        const updatedList = await upsertRenderJob(latestJob);
        setRenderJobs(updatedList);
        if (showInPlayer) {
          setErrorMessage("انتهت مهلة انتظار المعالجة دون اكتمال. يرجى المحاولة مرة أخرى.");
          setCurrentStepText("فشل توليد الفيديو");
          setIsGenerating(false);
        }
      }
    } finally {
      activePollersRef.current.delete(job.operationName);
    }
  }, []);

  // Hydrate tokens, Character References, and Persistent IndexedDB Render Queue on mount
  useEffect(() => {
    mountedRef.current = true;
    try {
      const stored = localStorage.getItem("auracraft_hf_token");
      if (stored) setHfToken(stored);
    } catch {
      // Ignore
    }

    void loadCharacters();

    void getRenderJobs().then((jobs) => {
      if (!mountedRef.current) return;
      setRenderJobs(jobs);
      const runningJobs = jobs.filter((j) => j.status === "running");
      runningJobs.forEach((runningJob, idx) => {
        if (idx === 0) {
          setIsGenerating(true);
          setProgress(runningJob.progress || 20);
          setCurrentStepText("تم استئناف متابعة مهمة Wan 2.2 من طابور المعالجة المستمر...");
        }
        void watchRenderOperation(runningJob, idx === 0);
      });
    });

    return () => {
      mountedRef.current = false;
    };
  }, [loadCharacters, watchRenderOperation]);

  // Accept image staged directly from Image Repair Lab
  useEffect(() => {
    if (!stagedImageDataUrl) return;
    setImageDataUrl(stagedImageDataUrl);
    setSelectedFile(null);
    setImageMimeType("image/jpeg");
    setImageLabel(stagedImageLabel || "صورة معالجة من المختبر");
    setErrorMessage(null);
    setImageAnalysis(null);

    const img = new Image();
    img.onload = () => {
      setImageDimensions({ width: img.naturalWidth, height: img.naturalHeight });
    };
    img.src = stagedImageDataUrl;
    onStagedImageConsumed?.();
  }, [stagedImageDataUrl, stagedImageLabel, onStagedImageConsumed]);

  const handleHfTokenChange = (val: string) => {
    setHfToken(val);
    try {
      localStorage.setItem("auracraft_hf_token", val);
    } catch {
      // ignore
    }
  };

  const handleAcceptFallback = (fallbackDur: number) => {
    setDuration(String(fallbackDur) as "5" | "8");
    setFallbackOffer(null);
    setErrorMessage(null);
    setTimeout(() => {
      void handleGenerateVideo(fallbackDur);
    }, 50);
  };

  const handleToggleAuto = () => {
    const nextState = !isAuto;
    setIsAuto(nextState);
    if (nextState) {
      setCameraMotion("dolly_in");
      setMotionLevel("medium");
      setStyle("cinematic_realistic");
    }
  };

  const analyzeDataUrl = useCallback((b64: string, mime: string) => {
    setIsAnalyzing(true);
    fetch("/api/video/analyze", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ imageBase64: b64, mimeType: mime }),
    })
      .then((res) => res.json())
      .then((data) => {
        if (data.ok && data.analysis) {
          setImageAnalysis(data.analysis);
        }
      })
      .catch(() => {
        // deferred fallback on submit
      })
      .finally(() => {
        setIsAnalyzing(false);
      });
  }, []);

  const handleFile = (file?: File) => {
    if (!file) return;
    if (!isSupportedImageFile(file)) {
      setErrorMessage("يرجى اختيار ملف صورة صالح (JPG, PNG, WEBP)");
      return;
    }
    setErrorMessage(null);
    setSelectedFile(file);
    setSelectedCharId("");
    setImageLabel(file.name);
    setImageMimeType(file.type || "image/jpeg");

    normalizeImageFileToDataUrl(file)
      .then((normalized) => {
        setImageDataUrl(normalized.dataUrl);
        const img = new Image();
        img.onload = () => {
          setImageDimensions({ width: img.naturalWidth, height: img.naturalHeight });
          const ratioVal = img.naturalWidth / img.naturalHeight;
          if (ratioVal > 1.15) setAspectRatio("16:9");
          else if (ratioVal < 0.85) setAspectRatio("9:16");
          else setAspectRatio("1:1");
        };
        img.src = normalized.dataUrl;
        analyzeDataUrl(normalized.dataUrl, file.type || "image/jpeg");
      })
      .catch((err) => {
        setErrorMessage((err as Error)?.message || "تعذر قراءة ملف الصورة.");
      });
  };

  const onFileInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    handleFile(e.target.files?.[0]);
  };

  const removeSelectedImage = () => {
    setSelectedFile(null);
    setImageDataUrl(null);
    setImageLabel("");
    setSelectedCharId("");
    setImageDimensions(null);
    setImageAnalysis(null);
    setGeneratedVideoUrl(null);
    setGeneratedVideoBlob(null);
    setLastSavedRecord(null);
    setErrorMessage(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  // Apply Character Reference from character-bible.ts
  const handleSelectCharacterRef = (charId: string) => {
    setSelectedCharId(charId);
    setCharNotice(null);
    const char = characters.find((c) => c.id === charId);
    if (!char) return;

    setSelectedFile(null);
    setImageDataUrl(char.portraitDataUrl);
    setImageLabel(`شخصية: ${char.name}`);
    setImageMimeType("image/jpeg");
    if (char.aspectRatio) setAspectRatio(char.aspectRatio);
    setErrorMessage(null);

    const img = new Image();
    img.onload = () => {
      setImageDimensions({ width: img.naturalWidth, height: img.naturalHeight });
    };
    img.src = char.portraitDataUrl;

    if (char.notes?.trim() && !userPrompt.trim()) {
      setUserPrompt(char.notes.trim());
    }
    setCharNotice(`تم تحميل مرجع الشخصية "${char.name}" من Character Bible ✓`);
  };

  // Save current portrait + settings as reusable Character Reference
  const handleSaveCurrentAsCharacter = async () => {
    if (!imageDataUrl) {
      setErrorMessage("اختر أو ارفع صورة أولاً لحفظها كمرجع شخصية.");
      return;
    }
    setSavingChar(true);
    setCharNotice(null);
    try {
      const saved = await saveCharacterPreset({
        name: newCharName.trim() || imageLabel || `شخصية ${characters.length + 1}`,
        portraitDataUrl: imageDataUrl,
        voice: "auto",
        dialectMode: "auto",
        style,
        aspectRatio,
        notes: userPrompt.trim(),
      });
      await loadCharacters();
      setSelectedCharId(saved.id);
      setNewCharName("");
      setCharNotice(`تم حفظ الشخصية "${saved.name}" في سجل الشخصيات (Character Bible) ✓`);
    } catch {
      setErrorMessage("تعذر حفظ مرجع الشخصية.");
    } finally {
      setSavingChar(false);
    }
  };

  // Main Generation Handler with Persistent Render Queue
  const handleGenerateVideo = async (overrideDuration?: number) => {
    if (!imageDataUrl) {
      setErrorMessage("يرجى اختيار صورة أو مرجع شخصية أولاً للبدء");
      return;
    }

    setFallbackOffer(null);
    setIsGenerating(true);
    setProgress(5);
    setErrorMessage(null);
    setCurrentStepText("جاري تهيئة الإعدادات وتحليل حركة الشخصية والمشهد...");

    const activeDuration = overrideDuration ?? parseInt(duration, 10);
    const settings: VideoSettings = {
      duration: String(activeDuration) as "5" | "8",
      cameraMotion,
      motionLevel,
      style,
      aspectRatio,
      isAuto,
      userPrompt,
    };

    try {
      let activeAnalysis = imageAnalysis;
      if (!activeAnalysis) {
        try {
          const res = await fetch("/api/video/analyze", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ imageBase64: imageDataUrl, mimeType: imageMimeType }),
          });
          if (res.ok) {
            const data = await res.json();
            if (data.ok && data.analysis) {
              activeAnalysis = data.analysis;
              setImageAnalysis(data.analysis);
            }
          }
        } catch {
          // contextual fallback below
        }
      }

      if (!activeAnalysis) {
        activeAnalysis = inferAnalysisFromContext(userPrompt);
      }

      const finalPrompt = buildVideoPrompt(settings, activeAnalysis);
      const cleanUserPrompt = userPrompt.trim();

      if (cleanUserPrompt.length > 0 && !finalPrompt.includes(cleanUserPrompt)) {
        throw new Error(
          `[DEVELOPMENT VALIDATION FAILED] User prompt "${cleanUserPrompt}" was NOT found in the final video prompt!`,
        );
      }

      setCurrentStepText("جاري إرسال الصورة لنموذج Wan 2.2 Image-to-Video...");
      setProgress(15);
      setUsedProvider(null);

      let effectiveHfToken = hfToken.trim();
      if (!effectiveHfToken) {
        try {
          effectiveHfToken = (localStorage.getItem("auracraft_hf_token") || "").trim();
        } catch {
          // ignore
        }
      }
      const normalizedTokenHeader = effectiveHfToken
        .split(/[\s,;]+/)
        .map((s) => s.trim())
        .filter((s) => s.length >= 8)
        .join(",");

      const startRes = await fetch("/api/video/start", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(normalizedTokenHeader ? { "x-hf-token": normalizedTokenHeader } : {}),
        },
        body: JSON.stringify({
          imageBase64: imageDataUrl,
          mimeType: imageMimeType,
          prompt: finalPrompt,
          userPrompt: cleanUserPrompt,
          cameraMotion,
          motionLevel,
          style,
          durationSeconds: activeDuration,
          aspectRatio,
          analysis: activeAnalysis,
          hfToken: effectiveHfToken || undefined,
        }),
      });

      const startData = await startRes.json();

      if (!startRes.ok || !startData.ok || !startData.operationName) {
        const errMsg = startData?.message || startData?.error || "AI Video API request failed";
        if (startData?.fallbackAvailable) {
          setFallbackOffer({
            requestedDuration: startData.requestedDuration || activeDuration,
            requestedGpuSeconds: startData.requestedGpuSeconds || 150,
            availableGpuSeconds: startData.availableGpuSeconds || 0,
            fallbackDuration: startData.fallbackDuration || 3,
            fallbackGpuSeconds: startData.fallbackGpuSeconds || 85,
          });
          setIsGenerating(false);
          setProgress(0);
          setCurrentStepText("حصة الرصيد تتطلب تعديل مدة الفيديو");
          return;
        }

        if (startData?.isQuota || startData?.error === "QUOTA_EXHAUSTED") {
          setErrorMessage("حصة مولد الفيديو المجاني Wan 2.2 مستنفدة حاليًا. حاول مرة أخرى لاحقًا.");
        } else if (startData?.error === "ZEROGPU_UNAVAILABLE" || startData?.isZeroGpuUnavailable) {
          setErrorMessage("خدمة Wan 2.2 المجانية غير متاحة حاليًا. حاول مرة أخرى لاحقًا.");
        } else {
          setErrorMessage(startData?.message || `تعذر بدء توليد الفيديو: ${errMsg}`);
        }
        setCurrentStepText("فشل بدء توليد الفيديو");
        setIsGenerating(false);
        return;
      }

      const activeCharacter = characters.find((c) => c.id === selectedCharId);
      const newJob: RenderQueueJob = {
        operationName: startData.operationName,
        status: "running",
        progress: 15,
        prompt: finalPrompt,
        userPrompt: cleanUserPrompt || imageLabel || "Wan 2.2 Video",
        cameraMotion,
        motionLevel,
        style,
        duration: String(activeDuration),
        aspectRatio,
        sourceImagePreview: imageDataUrl.length < 180_000 ? imageDataUrl : undefined,
        characterId: activeCharacter?.id,
        characterName: activeCharacter?.name,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      const updatedQueue = await upsertRenderJob(newJob);
      setRenderJobs(updatedQueue);
      setCurrentStepText("تمت إضافة المهمة لطابور المعالجة المستمر (Wan 2.2)...");

      await watchRenderOperation(newJob, true);
    } catch (err: unknown) {
      const errMsg = (err as Error)?.message || String(err);
      const isQuota =
        errMsg.toLowerCase().includes("quota") ||
        errMsg.includes("ZeroGPU") ||
        errMsg.includes("exceeded");
      const isUnavailable =
        errMsg.includes("503") ||
        errMsg.includes("502") ||
        errMsg.includes("504") ||
        errMsg.toLowerCase().includes("unavailable") ||
        errMsg.toLowerCase().includes("failed to fetch");

      setErrorMessage(
        isQuota
          ? "حصة مولد الفيديو المجاني Wan 2.2 مستنفدة حاليًا. حاول مرة أخرى لاحقًا."
          : isUnavailable
            ? "خدمة Wan 2.2 المجانية غير متاحة حاليًا. حاول مرة أخرى لاحقًا."
            : `تعذر توليد الفيديو: ${errMsg}`,
      );
      setCurrentStepText("فشل توليد الفيديو بواسطة Wan 2.2");
      setIsGenerating(false);
    }
  };

  const handleLoadJobFromQueue = async (job: RenderQueueJob) => {
    const uri = job.videoUri || `/api/video/stream?uri=${encodeURIComponent(job.operationName)}`;
    try {
      const res = await fetch(uri);
      if (!res.ok) {
        setErrorMessage("تعذر استرجاع ملف الفيديو من الخادم (قد تكون الجلسة منتهية).");
        return;
      }
      const blob = await res.blob();
      const objUrl = URL.createObjectURL(blob);
      setGeneratedVideoBlob(blob);
      setGeneratedVideoUrl(objUrl);
      setUsedProvider("wan");
      setAspectRatio(job.aspectRatio || "16:9");
      setErrorMessage(null);
    } catch {
      setErrorMessage("تعذر تحميل الفيديو من الطابور.");
    }
  };

  const handleDownload = () => {
    if (lastSavedRecord) {
      downloadGeneratedVideo(lastSavedRecord);
    } else if (generatedVideoUrl && generatedVideoBlob) {
      const a = document.createElement("a");
      a.href = generatedVideoUrl;
      a.download = `wan2-video-${Date.now()}.mp4`;
      document.body.appendChild(a);
      a.click();
      a.remove();
    } else if (generatedVideoUrl) {
      const a = document.createElement("a");
      a.href = generatedVideoUrl;
      a.download = `wan2-video-${Date.now()}.mp4`;
      document.body.appendChild(a);
      a.click();
      a.remove();
    }
  };

  const togglePlayPause = () => {
    if (!videoPlayerRef.current) return;
    if (videoPlayerRef.current.paused) {
      videoPlayerRef.current.play();
      setIsPlaying(true);
    } else {
      videoPlayerRef.current.pause();
      setIsPlaying(false);
    }
  };

  return (
    <section
      id="cinematic-video-section"
      className="p-6 md:p-8 rounded-2xl bg-[#2C2621] border border-[#443B34] text-[#EAEAEA] shadow-2xl space-y-6"
      dir="rtl"
    >
      {/* Section Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-[#443B34]">
        <div className="space-y-1">
          <p className="text-xs font-medium text-[#D4AF37]">
            Wan 2.2 I2V (14B Lightning) · Persistent Queue & Character Bible
          </p>
          <h2 className="text-xl md:text-2xl font-bold tracking-tight text-[#EAEAEA]">
            استوديو تحويل الصورة إلى فيديو (Wan 2.2 Video Studio)
          </h2>
          <p className="text-xs md:text-sm text-[#C8BFB6]">
            حوّل أي صورة أو شخصية محفوظة إلى مشهد فيديو متحرك عبر محرك Wan 2.2 الحقيقي مع طابور
            معالجة محفوظ تلقائياً.
          </p>
        </div>

        <button
          type="button"
          onClick={handleToggleAuto}
          className={`flex items-center gap-2 px-4 py-2 rounded-lg border text-xs font-semibold transition whitespace-nowrap shrink-0 cursor-pointer ${
            isAuto
              ? "bg-[#D4AF37] border-[#D4AF37] text-[#1F1A16]"
              : "bg-[#231E1A] border-[#52473E] text-[#EAEAEA] hover:border-[#D4AF37]"
          }`}
        >
          <Sparkles className="w-4 h-4" />
          <span>
            {isAuto ? "الإعداد السينمائي الموصى به مُفعّل" : "تفعيل الإعداد السينمائي التلقائي"}
          </span>
        </button>
      </div>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Side: Character References + Upload & Controls (7 Cols) */}
        <div className="lg:col-span-7 space-y-5">
          {/* Character References Integration (character-bible.ts) */}
          <div className="p-4 rounded-xl bg-[#231E1A] border border-[#443B34] space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-[#D4AF37] flex items-center gap-1.5">
                <Users className="w-4 h-4" />
                <span>مراجع الشخصيات الثابتة (Character References)</span>
              </span>
              <span className="text-xs font-mono tabular-nums text-[#C8BFB6]">
                {characters.length} محفوظة
              </span>
            </div>

            {characters.length > 0 ? (
              <div className="space-y-2">
                <select
                  value={selectedCharId}
                  onChange={(e) => handleSelectCharacterRef(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#2C2621] border border-[#4A4038] text-xs text-[#EAEAEA] focus:outline-none focus:border-[#D4AF37]"
                >
                  <option value="">اختر شخصية محفوظة لتحميل صورتها وإعداداتها...</option>
                  {characters.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} · {c.style} · {c.aspectRatio}
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <p className="text-xs text-[#C8BFB6]">
                لا توجد شخصيات محفوظة بعد. ارفع صورة بالأسفل واحفظها هنا لاستخدامها في أي مشهد قادم.
              </p>
            )}

            {imageDataUrl && (
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-1">
                <input
                  type="text"
                  value={newCharName}
                  onChange={(e) => setNewCharName(e.target.value)}
                  placeholder="اسم الشخصية لحفظها كمرجع (اختياري)..."
                  className="flex-1 px-3 py-1.5 rounded-lg bg-[#2C2621] border border-[#4A4038] text-xs text-[#EAEAEA] placeholder:text-[#8E8379] focus:outline-none focus:border-[#D4AF37]"
                />
                <button
                  type="button"
                  disabled={savingChar}
                  onClick={() => void handleSaveCurrentAsCharacter()}
                  className="px-3.5 py-1.5 rounded-lg bg-[#3A322C] hover:bg-[#493F37] border border-[#D4AF37]/50 text-[#D4AF37] text-xs font-semibold flex items-center justify-center gap-1.5 transition whitespace-nowrap cursor-pointer"
                >
                  <BookmarkPlus className="w-3.5 h-3.5" />
                  <span>{savingChar ? "جاري الحفظ..." : "حفظ كمرجع شخصية"}</span>
                </button>
              </div>
            )}

            {charNotice && (
              <p className="text-xs text-[#D4AF37] flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                <span>{charNotice}</span>
              </p>
            )}
          </div>

          {/* Upload Area */}
          <div>
            <label className="block text-xs font-semibold text-[#EAEAEA] mb-2">
              الصورة المرجعية للمشهد (Source Frame)
            </label>

            {!imageDataUrl ? (
              <div
                onClick={() => fileInputRef.current?.click()}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  handleFile(e.dataTransfer.files?.[0]);
                }}
                className="cursor-pointer border-2 border-dashed border-[#52473E] hover:border-[#D4AF37] rounded-xl p-8 text-center bg-[#231E1A] transition"
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/jpg"
                  onChange={onFileInputChange}
                  className="hidden"
                />
                <div className="w-12 h-12 mx-auto mb-3 rounded-xl bg-[#2C2621] border border-[#52473E] text-[#D4AF37] flex items-center justify-center">
                  <Upload className="w-5 h-5" />
                </div>
                <p className="text-sm font-bold text-[#EAEAEA] mb-1">اختر صورة أو اسحبها هنا</p>
                <p className="text-xs text-[#C8BFB6]">يدعم صيغ JPG, JPEG, PNG, WEBP</p>
              </div>
            ) : (
              <div className="p-3 rounded-xl bg-[#231E1A] border border-[#443B34] flex items-center gap-4">
                <img
                  src={imageDataUrl}
                  alt={imageLabel || "Selected frame"}
                  referrerPolicy="no-referrer"
                  className="w-20 h-20 object-cover rounded-lg border border-[#443B34] shrink-0"
                />
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-bold text-[#EAEAEA] truncate">
                    {imageLabel || selectedFile?.name || "صورة مختارة"}
                  </p>
                  <p className="text-xs text-[#C8BFB6] mt-0.5 font-mono tabular-nums">
                    {selectedFile
                      ? `${(selectedFile.size / (1024 * 1024)).toFixed(2)} MB`
                      : "صورة جاهزة"}
                    {imageDimensions
                      ? ` · ${imageDimensions.width}x${imageDimensions.height}px`
                      : ""}
                    {isAnalyzing ? " · جاري التحليل الدلالي..." : ""}
                  </p>
                  <div className="mt-2 flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="text-xs font-semibold text-[#D4AF37] hover:underline cursor-pointer"
                    >
                      تغيير الصورة
                    </button>
                    <span className="text-[#52473E]">·</span>
                    <button
                      type="button"
                      onClick={removeSelectedImage}
                      className="text-xs font-semibold text-rose-400 hover:text-rose-300 flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                      <span>إزالة</span>
                    </button>
                  </div>
                </div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/jpg"
                  onChange={onFileInputChange}
                  className="hidden"
                />
              </div>
            )}
          </div>

          {/* Controls Container */}
          <div className="space-y-5 p-5 rounded-xl bg-[#231E1A] border border-[#443B34]">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#EAEAEA] flex items-center gap-2">
                <Sliders className="w-4 h-4 text-[#D4AF37]" />
                <span>إعدادات حركة Wan 2.2</span>
              </span>
              <button
                type="button"
                onClick={() => setShowAdvanced(!showAdvanced)}
                className="text-xs text-[#D4AF37] hover:underline flex items-center gap-1 cursor-pointer"
              >
                {showAdvanced ? (
                  <>
                    <span>طي الخيارات</span>
                    <ChevronUp className="w-3.5 h-3.5" />
                  </>
                ) : (
                  <>
                    <span>عرض التفاصيل</span>
                    <ChevronDown className="w-3.5 h-3.5" />
                  </>
                )}
              </button>
            </div>

            {/* 1. Duration */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="text-xs text-[#EAEAEA] font-semibold flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-[#D4AF37]" />
                  <span>مدة المشهد (Duration)</span>
                </label>
                <span className="text-xs text-[#C8BFB6]">Wan 2.2 ZeroGPU</span>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setDuration("5")}
                  className={`py-2 px-3 rounded-lg text-xs font-bold border transition cursor-pointer ${
                    duration === "5"
                      ? "bg-[#D4AF37] border-[#D4AF37] text-[#1F1A16]"
                      : "bg-[#2C2621] border-[#4A4038] text-[#EAEAEA] hover:border-[#D4AF37]/60"
                  }`}
                >
                  5 ثوانٍ (مشهد متوازن)
                </button>
                <button
                  type="button"
                  onClick={() => setDuration("8")}
                  className={`py-2 px-3 rounded-lg text-xs font-bold border transition cursor-pointer ${
                    duration === "8"
                      ? "bg-[#D4AF37] border-[#D4AF37] text-[#1F1A16]"
                      : "bg-[#2C2621] border-[#4A4038] text-[#EAEAEA] hover:border-[#D4AF37]/60"
                  }`}
                >
                  8 ثوانٍ (حركة ممتدة)
                </button>
              </div>
            </div>

            {showAdvanced && (
              <>
                {/* 2. Camera Motion */}
                <div>
                  <label className="block text-xs text-[#EAEAEA] font-semibold mb-2 flex items-center gap-1.5">
                    <Camera className="w-3.5 h-3.5 text-[#D4AF37]" />
                    <span>توجيه الكاميرا (Camera Motion · Prompt Directive)</span>
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {(Object.keys(CAMERA_MOTION_LABELS) as CameraMotion[]).map((key) => {
                      const item = CAMERA_MOTION_LABELS[key];
                      const active = cameraMotion === key;
                      return (
                        <button
                          key={key}
                          type="button"
                          onClick={() => {
                            setCameraMotion(key);
                            setIsAuto(false);
                          }}
                          className={`p-2 rounded-lg text-right border transition text-xs flex flex-col justify-between cursor-pointer ${
                            active
                              ? "bg-[#D4AF37]/20 border-[#D4AF37] text-[#EAEAEA]"
                              : "bg-[#2C2621] border-[#4A4038] text-[#C8BFB6] hover:border-[#D4AF37]/50"
                          }`}
                        >
                          <span className="font-bold">{item.ar}</span>
                          <span className="text-[10px] text-[#B5AAA0] truncate">{item.en}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 3. Motion Level */}
                <div>
                  <label className="block text-xs text-[#EAEAEA] font-semibold mb-2 flex items-center gap-1.5">
                    <Layers className="w-3.5 h-3.5 text-[#D4AF37]" />
                    <span>شدة الحركة (Motion Level)</span>
                  </label>
                  <div className="grid grid-cols-3 gap-2.5">
                    {(Object.keys(MOTION_LEVEL_LABELS) as MotionLevel[]).map((key) => {
                      const item = MOTION_LEVEL_LABELS[key];
                      const active = motionLevel === key;
                      return (
                        <button
                          key={key}
                          type="button"
                          onClick={() => {
                            setMotionLevel(key);
                            setIsAuto(false);
                          }}
                          className={`py-2 px-3 rounded-lg border text-xs font-bold transition text-center cursor-pointer ${
                            active
                              ? "bg-[#D4AF37] border-[#D4AF37] text-[#1F1A16]"
                              : "bg-[#2C2621] border-[#4A4038] text-[#EAEAEA] hover:border-[#D4AF37]/60"
                          }`}
                        >
                          {item.ar}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 4. Cinematic Style */}
                <div>
                  <label className="block text-xs text-[#EAEAEA] font-semibold mb-2 flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-[#D4AF37]" />
                    <span>الأسلوب السينمائي (Cinematic Style)</span>
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {(Object.keys(CINEMATIC_STYLE_LABELS) as CinematicStyle[]).map((key) => {
                      const item = CINEMATIC_STYLE_LABELS[key];
                      const active = style === key;
                      return (
                        <button
                          key={key}
                          type="button"
                          onClick={() => {
                            setStyle(key);
                            setIsAuto(false);
                          }}
                          className={`p-2 rounded-lg text-right border transition text-xs flex flex-col justify-between cursor-pointer ${
                            active
                              ? "bg-[#D4AF37]/20 border-[#D4AF37] text-[#EAEAEA]"
                              : "bg-[#2C2621] border-[#4A4038] text-[#C8BFB6] hover:border-[#D4AF37]/50"
                          }`}
                        >
                          <span className="font-bold">{item.ar}</span>
                          <span className="text-[10px] text-[#B5AAA0] truncate">{item.en}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 5. Aspect Ratio (Wan 2.2) */}
                <div>
                  <label className="block text-xs text-[#EAEAEA] font-semibold mb-2 flex items-center gap-1.5">
                    <Ratio className="w-3.5 h-3.5 text-[#D4AF37]" />
                    <span>نسبة العرض (Aspect Ratio · Wan 2.2)</span>
                  </label>
                  <div className="grid grid-cols-3 gap-2.5">
                    {(
                      [
                        { value: "16:9", label: "16:9 أفقي" },
                        { value: "9:16", label: "9:16 رأسي" },
                        { value: "1:1", label: "1:1 مربع" },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setAspectRatio(opt.value)}
                        className={`py-2 px-3 rounded-lg border text-xs font-bold transition text-center cursor-pointer ${
                          aspectRatio === opt.value
                            ? "bg-[#D4AF37] border-[#D4AF37] text-[#1F1A16]"
                            : "bg-[#2C2621] border-[#4A4038] text-[#EAEAEA] hover:border-[#D4AF37]/60"
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* 6. User Prompt */}
                <div>
                  <label className="block text-xs text-[#EAEAEA] font-semibold mb-1.5">
                    وصف الحركة المطلوبة (يُرسل حرفياً كأولوية أولى)
                  </label>
                  <textarea
                    rows={2}
                    value={userPrompt}
                    onChange={(e) => setUserPrompt(e.target.value)}
                    placeholder="اكتب كيف تريد أن تتحرك الشخصية أو الكاميرا..."
                    className="w-full px-3 py-2 rounded-lg bg-[#2C2621] border border-[#4A4038] text-xs text-[#EAEAEA] placeholder:text-[#8E8379] focus:outline-none focus:border-[#D4AF37] resize-none"
                  />
                </div>

                {/* 7. Optional HF Token Settings */}
                <div className="pt-2 border-t border-[#443B34]">
                  <button
                    type="button"
                    onClick={() => setShowHfTokenSettings(!showHfTokenSettings)}
                    className="text-xs text-[#C8BFB6] hover:text-[#D4AF37] flex items-center justify-between w-full transition cursor-pointer"
                  >
                    <span>مفاتيح Hugging Face لتعدد الحسابات (اختياري)</span>
                    <span className="text-[#D4AF37] font-semibold">
                      {showHfTokenSettings ? "إخفاء" : "توسيع"}
                    </span>
                  </button>

                  {showHfTokenSettings && (
                    <div className="mt-2 space-y-1.5 p-3 rounded-lg bg-[#2C2621] border border-[#443B34]">
                      <p className="text-xs text-[#C8BFB6] leading-relaxed">
                        أدخل مفتاحاً أو عدة مفاتيح (مفتاح في كل سطر أو مفصولة بفاصلة) للتبديل
                        التلقائي عبر Wan 2.2 ZeroGPU:
                      </p>
                      <textarea
                        rows={2}
                        dir="ltr"
                        value={hfToken}
                        onChange={(e) => handleHfTokenChange(e.target.value)}
                        placeholder={"hf_account1...\nhf_account2..."}
                        className="w-full px-2.5 py-1.5 rounded-lg bg-[#1F1A16] border border-[#4A4038] text-xs text-[#EAEAEA] placeholder:text-[#8E8379] focus:outline-none focus:border-[#D4AF37] font-mono"
                      />
                    </div>
                  )}
                </div>
              </>
            )}

            {/* Settings Summary Strip (Zero-pill clean text) */}
            <div className="p-3 rounded-lg bg-[#2C2621] border border-[#443B34] flex items-center gap-2 text-xs text-[#C8BFB6] overflow-x-auto whitespace-nowrap">
              <Info className="w-3.5 h-3.5 text-[#D4AF37] shrink-0" />
              <span className="font-semibold text-[#EAEAEA]">{duration} ثوانٍ</span>
              <span aria-hidden="true">·</span>
              <span className="text-[#D4AF37]">{CAMERA_MOTION_LABELS[cameraMotion].ar}</span>
              <span aria-hidden="true">·</span>
              <span>حركة {MOTION_LEVEL_LABELS[motionLevel].ar}</span>
              <span aria-hidden="true">·</span>
              <span>{CINEMATIC_STYLE_LABELS[style].ar}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono">{aspectRatio}</span>
            </div>

            {/* Smart Duration Fallback Confirmation */}
            {fallbackOffer && (
              <div className="p-4 rounded-xl bg-[#2C2621] border border-[#D4AF37]/60 text-right space-y-3">
                <div className="flex items-center gap-2 text-[#D4AF37] font-bold text-xs">
                  <Clock className="w-4 h-4 shrink-0" />
                  <span>
                    حصة ZeroGPU الحالية غير كافية لـ {fallbackOffer.requestedDuration} ثوانٍ
                  </span>
                </div>
                <p className="text-xs text-[#EAEAEA] leading-relaxed">
                  الرصيد المتاح هو{" "}
                  <strong className="text-[#D4AF37]">
                    {fallbackOffer.availableGpuSeconds} ثانية
                  </strong>{" "}
                  بينما يتطلب الطلب{" "}
                  <strong className="text-[#D4AF37]">
                    {fallbackOffer.requestedGpuSeconds} ثانية
                  </strong>
                  . يمكنك التوليد لمدة{" "}
                  <strong className="text-[#D4AF37]">{fallbackOffer.fallbackDuration} ثوانٍ</strong>{" "}
                  بدلاً من ذلك.
                </p>
                <div className="flex items-center gap-2 justify-end">
                  <button
                    type="button"
                    onClick={() => setFallbackOffer(null)}
                    className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-[#231E1A] border border-[#52473E] text-[#EAEAEA] cursor-pointer"
                  >
                    إلغاء
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAcceptFallback(fallbackOffer.fallbackDuration)}
                    className="px-4 py-1.5 rounded-lg text-xs font-bold bg-[#D4AF37] text-[#1F1A16] cursor-pointer"
                  >
                    توليد {fallbackOffer.fallbackDuration} ثوانٍ الآن
                  </button>
                </div>
              </div>
            )}

            {/* Error Display */}
            {errorMessage && !fallbackOffer && (
              <div className="p-3.5 rounded-lg bg-rose-950/35 border border-rose-500/40 text-rose-200 text-xs flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-400" />
                <span>{errorMessage}</span>
              </div>
            )}

            {/* Generate Action Button */}
            <button
              type="button"
              disabled={isGenerating || !imageDataUrl}
              onClick={() => handleGenerateVideo()}
              className="w-full py-3 px-6 rounded-lg font-bold text-sm flex items-center justify-center gap-2 transition bg-[#D4AF37] hover:bg-[#E0BE4A] disabled:bg-[#3E352E] disabled:text-[#8E8379] text-[#1F1A16] cursor-pointer disabled:cursor-not-allowed"
            >
              {isGenerating ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>جاري المعالجة عبر Wan 2.2...</span>
                </>
              ) : (
                <>
                  <Video className="w-4 h-4" />
                  <span>إنشاء الفيديو عبر Wan 2.2</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Right Side: Player + Persistent IndexedDB Render Queue (5 Cols) */}
        <div className="lg:col-span-5 space-y-5">
          {/* Preview Stage */}
          <div className="p-4 rounded-xl bg-[#231E1A] border border-[#443B34] flex flex-col justify-between min-h-[400px]">
            <div className="flex items-center justify-between pb-3 border-b border-[#443B34]">
              <span className="text-xs font-bold text-[#EAEAEA] flex items-center gap-1.5">
                <Video className="w-4 h-4 text-[#D4AF37]" />
                <span>معاينة الفيديو الناتج</span>
              </span>
              {lastSavedRecord && (
                <span className="flex items-center gap-1 text-xs text-[#D4AF37] font-semibold">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>محفوظ في المعرض</span>
                </span>
              )}
            </div>

            <div className="my-auto py-4 flex flex-col items-center justify-center">
              {isGenerating ? (
                <div className="w-full text-center space-y-4 px-4 py-8">
                  <Loader2 className="w-10 h-10 text-[#D4AF37] animate-spin mx-auto" />
                  <div className="space-y-1.5">
                    <p className="text-sm font-bold text-[#EAEAEA]">جاري المعالجة في Wan 2.2</p>
                    <p className="text-xs text-[#D4AF37]">{currentStepText}</p>
                  </div>
                  <div className="w-full bg-[#2C2621] rounded-full h-2 overflow-hidden border border-[#443B34]">
                    <div
                      className="bg-[#D4AF37] h-2 transition-all duration-300"
                      style={{ width: `${progress}%` }}
                    />
                  </div>
                  <p className="text-xs font-mono tabular-nums text-[#C8BFB6]">{progress}%</p>
                </div>
              ) : generatedVideoUrl ? (
                <div className="w-full space-y-3">
                  <div
                    className={`relative rounded-lg overflow-hidden bg-black border border-[#443B34] mx-auto ${
                      aspectRatio === "9:16" ? "max-w-[260px]" : "w-full"
                    }`}
                  >
                    <video
                      ref={videoPlayerRef}
                      src={generatedVideoUrl}
                      autoPlay
                      loop
                      playsInline
                      className="w-full h-auto max-h-[360px] object-contain mx-auto"
                      onPlay={() => setIsPlaying(true)}
                      onPause={() => setIsPlaying(false)}
                    />
                    <button
                      type="button"
                      onClick={togglePlayPause}
                      className="absolute bottom-3 right-3 p-2 rounded-lg bg-[#231E1A]/90 border border-[#52473E] text-[#EAEAEA] hover:border-[#D4AF37] transition cursor-pointer"
                    >
                      {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                    </button>
                  </div>

                  {usedProvider && (
                    <div className="flex items-center justify-between py-2 px-3 text-xs bg-[#2C2621] rounded-lg border border-[#443B34]">
                      <span className="text-[#C8BFB6]">المحرك الفعلي</span>
                      <span className="font-mono text-[#D4AF37] font-semibold">
                        Wan 2.2 I2V (14B Lightning)
                      </span>
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <button
                      type="button"
                      onClick={handleDownload}
                      className="py-2.5 px-4 rounded-lg bg-[#D4AF37] hover:bg-[#E0BE4A] text-[#1F1A16] text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer"
                    >
                      <Download className="w-4 h-4" />
                      <span>تنزيل MP4</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleGenerateVideo()}
                      className="py-2.5 px-4 rounded-lg bg-[#2C2621] hover:bg-[#362F29] text-[#EAEAEA] text-xs font-bold flex items-center justify-center gap-1.5 transition border border-[#52473E] cursor-pointer"
                    >
                      <RotateCcw className="w-4 h-4 text-[#D4AF37]" />
                      <span>إعادة التوليد</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowSocialModal(true)}
                      className="col-span-2 py-2.5 px-4 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold flex items-center justify-center gap-2 transition shadow-lg shadow-indigo-600/30 cursor-pointer"
                    >
                      <Share2 className="w-4 h-4" />
                      <span>نشر على يوتيوب ووسائل التواصل الاجتماعي (مع الحقوق التجارية)</span>
                    </button>
                  </div>
                  {generatedVideoUrl && (
                    <SocialPublishHubModal
                      isOpen={showSocialModal}
                      onClose={() => setShowSocialModal(false)}
                      mediaUrl={generatedVideoUrl}
                      mediaType="video"
                      title="Aura Craft AI Cinematic Video Production"
                      description="Created with Wan 2.2 Cinematic Studio. Full commercial rights granted for YouTube, TikTok, Instagram, and social media promotion."
                    />
                  )}
                </div>
              ) : (
                <div className="text-center space-y-2 py-12 px-4">
                  <Film className="w-9 h-9 text-[#D4AF37]/60 mx-auto" />
                  <p className="text-xs font-bold text-[#EAEAEA]">جاهز لتوليد الفيديو</p>
                  <p className="text-xs text-[#C8BFB6] max-w-xs">
                    ارفع صورة أو اختر مرجع شخصية، واضبط حركة الكاميرا لبدء التوليد.
                  </p>
                </div>
              )}
            </div>

            <div className="pt-3 border-t border-[#443B34] flex items-center justify-between text-xs text-[#C8BFB6]">
              <span>MP4 عالي الجودة</span>
              <span>حفظ تلقائي بالمعرض</span>
            </div>
          </div>

          {/* Persistent Browser Render Queue (IndexedDB) */}
          <div className="p-4 rounded-xl bg-[#231E1A] border border-[#443B34] space-y-3">
            <div className="flex items-center justify-between gap-2 border-b border-[#443B34] pb-2.5">
              <span className="text-xs font-bold text-[#D4AF37] flex items-center gap-1.5">
                <ListChecks className="w-4 h-4" />
                <span>طابور المعالجة المستمر (Render Queue · IndexedDB)</span>
              </span>
              {renderJobs.some((j) => j.status !== "running") && (
                <button
                  type="button"
                  onClick={() => {
                    void clearFinishedRenderJobs().then(setRenderJobs);
                  }}
                  className="text-xs text-[#C8BFB6] hover:text-[#D4AF37] transition cursor-pointer"
                >
                  مسح المكتملة
                </button>
              )}
            </div>

            {renderJobs.length === 0 ? (
              <p className="text-xs text-[#C8BFB6] py-3 text-center">
                لا توجد مهام في الطابور حالياً. تبقى المهام هنا وتستكمل متابعتها تلقائياً حتى بعد
                إعادة تحميل الصفحة.
              </p>
            ) : (
              <div className="space-y-2.5 max-h-72 overflow-y-auto pr-0.5">
                {renderJobs.map((job) => (
                  <div
                    key={job.operationName}
                    className="p-3 rounded-lg bg-[#2C2621] border border-[#443B34] space-y-2 text-xs"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 space-y-0.5">
                        <p className="font-semibold text-[#EAEAEA] truncate">
                          {job.characterName ? `${job.characterName} · ` : ""}
                          {job.userPrompt}
                        </p>
                        <p className="text-[11px] font-mono tabular-nums text-[#C8BFB6]">
                          {job.duration}s · {job.aspectRatio} ·{" "}
                          {job.status === "running"
                            ? `جاري المعالجة (${job.progress}%)`
                            : job.status === "done"
                              ? "مكتمل"
                              : "فشل"}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          void deleteRenderJob(job.operationName).then(setRenderJobs);
                        }}
                        className="p-1 text-[#C8BFB6] hover:text-rose-400 transition cursor-pointer"
                        title="حذف من الطابور"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    {job.status === "running" && (
                      <div className="w-full h-1.5 rounded-full bg-[#1F1A16] overflow-hidden">
                        <div
                          className="h-full bg-[#D4AF37] transition-all"
                          style={{ width: `${Math.max(8, job.progress)}%` }}
                        />
                      </div>
                    )}

                    {job.status === "failed" && job.error && (
                      <p className="text-[11px] text-rose-300 leading-snug">{job.error}</p>
                    )}

                    {job.status === "done" && (
                      <div className="flex items-center gap-2 pt-0.5">
                        <button
                          type="button"
                          onClick={() => void handleLoadJobFromQueue(job)}
                          className="px-3 py-1 rounded bg-[#D4AF37] hover:bg-[#E0BE4A] text-[#1F1A16] text-[11px] font-bold transition cursor-pointer"
                        >
                          معاينة الفيديو
                        </button>
                        <a
                          href={
                            job.videoUri ||
                            `/api/video/stream?uri=${encodeURIComponent(job.operationName)}`
                          }
                          download={`wan2-${job.operationName.slice(-6)}.mp4`}
                          className="px-3 py-1 rounded border border-[#52473E] bg-[#231E1A] hover:border-[#D4AF37] text-[#EAEAEA] text-[11px] font-semibold transition"
                        >
                          تنزيل MP4
                        </a>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
