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
  Wand2,
  X,
} from "lucide-react";
import type { CameraMotion, MotionLevel } from "@/lib/video-prompt";
import { saveGeneratedVideo } from "@/lib/gallery-store";
import { startBackupVideo, checkBackupVideo } from "@/lib/backup-video.functions";
import { isSupportedImageFile, normalizeImageFileToDataUrl } from "@/lib/image-normalize";
import { consumePendingStudioScene } from "@/lib/character-bible";

type VideoStyle = "cinematic" | "realistic" | "anime" | "3d" | "vibrant" | "none";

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
  const [duration, setDuration] = useState<number>(5);
  const [cameraMotion, setCameraMotion] = useState<CameraMotion>("none");
  const [motionLevel, setMotionLevel] = useState<MotionLevel>("medium");
  const [style, setStyle] = useState<VideoStyle>("cinematic");
  const [aspectRatio, setAspectRatio] = useState<"1:1" | "16:9" | "9:16">("1:1");
  const [qualityMode, setQualityMode] = useState<"standard" | "hq" | "max">("hq");

  const [stagedVoice, setStagedVoice] = useState<string>("auto");
  const [stagedDialectMode, setStagedDialectMode] = useState<string>("original");
  const [previewingAudio, setPreviewingAudio] = useState(false);
  const [analyzingVoice, setAnalyzingVoice] = useState(false);
  const [previewAudioUrl, setPreviewAudioUrl] = useState<string | null>(null);
  const [previewAudioMime, setPreviewAudioMime] = useState<string>("audio/wav");
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [voiceDirectionInfo, setVoiceDirectionInfo] = useState<{
    characterLabelAr: string;
    resolvedVoice: string;
    dialectLabelAr: string;
    spokenText?: string | undefined;
    reasonAr?: string | undefined;
    suggestedSpeechText?: string | undefined;
    provider?: string | undefined;
  } | null>(null);
  const [generating, setGenerating] = useState(false);
  const [progressPct, setProgressPct] = useState<number>(0);
  const [hasAudioTrack, setHasAudioTrack] = useState<boolean>(false);
  const [generatedVideoUrl, setGeneratedVideoUrl] = useState<string | null>(null);
  const [generatedVideoBlob, setGeneratedVideoBlob] = useState<Blob | null>(null);
  const [savingToGallery, setSavingToGallery] = useState(false);
  const [isSavedToGallery, setIsSavedToGallery] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [isQuotaExhausted, setIsQuotaExhausted] = useState(false);
  const [savedAudioLibrary, setSavedAudioLibrary] = useState<
    Array<{
      id: string;
      url: string;
      label: string;
      voice: string;
      timestamp: number;
      mime: string;
    }>
  >([]);
  const [fallbackOffer, setFallbackOffer] = useState<{
    requestedDuration: number;
    requestedGpuSeconds: number;
    availableGpuSeconds: number;
    fallbackDuration: number;
    fallbackGpuSeconds: number;
  } | null>(null);

  useEffect(() => {
    return () => {
      if (previewAudioUrl) {
        URL.revokeObjectURL(previewAudioUrl);
      }
    };
  }, [previewAudioUrl]);

  useEffect(() => {
    const applyStagedScene = (staged: ReturnType<typeof consumePendingStudioScene>) => {
      if (!staged) return;
      if (staged.userPrompt !== undefined) setUserPrompt(staged.userPrompt);
      if (staged.speechText !== undefined) setSpeechText(staged.speechText);
      if (staged.voice) setStagedVoice(staged.voice);
      if (staged.dialectMode) setStagedDialectMode(staged.dialectMode);
      if (staged.duration) setDuration(Math.min(5, Math.max(1, Number(staged.duration) || 5)));
      if (staged.cameraMotion) setCameraMotion(staged.cameraMotion as CameraMotion);
      if (staged.style) setStyle(staged.style as VideoStyle);
      if (staged.aspectRatio) setAspectRatio(staged.aspectRatio);
      setGeneratedVideoUrl(null);
      setGeneratedVideoBlob(null);
      setIsSavedToGallery(false);
      setIsQuotaExhausted(false);
      setFallbackOffer(null);

      if (staged.portraitDataUrl) {
        const dataUrl = staged.portraitDataUrl;
        const img = new Image();
        img.onload = () => {
          imageRef.current = img;
          setImageBase64(dataUrl);
          setImageSrc(dataUrl);
        };
        img.onerror = () => {
          setImageBase64(dataUrl);
          setImageSrc(dataUrl);
        };
        img.src = dataUrl;
      }
      setStatusMessage(
        staged.sceneLabel
          ? `تم تحميل ${staged.sceneLabel} في محرك تحريك الفيديو Wan 2.2 ✓`
          : `تم تحميل تفاصيل المشهد في محرك الفيديو — جاهز للتحريك ✓`,
      );
    };

    applyStagedScene(consumePendingStudioScene());

    const handleSceneEvent = () => {
      applyStagedScene(consumePendingStudioScene());
    };
    window.addEventListener("auracraft:studio-scene-staged", handleSceneEvent);
    return () => {
      window.removeEventListener("auracraft:studio-scene-staged", handleSceneEvent);
    };
  }, []);

  // --- File loading ---
  const loadFile = async (file?: File) => {
    if (!file) return;
    if (!isSupportedImageFile(file)) {
      setStatusMessage("يرجى اختيار ملف صورة صالح (PNG أو JPG أو WebP).");
      return;
    }

    setStatusMessage(null);
    setIsQuotaExhausted(false);
    setFallbackOffer(null);
    setGeneratedVideoUrl(null);
    setGeneratedVideoBlob(null);
    setIsSavedToGallery(false);
    setSavingToGallery(false);
    setImageBase64(null);

    try {
      const normalized = await normalizeImageFileToDataUrl(file);
      const img = new Image();
      img.onload = () => {
        imageRef.current = img;
        if (typeof OffscreenCanvas !== "undefined") {
          const offscreen = new OffscreenCanvas(img.naturalWidth, img.naturalHeight);
          const offscreenContext = offscreen.getContext("2d");
          offscreenContext?.drawImage(img, 0, 0);
          offscreenRef.current = offscreen;
        }
        setImageBase64(normalized.dataUrl);
        setImageSrc(normalized.dataUrl);
      };
      img.onerror = () => {
        setImageBase64(normalized.dataUrl);
        setImageSrc(normalized.dataUrl);
      };
      img.src = normalized.dataUrl;
    } catch (err) {
      const msg = (err as Error)?.message || "تعذر قراءة ملف الصورة المرفوع.";
      setStatusMessage(msg);
      setImageBase64(null);
      setImageSrc(null);
    }
  };

  const onFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    void loadFile(e.target.files?.[0]);
  };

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

        let dx = col * cellW + parallaxX;
        let dy = row * cellH + parallaxY;

        const breathAmp = 1.8 * Math.sin((row / GRID) * Math.PI);
        dy += Math.sin(t * 1.6) * breathAmp;

        const inEyeZone =
          row / GRID > 0.2 && row / GRID < 0.38 && col / GRID > 0.3 && col / GRID < 0.7;
        if (inEyeZone) {
          dx += (Math.random() - 0.5) * 0.6;
          dy += (Math.random() - 0.5) * 0.4;
        }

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

  const resolvePortraitForTts = async (): Promise<{
    imageBase64?: string;
    mimeType?: string;
  }> => {
    const targetImage = imageBase64 || imageSrc || "";
    if (!targetImage) return {};

    const isFetchable =
      targetImage.startsWith("blob:") ||
      targetImage.startsWith("http://") ||
      targetImage.startsWith("https://") ||
      (targetImage.startsWith("/") && !targetImage.startsWith("/9j/") && targetImage.length < 512);

    if (isFetchable) {
      try {
        const res = await fetch(targetImage);
        if (!res.ok) return {};
        const blob = await res.blob();
        if (blob.type.includes("text/html") || blob.type.includes("application/json")) return {};
        const base64 = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => {
            const out = (reader.result as string) || "";
            resolve(out.includes(",") ? (out.split(",")[1] ?? "") : out);
          };
          reader.onerror = reject;
          reader.readAsDataURL(blob);
        });
        return { imageBase64: base64, mimeType: blob.type || "image/jpeg" };
      } catch {
        return {};
      }
    }

    if (targetImage.startsWith("data:")) {
      const parts = targetImage.split(",");
      const header = parts[0] || "";
      const m = header.match(/data:(.*?);/);
      return {
        imageBase64: parts[1] || "",
        mimeType: m?.[1] || "image/jpeg",
      };
    }

    return { imageBase64: targetImage, mimeType: "image/jpeg" };
  };

  const handleAnalyzeCharacterVoice = async () => {
    setAnalyzingVoice(true);
    setPreviewError(null);
    try {
      const imgPayload = await resolvePortraitForTts();
      const res = await fetch("/api/tts/analyze-character", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(imgPayload.imageBase64 ? { imageBase64: imgPayload.imageBase64 } : {}),
          ...(imgPayload.mimeType ? { mimeType: imgPayload.mimeType } : {}),
          userPrompt: userPrompt.trim(),
          speechText: speechText.trim(),
          voice: stagedVoice,
          dialectMode: stagedDialectMode,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        direction?: {
          characterLabelAr: string;
          resolvedVoice: string;
          dialectLabelAr: string;
          finalSpeechText?: string;
          reasonAr?: string;
          suggestedSpeechText?: string;
        };
      };
      if (!res.ok || !data.ok || !data.direction) {
        setPreviewError(data.error || "تعذر تحليل الصوت المناسب من الصورة.");
        return;
      }
      setVoiceDirectionInfo({
        characterLabelAr: data.direction.characterLabelAr,
        resolvedVoice: data.direction.resolvedVoice,
        dialectLabelAr: data.direction.dialectLabelAr,
        spokenText: data.direction.finalSpeechText,
        reasonAr: data.direction.reasonAr,
        suggestedSpeechText: data.direction.suggestedSpeechText,
      });
      if (!speechText.trim() && data.direction.suggestedSpeechText) {
        setSpeechText(data.direction.suggestedSpeechText.slice(0, 220));
      }
    } catch (err) {
      setPreviewError((err as Error)?.message || "تعذر تحليل الشخصية والصوت.");
    } finally {
      setAnalyzingVoice(false);
    }
  };

  const handlePreviewSpeech = async () => {
    const cleanText = speechText.trim();
    if (!cleanText) {
      setPreviewError("يرجى إدخال نص الكلام أولاً لمعاينة الصوت.");
      return;
    }

    setPreviewingAudio(true);
    setPreviewError(null);
    try {
      const imgPayload = await resolvePortraitForTts();
      const res = await fetch("/api/tts/preview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: cleanText,
          voice: stagedVoice,
          dialectMode: stagedDialectMode,
          ...(imgPayload.imageBase64 ? { imageBase64: imgPayload.imageBase64 } : {}),
          ...(imgPayload.mimeType ? { mimeType: imgPayload.mimeType } : {}),
          ...(userPrompt.trim() ? { userPrompt: userPrompt.trim() } : {}),
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        mimeType?: string;
        provider?: string;
        voiceName?: string;
        spokenText?: string;
        audioBase64?: string;
        voiceDirection?: {
          characterLabelAr: string;
          resolvedVoice: string;
          dialectLabelAr: string;
          reasonAr?: string;
          suggestedSpeechText?: string;
        };
      };

      if (!res.ok || !data.ok || !data.audioBase64) {
        setPreviewError(data.error || "تعذر توليد الصوت لنص الكلام.");
        return;
      }

      const binStr = atob(data.audioBase64);
      const bytes = new Uint8Array(binStr.length);
      for (let i = 0; i < binStr.length; i++) {
        bytes[i] = binStr.charCodeAt(i);
      }
      const audioMime = data.mimeType || "audio/wav";
      const blob = new Blob([bytes], { type: audioMime });
      const nextUrl = URL.createObjectURL(blob);

      if (previewAudioUrl) {
        URL.revokeObjectURL(previewAudioUrl);
      }
      setPreviewAudioUrl(nextUrl);
      setPreviewAudioMime(audioMime);

      const newItem = {
        id: `audio_${Date.now()}`,
        url: nextUrl,
        label: data.voiceDirection?.characterLabelAr || "صوت الشخصية",
        voice: data.voiceDirection?.resolvedVoice || data.voiceName || stagedVoice,
        timestamp: Date.now(),
        mime: audioMime,
      };
      setSavedAudioLibrary((prev) => [newItem, ...prev]);

      setVoiceDirectionInfo({
        characterLabelAr: data.voiceDirection?.characterLabelAr || "صوت الشخصية",
        resolvedVoice: data.voiceDirection?.resolvedVoice || data.voiceName || stagedVoice,
        dialectLabelAr:
          data.voiceDirection?.dialectLabelAr ||
          (stagedDialectMode === "original" ? "النص الحرفي" : "تلقائي"),
        spokenText: data.spokenText,
        reasonAr: data.voiceDirection?.reasonAr,
        suggestedSpeechText: data.voiceDirection?.suggestedSpeechText,
        provider: data.provider,
      });
    } catch (err) {
      setPreviewError((err as Error)?.message || "حدث خطأ أثناء تشغيل معاينة الصوت.");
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
    setProgressPct(5);
    setHasAudioTrack(false);
    setStatusMessage(null);
    setIsQuotaExhausted(false);
    setFallbackOffer(null);
    setIsSavedToGallery(false);
    setSavingToGallery(false);
    setGeneratedVideoBlob(null);

    try {
      const targetImage = imageBase64 || imageSrc || "";
      let cleanBase64 = "";
      let mimeType = "image/jpeg";

      const isFetchableTarget =
        targetImage.startsWith("blob:") ||
        targetImage.startsWith("http://") ||
        targetImage.startsWith("https://") ||
        (targetImage.startsWith("/") &&
          !targetImage.startsWith("/9j/") &&
          targetImage.length < 512);

      if (isFetchableTarget) {
        const blobRes = await fetch(targetImage);
        if (!blobRes.ok) {
          throw new Error(`تعذر جلب ملف الصورة (${blobRes.status})`);
        }
        const blob = await blobRes.blob();
        if (blob.type.includes("text/html") || blob.type.includes("application/json")) {
          throw new Error("الرابط المرجعي لم يُرجع ملف صورة صالحاً.");
        }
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

      // If speechText is provided, route via talking-portrait audio-capable gateway with full HF token & motion settings
      if (speechText.trim()) {
        setStatusMessage("جاري ترجمة التعليمات وتوليد الحركة والنطق المتزامن...");
        const normalizedImageForBackup = cleanBase64
          ? `data:${mimeType};base64,${cleanBase64}`
          : targetImage;
        const backupStart = await startBackupVideo({
          data: {
            image: normalizedImageForBackup,
            prompt,
            duration: activeDuration,
            aspectRatio,
            speechText: speechText.trim(),
            voice: stagedVoice || "auto",
            dialectMode: stagedDialectMode || "auto",
            cameraMotion,
            motionLevel,
            style,
            qualityMode,
            ...(normalizedTokenHeader ? { hfToken: normalizedTokenHeader } : {}),
          },
        });

        if (!backupStart.ok || !backupStart.id) {
          if (backupStart.fallbackAvailable) {
            setFallbackOffer({
              requestedDuration: backupStart.requestedDuration || activeDuration,
              requestedGpuSeconds: backupStart.requestedGpuSeconds || 150,
              availableGpuSeconds: backupStart.availableGpuSeconds || 0,
              fallbackDuration: backupStart.fallbackDuration || 3,
              fallbackGpuSeconds: backupStart.fallbackGpuSeconds || 85,
            });
            setGenerating(false);
            setIsQuotaExhausted(false);
            setStatusMessage(null);
            return;
          }
          if (backupStart.isQuota) {
            setIsQuotaExhausted(true);
            setStatusMessage(
              backupStart.error ||
                "حصة مولد الفيديو المجاني Wan 2.2 مستنفدة حاليًا. حاول مرة أخرى لاحقًا.",
            );
          } else if (backupStart.isZeroGpuUnavailable) {
            setStatusMessage("خدمة Wan 2.2 المجانية غير متاحة حاليًا. حاول مرة أخرى لاحقًا.");
          } else {
            setStatusMessage(backupStart.error || "تعذر بدء توليد الفيديو الصوتي.");
          }
          setGenerating(false);
          return;
        }

        let attempts = 0;
        const maxAttempts = 90;
        while (attempts < maxAttempts) {
          await new Promise((r) => setTimeout(r, 3000));
          attempts++;
          const st = await checkBackupVideo({ data: { id: backupStart.id } });
          if (typeof st.progress === "number") {
            setProgressPct(st.progress);
          }
          if (st.status === "completed" && st.videoUrl) {
            let videoBlob: Blob | undefined;
            let finalVideoUrl = st.videoUrl;
            try {
              const dlRes = await fetch(st.videoUrl);
              if (dlRes.ok) {
                videoBlob = await dlRes.blob();
                finalVideoUrl = URL.createObjectURL(videoBlob);
              }
            } catch {
              // Ignore
            }
            if (videoBlob) setGeneratedVideoBlob(videoBlob);
            setHasAudioTrack(Boolean(st.hasAudio));
            setGeneratedVideoUrl(finalVideoUrl);
            setProgressPct(100);
            setStatusMessage(
              st.hasAudio
                ? "تم توليد الفيديو المتحدث بالصوت والحركة بنجاح ✓"
                : "تم توليد الفيديو بنجاح ✓",
            );
            try {
              await saveGeneratedVideo({
                video_url: finalVideoUrl,
                source_image_url: imageSrc || imageBase64 || "",
                prompt: `${speechText.trim()} — ${userPrompt || "Talking Portrait"}`,
                duration: `${activeDuration}s`,
                camera_motion: cameraMotion,
                motion_level: motionLevel,
                style,
                aspect_ratio: aspectRatio,
                video_blob: videoBlob,
              });
              setIsSavedToGallery(true);
            } catch (autoSaveErr) {
              console.warn("[LivingPortrait] Auto-save note:", autoSaveErr);
            }
            setGenerating(false);
            return;
          }
          if (st.status === "failed") {
            if (st.isQuota) setIsQuotaExhausted(true);
            setStatusMessage(st.error || "تعذر إكمال توليد الفيديو المتحدث.");
            setGenerating(false);
            return;
          }
        }
        setStatusMessage("انتهت مهلة انتظار المعالجة. يرجى المحاولة مرة أخرى.");
        setGenerating(false);
        return;
      }

      // 1. Start job asynchronously via /api/video/start
      const startRes = await fetch("/api/video/start", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(normalizedTokenHeader ? { "x-hf-token": normalizedTokenHeader } : {}),
        },
        body: JSON.stringify({
          imageBase64: cleanBase64,
          imageUrl:
            (targetImage.startsWith("/") &&
              !targetImage.startsWith("/9j/") &&
              targetImage.length < 512) ||
            targetImage.startsWith("http")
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
          qualityMode,
          ...(userHfToken.trim() ? { hfToken: userHfToken.trim() } : {}),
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
            startData?.message ||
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
      let durableStorageAvailable = startData.durableStorage === true;

      // 2. Poll /api/video/status up to 90 attempts * 3000ms = 270s
      let attempts = 0;
      const maxAttempts = 90;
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
        if (typeof statusData.progress === "number") {
          setProgressPct(statusData.progress);
        }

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
            durableStorageAvailable =
              durableStorageAvailable && dlRes.headers.get("x-aura-durable-video") === "true";
            const videoBlob = await dlRes.blob();
            const finalVideoUrl = URL.createObjectURL(videoBlob);
            setGeneratedVideoBlob(videoBlob);
            setGeneratedVideoUrl(finalVideoUrl);
            setProgressPct(100);
            setStatusMessage(
              durableStorageAvailable
                ? "تم توليد الفيديو بنجاح عبر Wan 2.2 وحُفظت نسخة دائمة منه."
                : "تم توليد الفيديو عبر Wan 2.2، لكن التخزين الدائم لم يتوفر لهذا الطلب؛ تم حفظ النسخة محليًا فقط.",
            );
            videoSuccess = true;

            // Auto-save generated video to Gallery store so it is permanently preserved
            try {
              await saveGeneratedVideo({
                video_url: finalVideoUrl,
                source_image_url: imageSrc || imageBase64 || "",
                prompt: userPrompt?.trim() || "Living Portrait cinematic character animation",
                duration: `${duration}s`,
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
    <section id="living-portrait" className="border-t border-slate-800 pt-10">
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
              <div className="absolute top-4 left-4 flex items-center gap-2">
                <div className="flex items-center gap-2 rounded-lg bg-emerald-950/80 px-3 py-1.5 font-mono text-xs text-emerald-400 border border-emerald-500/30">
                  <CheckCircle2 className="h-3.5 w-3.5" /> Wan 2.2 AI Video
                </div>
                {hasAudioTrack && (
                  <div className="flex items-center gap-1.5 rounded-lg bg-indigo-950/85 px-2.5 py-1.5 text-[11px] font-bold text-indigo-300 border border-indigo-500/40">
                    <span>🔊 نطق وصوت مدمج</span>
                  </div>
                )}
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
                {progressPct >= 92 && speechText.trim()
                  ? `دمج الصوت والنطق المتزامن... ${progressPct}%`
                  : `Generating authentic video via Wan 2.2... ${progressPct}%`}
              </p>
              <div className="w-48 h-1.5 rounded-full bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-indigo-500 transition-all duration-300"
                  style={{ width: `${Math.max(5, progressPct)}%` }}
                />
              </div>
              <p className="text-[11px] text-slate-400 text-center max-w-xs px-4">
                {speechText.trim()
                  ? "ترجمة الحركة للإنجليزية + تشغيل Wan 2.2 + توليد الصوت ودمج الشفاه"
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

          {/* Speech Text & Direct Voice Preview */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-medium text-slate-300 flex items-center gap-1.5">
                <Volume2 className="h-3.5 w-3.5 text-indigo-400" />
                <span>نص الكلام (اختياري)</span>
              </label>
              {speechText.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setSpeechText("");
                    setPreviewError(null);
                  }}
                  className="text-[11px] text-slate-400 hover:text-slate-200 flex items-center gap-1 transition whitespace-nowrap shrink-0"
                >
                  <X className="h-3 w-3" />
                  <span>مسح</span>
                </button>
              )}
            </div>

            <textarea
              rows={3}
              value={speechText}
              onChange={(e) => {
                setSpeechText(e.target.value.slice(0, 220));
                setPreviewError(null);
              }}
              placeholder="مثال: أهلاً بكم، أنا سعيدة جداً بلقائكم اليوم"
              className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none focus:border-indigo-500"
              dir="auto"
            />

            <div className="flex items-center justify-between text-[11px] text-slate-500">
              <span>اتركه فارغاً للحركة والصوت المحيطي فقط</span>
              <span className="font-mono tabular-nums">{speechText.length}/220</span>
            </div>

            {/* Voice Persona & Dialect Controls */}
            <div className="grid grid-cols-2 gap-2" dir="rtl">
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">الشخصية / الصوت</label>
                <select
                  value={stagedVoice}
                  onChange={(e) => setStagedVoice(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-xs text-slate-200 focus:outline-none focus:border-indigo-500"
                >
                  <option value="auto">تلقائي (من الصورة)</option>
                  <option value="young_girl">فتاة شابة</option>
                  <option value="mature_woman">امرأة</option>
                  <option value="warrior_woman">امرأة محاربة</option>
                  <option value="young_man">شاب</option>
                  <option value="mature_man">رجل ناضج / حكيم</option>
                  <option value="warrior_man">رجل محارب</option>
                  <option value="child">طفل / طفلة</option>
                  <option value="epic_narrator">راوي سينمائي</option>
                  <option value="female">صوت أنثوي عام</option>
                  <option value="male">صوت ذكوري عام</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">اللهجة والأسلوب</label>
                <select
                  value={stagedDialectMode}
                  onChange={(e) => setStagedDialectMode(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-xs text-slate-200 focus:outline-none focus:border-indigo-500"
                >
                  <option value="original">النص حرفياً كما كُتب</option>
                  <option value="auto">تكييف ذكي للمشهد</option>
                  <option value="egyptian">عامية مصرية</option>
                  <option value="fusha">عربية فصحى</option>
                  <option value="gulf">عامية خليجية</option>
                  <option value="levantine">عامية شامية</option>
                </select>
              </div>
            </div>

            {/* Standalone Speech Synthesis Preview & Portrait Voice Detection */}
            <div className="flex items-center gap-2" dir="rtl">
              <button
                type="button"
                onClick={handlePreviewSpeech}
                disabled={!speechText.trim() || previewingAudio}
                className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-indigo-600/20 hover:bg-indigo-600/30 border border-indigo-500/40 text-xs font-semibold text-indigo-200 disabled:opacity-40 transition whitespace-nowrap shrink-0"
              >
                {previewingAudio ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    <span>جاري توليد الصوت...</span>
                  </>
                ) : (
                  <>
                    <Volume2 className="h-3.5 w-3.5" />
                    <span>معاينة الصوت</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={handleAnalyzeCharacterVoice}
                disabled={(!imageSrc && !imageBase64) || analyzingVoice}
                title="تحديد نوع الصوت واللهجة من الصورة تلقائياً"
                className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-700 text-xs font-medium text-slate-300 disabled:opacity-40 transition whitespace-nowrap shrink-0"
              >
                {analyzingVoice ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Wand2 className="h-3.5 w-3.5 text-indigo-400" />
                )}
                <span>تحديد من الصورة</span>
              </button>
            </div>

            {previewError && (
              <div
                className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-2.5 text-xs text-rose-300 flex items-start gap-2"
                dir="rtl"
              >
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{previewError}</span>
              </div>
            )}

            {(previewAudioUrl || voiceDirectionInfo) && (
              <div
                className="rounded-xl border border-slate-800 bg-slate-950 p-3 space-y-2"
                dir="rtl"
              >
                {voiceDirectionInfo && (
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-400">
                    <span className="text-slate-200 font-semibold">
                      {voiceDirectionInfo.characterLabelAr}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{voiceDirectionInfo.resolvedVoice}</span>
                    <span aria-hidden="true">·</span>
                    <span>{voiceDirectionInfo.dialectLabelAr}</span>
                  </div>
                )}

                {voiceDirectionInfo?.spokenText &&
                  voiceDirectionInfo.spokenText.trim() !== speechText.trim() && (
                    <p className="text-[11px] text-slate-300 leading-relaxed">
                      النص المنطوق:{" "}
                      <span className="text-indigo-300">{voiceDirectionInfo.spokenText}</span>
                    </p>
                  )}

                {voiceDirectionInfo?.suggestedSpeechText &&
                  voiceDirectionInfo.suggestedSpeechText.trim() !== speechText.trim() && (
                    <button
                      type="button"
                      onClick={() =>
                        setSpeechText((voiceDirectionInfo.suggestedSpeechText || "").slice(0, 220))
                      }
                      className="text-[11px] text-indigo-400 hover:text-indigo-300 underline underline-offset-2"
                    >
                      استخدام النص المقترح: &quot;{voiceDirectionInfo.suggestedSpeechText}&quot;
                    </button>
                  )}

                {previewAudioUrl && (
                  <div className="space-y-1.5 pt-0.5">
                    <audio controls autoPlay src={previewAudioUrl} className="w-full h-9" />
                    <div className="flex justify-end">
                      <a
                        href={previewAudioUrl}
                        download={`auracraft-speech.${previewAudioMime.includes("mpeg") ? "mp3" : "wav"}`}
                        className="text-[11px] font-medium text-emerald-400 hover:text-emerald-300 flex items-center gap-1"
                      >
                        <Download className="h-3 w-3" />
                        <span>تحميل ملف الصوت</span>
                      </a>
                    </div>
                  </div>
                )}

                {/* Separate Audio Files Library */}
                {savedAudioLibrary.length > 0 && (
                  <div className="pt-2.5 border-t border-slate-800 space-y-2">
                    <div className="flex items-center justify-between text-xs text-slate-300 font-medium">
                      <span>مكتبة ملفات الصوت المنفصلة ({savedAudioLibrary.length})</span>
                      <span className="text-[10px] text-emerald-400">جاهزة للاستخدام مرة أخرى</span>
                    </div>
                    <div className="max-h-36 overflow-y-auto space-y-1.5 pr-1">
                      {savedAudioLibrary.map((item) => (
                        <div
                          key={item.id}
                          className={`p-2 rounded-lg border flex items-center justify-between gap-2 text-xs transition ${
                            previewAudioUrl === item.url
                              ? "border-indigo-500/50 bg-indigo-500/10 text-white"
                              : "border-slate-800 bg-slate-900/80 text-slate-300 hover:bg-slate-900"
                          }`}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <Volume2 className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
                            <div className="truncate">
                              <div className="font-semibold text-slate-200 truncate">
                                {item.label}
                              </div>
                              <div className="text-[10px] text-slate-400">
                                {item.voice} · {new Date(item.timestamp).toLocaleTimeString()}
                              </div>
                            </div>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => setPreviewAudioUrl(item.url)}
                              className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-[11px] text-slate-200 transition cursor-pointer"
                            >
                              تشغيل
                            </button>
                            <a
                              href={item.url}
                              download={`auracraft-audio-${item.id}.${item.mime.includes("mpeg") ? "mp3" : "wav"}`}
                              className="p-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 transition"
                              title="تحميل الملف"
                            >
                              <Download className="w-3 h-3" />
                            </a>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Duration */}
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">
              Duration (المدة)
            </label>
            <div className="grid grid-cols-2 gap-2">
              {[3, 5].map((d) => (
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
            {duration !== 3 && duration !== 5 && (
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
              <option value="orbit_rtl">التفاف 360° من اليمين إلى اليسار (Right → Left)</option>
              <option value="orbit_ltr">التفاف 360° من اليسار إلى اليمين (Left → Right)</option>
              <option value="turn_back">التفاف لإظهار خلفية وظهر الشخصية (180°)</option>
              <option value="turn_face">التفاف لإظهار الوجه والأمام (0°)</option>
              <option value="orbit">Orbit (دوران قوسي حول الهدف)</option>
              <option value="zoom_in">Zoom In (تكبير تدريجي)</option>
              <option value="zoom_out">Zoom Out (تصغير تدريجي)</option>
              <option value="pan_left">Pan Left (تحريك يساراً)</option>
              <option value="pan_right">Pan Right (تحريك يميناً)</option>
              <option value="tilt_up">Tilt Up (إمالة لأعلى)</option>
              <option value="tilt_down">Tilt Down (إمالة لأسفل)</option>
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

          {/* Quality Mode */}
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">
              Quality / الجودة ودقة المعالجة
            </label>
            <div className="grid grid-cols-3 gap-2">
              {[
                { id: "standard", label: "Standard (8 steps)" },
                { id: "hq", label: "High Quality (12 steps)" },
                { id: "max", label: "Maximum Native (16 steps)" },
              ].map((q) => (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => setQualityMode(q.id as "standard" | "hq" | "max")}
                  className={`py-1.5 px-2 rounded-lg text-[11px] font-medium transition ${
                    qualityMode === q.id
                      ? "bg-indigo-600 text-white font-bold shadow-md"
                      : "bg-slate-950 border border-slate-800 text-slate-400 hover:text-white"
                  }`}
                >
                  {q.label}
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
            </div>
          )}
        </aside>
      </div>
    </section>
  );
}
