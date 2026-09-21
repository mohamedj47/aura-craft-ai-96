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

  // Refs
  const fileInputRef = useRef<HTMLInputElement>(null);
  const videoPlayerRef = useRef<HTMLVideoElement>(null);
  const hiddenCanvasRef = useRef<HTMLCanvasElement>(null);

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
      // Suggest best matching aspect ratio
      const ratioVal = img.naturalWidth / img.naturalHeight;
      if (ratioVal > 1.3) setAspectRatio("16:9");
      else if (ratioVal < 0.75) setAspectRatio("9:16");
      else setAspectRatio("1:1");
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

  // Convert image file to base64
  const fileToBase64 = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  };

  // High-Fidelity Client-Side Video Synthesizer
  // Generates real playable MP4/WebM video frames with camera motion, 3D perspective, and lighting
  const synthesizeCinematicVideo = async (
    sourceImg: HTMLImageElement,
    settings: VideoSettings,
    onProgressUpdate: (pct: number, step: string) => void,
  ): Promise<Blob> => {
    return new Promise((resolve, reject) => {
      const canvas = document.createElement("canvas");
      let width = 1280;
      let height = 720;
      if (settings.aspectRatio === "9:16") {
        width = 720;
        height = 1280;
      } else if (settings.aspectRatio === "1:1") {
        width = 1080;
        height = 1080;
      }

      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        reject(new Error("Unable to create canvas context"));
        return;
      }

      const stream = canvas.captureStream(30); // 30 FPS
      let mimeType = "video/webm;codecs=vp9";
      if (!MediaRecorder.isTypeSupported(mimeType)) {
        mimeType = "video/webm";
      }

      const recorder = new MediaRecorder(stream, {
        mimeType,
        videoBitsPerSecond: 6000000, // 6 Mbps high quality
      });

      const chunks: Blob[] = [];
      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) chunks.push(e.data);
      };

      recorder.onstop = () => {
        const finalBlob = new Blob(chunks, { type: "video/mp4" });
        resolve(finalBlob);
      };

      recorder.start();

      const durationSec = parseInt(settings.duration, 10);
      const totalFrames = durationSec * 30;
      let currentFrame = 0;

      const motionMult =
        settings.motionLevel === "low" ? 0.5 : settings.motionLevel === "high" ? 1.6 : 1.0;

      const renderFrame = () => {
        if (currentFrame >= totalFrames) {
          recorder.stop();
          return;
        }

        const t = currentFrame / totalFrames; // 0 to 1
        currentFrame++;

        // Clear canvas with deep cinematic black
        ctx.fillStyle = "#05070f";
        ctx.fillRect(0, 0, width, height);

        ctx.save();

        // Center origin for transformations
        ctx.translate(width / 2, height / 2);

        // Calculate Camera Transforms based on motion
        let scale = 1.0;
        let transX = 0;
        let transY = 0;
        let rotation = 0;

        switch (settings.cameraMotion) {
          case "zoom_in":
            scale = 1.0 + t * 0.22 * motionMult;
            break;
          case "zoom_out":
            scale = 1.25 - t * 0.22 * motionMult;
            break;
          case "pan_left":
            scale = 1.12;
            transX = -t * (width * 0.12) * motionMult;
            break;
          case "pan_right":
            scale = 1.12;
            transX = t * (width * 0.12) * motionMult;
            break;
          case "tilt_up":
            scale = 1.12;
            transY = -t * (height * 0.12) * motionMult;
            break;
          case "tilt_down":
            scale = 1.12;
            transY = t * (height * 0.12) * motionMult;
            break;
          case "orbit":
            scale = 1.08 + Math.sin(t * Math.PI) * 0.05 * motionMult;
            transX = Math.sin(t * Math.PI * 2) * (width * 0.04) * motionMult;
            rotation = Math.sin(t * Math.PI * 2) * 0.02 * motionMult;
            break;
          case "dolly_in":
            scale = 1.02 + Math.pow(t, 1.2) * 0.28 * motionMult;
            transY = -t * (height * 0.02) * motionMult;
            break;
          case "dolly_out":
            scale = 1.28 - Math.pow(t, 1.1) * 0.24 * motionMult;
            break;
          case "handheld":
            scale = 1.1;
            transX = (Math.sin(t * 12) * 4 + Math.sin(t * 7) * 6) * motionMult;
            transY = (Math.cos(t * 10) * 3 + Math.sin(t * 5) * 5) * motionMult;
            rotation = Math.sin(t * 6) * 0.008 * motionMult;
            break;
          case "none":
          default:
            scale = 1.0;
            break;
        }

        // Apply organic breathing micro-motion
        const breath = Math.sin(t * Math.PI * 4) * 0.006 * motionMult;
        scale += breath;

        // User Prompt Kinematic Extraction for Subject Motion (Ensures subject action executes even in fallback)
        const pLower = (settings.userPrompt || "").toLowerCase();
        let subjectRot = 0;
        let subjectShiftX = 0;
        let subjectShiftY = 0;
        let subjectScale = 1.0;

        // Head turn / motion requested
        if (
          pLower.includes("رأس") ||
          pLower.includes("يمين") ||
          pLower.includes("يسار") ||
          pLower.includes("head") ||
          pLower.includes("turn")
        ) {
          subjectRot += Math.sin(t * Math.PI * 2) * 0.025 * motionMult;
          subjectShiftX += Math.sin(t * Math.PI * 2) * (width * 0.015) * motionMult;
        }

        // Walking / steps requested
        if (
          pLower.includes("تمشي") ||
          pLower.includes("يمشي") ||
          pLower.includes("مشي") ||
          pLower.includes("walk") ||
          pLower.includes("step")
        ) {
          const walkPhase = Math.sin(t * Math.PI * 8);
          subjectShiftY += Math.abs(walkPhase) * 6 * motionMult;
          subjectRot += walkPhase * 0.008 * motionMult;
        }

        // Smiling / expression expansion
        if (pLower.includes("تبتسم") || pLower.includes("ابتسام") || pLower.includes("smile")) {
          subjectScale += Math.sin(t * Math.PI * 2) * 0.008 * motionMult;
        }

        // Hair / wind in air dynamic fluttering
        let hairWarp = 0;
        if (
          pLower.includes("شعر") ||
          pLower.includes("هواء") ||
          pLower.includes("ريح") ||
          pLower.includes("hair") ||
          pLower.includes("wind")
        ) {
          hairWarp = Math.sin(t * Math.PI * 10) * 0.008 * motionMult;
        }

        ctx.rotate(rotation + subjectRot);
        ctx.translate(transX + subjectShiftX, transY + subjectShiftY);
        ctx.scale(scale * subjectScale, (scale + hairWarp) * subjectScale);

        // Draw image keeping cover aspect ratio
        const imgRatio = sourceImg.naturalWidth / sourceImg.naturalHeight;
        const canvasRatio = width / height;
        let drawW = width;
        let drawH = height;

        if (imgRatio > canvasRatio) {
          drawH = height;
          drawW = height * imgRatio;
        } else {
          drawW = width;
          drawH = width / imgRatio;
        }

        ctx.drawImage(sourceImg, -drawW / 2, -drawH / 2, drawW, drawH);

        // Cinematic Color & Lighting Grading Overlay
        switch (settings.style) {
          case "cinematic_realistic": {
            const grad = ctx.createRadialGradient(0, 0, width * 0.2, 0, 0, width * 0.75);
            grad.addColorStop(0, "rgba(255, 230, 180, 0.04)");
            grad.addColorStop(1, "rgba(5, 10, 25, 0.45)");
            ctx.fillStyle = grad;
            ctx.fillRect(-drawW / 2, -drawH / 2, drawW, drawH);
            break;
          }
          case "dramatic": {
            const grad = ctx.createRadialGradient(0, 0, width * 0.15, 0, 0, width * 0.7);
            grad.addColorStop(0, "rgba(0, 0, 0, 0)");
            grad.addColorStop(1, "rgba(0, 0, 0, 0.65)");
            ctx.fillStyle = grad;
            ctx.fillRect(-drawW / 2, -drawH / 2, drawW, drawH);
            break;
          }
          case "romantic": {
            ctx.fillStyle = "rgba(255, 190, 150, 0.08)";
            ctx.fillRect(-drawW / 2, -drawH / 2, drawW, drawH);
            break;
          }
          case "epic": {
            const grad = ctx.createLinearGradient(0, -drawH / 2, 0, drawH / 2);
            grad.addColorStop(0, "rgba(20, 40, 80, 0.25)");
            grad.addColorStop(0.5, "rgba(0, 0, 0, 0)");
            grad.addColorStop(1, "rgba(10, 20, 40, 0.35)");
            ctx.fillStyle = grad;
            ctx.fillRect(-drawW / 2, -drawH / 2, drawW, drawH);
            break;
          }
          case "scifi": {
            ctx.fillStyle = "rgba(30, 144, 255, 0.06)";
            ctx.fillRect(-drawW / 2, -drawH / 2, drawW, drawH);
            break;
          }
          case "horror": {
            ctx.fillStyle = "rgba(15, 5, 20, 0.35)";
            ctx.fillRect(-drawW / 2, -drawH / 2, drawW, drawH);
            break;
          }
        }

        ctx.restore();

        // Update progress callback
        const pct = Math.floor((currentFrame / totalFrames) * 100);
        onProgressUpdate(pct, `جاري إنتاج الإطار السينمائي ${currentFrame} من ${totalFrames}...`);

        requestAnimationFrame(renderFrame);
      };

      renderFrame();
    });
  };

  // Main Generation Handler
  const handleGenerateVideo = async () => {
    if (!selectedFile || !imageSrc) {
      setErrorMessage("يرجى اختيار صورة أولاً للبدء");
      return;
    }

    setIsGenerating(true);
    setProgress(5);
    setErrorMessage(null);
    setCurrentStepText("جاري تهيئة الإعدادات وتحليل حركة الشخصية والمشهد...");

    const settings: VideoSettings = {
      duration,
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

      // 1. Image-to-Video Generation API (Wan 2.2 Engine)
      let videoSuccess = false;
      let finalVideoUrl: string | null = null;
      let videoBlobResult: Blob | null = null;

      setCurrentStepText(
        "جاري إرسال الصورة لنموذج Wan 2.2 Image-to-Video بحركة الشخصية الحركية...",
      );
      setProgress(15);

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
          durationSeconds: parseInt(duration, 10),
          aspectRatio,
          analysis: activeAnalysis,
        }),
      });

      const startData = await startRes.json();

      if (!startRes.ok || !startData.ok || !startData.operationName) {
        const errMsg = startData?.message || startData?.error || "AI Video API request failed";
        console.warn("[ImageToVideo] Video API response error:", errMsg);
        setErrorMessage(
          errMsg.includes("429") ||
            errMsg.includes("RESOURCE_EXHAUSTED") ||
            errMsg.includes("quota")
            ? "خوادم توليد الفيديو مشغولة حالياً بنسب إشغال عالية. يرجى المحاولة بعد قليل."
            : `تعذر بدء توليد الفيديو: ${errMsg}`,
        );
        setCurrentStepText("فشل بدء توليد الفيديو");
        return;
      }

      const operationName = startData.operationName;
      setCurrentStepText("جاري معالجة الإطارات السينمائية بواسطة Wan 2.2 AI...");

      // Poll operation for up to 150 seconds (ZeroGPU typical run: 25-45s)
      let attempts = 0;
      const maxAttempts = 50;

      while (attempts < maxAttempts) {
        await new Promise((r) => setTimeout(r, 3000));
        attempts++;
        setProgress(Math.min(20 + attempts * 1.6, 92));

        const statusRes = await fetch("/api/video/status", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ operationName }),
        });

        const statusData = await statusRes.json();

        if (statusData.error) {
          const errMsg = statusData.error;
          console.warn("[ImageToVideo] Video operation note:", errMsg);
          setErrorMessage(
            errMsg.includes("429") ||
              errMsg.includes("RESOURCE_EXHAUSTED") ||
              errMsg.includes("quota")
              ? "خوادم توليد الفيديو مشغولة حالياً بنسب إشغال عالية. يرجى المحاولة بعد قليل."
              : `تعذر إكمال توليد الفيديو: ${errMsg}`,
          );
          setCurrentStepText("فشل توليد الفيديو");
          return;
        }

        if (statusData.done) {
          if (statusData.videoUri) {
            setCurrentStepText(
              "اكتمل التوليد! جاري تحميل المشهد النهائي المولد بالذكاء الاصطناعي...",
            );
            setProgress(96);

            const dlRes = await fetch(
              `/api/video/stream?uri=${encodeURIComponent(statusData.videoUri)}`,
            );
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
        setErrorMessage(
          "انتهت مهلة انتظار المعالجة من خادم Wan 2.2 دون اكتمال. يرجى المحاولة مرة أخرى.",
        );
        setCurrentStepText("فشل توليد الفيديو بواسطة Wan 2.2");
        return;
      }

      setProgress(100);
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
      console.warn("[ImageToVideo] Video generation note:", err);
      const errMsg = (err as Error)?.message || String(err);
      setErrorMessage(
        errMsg.includes("429") || errMsg.includes("RESOURCE_EXHAUSTED") || errMsg.includes("quota")
          ? "خوادم توليد الفيديو مشغولة حالياً بنسب إشغال عالية. يرجى المحاولة بعد قليل."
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
                Cinematic Engine
              </span>
            </h2>
          </div>
          <p className="text-xs md:text-sm text-slate-400">
            حوّل أي صورة ثابتة إلى مشهد سينمائي متحرك مع تحكم كامل في الكاميرا، الحركة، الأسلوب،
            والنسبة.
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
                <img
                  src={imageSrc}
                  alt="Selected"
                  className="w-20 h-20 object-cover rounded-xl border border-slate-800 shrink-0"
                />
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
                    نسبة العرض (Aspect Ratio)
                  </label>
                  <div className="grid grid-cols-3 gap-2.5">
                    <button
                      type="button"
                      onClick={() => setAspectRatio("16:9")}
                      className={`py-2 px-3 rounded-xl border text-xs font-bold transition text-center ${
                        aspectRatio === "16:9"
                          ? "bg-indigo-600 border-indigo-500 text-white"
                          : "bg-slate-900 border-slate-800 text-slate-400 hover:border-slate-700"
                      }`}
                    >
                      16:9 (أفقي - يوتيوب)
                    </button>
                    <button
                      type="button"
                      onClick={() => setAspectRatio("9:16")}
                      className={`py-2 px-3 rounded-xl border text-xs font-bold transition text-center ${
                        aspectRatio === "9:16"
                          ? "bg-indigo-600 border-indigo-500 text-white"
                          : "bg-slate-900 border-slate-800 text-slate-400 hover:border-slate-700"
                      }`}
                    >
                      9:16 (رأسي - ريلز)
                    </button>
                    <button
                      type="button"
                      onClick={() => setAspectRatio("1:1")}
                      className={`py-2 px-3 rounded-xl border text-xs font-bold transition text-center ${
                        aspectRatio === "1:1"
                          ? "bg-indigo-600 border-indigo-500 text-white"
                          : "bg-slate-900 border-slate-800 text-slate-400 hover:border-slate-700"
                      }`}
                    >
                      1:1 (مربع)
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

            {/* Error Display */}
            {errorMessage && (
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
              onClick={handleGenerateVideo}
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
                    <video
                      ref={videoPlayerRef}
                      src={generatedVideoUrl}
                      autoPlay
                      loop
                      playsInline
                      className="w-full h-auto max-h-[380px] object-contain mx-auto"
                      onPlay={() => setIsPlaying(true)}
                      onPause={() => setIsPlaying(false)}
                    />
                    <button
                      type="button"
                      onClick={togglePlayPause}
                      className="absolute bottom-3 right-3 p-2 rounded-xl bg-slate-900/80 backdrop-blur border border-slate-700/80 text-white hover:bg-slate-800 transition"
                    >
                      {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                    </button>
                  </div>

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
                      onClick={handleGenerateVideo}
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
