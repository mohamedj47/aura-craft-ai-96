import { useState, useRef, useEffect, useCallback, type ChangeEvent } from "react";
import { motion, AnimatePresence } from "motion/react";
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
  Maximize2,
  Trash2,
  Info,
  ChevronDown,
  ChevronUp,
  Zap,
} from "lucide-react";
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

export default function ImageToVideo() {
  // Image State
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [imageSrc, setImageSrc] = useState<string | null>(null);
  const [imageDimensions, setImageDimensions] = useState<{ width: number; height: number } | null>(
    null,
  );
  const [imageAnalysis, setImageAnalysis] = useState<ImageAnalysisData | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState<boolean>(false);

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

  useEffect(() => {
    try {
      const stored = localStorage.getItem("auracraft_hf_token");
      if (stored) setHfToken(stored);
    } catch {
      // Ignore
    }
  }, []);
  const [showHfTokenSettings, setShowHfTokenSettings] = useState<boolean>(false);
  const [fallbackOffer, setFallbackOffer] = useState<{
    requestedDuration: number;
    requestedGpuSeconds: number;
    availableGpuSeconds: number;
    fallbackDuration: number;
    fallbackGpuSeconds: number;
  } | null>(null);

  const handleHfTokenChange = (val: string) => {
    setHfToken(val);
    try {
      localStorage.setItem("auracraft_hf_token", val.trim());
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

  // Refs
  const fileInputRef = useRef<HTMLInputElement>(null);
  const videoPlayerRef = useRef<HTMLVideoElement>(null);

  // Auto preset effect
  const handleToggleAuto = () => {
    const nextState = !isAuto;
    setIsAuto(nextState);
    if (nextState) {
      setCameraMotion("dolly_in");
      setMotionLevel("medium");
      setStyle("cinematic_realistic");
    }
  };

  // Handle file selection
  const handleFile = (file?: File) => {
    if (!file) return;
    if (!file.type.match(/^image\/(jpeg|jpg|png|webp)/i)) {
      setErrorMessage("الصيغ المدعومة هي: JPG, JPEG, PNG, WEBP فقط");
      return;
    }
    setErrorMessage(null);
    setSelectedFile(file);

    const url = URL.createObjectURL(file);
    setImageSrc(url);

    const img = new Image();
    img.onload = () => {
      setImageDimensions({ width: img.naturalWidth, height: img.naturalHeight });
      // Veo supports 16:9 (landscape) and 9:16 (portrait)
      const ratioVal = img.naturalWidth / img.naturalHeight;
      if (ratioVal >= 1.0) setAspectRatio("16:9");
      else setAspectRatio("9:16");
    };
    img.src = url;

    // Trigger asynchronous semantic image analysis for character-first kinematic synthesis
    setIsAnalyzing(true);
    fileToBase64(file)
      .then((b64) =>
        fetch("/api/video/analyze", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ imageBase64: b64, mimeType: file.type }),
        }),
      )
      .then((res) => res.json())
      .then((data) => {
        if (data.ok && data.analysis) {
          setImageAnalysis(data.analysis);
          console.log("[ImageToVideo] Subject analysis:", data.analysis);
        }
      })
      .catch((err) => {
        console.warn("[ImageToVideo] Semantic analysis deferred:", err);
      })
      .finally(() => {
        setIsAnalyzing(false);
      });
  };

  const onFileInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    handleFile(e.target.files?.[0]);
  };

  const removeSelectedImage = () => {
    setSelectedFile(null);
    setImageSrc(null);
    setImageDimensions(null);
    setImageAnalysis(null);
    setGeneratedVideoUrl(null);
    setGeneratedVideoBlob(null);
    setLastSavedRecord(null);
    setErrorMessage(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  // Convert image file to base64 (normalizing mislabeled/non-standard formats via canvas)
  const fileToBase64 = async (file: File): Promise<string> => {
    let isStandard = false;
    try {
      const header = new Uint8Array(await file.slice(0, 16).arrayBuffer());
      const isPng =
        header.length >= 8 &&
        header[0] === 0x89 &&
        header[1] === 0x50 &&
        header[2] === 0x4e &&
        header[3] === 0x47;
      const isJpeg =
        header.length >= 3 && header[0] === 0xff && header[1] === 0xd8 && header[2] === 0xff;
      const isWebp =
        header.length >= 12 &&
        header[0] === 0x52 &&
        header[1] === 0x49 &&
        header[2] === 0x46 &&
        header[3] === 0x46 &&
        header[8] === 0x57 &&
        header[9] === 0x45 &&
        header[10] === 0x42 &&
        header[11] === 0x50;
      isStandard = isPng || isJpeg || isWebp;
    } catch {
      isStandard = false;
    }

    if (!isStandard) {
      try {
        const blobUrl = URL.createObjectURL(file);
        const pngDataUrl = await new Promise<string>((resolve, reject) => {
          const img = new Image();
          img.onload = () => {
            try {
              const canvas = document.createElement("canvas");
              canvas.width = img.naturalWidth || 1024;
              canvas.height = img.naturalHeight || 1024;
              const ctx = canvas.getContext("2d");
              if (!ctx) {
                reject(new Error("Canvas context unavailable"));
                return;
              }
              ctx.fillStyle = "#ffffff";
              ctx.fillRect(0, 0, canvas.width, canvas.height);
              ctx.drawImage(img, 0, 0);
              resolve(canvas.toDataURL("image/png"));
            } catch (e) {
              reject(e);
            } finally {
              URL.revokeObjectURL(blobUrl);
            }
          };
          img.onerror = () => {
            URL.revokeObjectURL(blobUrl);
            reject(new Error("Image decode failed"));
          };
          img.src = blobUrl;
        });
        return pngDataUrl;
      } catch {
        // Fallback to raw FileReader
      }
    }

    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  };

  // Main Generation Handler
  const handleGenerateVideo = async (overrideDuration?: number) => {
    if (!selectedFile || !imageSrc) {
      setErrorMessage("يرجى اختيار صورة أولاً للبدء");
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
      const base64Data = await fileToBase64(selectedFile);

      // Determine or fetch active image analysis
      let activeAnalysis = imageAnalysis;
      if (!activeAnalysis) {
        try {
          const res = await fetch("/api/video/analyze", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ imageBase64: base64Data, mimeType: selectedFile.type }),
          });
          if (res.ok) {
            const data = await res.json();
            if (data.ok && data.analysis) {
              activeAnalysis = data.analysis;
              setImageAnalysis(data.analysis);
            }
          }
        } catch (err) {
          console.warn("[ImageToVideo] Quick analysis failed, using contextual fallback:", err);
        }
      }

      if (!activeAnalysis) {
        activeAnalysis = inferAnalysisFromContext(userPrompt);
      }

      const finalPrompt = buildVideoPrompt(settings, activeAnalysis);
      const cleanUserPrompt = userPrompt.trim();

      // Validation: If user prompt exists, ensure it is non-empty and present in final prompt - FAIL LOUDLY
      if (cleanUserPrompt.length > 0 && !finalPrompt.includes(cleanUserPrompt)) {
        throw new Error(
          `[DEVELOPMENT VALIDATION FAILED] User prompt "${cleanUserPrompt}" was NOT found in the final video prompt!`,
        );
      }

      // Explicit Development Console Logging as requested by user
      console.log(
        `USER PROMPT:\n${cleanUserPrompt || "(None)"}\n\n` +
          `FINAL VIDEO PROMPT:\n${finalPrompt}\n\n` +
          `CAMERA MOTION:\n${cameraMotion}\n\n` +
          `MOTION LEVEL:\n${motionLevel}\n\n` +
          `STYLE:\n${style}`,
      );

      // 1. Image-to-Video Generation API
      let videoSuccess = false;
      let finalVideoUrl: string | null = null;
      let videoBlobResult: Blob | null = null;

      setCurrentStepText("جاري إرسال الصورة لنموذج Wan 2.2 Image-to-Video...");
      setProgress(15);
      setUsedProvider(null);

      const startRes = await fetch("/api/video/start", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          imageBase64: base64Data,
          mimeType: selectedFile.type,
          prompt: finalPrompt,
          userPrompt: cleanUserPrompt,
          cameraMotion,
          motionLevel,
          style,
          durationSeconds: activeDuration,
          aspectRatio,
          analysis: activeAnalysis,
          hfToken: hfToken.trim() || undefined,
        }),
      });

      const startData = await startRes.json();

      if (!startRes.ok || !startData.ok || !startData.operationName) {
        const errMsg = startData?.message || startData?.error || "AI Video API request failed";
        console.warn("[ImageToVideo] Video API response error raw:", errMsg);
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
        return;
      }

      const operationName = startData.operationName;
      setCurrentStepText("جاري معالجة وتوليد الفيديو بواسطة Wan 2.2...");

      // Poll operation for up to 180 seconds
      let attempts = 0;
      const maxAttempts = 60;

      while (attempts < maxAttempts) {
        await new Promise((r) => setTimeout(r, 3000));
        attempts++;
        setProgress(Math.min(20 + attempts * 1.4, 92));

        const statusRes = await fetch("/api/video/status", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ operationName }),
        });

        const statusData = await statusRes.json();

        if (statusData.error) {
          const errMsg = statusData.error;
          console.warn("[ImageToVideo] Video operation raw note:", errMsg);
          if (statusData.isQuota || statusData.errorCode === "QUOTA_EXHAUSTED") {
            setErrorMessage(
              "حصة مولد الفيديو المجاني Wan 2.2 مستنفدة حاليًا. حاول مرة أخرى لاحقًا.",
            );
          } else if (
            statusData.isZeroGpuUnavailable ||
            statusData.errorCode === "ZEROGPU_UNAVAILABLE"
          ) {
            setErrorMessage("خدمة Wan 2.2 المجانية غير متاحة حاليًا. حاول مرة أخرى لاحقًا.");
          } else {
            setErrorMessage(errMsg);
          }
          setCurrentStepText("فشل توليد الفيديو");
          return;
        }

        if (statusData.done) {
          if (statusData.videoUri) {
            setCurrentStepText(
              "اكتمل التوليد! جاري تحميل المشهد النهائي المولد بالذكاء الاصطناعي...",
            );
            setProgress(96);

            const fetchUrl = statusData.videoUri.startsWith("/")
              ? statusData.videoUri
              : `/api/video/stream?uri=${encodeURIComponent(statusData.videoUri)}`;
            const dlRes = await fetch(fetchUrl);
            if (dlRes.ok) {
              videoBlobResult = await dlRes.blob();
              finalVideoUrl = URL.createObjectURL(videoBlobResult);
              videoSuccess = true;
            } else {
              throw new Error("تعذر تحميل ملف الفيديو الناتج");
            }
          } else {
            throw new Error("اكتملت العملية بدون إرجاع ملف فيديو صالح");
          }
          break;
        }
      }

      if (!videoSuccess || !videoBlobResult || !finalVideoUrl) {
        setErrorMessage("انتهت مهلة انتظار المعالجة دون اكتمال. يرجى المحاولة مرة أخرى.");
        setCurrentStepText("فشل توليد الفيديو");
        return;
      }

      setProgress(100);
      setUsedProvider("wan");
      setCurrentStepText("تم إنشاء الفيديو بواسطة Wan 2.2 وحفظه بنجاح!");
      setGeneratedVideoBlob(videoBlobResult);
      setGeneratedVideoUrl(finalVideoUrl);

      // Auto-save real Wan 2.2 video to gallery store
      const saved = await autoSaveGeneratedVideo({
        video_url: finalVideoUrl,
        source_image_url: imageSrc,
        prompt: finalPrompt,
        duration: `${duration} ثوانٍ`,
        camera_motion: CAMERA_MOTION_LABELS[cameraMotion].ar,
        motion_level: MOTION_LEVEL_LABELS[motionLevel].ar,
        style: CINEMATIC_STYLE_LABELS[style].ar,
        aspect_ratio: aspectRatio,
        video_blob: videoBlobResult,
      });

      setLastSavedRecord(saved);
    } catch (err: unknown) {
      console.warn("[ImageToVideo] Video generation note raw:", err);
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
    } finally {
      setIsGenerating(false);
    }
  };

  const handleDownload = () => {
    if (lastSavedRecord) {
      downloadGeneratedVideo(lastSavedRecord);
    } else if (generatedVideoUrl && generatedVideoBlob) {
      const a = document.createElement("a");
      a.href = generatedVideoUrl;
      a.download = `cinematic-video-${Date.now()}.mp4`;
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
      className="p-6 md:p-8 rounded-3xl bg-slate-900 border border-slate-800 shadow-2xl relative overflow-hidden"
    >
      {/* Background ambient lighting */}
      <div className="absolute top-0 right-0 w-96 h-96 bg-indigo-600/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-0 left-0 w-96 h-96 bg-cyan-600/10 rounded-full blur-3xl pointer-events-none" />

      {/* Section Header */}
      <div className="relative flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-slate-800/80">
        <div>
          <div className="flex items-center gap-2 mb-1.5">
            <span className="p-2 rounded-xl bg-indigo-500/10 border border-indigo-500/20 text-indigo-400">
              <Film className="w-5 h-5" />
            </span>
            <h2 className="text-xl md:text-2xl font-black tracking-tight text-white flex items-center gap-2">
              <span>تحويل الصورة إلى فيديو</span>
              <span className="text-xs px-2.5 py-0.5 rounded-full bg-indigo-500/20 border border-indigo-500/30 text-indigo-300 font-medium">
                Veo 3.1 Fast Engine
              </span>
            </h2>
          </div>
          <p className="text-xs md:text-sm text-slate-400">
            حوّل أي صورة ثابتة إلى فيديو متحرك فائق الجودة باستخدام نموذج Veo
            (veo-3.1-fast-generate-preview) بنسبة 16:9 أو 9:16.
          </p>
        </div>

        {/* Auto Motion Quick Toggle */}
        <button
          type="button"
          onClick={handleToggleAuto}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl border text-xs font-semibold transition-all duration-200 ${
            isAuto
              ? "bg-gradient-to-r from-indigo-500 to-cyan-500 border-indigo-400/50 text-white shadow-lg shadow-indigo-500/25"
              : "bg-slate-950/60 border-slate-800 text-slate-300 hover:border-slate-700 hover:text-white"
          }`}
        >
          <Sparkles className={`w-4 h-4 ${isAuto ? "animate-spin" : "text-amber-400"}`} />
          <span>حركة سينمائية تلقائية</span>
          <span
            className={`w-2 h-2 rounded-full ${isAuto ? "bg-white animate-pulse" : "bg-slate-600"}`}
          />
        </button>
      </div>

      {/* Main Content Grid */}
      <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Side: Upload & Controls (7 Cols) */}
        <div className="lg:col-span-7 space-y-6">
          {/* Upload Area */}
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-2">
              منطقة رفع الصورة
            </label>

            {!imageSrc ? (
              <div
                onClick={() => fileInputRef.current?.click()}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  handleFile(e.dataTransfer.files?.[0]);
                }}
                className="group relative cursor-pointer border-2 border-dashed border-slate-700/80 hover:border-indigo-500/80 rounded-2xl p-8 text-center bg-slate-950/40 hover:bg-slate-950/70 transition-all duration-200"
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/jpg"
                  onChange={onFileInputChange}
                  className="hidden"
                />
                <div className="w-14 h-14 mx-auto mb-3 rounded-2xl bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 flex items-center justify-center group-hover:scale-110 transition-transform">
                  <Upload className="w-6 h-6" />
                </div>
                <p className="text-sm font-bold text-white mb-1">📷 اختر صورة أو اسحبها هنا</p>
                <p className="text-xs text-slate-400">ندعم صيغ JPG, JPEG, PNG, WEBP بدقة فائقة</p>
              </div>
            ) : (
              <div className="relative p-3 rounded-2xl bg-slate-950 border border-slate-800 flex items-center gap-4">
                {imageSrc ? (
                  <img
                    src={imageSrc || undefined}
                    alt="Selected"
                    className="w-20 h-20 object-cover rounded-xl border border-slate-800 shrink-0"
                  />
                ) : null}
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-bold text-white truncate">
                    {selectedFile?.name || "صورة مختارة"}
                  </p>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    الحجم:{" "}
                    {selectedFile
                      ? (selectedFile.size / (1024 * 1024)).toFixed(2) + " MB"
                      : "غير معروف"}
                    {imageDimensions && ` • ${imageDimensions.width}x${imageDimensions.height}px`}
                  </p>
                  <div className="mt-2 flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="text-[11px] font-semibold text-indigo-400 hover:text-indigo-300"
                    >
                      تغيير الصورة
                    </button>
                    <span className="text-slate-700">•</span>
                    <button
                      type="button"
                      onClick={removeSelectedImage}
                      className="text-[11px] font-semibold text-rose-400 hover:text-rose-300 flex items-center gap-1"
                    >
                      <Trash2 className="w-3 h-3" />
                      إزالة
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
          <div className="space-y-5 p-5 rounded-2xl bg-slate-950/60 border border-slate-800">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-200 flex items-center gap-2">
                <Sliders className="w-4 h-4 text-indigo-400" />
                إعدادات الفيديو السينمائي
              </span>
              <button
                type="button"
                onClick={() => setShowAdvanced(!showAdvanced)}
                className="text-xs text-slate-400 hover:text-slate-200 flex items-center gap-1"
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

            {/* 1. Duration (مدة الفيديو) */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="text-xs text-slate-300 font-semibold flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-indigo-400" />
                  مدة المشهد (Duration)
                </label>
                <span className="text-[11px] text-slate-500">حركة سينمائية بالذكاء الاصطناعي</span>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setDuration("5")}
                  className={`py-2 px-3 rounded-xl text-xs font-bold border transition ${
                    duration === "5"
                      ? "bg-indigo-600 border-indigo-500 text-white"
                      : "bg-slate-900 border-slate-800 text-slate-400 hover:border-slate-700"
                  }`}
                >
                  ⏱️ 5 ثوانٍ (مشهد سريع وسلس)
                </button>
                <button
                  type="button"
                  onClick={() => setDuration("8")}
                  className={`py-2 px-3 rounded-xl text-xs font-bold border transition ${
                    duration === "8"
                      ? "bg-indigo-600 border-indigo-500 text-white"
                      : "bg-slate-900 border-slate-800 text-slate-400 hover:border-slate-700"
                  }`}
                >
                  🎬 8 ثوانٍ (أقصى حركة سينمائية)
                </button>
              </div>
            </div>

            {showAdvanced && (
              <>
                {/* 2. Camera Motion (حركة الكاميرا) */}
                <div>
                  <label className="block text-xs text-slate-300 font-semibold mb-2 flex items-center gap-1.5">
                    <Camera className="w-3.5 h-3.5 text-indigo-400" />
                    حركة الكاميرا (Camera Motion)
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
                          className={`p-2 rounded-xl text-left border transition text-xs flex flex-col justify-between ${
                            active
                              ? "bg-indigo-600/20 border-indigo-500 text-white"
                              : "bg-slate-900/80 border-slate-800/80 text-slate-400 hover:border-slate-700"
                          }`}
                        >
                          <span className="font-bold">{item.ar}</span>
                          <span className="text-[10px] text-slate-500 truncate">{item.en}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 3. Motion Level (مستوى الحركة) */}
                <div>
                  <label className="block text-xs text-slate-300 font-semibold mb-2 flex items-center gap-1.5">
                    <Layers className="w-3.5 h-3.5 text-indigo-400" />
                    مستوى الحركة (Motion Level)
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
                          className={`py-2 px-3 rounded-xl border text-xs font-bold transition text-center ${
                            active
                              ? "bg-indigo-600 border-indigo-500 text-white shadow"
                              : "bg-slate-900 border-slate-800 text-slate-400 hover:border-slate-700"
                          }`}
                        >
                          {item.ar}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 4. Cinematic Style (الأسلوب السينمائي) */}
                <div>
                  <label className="block text-xs text-slate-300 font-semibold mb-2 flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-indigo-400" />
                    الأسلوب السينمائي (Cinematic Style)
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
                          className={`p-2 rounded-xl text-left border transition text-xs flex flex-col justify-between ${
                            active
                              ? "bg-indigo-600/20 border-indigo-500 text-white"
                              : "bg-slate-900/80 border-slate-800/80 text-slate-400 hover:border-slate-700"
                          }`}
                        >
                          <span className="font-bold">{item.ar}</span>
                          <span className="text-[10px] text-slate-500 truncate">{item.en}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 5. Aspect Ratio (نسبة العرض) */}
                <div>
                  <label className="block text-xs text-slate-300 font-semibold mb-2 flex items-center gap-1.5">
                    <Ratio className="w-3.5 h-3.5 text-indigo-400" />
                    نسبة العرض (Aspect Ratio - مدعوم من Veo)
                  </label>
                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => setAspectRatio("16:9")}
                      className={`py-2.5 px-3 rounded-xl border text-xs font-bold transition text-center ${
                        aspectRatio === "16:9"
                          ? "bg-indigo-600 border-indigo-500 text-white shadow-md shadow-indigo-600/20"
                          : "bg-slate-900 border-slate-800 text-slate-400 hover:border-slate-700 hover:text-slate-200"
                      }`}
                    >
                      📺 16:9 (أفقي / Landscape)
                    </button>
                    <button
                      type="button"
                      onClick={() => setAspectRatio("9:16")}
                      className={`py-2.5 px-3 rounded-xl border text-xs font-bold transition text-center ${
                        aspectRatio === "9:16"
                          ? "bg-indigo-600 border-indigo-500 text-white shadow-md shadow-indigo-600/20"
                          : "bg-slate-900 border-slate-800 text-slate-400 hover:border-slate-700 hover:text-slate-200"
                      }`}
                    >
                      📱 9:16 (رأسي / Portrait)
                    </button>
                  </div>
                </div>

                {/* 6. Optional User Prompt (وصف الحركة الاختياري) */}
                <div>
                  <label className="block text-xs text-slate-300 font-semibold mb-1.5">
                    Prompt اختياري (وصف الحركة المطلوبة)
                  </label>
                  <textarea
                    rows={2}
                    value={userPrompt}
                    onChange={(e) => setUserPrompt(e.target.value)}
                    placeholder="اكتب كيف تريد أن تتحرك الصورة... (مثال: الشخص يبتسم وتتحرك الكاميرا ببطء والرياح تحرك الشعر)"
                    className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500 transition resize-none"
                  />
                </div>

                {/* 7. Optional Hugging Face Token Settings */}
                <div className="pt-2 border-t border-slate-800/60">
                  <button
                    type="button"
                    onClick={() => setShowHfTokenSettings(!showHfTokenSettings)}
                    className="text-[11px] text-slate-400 hover:text-indigo-400 flex items-center justify-between w-full transition"
                  >
                    <span className="flex items-center gap-1.5 font-medium">
                      <span>🔑</span>
                      <span>إعدادات مفتاح Hugging Face (اختياري)</span>
                    </span>
                    <span className="text-[10px] text-indigo-400 font-semibold">
                      {showHfTokenSettings ? "إخفاء ▲" : "توسيع ▼"}
                    </span>
                  </button>

                  {showHfTokenSettings && (
                    <div className="mt-2 space-y-1.5 p-2.5 rounded-xl bg-slate-900/60 border border-slate-800/80">
                      <p className="text-[10px] text-slate-400">
                        التطبيق يعمل بشكل مجاني وتلقائي عبر المحرك السينمائي المتكيف عند نفاد الحصة
                        العامة. إذا كان لديك حساب Hugging Face (مجاني أو Pro)، يمكنك وضع Token خاص
                        بك هنا لتشغيل خوادم Wan 2.2 بحصتك الشخصية:
                      </p>
                      <input
                        type="password"
                        value={hfToken}
                        onChange={(e) => handleHfTokenChange(e.target.value)}
                        placeholder="hf_..."
                        className="w-full px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-xs text-white placeholder-slate-600 focus:outline-none focus:border-indigo-500 font-mono"
                      />
                    </div>
                  )}
                </div>
              </>
            )}

            {/* 7. Settings Summary Strip */}
            <div className="p-3 rounded-xl bg-slate-900/80 border border-slate-800/80 flex items-center gap-2 text-[11px] text-slate-400 overflow-x-auto whitespace-nowrap">
              <span className="font-bold text-slate-300 flex items-center gap-1 shrink-0">
                <Info className="w-3.5 h-3.5 text-indigo-400" />
                ملخص الإعدادات:
              </span>
              <span className="text-indigo-300 font-semibold">{duration} ثوانٍ</span>
              <span>|</span>
              <span className="text-indigo-300 font-semibold">
                {CAMERA_MOTION_LABELS[cameraMotion].ar}
              </span>
              <span>|</span>
              <span className="text-indigo-300 font-semibold">
                حركة {MOTION_LEVEL_LABELS[motionLevel].ar}
              </span>
              <span>|</span>
              <span className="text-indigo-300 font-semibold">
                {CINEMATIC_STYLE_LABELS[style].ar}
              </span>
              <span>|</span>
              <span className="text-indigo-300 font-semibold">{aspectRatio}</span>
            </div>

            {/* Smart Duration Fallback Confirmation Dialog */}
            {fallbackOffer && (
              <div className="p-4 rounded-2xl bg-amber-950/40 border border-amber-500/40 text-right space-y-3 animate-in fade-in zoom-in-95 duration-200">
                <div className="flex items-center gap-2 text-amber-300 font-bold text-xs">
                  <Clock className="w-4 h-4 text-amber-400 shrink-0" />
                  <span>
                    حصة ZeroGPU الحالية غير كافية لـ {fallbackOffer.requestedDuration} ثوانٍ
                  </span>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">
                  الرصيد المتاح حالياً هو{" "}
                  <strong className="text-amber-300 font-bold">
                    {fallbackOffer.availableGpuSeconds} ثانية
                  </strong>
                  ، بينما تتطلب مدة {fallbackOffer.requestedDuration} ثوانٍ ما يعادل{" "}
                  <strong className="text-amber-300 font-bold">
                    {fallbackOffer.requestedGpuSeconds} ثانية GPU
                  </strong>
                  .
                  <br />
                  يمكنك توليد فيديو مدته{" "}
                  <strong className="text-emerald-300 font-bold">
                    {fallbackOffer.fallbackDuration} ثوانٍ
                  </strong>{" "}
                  بدلاً من ذلك (يتطلب {fallbackOffer.fallbackGpuSeconds} ثانية).
                </p>
                <div className="flex items-center gap-2 justify-end pt-1">
                  <button
                    type="button"
                    onClick={() => setFallbackOffer(null)}
                    className="px-3.5 py-1.5 rounded-xl text-xs font-semibold bg-slate-900 border border-slate-700 text-slate-300 hover:bg-slate-800 transition"
                  >
                    إلغاء
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAcceptFallback(fallbackOffer.fallbackDuration)}
                    className="px-4 py-1.5 rounded-xl text-xs font-bold bg-gradient-to-r from-amber-500 to-emerald-500 text-slate-950 hover:brightness-110 transition shadow-md flex items-center gap-1.5"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>توليد {fallbackOffer.fallbackDuration} ثوانٍ الآن</span>
                  </button>
                </div>
              </div>
            )}

            {/* Error Display */}
            {errorMessage && !fallbackOffer && (
              <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex flex-col gap-1.5">
                <div className="font-semibold flex items-center gap-1.5">
                  <span>⚠️</span>
                  <span>{errorMessage}</span>
                </div>
              </div>
            )}

            {/* Generate Action Button */}
            <button
              type="button"
              disabled={isGenerating || !imageSrc}
              onClick={() => handleGenerateVideo()}
              className={`w-full py-3.5 px-6 rounded-2xl font-bold text-sm flex items-center justify-center gap-2 transition-all duration-200 shadow-xl ${
                isGenerating || !imageSrc
                  ? "bg-slate-800 text-slate-500 cursor-not-allowed border border-slate-700/50"
                  : "bg-gradient-to-r from-indigo-600 via-indigo-500 to-cyan-500 hover:from-indigo-500 hover:to-cyan-400 text-white shadow-indigo-500/20 active:scale-[0.99]"
              }`}
            >
              {isGenerating ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  <span>جاري تحويل الصورة إلى مشهد سينمائي...</span>
                </>
              ) : (
                <>
                  <Video className="w-5 h-5" />
                  <span>🎬 إنشاء الفيديو</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Right Side: Player & Preview (5 Cols) */}
        <div className="lg:col-span-5 space-y-4">
          <div className="p-4 rounded-2xl bg-slate-950/80 border border-slate-800 flex flex-col justify-between min-h-[460px]">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800/80">
              <span className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
                <Video className="w-4 h-4 text-indigo-400" />
                معاينة الفيديو الناتج
              </span>
              {lastSavedRecord && (
                <span className="flex items-center gap-1 text-[11px] text-emerald-400 font-semibold bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/20">
                  <CheckCircle2 className="w-3 h-3" />
                  تم الحفظ في المعرض
                </span>
              )}
            </div>

            {/* Video Stage / Loading / Empty State */}
            <div className="my-auto py-4 flex flex-col items-center justify-center">
              {isGenerating ? (
                <div className="w-full text-center space-y-4 px-4 py-8">
                  <div className="relative w-20 h-20 mx-auto">
                    <div className="absolute inset-0 rounded-full border-4 border-indigo-500/20 animate-ping" />
                    <div className="w-20 h-20 rounded-full border-4 border-t-indigo-500 border-indigo-500/20 animate-spin flex items-center justify-center">
                      <Film className="w-8 h-8 text-indigo-400 animate-pulse" />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <p className="text-sm font-bold text-white">جاري إنشاء الفيديو السينمائي</p>
                    <p className="text-xs text-indigo-300">{currentStepText}</p>
                  </div>

                  {/* Progress Bar */}
                  <div className="w-full bg-slate-900 rounded-full h-2.5 overflow-hidden border border-slate-800">
                    <div
                      className="bg-gradient-to-r from-indigo-500 to-cyan-400 h-2.5 rounded-full transition-all duration-300"
                      style={{ width: `${progress}%` }}
                    />
                  </div>
                  <p className="text-[11px] text-slate-500">{progress}% مكتمل</p>
                </div>
              ) : generatedVideoUrl ? (
                <div className="w-full space-y-3">
                  <div
                    className={`relative rounded-xl overflow-hidden bg-black border border-slate-800 mx-auto ${
                      aspectRatio === "9:16" ? "max-w-[260px]" : "w-full"
                    }`}
                  >
                    {generatedVideoUrl ? (
                      <video
                        ref={videoPlayerRef}
                        src={generatedVideoUrl || undefined}
                        autoPlay
                        loop
                        playsInline
                        className="w-full h-auto max-h-[380px] object-contain mx-auto"
                        onPlay={() => setIsPlaying(true)}
                        onPause={() => setIsPlaying(false)}
                      />
                    ) : null}
                    <button
                      type="button"
                      onClick={togglePlayPause}
                      className="absolute bottom-3 right-3 p-2 rounded-xl bg-slate-900/80 backdrop-blur border border-slate-700/80 text-white hover:bg-slate-800 transition"
                    >
                      {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                    </button>
                  </div>

                  {/* Processing Engine Indicator */}
                  {usedProvider && (
                    <div className="flex items-center justify-between py-1.5 px-3 text-[11px] bg-slate-900/60 rounded-xl border border-slate-800/80">
                      <span className="text-slate-400">محرك المعالجة:</span>
                      <span className="font-semibold px-2 py-0.5 rounded-full border text-[10px] flex items-center gap-1 bg-indigo-500/10 border-indigo-500/30 text-indigo-300">
                        <Sparkles className="w-3 h-3 text-indigo-400" />
                        Wan 2.2 I2V (14B Lightning)
                      </span>
                    </div>
                  )}

                  {/* Download & Actions Bar */}
                  <div className="grid grid-cols-2 gap-2 pt-2">
                    <button
                      type="button"
                      onClick={handleDownload}
                      className="py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center justify-center gap-1.5 transition shadow-lg shadow-emerald-600/20"
                    >
                      <Download className="w-4 h-4" />
                      <span>تحميل الفيديو (MP4)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleGenerateVideo()}
                      className="py-2.5 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold flex items-center justify-center gap-1.5 transition border border-slate-700"
                    >
                      <RotateCcw className="w-4 h-4" />
                      <span>إعادة التوليد</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="text-center space-y-3 py-12 px-4">
                  <div className="w-16 h-16 mx-auto rounded-2xl bg-slate-900 border border-slate-800 text-slate-500 flex items-center justify-center">
                    <Film className="w-8 h-8" />
                  </div>
                  <p className="text-xs font-bold text-slate-400">لم يتم إنشاء أي فيديو بعد</p>
                  <p className="text-[11px] text-slate-500 max-w-xs">
                    اختر صورة من الجهة اليسرى وحدد تفاصيل الكاميرا والحركة، ثم اضغط على زر "إنشاء
                    الفيديو".
                  </p>
                </div>
              )}
            </div>

            {/* Bottom info footer */}
            <div className="pt-3 border-t border-slate-800/80 flex items-center justify-between text-[11px] text-slate-500">
              <span>دقة عالية • MP4 متوافق</span>
              <span>حفظ تلقائي في المعرض</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
