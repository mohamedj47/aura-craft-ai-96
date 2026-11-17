import { useCallback, useEffect, useRef, useState, type ChangeEvent } from "react";
import { motion } from "motion/react";
import {
  Upload,
  Video,
  Download,
  Loader2,
  AlertCircle,
  Sparkles,
  CheckCircle2,
  Volume2,
  Camera,
  RotateCcw,
  Film,
} from "lucide-react";
import type { CameraMotion, MotionLevel } from "@/lib/video-prompt";
import { saveGeneratedVideo } from "@/lib/gallery-store";
import { extractLastFrameFromVideo } from "@/lib/episode-helpers";

type VideoStyle = "cinematic" | "realistic" | "anime" | "3d" | "vibrant" | "none";

type VoiceChoice =
  | "auto"
  | "warrior_man"
  | "warrior_woman"
  | "mature_man"
  | "young_man"
  | "mature_woman"
  | "young_girl"
  | "child"
  | "Kore"
  | "Zephyr"
  | "Charon"
  | "Puck"
  | "Fenrir";

type DialectChoice = "auto" | "fusha" | "egyptian" | "gulf" | "levantine" | "original";

interface VoiceDirectionInfo {
  archetype: string;
  characterLabelAr: string;
  recommendedVoice: string;
  resolvedVoice: string;
  recommendedDialect: string;
  resolvedDialect: string;
  dialectLabelAr: string;
  reasonAr: string;
  voiceStylePrompt: string;
  finalSpeechText: string;
  wasTextAdapted: boolean;
  suggestedSpeechText: string;
  analysisSource?: string;
}

const GRID = 20;

export default function LivingPortrait() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const imageRef = useRef<HTMLImageElement | null>(null);
  const offscreenRef = useRef<OffscreenCanvas | null>(null);
  const animRef = useRef<number>(0);
  const mouseRef = useRef({ x: 0.5, y: 0.5 });

  const [imageSrc, setImageSrc] = useState<string | null>(null);
  const [imageBase64, setImageBase64] = useState<string | null>(null);
  const [userPrompt, setUserPrompt] = useState("");
  const [speechText, setSpeechText] = useState("");
  const [voice, setVoice] = useState<VoiceChoice>("auto");
  const [dialectMode, setDialectMode] = useState<DialectChoice>("auto");
  const [analyzingVoice, setAnalyzingVoice] = useState(false);
  const [voiceDirection, setVoiceDirection] = useState<VoiceDirectionInfo | null>(null);
  const [previewingAudio, setPreviewingAudio] = useState(false);
  const previewAudioRef = useRef<HTMLAudioElement | null>(null);
  const [duration, setDuration] = useState<number>(5);
  const [cameraMotion, setCameraMotion] = useState<CameraMotion>("none");
  const [motionLevel, setMotionLevel] = useState<MotionLevel>("medium");
  const [style, setStyle] = useState<VideoStyle>("cinematic");
  const [aspectRatio, setAspectRatio] = useState<"1:1" | "16:9" | "9:16">("1:1");

  const [generating, setGenerating] = useState(false);
  const [generatedVideoUrl, setGeneratedVideoUrl] = useState<string | null>(null);
  const [generatedHasAudio, setGeneratedHasAudio] = useState(false);
  const [generatedVideoBlob, setGeneratedVideoBlob] = useState<Blob | null>(null);
  const [savingToGallery, setSavingToGallery] = useState(false);
  const [isSavedToGallery, setIsSavedToGallery] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [isQuotaExhausted, setIsQuotaExhausted] = useState(false);
  const [fallbackOffer, setFallbackOffer] = useState<{
    requestedDuration: number;
    requestedGpuSeconds: number;
    availableGpuSeconds: number;
    fallbackDuration: number;
    fallbackGpuSeconds: number;
  } | null>(null);
  const originalPortraitRef = useRef<string | null>(null);
  const [isContinuingFromFrame, setIsContinuingFromFrame] = useState(false);
  const [extractingLastFrame, setExtractingLastFrame] = useState(false);

  // --- File loading ---
  const isStandardImageBytes = async (file: File): Promise<boolean> => {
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
      return isPng || isJpeg || isWebp;
    } catch {
      return false;
    }
  };

  const loadFile = async (file?: File) => {
    if (!file) return;
    if (file.type && !file.type.startsWith("image/")) {
      setStatusMessage("الصيغ المدعومة هي الصور فقط (PNG أو JPG أو WebP).");
      return;
    }
    setStatusMessage(null);
    setIsQuotaExhausted(false);
    setFallbackOffer(null);
    setGeneratedVideoUrl(null);
    setGeneratedVideoBlob(null);
    setIsSavedToGallery(false);
    setSavingToGallery(false);
    originalPortraitRef.current = null;
    setIsContinuingFromFrame(false);

    const standardBytes = await isStandardImageBytes(file);
    if (standardBytes) {
      const reader = new FileReader();
      reader.onload = () => {
        setImageBase64(reader.result as string);
      };
      reader.readAsDataURL(file);
    }

    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      imageRef.current = img;
      if (typeof OffscreenCanvas !== "undefined") {
        const offscreen = new OffscreenCanvas(img.naturalWidth, img.naturalHeight);
        const offscreenContext = offscreen.getContext("2d");
        offscreenContext?.drawImage(img, 0, 0);
        offscreenRef.current = offscreen;
      }
      if (!standardBytes) {
        try {
          const tempCanvas = document.createElement("canvas");
          tempCanvas.width = img.naturalWidth || 1024;
          tempCanvas.height = img.naturalHeight || 1024;
          const ctx2d = tempCanvas.getContext("2d");
          if (ctx2d) {
            ctx2d.fillStyle = "#ffffff";
            ctx2d.fillRect(0, 0, tempCanvas.width, tempCanvas.height);
            ctx2d.drawImage(img, 0, 0);
            setImageBase64(tempCanvas.toDataURL("image/png"));
          }
        } catch {
          const reader = new FileReader();
          reader.onload = () => setImageBase64(reader.result as string);
          reader.readAsDataURL(file);
        }
      }
      setImageSrc(url);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      setImageSrc(null);
      setImageBase64(null);
      setStatusMessage(
        "تعذر قراءة ملف الصورة المحدد. يرجى التأكد من رفع صورة صالحة (PNG أو JPG أو WebP).",
      );
    };
    img.src = url;
  };

  const onFileChange = (e: ChangeEvent<HTMLInputElement>) => loadFile(e.target.files?.[0]);

  // --- Canvas interactive preview loop ---
  const draw = useCallback((time: number) => {
    const canvas = canvasRef.current;
    const img = imageRef.current;
    if (!canvas || !img) {
      animRef.current = requestAnimationFrame(draw);
      return;
    }
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const source: CanvasImageSource = offscreenRef.current ?? img;
    const sourceWidth = offscreenRef.current?.width ?? img.naturalWidth;
    const sourceHeight = offscreenRef.current?.height ?? img.naturalHeight;

    const W = canvas.width;
    const H = canvas.height;
    ctx.clearRect(0, 0, W, H);

    const t = time * 0.001;
    const mx = mouseRef.current.x;
    const my = mouseRef.current.y;

    const parallaxX = (mx - 0.5) * 12;
    const parallaxY = (my - 0.5) * 8;

    const cellW = W / GRID;
    const cellH = H / GRID;

    for (let row = 0; row < GRID; row++) {
      for (let col = 0; col < GRID; col++) {
        const sx = (col / GRID) * sourceWidth;
        const sy = (row / GRID) * sourceHeight;
        const sw = sourceWidth / GRID;
        const sh = sourceHeight / GRID;

        const dx = col * cellW + parallaxX;
        let dy = row * cellH + parallaxY;

        const breathAmp = 0.9 * Math.sin((row / GRID) * Math.PI);
        dy += Math.sin(t * 1.4) * breathAmp;

        ctx.drawImage(source, sx, sy, sw, sh, dx, dy, cellW + 0.5, cellH + 0.5);
      }
    }

    const pulse = 0.04 + 0.025 * Math.sin(t * 2.4);
    const grad = ctx.createRadialGradient(W * 0.5, H * 0.42, W * 0.08, W * 0.5, H * 0.42, W * 0.55);
    grad.addColorStop(0, `rgba(255, 160, 80, ${pulse})`);
    grad.addColorStop(1, "rgba(255, 160, 80, 0)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    animRef.current = requestAnimationFrame(draw);
  }, []);

  useEffect(() => {
    animRef.current = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(animRef.current);
  }, [draw]);

  useEffect(() => {
    const resize = () => {
      const canvas = canvasRef.current;
      const container = containerRef.current;
      if (!canvas || !container) return;
      const rect = container.getBoundingClientRect();
      canvas.width = rect.width * window.devicePixelRatio;
      canvas.height = rect.height * window.devicePixelRatio;
      canvas.style.width = `${rect.width}px`;
      canvas.style.height = `${rect.height}px`;
    };
    resize();
    window.addEventListener("resize", resize);
    return () => window.removeEventListener("resize", resize);
  }, [imageSrc]);

  const onMouseMove = (e: React.MouseEvent) => {
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    mouseRef.current = {
      x: (e.clientX - rect.left) / rect.width,
      y: (e.clientY - rect.top) / rect.height,
    };
  };

  const handleCancelFallback = () => {
    setFallbackOffer(null);
    setGenerating(false);
    setIsQuotaExhausted(false);
    setStatusMessage(null);
  };

  const handleAcceptFallback = async (chosenDuration: number) => {
    setFallbackOffer(null);
    setDuration(chosenDuration);
    await handleGenerateVideo(chosenDuration);
  };

  const analyzeCharacterVoice = useCallback(
    async (opts?: {
      voiceOverride?: VoiceChoice;
      dialectOverride?: DialectChoice;
      applyAdaptedText?: boolean;
    }) => {
      const targetVoice = opts?.voiceOverride ?? voice;
      const targetDialect = opts?.dialectOverride ?? dialectMode;
      if (!imageBase64 && !speechText.trim() && !userPrompt.trim()) return;

      setAnalyzingVoice(true);
      try {
        const res = await fetch("/api/tts/analyze-character", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            imageBase64: imageBase64 || undefined,
            userPrompt: userPrompt.trim() || undefined,
            speechText: speechText.trim() || undefined,
            voice: targetVoice,
            dialectMode: targetDialect,
          }),
        });
        const data = (await res.json()) as {
          ok?: boolean;
          direction?: VoiceDirectionInfo;
        };
        if (res.ok && data.ok && data.direction) {
          setVoiceDirection(data.direction);
          if (opts?.applyAdaptedText && data.direction.finalSpeechText) {
            setSpeechText(data.direction.finalSpeechText.slice(0, 220));
          }
        }
      } catch {
        // Ignore transient analysis errors
      } finally {
        setAnalyzingVoice(false);
      }
    },
    [imageBase64, userPrompt, speechText, voice, dialectMode],
  );

  useEffect(() => {
    if (!imageBase64) {
      setVoiceDirection(null);
      return;
    }
    const timer = setTimeout(() => {
      void analyzeCharacterVoice();
    }, 150);
    return () => clearTimeout(timer);
    // Re-analyze automatically when a new portrait image is uploaded
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [imageBase64]);

  const handlePreviewSpeech = async () => {
    const text = speechText.trim();
    if (!text || previewingAudio) return;
    setPreviewingAudio(true);
    setStatusMessage(null);
    try {
      if (previewAudioRef.current) {
        previewAudioRef.current.pause();
        previewAudioRef.current = null;
      }
      const res = await fetch("/api/tts/preview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text,
          voice,
          dialectMode,
          style: voiceDirection?.voiceStylePrompt,
          imageBase64: imageBase64 || undefined,
          userPrompt: userPrompt.trim() || undefined,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        audioBase64?: string;
        mimeType?: string;
        spokenText?: string;
        voiceDirection?: VoiceDirectionInfo;
        error?: string;
      };
      if (!res.ok || !data.ok || !data.audioBase64) {
        setStatusMessage(data.error || "تعذر توليد معاينة الصوت");
        return;
      }
      if (data.voiceDirection) {
        setVoiceDirection(data.voiceDirection);
      }
      if (data.spokenText && dialectMode !== "original" && data.spokenText !== speechText.trim()) {
        setSpeechText(data.spokenText.slice(0, 220));
      }
      const audio = new Audio(`data:${data.mimeType || "audio/wav"};base64,${data.audioBase64}`);
      previewAudioRef.current = audio;
      await audio.play();
    } catch (err) {
      setStatusMessage((err as Error)?.message || "تعذر تشغيل معاينة الصوت");
    } finally {
      setPreviewingAudio(false);
    }
  };

  // --- Real Wan 2.2 Video Generation ---
  // Pure Wan 2.2 I2V: If quota is exhausted or service unavailable, show meaningful error. No fake or secondary fallbacks!
  const handleGenerateVideo = async (durationOverride?: number) => {
    if (!imageBase64 && !imageSrc) return;
    const activeDuration = durationOverride ?? duration;
    setGenerating(true);
    setStatusMessage(null);
    setIsQuotaExhausted(false);
    setFallbackOffer(null);
    setIsSavedToGallery(false);
    setSavingToGallery(false);
    setGeneratedVideoBlob(null);
    setGeneratedHasAudio(false);

    try {
      const targetImage = imageBase64 || imageSrc || "";
      let cleanBase64 = "";
      let mimeType = "image/jpeg";

      if (
        targetImage.startsWith("blob:") ||
        targetImage.startsWith("http://") ||
        targetImage.startsWith("https://") ||
        targetImage.startsWith("/")
      ) {
        const blobRes = await fetch(targetImage);
        if (!blobRes.ok) {
          throw new Error(`تعذر جلب ملف الصورة (${blobRes.status})`);
        }
        const blob = await blobRes.blob();
        mimeType = blob.type || "image/jpeg";
        cleanBase64 = await new Promise<string>((resolve, reject) => {
          const r = new FileReader();
          r.onload = () => {
            const res = (r.result as string) || "";
            const b64 = res.includes(",") ? (res.split(",")[1] ?? "") : res;
            resolve(b64);
          };
          r.onerror = reject;
          r.readAsDataURL(blob);
        });
      } else if (targetImage.startsWith("data:")) {
        const parts = targetImage.split(",");
        const header = parts[0];
        const m = header?.match(/data:(.*?);/);
        if (m && m[1]) mimeType = m[1];
        cleanBase64 = parts[1] || "";
      } else {
        cleanBase64 = targetImage;
      }

      const prompt =
        userPrompt?.trim() ||
        "Animate this portrait with subtle lifelike motion, natural blinking and gentle breathing.";

      const trimmedSpeech = speechText.trim();
      if (trimmedSpeech) {
        setStatusMessage(
          "جاري تحويل الصورة إلى فيديو حقيقي عبر Wan 2.2 وتجهيز الصوت ومزامنة الشفاه...",
        );
      }

      // 1. Start job asynchronously via /api/video/start (always runs Wan 2.2 I2V first)
      const startRes = await fetch("/api/video/start", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          imageBase64: cleanBase64 || undefined,
          imageUrl:
            !cleanBase64 && (targetImage.startsWith("/") || targetImage.startsWith("http"))
              ? targetImage
              : undefined,
          mimeType,
          prompt,
          userPrompt: userPrompt?.trim(),
          cameraMotion,
          motionLevel,
          durationSeconds: activeDuration,
          style,
          aspectRatio,
          ...(trimmedSpeech
            ? {
                speechText: trimmedSpeech,
                voice,
                voiceStyle: voiceDirection?.voiceStylePrompt,
                dialectMode,
              }
            : {}),
        }),
      });

      const startData = await startRes.json();
      if (!startRes.ok || !startData.ok || !startData.operationName) {
        if (startData?.fallbackAvailable) {
          setFallbackOffer({
            requestedDuration: startData.requestedDuration || activeDuration,
            requestedGpuSeconds: startData.requestedGpuSeconds || 150,
            availableGpuSeconds: startData.availableGpuSeconds || 0,
            fallbackDuration: startData.fallbackDuration || 3,
            fallbackGpuSeconds: startData.fallbackGpuSeconds || 85,
          });
          setGenerating(false);
          setIsQuotaExhausted(false);
          setStatusMessage(null);
          return;
        }

        if (startData?.isQuota || startData?.error === "QUOTA_EXHAUSTED") {
          setIsQuotaExhausted(true);
          setStatusMessage(
            "حصة مولد الفيديو المجاني Wan 2.2 مستنفدة حاليًا. حاول مرة أخرى لاحقًا.",
          );
        } else if (startData?.error === "ZEROGPU_UNAVAILABLE" || startData?.isZeroGpuUnavailable) {
          setStatusMessage("خدمة Wan 2.2 المجانية غير متاحة حاليًا. حاول مرة أخرى لاحقًا.");
        } else {
          setStatusMessage(startData?.message || startData?.error || "تعذر بدء توليد الفيديو");
        }
        return;
      }

      const operationName = startData.operationName;

      // 2. Poll /api/video/status up to 60 attempts * 3000ms = 180s
      let attempts = 0;
      const maxAttempts = 60;
      let videoSuccess = false;

      while (attempts < maxAttempts) {
        await new Promise((r) => setTimeout(r, 3000));
        attempts++;

        const statusRes = await fetch("/api/video/status", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ operationName }),
        });

        const statusData = await statusRes.json();

        if (statusData.error) {
          const isQuota = statusData.isQuota || statusData.errorCode === "QUOTA_EXHAUSTED";
          const isUnavailable =
            statusData.isZeroGpuUnavailable || statusData.errorCode === "ZEROGPU_UNAVAILABLE";
          if (isQuota) {
            setIsQuotaExhausted(true);
            setStatusMessage(
              "حصة مولد الفيديو المجاني Wan 2.2 مستنفدة حاليًا. حاول مرة أخرى لاحقًا.",
            );
          } else if (isUnavailable) {
            setStatusMessage("خدمة Wan 2.2 المجانية غير متاحة حاليًا. حاول مرة أخرى لاحقًا.");
          } else {
            setStatusMessage(statusData.error);
          }
          return;
        }

        if (statusData.done && statusData.videoUri) {
          const fetchUrl = statusData.videoUri.startsWith("/")
            ? statusData.videoUri
            : `/api/video/stream?uri=${encodeURIComponent(statusData.videoUri)}`;
          const dlRes = await fetch(fetchUrl);
          if (dlRes.ok) {
            const videoBlob = await dlRes.blob();
            const finalVideoUrl = URL.createObjectURL(videoBlob);
            const hasAudioTrack = Boolean(statusData.hasAudio);
            setGeneratedVideoBlob(videoBlob);
            setGeneratedHasAudio(hasAudioTrack);
            setGeneratedVideoUrl(finalVideoUrl);
            setStatusMessage(
              hasAudioTrack
                ? "تم توليد فيديو Wan 2.2 متكامل الحركة مع الصوت ومزامنة الشفاه! 🔊"
                : "تم توليد الفيديو بنجاح عبر Wan 2.2!",
            );
            videoSuccess = true;

            // Auto-save generated video to Gallery store so it is permanently preserved
            try {
              await saveGeneratedVideo({
                video_url: finalVideoUrl,
                source_image_url: imageSrc || imageBase64 || "",
                prompt: trimmedSpeech
                  ? `${trimmedSpeech} — ${userPrompt?.trim() || "Living Portrait"}`
                  : userPrompt?.trim() || "Living Portrait cinematic character animation",
                duration: `${activeDuration}s`,
                camera_motion: cameraMotion,
                motion_level: motionLevel,
                style,
                aspect_ratio: aspectRatio,
                video_blob: videoBlob,
              });
              setIsSavedToGallery(true);
            } catch (autoSaveErr) {
              console.warn("[LivingPortrait] Auto-save video to gallery note:", autoSaveErr);
            }
          } else {
            setStatusMessage("تعذر تحميل ملف الفيديو الناتج");
          }
          break;
        }
      }

      if (!videoSuccess) {
        setStatusMessage("انتهت مهلة انتظار المعالجة دون اكتمال. يرجى المحاولة مرة أخرى.");
      }
    } catch (err: unknown) {
      const errMsg = (err as Error)?.message || String(err);
      const isQuota = errMsg.toLowerCase().includes("quota") || errMsg.includes("ZeroGPU");
      const isUnavailable =
        errMsg.includes("503") ||
        errMsg.includes("502") ||
        errMsg.includes("504") ||
        errMsg.toLowerCase().includes("unavailable") ||
        errMsg.toLowerCase().includes("failed to fetch");

      if (isQuota) {
        setIsQuotaExhausted(true);
        setStatusMessage("حصة مولد الفيديو المجاني Wan 2.2 مستنفدة حاليًا. حاول مرة أخرى لاحقًا.");
      } else if (isUnavailable) {
        setStatusMessage("خدمة Wan 2.2 المجانية غير متاحة حاليًا. حاول مرة أخرى لاحقًا.");
      } else {
        setStatusMessage(`تعذر توليد الفيديو: ${errMsg}`);
      }
    } finally {
      setGenerating(false);
    }
  };

  const handleSaveToGallery = async () => {
    if (!generatedVideoUrl || savingToGallery) {
      return;
    }

    setSavingToGallery(true);
    try {
      await saveGeneratedVideo({
        video_url: generatedVideoUrl,
        source_image_url: imageSrc || imageBase64 || "",
        prompt: userPrompt?.trim() || "Living Portrait cinematic character animation",
        duration: `${duration}s`,
        camera_motion: cameraMotion,
        motion_level: motionLevel,
        style,
        aspect_ratio: aspectRatio,
        video_blob: generatedVideoBlob || undefined,
      });
      setIsSavedToGallery(true);
      setStatusMessage("تم حفظ الفيديو في المعرض بنجاح ✓");
    } catch (error) {
      console.error("[LivingPortrait] Failed to save video to Gallery:", error);
      setStatusMessage("تعذر حفظ الفيديو في المعرض. حاول مرة أخرى.");
    } finally {
      setSavingToGallery(false);
    }
  };

  return (
    <section className="border-t border-slate-800 pt-10">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="font-mono text-xs font-bold text-indigo-400">
            WAN 2.2 IMAGE-TO-VIDEO ENGINE
          </p>
          <h2 className="mt-1 text-2xl font-extrabold text-white">
            Living Portrait & Video Studio
          </h2>
        </div>
        <span className="font-mono text-[10px] text-slate-500">WAN 2.2 · REAL AI VIDEO</span>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        {/* Visual Preview / Video Player */}
        <div
          ref={containerRef}
          onMouseMove={onMouseMove}
          onMouseLeave={() => {
            mouseRef.current = { x: 0.5, y: 0.5 };
          }}
          className="relative aspect-[4/5] max-h-[680px] overflow-hidden rounded-2xl border border-slate-800 bg-slate-900 flex items-center justify-center"
        >
          {generatedVideoUrl ? (
            <div className="relative h-full w-full flex flex-col items-center justify-center bg-black">
              <video
                src={generatedVideoUrl || undefined}
                controls
                autoPlay
                loop
                playsInline
                className="h-full w-full object-contain"
              />
              <div className="absolute top-4 left-4 flex items-center gap-2 rounded-lg bg-emerald-950/80 px-3 py-1.5 font-mono text-xs text-emerald-400 border border-emerald-500/30">
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span>
                  {generatedHasAudio ? "Wan 2.2 AI Video + AI Voice 🔊" : "Wan 2.2 AI Video"}
                </span>
              </div>
            </div>
          ) : (
            <>
              <canvas ref={canvasRef} className="h-full w-full" />
              {!imageSrc && (
                <label className="absolute inset-0 flex cursor-pointer flex-col items-center justify-center gap-3 text-center">
                  <span className="flex h-14 w-14 items-center justify-center rounded-xl border border-indigo-500/30 bg-indigo-500/10 text-indigo-400">
                    <Upload className="h-6 w-6" />
                  </span>
                  <span className="text-sm font-bold text-slate-200">
                    Upload an image for Wan 2.2 Video
                  </span>
                  <span className="text-xs text-slate-500">PNG, JPG or WEBP</span>
                  <input type="file" accept="image/*" onChange={onFileChange} className="hidden" />
                </label>
              )}
            </>
          )}

          {generating && (
            <div className="absolute inset-0 bg-slate-950/85 backdrop-blur-sm flex flex-col items-center justify-center gap-3 z-20">
              <Loader2 className="h-8 w-8 animate-spin text-indigo-400" />
              <p className="text-xs font-mono font-bold text-slate-200">
                {speechText.trim()
                  ? "Generating Wan 2.2 Video + Voice Lip-Sync..."
                  : "Generating authentic video via Wan 2.2..."}
              </p>
              <p className="text-[11px] text-slate-400 text-center max-w-xs px-4">
                {speechText.trim()
                  ? "Animating full scene via Wan 2.2 and syncing character lips to the speech"
                  : "Executing diffusion pipeline on Hugging Face ZeroGPU"}
              </p>
            </div>
          )}
        </div>

        {/* Video & Motion Controls */}
        <aside className="h-fit space-y-4 rounded-2xl border border-slate-800 bg-slate-900 p-5">
          <div>
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-indigo-400" />
              <span>Image-to-Video Settings</span>
            </h3>
            <p className="mt-1 text-xs leading-5 text-slate-400">
              Provide motion directions for Wan 2.2. User prompt is the primary source of truth.
            </p>
          </div>

          {/* User Prompt Input */}
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">
              User Prompt (تعليمات الحركة)
            </label>
            <textarea
              rows={3}
              value={userPrompt}
              onChange={(e) => setUserPrompt(e.target.value)}
              placeholder="e.g. The woman raises her hand and waves at the camera while camera remains completely static..."
              className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none focus:border-indigo-500"
            />
          </div>

          {/* Speech Text (Optional) + Context-Aware Character Voice & Dialect Controls */}
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-1.5 text-xs font-medium text-slate-300">
              <span className="flex items-center gap-1.5">
                <span>نص الكلام (اختياري)</span>
                <span className="text-indigo-400">🔊</span>
              </span>
              <div className="flex items-center gap-1.5">
                {(imageBase64 || speechText.trim().length > 0) && (
                  <button
                    type="button"
                    onClick={() =>
                      void analyzeCharacterVoice({
                        applyAdaptedText: Boolean(speechText.trim()) && dialectMode !== "original",
                      })
                    }
                    disabled={analyzingVoice}
                    className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-slate-950 px-2 py-0.5 text-[11px] font-medium text-slate-300 hover:border-indigo-500/50 hover:text-white disabled:opacity-50 transition"
                  >
                    {analyzingVoice ? (
                      <Loader2 className="h-3 w-3 animate-spin" />
                    ) : (
                      <Sparkles className="h-3 w-3 text-indigo-400" />
                    )}
                    <span>
                      {analyzingVoice
                        ? "جاري التحليل..."
                        : speechText.trim()
                          ? "تكييف للهجة"
                          : "تحليل الشخصية"}
                    </span>
                  </button>
                )}
                {speechText.trim().length > 0 && (
                  <button
                    type="button"
                    onClick={handlePreviewSpeech}
                    disabled={previewingAudio}
                    className="inline-flex items-center gap-1 rounded-md border border-indigo-500/40 bg-indigo-500/10 px-2 py-0.5 text-[11px] font-semibold text-indigo-300 hover:bg-indigo-500/20 disabled:opacity-50 transition"
                  >
                    {previewingAudio ? (
                      <Loader2 className="h-3 w-3 animate-spin" />
                    ) : (
                      <Volume2 className="h-3 w-3" />
                    )}
                    <span>{previewingAudio ? "جاري التحضير..." : "استماع للصوت"}</span>
                  </button>
                )}
              </div>
            </div>

            <textarea
              rows={3}
              value={speechText}
              onChange={(e) => setSpeechText(e.target.value.slice(0, 220))}
              placeholder=".مثال: أهلاً بكم، أو اكتب جملة بالعامية أو الفصحى ليتم تكييفها حسب الشخصية والموقف"
              className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none focus:border-indigo-500"
              dir="rtl"
            />

            <div className="flex items-center justify-between text-[10px] text-slate-500">
              <span>يميز نبرة الشخصية من الصورة ويكيف الفصحى والعامية تلقائياً</span>
              <span className="font-mono">{speechText.length}/220</span>
            </div>

            {/* Smart Detected Persona + Dialect Card */}
            {(analyzingVoice || voiceDirection) && (
              <div
                className="rounded-xl border border-indigo-500/30 bg-slate-950/80 p-2.5 text-[11px] space-y-1.5"
                dir="rtl"
              >
                {analyzingVoice ? (
                  <div className="flex items-center gap-2 text-indigo-300">
                    <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" />
                    <span>جاري تحليل الصورة والموقف لاختيار الصوت واللهجة الأنسب...</span>
                  </div>
                ) : (
                  voiceDirection && (
                    <>
                      <div className="flex flex-wrap items-center justify-between gap-1">
                        <span className="font-bold text-indigo-300">
                          الشخصية: {voiceDirection.characterLabelAr}
                        </span>
                        <span className="text-[10px] text-emerald-300 font-semibold">
                          {voiceDirection.dialectLabelAr} · {voiceDirection.resolvedVoice}
                        </span>
                      </div>
                      <p className="text-[10px] leading-relaxed text-slate-400">
                        {voiceDirection.reasonAr}
                      </p>
                      {!speechText.trim() && voiceDirection.suggestedSpeechText && (
                        <button
                          type="button"
                          onClick={() =>
                            setSpeechText(voiceDirection.suggestedSpeechText.slice(0, 220))
                          }
                          className="w-full text-right rounded-lg border border-indigo-500/30 bg-indigo-500/10 px-2.5 py-1.5 text-[10px] text-indigo-200 hover:bg-indigo-500/20 transition"
                        >
                          اقتراح نص مناسب ({voiceDirection.dialectLabelAr}): «
                          {voiceDirection.suggestedSpeechText}»
                        </button>
                      )}
                      {speechText.trim() &&
                        dialectMode !== "original" &&
                        voiceDirection.finalSpeechText &&
                        voiceDirection.finalSpeechText !== speechText.trim() && (
                          <button
                            type="button"
                            onClick={() =>
                              setSpeechText(voiceDirection.finalSpeechText.slice(0, 220))
                            }
                            className="w-full text-right rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1.5 text-[10px] text-emerald-200 hover:bg-emerald-500/20 transition"
                          >
                            تطبيق الصياغة المقترحة ({voiceDirection.dialectLabelAr}): «
                            {voiceDirection.finalSpeechText}»
                          </button>
                        )}
                    </>
                  )
                )}
              </div>
            )}

            {/* Character Voice & Arabic Dialect Selectors */}
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <div>
                <label className="block text-[11px] font-medium text-slate-400 mb-1">
                  نبرة الشخصية (Voice)
                </label>
                <select
                  value={voice}
                  onChange={(e) => {
                    const nextVoice = e.target.value as VoiceChoice;
                    setVoice(nextVoice);
                    void analyzeCharacterVoice({ voiceOverride: nextVoice });
                  }}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-[11px] text-white focus:outline-none focus:border-indigo-500"
                >
                  <option value="auto">تلقائي من الصورة والموقف</option>
                  <option value="warrior_man">رجل حرب / محارب جهوري (Fenrir)</option>
                  <option value="mature_man">رجل ناضج / حكيم عميق (Charon)</option>
                  <option value="young_man">شاب حيوي ومعبر (Puck)</option>
                  <option value="mature_woman">امرأة دافئة وواضحة (Kore)</option>
                  <option value="warrior_woman">امرأة محاربة قوية (Kore)</option>
                  <option value="young_girl">فتاة شابة وناعمة (Zephyr)</option>
                  <option value="child">طفل / طفلة (Zephyr)</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-400 mb-1">
                  اللغة واللهجة (حسب الموقف)
                </label>
                <select
                  value={dialectMode}
                  onChange={(e) => {
                    const nextDialect = e.target.value as DialectChoice;
                    setDialectMode(nextDialect);
                    void analyzeCharacterVoice({
                      dialectOverride: nextDialect,
                      applyAdaptedText: Boolean(speechText.trim()) && nextDialect !== "original",
                    });
                  }}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-[11px] text-white focus:outline-none focus:border-indigo-500"
                >
                  <option value="auto">تلقائي حسب الصورة والموقف</option>
                  <option value="fusha">عربية فصحى (كلاسيكية / رسمية)</option>
                  <option value="egyptian">عامية مصرية</option>
                  <option value="gulf">عامية خليجية</option>
                  <option value="levantine">عامية شامية</option>
                  <option value="original">النص كما كُتب تماماً</option>
                </select>
              </div>
            </div>
          </div>

          {/* Duration */}
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">
              Duration (المدة)
            </label>
            <div className="grid grid-cols-2 gap-2">
              {[5, 10].map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => {
                    setDuration(d);
                    setFallbackOffer(null);
                  }}
                  className={`py-1.5 rounded-lg text-xs font-medium transition ${
                    duration === d
                      ? "bg-indigo-600 text-white"
                      : "bg-slate-950 border border-slate-800 text-slate-400 hover:text-white"
                  }`}
                >
                  {d} seconds
                </button>
              ))}
            </div>
            {duration !== 5 && duration !== 10 && (
              <div className="mt-1.5 flex items-center justify-between px-2.5 py-1 rounded-lg bg-indigo-950/40 border border-indigo-500/30 text-[11px] text-indigo-300">
                <span>المدة المحددة حاليًا حسب الرصيد:</span>
                <span className="font-bold">{duration} ثوانٍ</span>
              </div>
            )}
          </div>

          {/* Camera Motion */}
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">
              Camera Motion (حركة الكاميرا)
            </label>
            <select
              value={cameraMotion}
              onChange={(e) => setCameraMotion(e.target.value as CameraMotion)}
              className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none focus:border-indigo-500"
            >
              <option value="none">Static (ثابتة - موصى بها)</option>
              <option value="zoom_in">Zoom In (تكبير تدريجي)</option>
              <option value="zoom_out">Zoom Out (تصغير تدريجي)</option>
              <option value="pan_left">Pan Left (تحريك يساراً)</option>
              <option value="pan_right">Pan Right (تحريك يميناً)</option>
              <option value="tilt_up">Tilt Up (إمالة لأعلى)</option>
              <option value="tilt_down">Tilt Down (إمالة لأسفل)</option>
              <option value="orbit">Orbit (دوران حول الهدف)</option>
            </select>
            <p className="mt-1 text-[10px] text-slate-500">
              * ملحوظة: إذا حددت حركة كاميرا صريحة في نص الـPrompt، ستكون لها الأولوية.
            </p>
          </div>

          {/* Motion Level */}
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">
              Motion Level (مستوى الحركة)
            </label>
            <div className="grid grid-cols-3 gap-2">
              {(["low", "medium", "high"] as MotionLevel[]).map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => setMotionLevel(lvl)}
                  className={`py-1.5 rounded-lg text-xs font-medium capitalize transition ${
                    motionLevel === lvl
                      ? "bg-indigo-600 text-white"
                      : "bg-slate-950 border border-slate-800 text-slate-400 hover:text-white"
                  }`}
                >
                  {lvl}
                </button>
              ))}
            </div>
          </div>

          {/* Style */}
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">Style (النمط)</label>
            <select
              value={style}
              onChange={(e) => setStyle(e.target.value as VideoStyle)}
              className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none focus:border-indigo-500"
            >
              <option value="cinematic">Cinematic (سينمائي)</option>
              <option value="realistic">Realistic (واقعي)</option>
              <option value="anime">Anime (أنمي)</option>
              <option value="3d">3D Render (ثلاثي الأبعاد)</option>
              <option value="vibrant">Vibrant (ألوان مشبعة)</option>
              <option value="none">None (بدون تعديل)</option>
            </select>
          </div>

          {/* Aspect Ratio */}
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">
              Aspect Ratio (الأبعاد)
            </label>
            <div className="grid grid-cols-3 gap-2">
              {(["1:1", "16:9", "9:16"] as const).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setAspectRatio(r)}
                  className={`py-1.5 rounded-lg text-xs font-medium transition ${
                    aspectRatio === r
                      ? "bg-indigo-600 text-white"
                      : "bg-slate-950 border border-slate-800 text-slate-400 hover:text-white"
                  }`}
                >
                  {r}
                </button>
              ))}
            </div>
          </div>

          {/* Smart Duration Fallback Confirmation Dialog */}
          {fallbackOffer && (
            <div className="p-4 rounded-xl bg-amber-950/40 border border-amber-500/50 text-right space-y-3 animate-in fade-in zoom-in-95 duration-200">
              <div className="flex items-center gap-2 text-amber-300 font-bold text-xs">
                <AlertCircle className="w-4 h-4 text-amber-400 shrink-0" />
                <span>
                  حصة ZeroGPU الحالية غير كافية لـ {fallbackOffer.requestedDuration} ثوانٍ
                </span>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">
                لا توجد حصة كافية لتوليد فيديو مدته{" "}
                <strong className="text-amber-300 font-bold">
                  {fallbackOffer.requestedDuration} ثوانٍ
                </strong>{" "}
                (يتطلب {fallbackOffer.requestedGpuSeconds} ثانية GPU). الرصيد المتاح حاليًا (
                <strong className="text-amber-300 font-bold">
                  {fallbackOffer.availableGpuSeconds} ثانية
                </strong>
                ) يسمح بتوليد فيديو مدته{" "}
                <strong className="text-emerald-300 font-bold">
                  {fallbackOffer.fallbackDuration} ثوانٍ
                </strong>{" "}
                (يتطلب {fallbackOffer.fallbackGpuSeconds} ثانية).
              </p>
              <div className="flex items-center gap-2 justify-end pt-1">
                <button
                  type="button"
                  onClick={handleCancelFallback}
                  className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-slate-900 border border-slate-700 text-slate-300 hover:bg-slate-800 transition"
                >
                  إلغاء
                </button>
                <button
                  type="button"
                  onClick={() => handleAcceptFallback(fallbackOffer.fallbackDuration)}
                  className="px-4 py-1.5 rounded-lg text-xs font-bold bg-gradient-to-r from-amber-500 to-emerald-500 text-slate-950 hover:brightness-110 transition shadow-md flex items-center gap-1.5"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>توليد {fallbackOffer.fallbackDuration} ثوانٍ الآن</span>
                </button>
              </div>
            </div>
          )}

          {/* Status / Error Message Display (hidden when fallbackOffer is shown) */}
          {statusMessage && !fallbackOffer && (
            <div
              className={`rounded-xl border p-3 text-xs flex items-start gap-2 ${
                isQuotaExhausted
                  ? "border-amber-500/40 bg-amber-500/10 text-amber-300"
                  : generatedVideoUrl
                    ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300"
                    : "border-rose-500/40 bg-rose-500/10 text-rose-300"
              }`}
            >
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{statusMessage}</span>
            </div>
          )}

          {/* Image Upload Button */}
          <label className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-slate-700 px-4 py-2 text-xs font-bold text-slate-200 transition hover:border-indigo-500">
            <Upload className="h-4 w-4" /> Replace portrait
            <input type="file" accept="image/*" onChange={onFileChange} className="hidden" />
          </label>

          {/* Generate Button */}
          <motion.button
            type="button"
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            onClick={() => handleGenerateVideo()}
            disabled={(!imageSrc && !imageBase64) || generating}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-3 text-xs font-bold text-white disabled:opacity-40 shadow-lg shadow-indigo-600/30"
          >
            {generating ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Generating with Wan 2.2...</span>
              </>
            ) : (
              <>
                <Video className="h-4 w-4" />
                <span>Generate Video with Wan 2.2</span>
              </>
            )}
          </motion.button>

          {/* Action buttons if video is ready */}
          {generatedVideoUrl && (
            <div className="space-y-2">
              <a
                href={generatedVideoUrl}
                download={`auracraft-wan2.2-${Date.now()}.mp4`}
                target="_blank"
                rel="noreferrer"
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-emerald-500 transition shadow-sm"
              >
                <Download className="h-4 w-4" />
                <span>Download MP4</span>
              </a>

              <button
                type="button"
                onClick={handleSaveToGallery}
                disabled={savingToGallery || isSavedToGallery}
                className={`flex w-full items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-xs font-bold transition shadow-sm ${
                  isSavedToGallery
                    ? "bg-slate-800 text-emerald-400 border border-emerald-500/30 cursor-default"
                    : savingToGallery
                      ? "bg-slate-800 text-slate-400 border border-slate-700 cursor-wait"
                      : "bg-indigo-600 hover:bg-indigo-500 text-white cursor-pointer"
                }`}
              >
                {savingToGallery ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Saving...</span>
                  </>
                ) : isSavedToGallery ? (
                  <>
                    <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                    <span>Saved to Gallery ✓</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4" />
                    <span>Save to Gallery</span>
                  </>
                )}
              </button>

              <button
                type="button"
                disabled={extractingLastFrame || generating}
                onClick={async () => {
                  const source = generatedVideoBlob || generatedVideoUrl;
                  if (!source) return;
                  setExtractingLastFrame(true);
                  setStatusMessage(null);
                  try {
                    if (!originalPortraitRef.current && (imageBase64 || imageSrc)) {
                      originalPortraitRef.current = imageBase64 || imageSrc;
                    }
                    const frame = await extractLastFrameFromVideo(source);
                    const img = new Image();
                    img.onload = () => {
                      imageRef.current = img;
                      if (typeof OffscreenCanvas !== "undefined") {
                        const offscreen = new OffscreenCanvas(img.naturalWidth, img.naturalHeight);
                        offscreen.getContext("2d")?.drawImage(img, 0, 0);
                        offscreenRef.current = offscreen;
                      }
                      setImageBase64(frame.dataUrl);
                      setImageSrc(frame.dataUrl);
                      setGeneratedVideoUrl(null);
                      setGeneratedVideoBlob(null);
                      setIsSavedToGallery(false);
                      setIsContinuingFromFrame(true);
                      setStatusMessage(
                        "تم سحب آخر فريم بنجاح! اكتب حركة المشهد التالي واضغط توليد مع بقاء نفس الصوت والأسلوب.",
                      );
                    };
                    img.src = frame.dataUrl;
                  } catch (err) {
                    setStatusMessage((err as Error)?.message || "تعذر سحب آخر فريم من الفيديو.");
                  } finally {
                    setExtractingLastFrame(false);
                  }
                }}
                className="flex w-full items-center justify-center gap-2 rounded-lg border border-indigo-500/40 bg-indigo-950/50 hover:bg-indigo-900/50 px-4 py-2.5 text-xs font-bold text-indigo-200 transition disabled:opacity-40 whitespace-nowrap"
              >
                {extractingLastFrame ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>جاري سحب آخر فريم...</span>
                  </>
                ) : (
                  <>
                    <Camera className="h-4 w-4" />
                    <span>استكمال من آخر فريم (المشهد التالي)</span>
                  </>
                )}
              </button>

              {isContinuingFromFrame && originalPortraitRef.current && (
                <button
                  type="button"
                  onClick={() => {
                    const orig = originalPortraitRef.current;
                    if (!orig) return;
                    const img = new Image();
                    img.onload = () => {
                      imageRef.current = img;
                      if (typeof OffscreenCanvas !== "undefined") {
                        const offscreen = new OffscreenCanvas(img.naturalWidth, img.naturalHeight);
                        offscreen.getContext("2d")?.drawImage(img, 0, 0);
                        offscreenRef.current = offscreen;
                      }
                      setImageBase64(orig.startsWith("data:") ? orig : imageBase64);
                      setImageSrc(orig);
                      setIsContinuingFromFrame(false);
                      setStatusMessage(
                        "تمت استعادة صورة الشخصية الأصلية مع الاحتفاظ بإعدادات السلسلة.",
                      );
                    };
                    img.src = orig;
                  }}
                  className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-700 bg-slate-800/80 hover:bg-slate-700 px-4 py-2 text-xs font-medium text-slate-300 transition whitespace-nowrap"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>العودة للصورة الأصلية (منع تغير الملامح)</span>
                </button>
              )}

              <a
                href="/gallery?tab=episodes"
                className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 px-4 py-2 text-xs font-medium text-slate-300 transition whitespace-nowrap"
              >
                <Film className="h-3.5 w-3.5 text-indigo-400" />
                <span>فتح مجمّع الحلقات (دمج المشاهد)</span>
              </a>
            </div>
          )}
        </aside>
      </div>
    </section>
  );
}
