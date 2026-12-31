import { useState, useRef, type ChangeEvent } from "react";
import {
  Megaphone,
  Sparkles,
  Wand2,
  Image as ImageIcon,
  Video,
  Download,
  Layers,
  CheckCircle2,
  Loader2,
  Sliders,
  Palette,
  Target,
  FileText,
  Share2,
  Eye,
  RefreshCw,
  Plus,
  Trash2,
  Upload,
  ZoomIn,
  Move,
} from "lucide-react";
import { autoSaveGeneratedImage, saveGeneratedVideo } from "@/lib/gallery-store";

interface AdBrief {
  brandName: string;
  category: string;
  offer: string;
  targetAudience: string;
  location: string;
  objective: string;
  ctaText: string;
  contactInfo: string;
  primaryColor: string;
  logoText: string;
}

interface AdStrategy {
  concept: string;
  angle: string;
  hook: string;
  headline: string;
  subheadline: string;
  bodyCopy: string;
  visualDirection: string;
}

interface StoryboardScene {
  sceneNumber: number;
  duration: number;
  visualDesc: string;
  motionInstruction: string;
  voiceover: string;
  onScreenText: string;
}

const CATEGORIES = [
  {
    id: "dental",
    nameAr: "عيادات الأسنان والطب",
    nameEn: "Dental & Medical",
    style:
      "Commercial advertising product shot, pristine modern clinic background, soft cinematic warm lighting, crystal clear 8k resolution, high-end advertising art direction, absolutely no people.",
  },
  {
    id: "restaurant",
    nameAr: "المطاعم والمأكولات",
    nameEn: "Restaurant & Food",
    style:
      "Gourmet food advertising photography, richly textured dishes, dramatic cinematic lighting, vibrant appetizing colors, luxurious restaurant table setting, professional food styling, 8k resolution, absolutely no people.",
  },
  {
    id: "real_estate",
    nameAr: "العقارات والاستثمار",
    nameEn: "Real Estate",
    style:
      "Ultra-luxury architectural interior design photography, spacious elegant living room with panoramic views, warm ambient golden hour lighting, rich luxurious materials, high-end real estate catalog masterpiece, 8k, absolutely no people.",
  },
  {
    id: "fashion",
    nameAr: "الأزياء والموضة",
    nameEn: "Fashion & Apparel",
    style:
      "High-fashion editorial product presentation, sophisticated designer clothing display, dramatic studio rim lighting, rich vibrant colors, exquisite textile textures, Vogue magazine grade, 8k resolution.",
  },
  {
    id: "tourism",
    nameAr: "السفر والتمويل السياحي",
    nameEn: "Tourism & Hotels",
    style:
      "Breathtaking luxury travel destination photography, golden hour atmospheric sunlight, crystal clear turquoise water, 5-star resort atmosphere, vibrant rich colors, cinematic travel commercial, 8k, absolutely no people.",
  },
  {
    id: "ecommerce",
    nameAr: "التجارة الإلكترونية والتقنية",
    nameEn: "E-Commerce & Tech",
    style:
      "Sleek futuristic product launch advertising, minimalist premium backdrop, vibrant neon accent lighting, cinematic reflections, Apple-grade product photography, 8k resolution, absolutely no people.",
  },
  {
    id: "custom",
    nameAr: "نشاط مخصص آخر",
    nameEn: "Custom Business",
    style:
      "High-end commercial advertising masterclass photography, professional art direction, vibrant rich color grading, pristine studio lighting and composition, 8k resolution, absolutely no people.",
  },
];

const CATEGORY_SUGGESTIONS: Record<
  string,
  { targetAudience: string; objective: string; ctaText: string }
> = {
  dental: {
    targetAudience: "الباحثون عن ابتسامة هوليوود وعلاج الأسنان المتقدم",
    objective: "زيادة الحجوزات والمواعيد الاستشارية",
    ctaText: "احجز استشارتك المجانية الآن",
  },
  restaurant: {
    targetAudience: "عشاق الأكل الفاخر والعوائل الباحثون عن تجربة طهي مميزة",
    objective: "زيادة الطلبات والتوصيل السريع",
    ctaText: "اطلب وجبتك المفضلة الآن",
  },
  real_estate: {
    targetAudience: "المستثمرون والراغبون في امتلاك منازل الأحلام الفاخرة",
    objective: "حجز جولات عقارية واستفسارات المبيعات",
    ctaText: "احجز جولتك العقارية اليوم",
  },
  fashion: {
    targetAudience: "المهتمون بالموضة العصرية والإطلالات الفاخرة",
    objective: "زيادة المبيعات الإلكترونية وزيارات المتجر",
    ctaText: "تسوق التشكيلة الجديدة الآن",
  },
  tourism: {
    targetAudience: "العوائل والمسافرون الباحثون عن رحلات سياحية فاخرة ومريحة",
    objective: "حجز الباقات السياحية وإصدار التذاكر",
    ctaText: "احجز رحلتك القادمة الآن",
  },
  ecommerce: {
    targetAudience: "عشاق التكنولوجيا والمهتمون باقتناء أحدث الأدوات الذكية",
    objective: "زيادة المبيعات والطلبات عبر الإنترنت",
    ctaText: "اطلب الجهاز الآن واستفد بالشحن المجاني",
  },
  custom: {
    targetAudience: "أصحاب المشاريع والشركات الناشئة الباحثون عن تميز تنافسي",
    objective: "طلب استشارة أعمال مجانية",
    ctaText: "تواصل معنا وابدأ اليوم",
  },
};

export default function AuraAdStudio() {
  const [step, setStep] = useState<"brief" | "strategy" | "visuals" | "video">("brief");

  // Brief state: Brand Name, Offer, Location, Contact Info start empty with placeholders.
  const [brief, setBrief] = useState<AdBrief>({
    brandName: "",
    category: "dental",
    offer: "",
    targetAudience: "",
    location: "",
    objective: "",
    ctaText: "",
    contactInfo: "",
    primaryColor: "#6366f1",
    logoText: "",
  });

  // Track which fields were auto-filled by category vs user-edited
  const [autoFilledFields, setAutoFilledFields] = useState<{
    targetAudience: boolean;
    objective: boolean;
    ctaText: boolean;
  }>({
    targetAudience: false,
    objective: false,
    ctaText: false,
  });

  const [productPhoto, setProductPhoto] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Product Photo Zoom & Pan controls for Step 3 preview & export
  const [photoZoom, setPhotoZoom] = useState<number>(1);
  const [photoPanX, setPhotoPanX] = useState<number>(0);
  const [photoPanY, setPhotoPanY] = useState<number>(0);

  const handleCategorySelect = (catId: string) => {
    const sug = CATEGORY_SUGGESTIONS[catId] || CATEGORY_SUGGESTIONS.dental;
    setBrief((prev) => {
      const next = { ...prev, category: catId };
      const nextAuto = { ...autoFilledFields };

      if (!prev.targetAudience.trim() || autoFilledFields.targetAudience) {
        next.targetAudience = sug.targetAudience;
        nextAuto.targetAudience = true;
      }
      if (!prev.objective.trim() || autoFilledFields.objective) {
        next.objective = sug.objective;
        nextAuto.objective = true;
      }
      if (!prev.ctaText.trim() || autoFilledFields.ctaText) {
        next.ctaText = sug.ctaText;
        nextAuto.ctaText = true;
      }

      setAutoFilledFields(nextAuto);
      return next;
    });
  };

  const [generatingStrategy, setGeneratingStrategy] = useState(false);
  const [strategy, setStrategy] = useState<AdStrategy | null>(null);

  // Visual Generation state
  const [aspectRatio, setAspectRatio] = useState<"1:1" | "4:5" | "9:16">("1:1");
  const [generatingImage, setGeneratingImage] = useState(false);
  const [adImageUrl, setAdImageUrl] = useState<string | null>(null);
  const [generationError, setGenerationError] = useState<string | null>(null);
  const [badgeText, setBadgeText] = useState("عروض لفترة محدودة");
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  // Storyboard state
  const [storyboard, setStoryboard] = useState<StoryboardScene[]>([
    {
      sceneNumber: 1,
      duration: 3,
      visualDesc: "لقطة سينمائية واسعة تعكس هوية النشاط التجاري وأجواء الفخامة.",
      motionInstruction: "Slow cinematic zoom in, smooth focus pull",
      voiceover: "اكتشف معنا عالم الجودة والتميز.",
      onScreenText: "بداية مميزة",
    },
    {
      sceneNumber: 2,
      duration: 4,
      visualDesc: "استعراض جذاب ومقرب للمنتج أو الخدمة المميزة مع التركيز على العرض.",
      motionInstruction: "Subtle pan right, elegant subject tracking",
      voiceover: "نقدم لك أفضل العروض الحصرية المصممة خصيصاً لتلبي احتياجاتك.",
      onScreenText: "عرض خاص لفترة محدودة",
    },
    {
      sceneNumber: 3,
      duration: 3,
      visualDesc: "مشهد ختامي احترافي يبرز الهوية مع دعوة واضحة للتفاعل.",
      motionInstruction: "Static epic portrait with soft lighting pulse",
      voiceover: "لا تفوت الفرصة، تواصل معنا الآن.",
      onScreenText: "اطلب الآن",
    },
  ]);

  const [generatingVideo, setGeneratingVideo] = useState(false);
  const [videoProgress, setVideoProgress] = useState(0);
  const [videoUrl, setVideoUrl] = useState<string | null>(null);

  // Free Video Generator state (Browser Canvas + MediaRecorder)
  const [freeVideoTab, setFreeVideoTab] = useState<"ai" | "free">("free");
  const [freeVideoDuration, setFreeVideoDuration] = useState<number>(6);
  const [freeVideoMotion, setFreeVideoMotion] = useState<"zoom-in" | "zoom-out" | "pan" | "sweep">(
    "zoom-in",
  );
  const [freeVideoRatio, setFreeVideoRatio] = useState<"1:1" | "4:5" | "9:16">("1:1");
  const [isRecordingFree, setIsRecordingFree] = useState(false);
  const [freeVideoProgress, setFreeVideoProgress] = useState(0);
  const [freeVideoUrl, setFreeVideoUrl] = useState<string | null>(null);
  const [freeVideoFormatUsed, setFreeVideoFormatUsed] = useState<string>("");
  const [bgMusicUrl, setBgMusicUrl] = useState<string | null>(null);
  const [bgMusicStartTime, setBgMusicStartTime] = useState<number>(0);
  const [bgMusicVolume, setBgMusicVolume] = useState<number>(0.7);
  const musicInputRef = useRef<HTMLInputElement>(null);

  const [shareMenuMedia, setShareMenuMedia] = useState<{
    url: string;
    filename: string;
    type: "image" | "video";
  } | null>(null);

  const handleShareMedia = async (url: string, filename: string, type: "image" | "video") => {
    try {
      const response = await fetch(url);
      const blob = await response.blob();
      const file = new File([blob], filename, {
        type: type === "image" ? "image/png" : "video/mp4",
      });

      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          files: [file],
          title: brief.brandName || "إعلان تجاري",
          text: brief.offer || "شاهد إعلاننا التجاري",
        });
        return;
      }
    } catch {
      // fallback
    }

    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();

    setShareMenuMedia({ url, filename, type });
  };

  const handleRecordFreeVideo = async () => {
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const width = 1080;
    const height = freeVideoRatio === "1:1" ? 1080 : freeVideoRatio === "4:5" ? 1350 : 1920;
    canvas.width = width;
    canvas.height = height;

    const imageUrl = adImageUrl || productPhoto;
    let img: HTMLImageElement | null = null;
    if (imageUrl) {
      img = new Image();
      img.crossOrigin = "anonymous";
      await new Promise((resolve) => {
        img!.onload = resolve;
        img!.onerror = resolve;
        img!.src = imageUrl;
      });
    }

    const fps = 30;
    const totalFrames = freeVideoDuration * fps;

    // Web Audio API background music mixing
    let audioCtx: AudioContext | null = null;
    let audioSource: AudioBufferSourceNode | null = null;
    let destStream: MediaStream | null = null;

    if (bgMusicUrl) {
      try {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        audioCtx = new AudioCtx();
        const response = await fetch(bgMusicUrl);
        const arrayBuffer = await response.arrayBuffer();
        const audioBuffer = await audioCtx.decodeAudioData(arrayBuffer);

        audioSource = audioCtx.createBufferSource();
        audioSource.buffer = audioBuffer;
        audioSource.loop = true;

        const gainNode = audioCtx.createGain();
        const dest = audioCtx.createMediaStreamDestination();
        destStream = dest.stream;

        audioSource.connect(gainNode);
        gainNode.connect(audioCtx.destination);
        gainNode.connect(dest);

        const now = audioCtx.currentTime;
        const duration = freeVideoDuration;
        const vol = bgMusicVolume;

        // 1s fade in, 1s fade out
        gainNode.gain.setValueAtTime(0, now);
        gainNode.gain.linearRampToValueAtTime(vol, now + 1);
        gainNode.gain.setValueAtTime(vol, now + duration - 1);
        gainNode.gain.linearRampToValueAtTime(0, now + duration);

        audioSource.start(now, bgMusicStartTime);
      } catch {
        // audio fallback
      }
    }

    const canvasStream = canvas.captureStream(fps);
    let stream = canvasStream;
    if (destStream && destStream.getAudioTracks().length > 0) {
      stream = new MediaStream([...canvasStream.getVideoTracks(), ...destStream.getAudioTracks()]);
    }

    let mimeType = "video/webm;codecs=vp9";
    let ext = "webm";
    if (MediaRecorder.isTypeSupported("video/mp4;codecs=h264,aac")) {
      mimeType = "video/mp4;codecs=h264,aac";
      ext = "mp4";
    } else if (MediaRecorder.isTypeSupported("video/mp4")) {
      mimeType = "video/mp4";
      ext = "mp4";
    } else if (MediaRecorder.isTypeSupported("video/webm;codecs=vp8")) {
      mimeType = "video/webm;codecs=vp8";
      ext = "webm";
    }

    setFreeVideoFormatUsed(ext.toUpperCase());

    let recorder: MediaRecorder;
    try {
      recorder = new MediaRecorder(stream, { mimeType });
    } catch {
      try {
        recorder = new MediaRecorder(stream);
      } catch {
        setGenerationError("متصفحك لا يدعم تسجيل الفيديو عبر MediaRecorder.");
        setIsRecordingFree(false);
        return;
      }
    }

    const chunks: Blob[] = [];
    recorder.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) chunks.push(e.data);
    };

    recorder.onstop = () => {
      const blob = new Blob(chunks, { type: mimeType });
      const url = URL.createObjectURL(blob);
      setFreeVideoUrl(url);
      setIsRecordingFree(false);
      setFreeVideoProgress(100);
      try {
        saveGeneratedVideo({
          id: `free_video_${Date.now()}`,
          video_url: url,
          prompt: `فيديو مجاني - ${brief.brandName}`,
          duration: freeVideoDuration,
          source: "aura-ad-studio-free",
        });
      } catch {
        // non-fatal
      }
    };

    setIsRecordingFree(true);
    setFreeVideoProgress(0);
    recorder.start();

    let currentFrame = 0;
    const frameInterval = 1000 / fps;

    const renderFrame = () => {
      if (currentFrame > totalFrames) {
        recorder.stop();
        return;
      }

      const progress = currentFrame / totalFrames;
      setFreeVideoProgress(Math.round(progress * 100));

      ctx.fillStyle = "#0f172a";
      ctx.fillRect(0, 0, width, height);

      if (img && img.complete) {
        ctx.save();
        let scale = 1;
        let panX = 0;
        const panY = 0;

        if (freeVideoMotion === "zoom-in") {
          scale = 1 + progress * 0.2;
        } else if (freeVideoMotion === "zoom-out") {
          scale = 1.2 - progress * 0.2;
        } else if (freeVideoMotion === "pan") {
          scale = 1.1;
          panX = Math.sin(progress * Math.PI * 2) * 30;
        } else if (freeVideoMotion === "sweep") {
          scale = 1.05;
        }

        ctx.translate(width / 2 + panX, height / 2 + panY);
        ctx.scale(scale, scale);
        ctx.translate(-width / 2, -height / 2);

        const imgRatio = img.width / img.height;
        const canvasRatio = width / height;
        let dw = width;
        let dh = height;
        if (imgRatio > canvasRatio) {
          dh = width / imgRatio;
        } else {
          dw = height * imgRatio;
        }
        const dx = (width - dw) / 2;
        const dy = (height - dh) / 2;
        ctx.drawImage(img, dx, dy, dw, dh);
        ctx.restore();
      }

      const topGrad = ctx.createLinearGradient(0, 0, 0, 240);
      topGrad.addColorStop(0, "rgba(0,0,0,0.95)");
      topGrad.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = topGrad;
      ctx.fillRect(0, 0, width, 240);

      const botGrad = ctx.createLinearGradient(0, height - 240, 0, height);
      botGrad.addColorStop(0, "rgba(0,0,0,0)");
      botGrad.addColorStop(1, "rgba(0,0,0,0.95)");
      ctx.fillStyle = botGrad;
      ctx.fillRect(0, height - 240, width, 240);

      if (freeVideoMotion === "sweep") {
        ctx.save();
        const sweepX = progress * width * 1.5 - width * 0.25;
        const gradSweep = ctx.createLinearGradient(sweepX, 0, sweepX + 200, 0);
        gradSweep.addColorStop(0, "rgba(255,255,255,0)");
        gradSweep.addColorStop(0.5, "rgba(255,255,255,0.15)");
        gradSweep.addColorStop(1, "rgba(255,255,255,0)");
        ctx.fillStyle = gradSweep;
        ctx.fillRect(0, 0, width, height);
        ctx.restore();
      }

      const headlineAlpha = Math.min(1, progress / 0.3);
      const offerAlpha = Math.min(1, Math.max(0, (progress - 0.25) / 0.3));
      const ctaAlpha = Math.min(1, Math.max(0, (progress - 0.5) / 0.3));

      ctx.save();
      ctx.direction = "rtl";

      ctx.textAlign = "right";
      ctx.font = "bold 20px sans-serif";
      ctx.fillStyle = `rgba(99, 102, 241, ${headlineAlpha})`;
      ctx.beginPath();
      ctx.roundRect(width - 220, 35, 180, 42, 21);
      ctx.fill();
      ctx.fillStyle = `rgba(255, 255, 255, ${headlineAlpha})`;
      ctx.textAlign = "center";
      ctx.fillText(badgeText, width - 130, 63);

      ctx.textAlign = "left";
      ctx.font = "bold 22px sans-serif";
      ctx.fillStyle = `rgba(255, 255, 255, ${headlineAlpha})`;
      ctx.fillText(brief.brandName || "العلامة التجارية", 45, 63);

      ctx.textAlign = "center";
      ctx.font = "bold 38px sans-serif";
      ctx.fillStyle = `rgba(255, 255, 255, ${headlineAlpha})`;
      ctx.shadowColor = "rgba(0, 0, 0, 0.9)";
      ctx.shadowBlur = 14;
      ctx.fillText(strategy?.headline || "", width / 2, 115);

      ctx.font = "bold 52px sans-serif";
      ctx.fillStyle = `rgba(252, 211, 77, ${offerAlpha})`;
      ctx.fillText(brief.offer || "", width / 2, 175);

      if (brief.contactInfo?.trim()) {
        ctx.textAlign = "right";
        ctx.font = "bold 18px sans-serif";
        ctx.fillStyle = `rgba(252, 211, 77, ${ctaAlpha})`;
        ctx.fillText(brief.contactInfo, 50, height - 45);
      }

      const ctaText = brief.ctaText || "اطلب الآن";
      ctx.font = "bold 20px sans-serif";
      ctx.textAlign = "center";
      ctx.fillStyle = `rgba(99, 102, 241, ${ctaAlpha})`;
      ctx.beginPath();
      ctx.roundRect(width - 215, height - 75, 180, 50, 14);
      ctx.fill();
      ctx.fillStyle = `rgba(255, 255, 255, ${ctaAlpha})`;
      ctx.fillText(ctaText, width - 125, height - 44);

      ctx.restore();

      currentFrame++;
      setTimeout(renderFrame, frameInterval);
    };

    renderFrame();
  };

  const handleGenerateStrategy = () => {
    setGenerationError(null);
    if (!brief.brandName.trim() || !brief.offer.trim()) {
      setGenerationError(
        "يرجى ملء الحقول الأساسية في الملخص الإعلاني (اسم النشاط التجاري والعرض الرئيسي) قبل المتابعة.",
      );
      return;
    }

    setGeneratingStrategy(true);
    setTimeout(() => {
      const selectedCat = CATEGORIES.find((c) => c.id === brief.category) || CATEGORIES[0];
      const brand = brief.brandName || "علامتنا التجارية";
      const offer = brief.offer || "أفضل العروض الحصرية";
      const location = brief.location || "المنطقة";
      const target = brief.targetAudience || "الجمهور المستهدف";
      const cta = brief.ctaText || "اطلب الآن";

      setStrategy({
        concept: `حملة إعلانية تسويقية مبتكرة لـ "${brand}" تستهدف ${target} في ${location} للترويج لـ "${offer}".`,
        angle: `التركيز على القيمة التنافسية الاستثنائية والتميز في الجودة: ${offer}.`,
        hook: `هل تبحث عن الأفضل؟ اكتشف الآن ما يقدمه ${brand} حصرياً في ${location}.`,
        headline: `ارتقِ بتجربتك مع ${brand}`,
        subheadline: offer,
        bodyCopy: `في ${brand}، نقدم لك تجربة استثنائية مصممة خصيصاً لتلبي تطلعاتك في ${location} بأعلى معايير الجودة والفخامة.`,
        visualDirection: selectedCat.style,
      });

      setStoryboard([
        {
          sceneNumber: 1,
          duration: 3,
          visualDesc: `لقطة سينمائية مبهرة تعكس هوية ${brand} وأجواء الفخامة في ${location}.`,
          motionInstruction: "Slow cinematic zoom in, smooth focus pull",
          voiceover: `اكتشف معنا عالم الجودة والتميز مع ${brand}.`,
          onScreenText: brand,
        },
        {
          sceneNumber: 2,
          duration: 4,
          visualDesc: `استعراض جذاب ومقرب للمنتج أو الخدمة المميزة مع التركيز على العرض: ${offer}.`,
          motionInstruction: "Subtle pan right, elegant subject tracking",
          voiceover: offer,
          onScreenText: offer.slice(0, 35),
        },
        {
          sceneNumber: 3,
          duration: 3,
          visualDesc: `مشهد ختامي احترافي يبرز شعار ${brand} مع دعوة واضحة للتفاعل.`,
          motionInstruction: "Static epic portrait with soft lighting pulse",
          voiceover: `لا تفوت الفرصة، ${cta} ولاحظ الفرق بنفسك.`,
          onScreenText: cta,
        },
      ]);

      setGeneratingStrategy(false);
      setStep("strategy");
    }, 1200);
  };

  const handleProceedToVisuals = async () => {
    if (!strategy) {
      setGenerationError("يرجى توليد الاستراتيجية الإعلانية أولاً.");
      return;
    }

    if (productPhoto) {
      setAdImageUrl(productPhoto);
      setStep("visuals");
      return;
    }

    setGeneratingImage(true);
    setGenerationError(null);
    setSavedNotice(null);
    try {
      const selectedCat = CATEGORIES.find((c) => c.id === brief.category) || CATEGORIES[0];
      const finalPrompt = `Commercial product advertisement photograph for business '${brief.brandName}' showcasing offer '${brief.offer}'. ${selectedCat.style}. Vibrant rich color grading, cinematic studio lighting, photorealistic textures, 8k resolution, professional product presentation, absolutely no people.`;

      const res = await fetch("/api/image/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt: finalPrompt,
          ratio: aspectRatio,
          provider: "auto",
        }),
      });

      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok || !data.imageUrl) {
        throw new Error(data?.error || "تعذر توليد الصورة الإعلانية.");
      }

      setAdImageUrl(data.imageUrl);
      setStep("visuals");
    } catch (err) {
      setGenerationError((err as Error)?.message || "حدث خطأ أثناء توليد التصميم الإعلاني.");
    } finally {
      setGeneratingImage(false);
    }
  };

  // High-Resolution PNG Export (at least 1080px wide matching preview exactly)
  const generateFlattenedAdCanvas = async (): Promise<string> => {
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas context unavailable");

    const width = 1080;
    const height = aspectRatio === "1:1" ? 1080 : aspectRatio === "4:5" ? 1350 : 1920;
    canvas.width = width;
    canvas.height = height;

    const imageUrl = adImageUrl || productPhoto;
    if (imageUrl) {
      const img = new Image();
      img.crossOrigin = "anonymous";
      await new Promise((resolve, reject) => {
        img.onload = resolve;
        img.onerror = reject;
        img.src = imageUrl;
      });

      if (productPhoto && imageUrl === productPhoto) {
        // Draw image filling cover with zoom and pan adjustments
        ctx.save();
        ctx.translate(
          width / 2 + photoPanX * (width / 400),
          height / 2 + photoPanY * (height / 400),
        );
        ctx.scale(photoZoom, photoZoom);
        ctx.translate(-width / 2, -height / 2);

        const imgRatio = img.width / img.height;
        const canvasRatio = width / height;
        let dw = width;
        let dh = height;
        if (imgRatio > canvasRatio) {
          dh = width / imgRatio;
        } else {
          dw = height * imgRatio;
        }
        const dx = (width - dw) / 2;
        const dy = (height - dh) / 2;
        ctx.drawImage(img, dx, dy, dw, dh);
        ctx.restore();
      } else {
        ctx.drawImage(img, 0, 0, width, height);
      }
    } else {
      ctx.fillStyle = "#0f172a";
      ctx.fillRect(0, 0, width, height);
    }

    // Soft dark gradients behind top and bottom text only
    const topGradient = ctx.createLinearGradient(0, 0, 0, 240);
    topGradient.addColorStop(0, "rgba(0, 0, 0, 0.95)");
    topGradient.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = topGradient;
    ctx.fillRect(0, 0, width, 240);

    const bottomGradient = ctx.createLinearGradient(0, height - 240, 0, height);
    bottomGradient.addColorStop(0, "rgba(0, 0, 0, 0)");
    bottomGradient.addColorStop(1, "rgba(0, 0, 0, 0.95)");
    ctx.fillStyle = bottomGradient;
    ctx.fillRect(0, height - 240, width, 240);

    ctx.save();
    ctx.direction = "rtl";
    ctx.textAlign = "right";

    // TOP: Badge & Brand Name
    ctx.font = "bold 20px sans-serif";
    ctx.fillStyle = "#6366f1";
    ctx.beginPath();
    ctx.roundRect(width - 220, 35, 180, 42, 21);
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.textAlign = "center";
    ctx.fillText(badgeText, width - 130, 63);

    ctx.textAlign = "left";
    ctx.font = "bold 22px sans-serif";
    ctx.fillStyle = "#ffffff";
    ctx.fillText(brief.brandName || "العلامة التجارية", 45, 63);

    // TOP: Headline and Offer (larger and clearly visible)
    ctx.textAlign = "center";
    ctx.font = "bold 38px sans-serif";
    ctx.fillStyle = "#ffffff";
    ctx.shadowColor = "rgba(0, 0, 0, 0.9)";
    ctx.shadowBlur = 14;
    ctx.fillText(strategy?.headline || "", width / 2, 115);

    ctx.font = "bold 24px sans-serif";
    ctx.fillStyle = "#fcd34d"; // amber / clearly visible
    ctx.fillText(brief.offer || "", width / 2, 160);

    // BOTTOM: Contact Info & CTA (if contact info is empty, hide it)
    if (brief.contactInfo?.trim()) {
      ctx.textAlign = "right";
      ctx.font = "bold 18px sans-serif";
      ctx.fillStyle = "#fcd34d";
      ctx.fillText(brief.contactInfo, 50, height - 45);
    }

    const ctaText = brief.ctaText || "اطلب الآن";
    ctx.font = "bold 20px sans-serif";
    ctx.textAlign = "center";
    ctx.fillStyle = "#6366f1";
    ctx.beginPath();
    ctx.roundRect(width - 215, height - 75, 180, 50, 14);
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.fillText(ctaText, width - 125, height - 44);

    ctx.restore();

    return canvas.toDataURL("image/png", 0.95);
  };

  const handleSaveToGallery = async () => {
    try {
      const flattenedDataUrl = await generateFlattenedAdCanvas();
      await autoSaveGeneratedImage({
        id: `ad_${Date.now()}`,
        image_url: flattenedDataUrl,
        prompt: `إعلان تجاري - ${brief.brandName}: ${brief.offer}`,
        ratio: aspectRatio,
        width: 1080,
        height: 1080,
        source: "aura-ad-studio",
      });
      setSavedNotice("تم حفظ الإعلان بنجاح في المعرض الفني بدقة عالية (1080px+)!");
    } catch {
      setSavedNotice("تعذر الحفظ في المعرض.");
    }
  };

  const handleDownloadFlattenedImage = async () => {
    try {
      const flattenedDataUrl = await generateFlattenedAdCanvas();
      const a = document.createElement("a");
      a.href = flattenedDataUrl;
      a.download = `aura-ad-${aspectRatio.replace(":", "-")}-${Date.now()}.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
    } catch {
      setGenerationError("تعذر تنزيل الصورة المدمجة.");
    }
  };

  const handleGenerateVideoAd = async () => {
    if (!adImageUrl) {
      setGenerationError("يرجى توليد التصميم البصري أولاً قبل تحويله إلى إعلان فيديو.");
      return;
    }
    setGeneratingVideo(true);
    setVideoProgress(10);
    try {
      const res = await fetch("/api/video/start", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt:
            strategy?.visualDirection || "Professional commercial advertisement cinematic video",
          imageUrl: adImageUrl,
          duration: 5,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.ok || !data.operationName) {
        throw new Error(data.error || "تعذر بدء توليد الفيديو التجاري.");
      }

      const operationName = data.operationName;
      const pollInterval = setInterval(async () => {
        try {
          const statusRes = await fetch("/api/video/status", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ operationName }),
          });
          const statusData = await statusRes.json();
          if (statusData.ok && statusData.done && statusData.videoUri) {
            clearInterval(pollInterval);
            const fullVideoUrl = statusData.videoUri.startsWith("http")
              ? statusData.videoUri
              : statusData.videoUri.startsWith("/api")
                ? statusData.videoUri
                : `/api/video/stream?uri=${encodeURIComponent(operationName)}`;
            setVideoUrl(fullVideoUrl);
            setGeneratingVideo(false);
            setVideoProgress(100);
            try {
              await saveGeneratedVideo({
                id: `ad_video_${Date.now()}`,
                video_url: fullVideoUrl,
                prompt: `إعلان فيديو - ${brief.brandName}`,
                duration: 5,
                source: "aura-ad-studio",
              });
            } catch {
              // gallery non-fatal
            }
          } else if (statusData.error) {
            clearInterval(pollInterval);
            setGeneratingVideo(false);
            setGenerationError(statusData.error || "فشل توليد الفيديو الإعلاني.");
          } else {
            setVideoProgress((prev) => Math.min(90, prev + 12));
          }
        } catch {
          // polling retry
        }
      }, 3000);
    } catch (err) {
      setGeneratingVideo(false);
      setGenerationError((err as Error)?.message || "حدث خطأ في خدمة الفيديو.");
    }
  };

  const handleTransitionToVideoStudio = async () => {
    setStep("video");
    if (adImageUrl && !videoUrl && !generatingVideo) {
      await handleGenerateVideoAd();
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-8" dir="rtl">
      {/* Header Banner */}
      <div className="relative rounded-3xl border border-indigo-500/30 bg-gradient-to-r from-indigo-950/80 via-slate-900 to-slate-950 p-6 sm:p-8 overflow-hidden shadow-2xl">
        <div className="absolute top-0 right-0 -mt-10 -mr-10 w-72 h-72 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 left-0 -mb-10 -ml-10 w-72 h-72 bg-purple-500/10 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-500/20 border border-indigo-500/40 text-indigo-300 text-xs font-semibold">
              <Megaphone className="w-3.5 h-3.5" />
              <span>Aura Ad Studio — محرك الإنتاج الإعلاني التجاري بالذكاء الاصطناعي</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
              حول فكرة عملك إلى حملة إعلانية مذهلة في ثوانٍ
            </h1>
            <p className="text-sm text-slate-300 max-w-2xl">
              استوديو متكامل يجمع استراتيجيات التسويق الاحترافية، توليد التصاميم البصرية عالية
              الجودة، طباعة النصوص العربية بدقة، وإنتاج الفيديوهات التجارية المتحركة.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 bg-slate-900/90 border border-slate-800 p-1.5 rounded-2xl">
            <button
              type="button"
              onClick={() => setStep("brief")}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                step === "brief"
                  ? "bg-indigo-600 text-white shadow-lg shadow-indigo-600/30"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              1. الموجز الإعلاني
            </button>
            <button
              type="button"
              onClick={() => strategy && setStep("strategy")}
              disabled={!strategy}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                step === "strategy"
                  ? "bg-indigo-600 text-white shadow-lg shadow-indigo-600/30"
                  : "text-slate-400 hover:text-white disabled:opacity-40"
              }`}
            >
              2. الاستراتيجية
            </button>
            <button
              type="button"
              onClick={() => adImageUrl && setStep("visuals")}
              disabled={!adImageUrl}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                step === "visuals"
                  ? "bg-indigo-600 text-white shadow-lg shadow-indigo-600/30"
                  : "text-slate-400 hover:text-white disabled:opacity-40"
              }`}
            >
              3. التصميم والنصوص
            </button>
            <button
              type="button"
              onClick={() => adImageUrl && setStep("video")}
              disabled={!adImageUrl}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                step === "video"
                  ? "bg-indigo-600 text-white shadow-lg shadow-indigo-600/30"
                  : "text-slate-400 hover:text-white disabled:opacity-40"
              }`}
            >
              4. الفيديو الإعلاني
            </button>
          </div>
        </div>
      </div>

      {generationError && (
        <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs font-semibold flex items-center gap-2">
          <span>{generationError}</span>
        </div>
      )}

      {/* Step 1: Universal Advertising Brief */}
      {step === "brief" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2 space-y-6">
            <div className="rounded-3xl border border-slate-800 bg-slate-900/90 p-6 sm:p-8 space-y-6">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="p-2.5 rounded-xl bg-indigo-500/10 border border-indigo-500/30 text-indigo-400">
                    <Target className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-lg font-bold text-white">
                      الموجز الإعلاني التجاري (Universal Ad Brief)
                    </h2>
                    <p className="text-xs text-slate-400">
                      أدخل تفاصيل مشروعك أو خدمتك وسيقوم الذكاء الاصطناعي ببناء الحملة
                    </p>
                  </div>
                </div>
              </div>

              {/* Stacked responsive grid to prevent text cut-off */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    اسم النشاط التجاري أو العلامة
                  </label>
                  <input
                    type="text"
                    value={brief.brandName}
                    onChange={(e) => setBrief({ ...brief, brandName: e.target.value })}
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-2.5 text-sm text-white focus:border-indigo-500 focus:outline-none"
                    placeholder="مثال: عيادات ابتسامة النخبة"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    تصنيف النشاط
                  </label>
                  <select
                    value={brief.category}
                    onChange={(e) => handleCategorySelect(e.target.value)}
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-2.5 text-sm text-white focus:border-indigo-500 focus:outline-none"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.nameAr}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  العرض الرئيسي أو الميزة التنافسية
                </label>
                <textarea
                  rows={2}
                  value={brief.offer}
                  onChange={(e) => setBrief({ ...brief, offer: e.target.value })}
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-2.5 text-sm text-white focus:border-indigo-500 focus:outline-none resize-none"
                  placeholder="مثال: خصم 30% على زراعة الأسنان مع استشارة مجانية"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    الجمهور المستهدف
                  </label>
                  <input
                    type="text"
                    value={brief.targetAudience}
                    onChange={(e) => {
                      setAutoFilledFields((prev) => ({ ...prev, targetAudience: false }));
                      setBrief({ ...brief, targetAudience: e.target.value });
                    }}
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-2.5 text-sm text-white focus:border-indigo-500 focus:outline-none"
                    placeholder="مثال: المهتمون بالعناية بالأسنان في الرياض"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    المنطقة الجغرافية
                  </label>
                  <input
                    type="text"
                    value={brief.location}
                    onChange={(e) => setBrief({ ...brief, location: e.target.value })}
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-2.5 text-sm text-white focus:border-indigo-500 focus:outline-none"
                    placeholder="مثال: الرياض، السعودية"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    الهدف الإعلاني
                  </label>
                  <input
                    type="text"
                    value={brief.objective}
                    onChange={(e) => {
                      setAutoFilledFields((prev) => ({ ...prev, objective: false }));
                      setBrief({ ...brief, objective: e.target.value });
                    }}
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-2.5 text-sm text-white focus:border-indigo-500 focus:outline-none"
                    placeholder="زيادة المبيعات / الحجوزات"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    نص زر التفاعل (CTA)
                  </label>
                  <input
                    type="text"
                    value={brief.ctaText}
                    onChange={(e) => {
                      setAutoFilledFields((prev) => ({ ...prev, ctaText: false }));
                      setBrief({ ...brief, ctaText: e.target.value });
                    }}
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-2.5 text-sm text-white focus:border-indigo-500 focus:outline-none"
                    placeholder="احجز موعدك الآن"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    معلومات التواصل
                  </label>
                  <input
                    type="text"
                    value={brief.contactInfo}
                    onChange={(e) => setBrief({ ...brief, contactInfo: e.target.value })}
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-2.5 text-sm text-white focus:border-indigo-500 focus:outline-none"
                    placeholder="رقم الهاتف أو الموقع"
                  />
                </div>
              </div>

              {/* Optional Product Photo Upload in Step 1 with Preview */}
              <div className="space-y-2 pt-2 border-t border-slate-800">
                <label className="block text-xs font-medium text-slate-300">
                  صورة المنتج (اختياري - لتملأ كامل البوستر في الخطوة 3)
                </label>
                <div
                  onClick={() => fileInputRef.current?.click()}
                  className="border-2 border-dashed border-slate-700 hover:border-indigo-500 rounded-2xl p-4 text-center cursor-pointer transition bg-slate-950/60 flex items-center justify-center gap-4"
                >
                  {productPhoto ? (
                    <div className="flex items-center gap-3">
                      <img
                        src={productPhoto}
                        alt="Product Preview"
                        className="w-12 h-12 object-cover rounded-xl border border-slate-700"
                      />
                      <span className="text-xs text-emerald-400 font-medium">
                        تم رفع صورة المنتج بنجاح (جاهزة للاستخدام)
                      </span>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2 text-slate-400 text-xs">
                      <Upload className="w-4 h-4 text-indigo-400" />
                      <span>اضغط لرفع صورة المنتج (معاينة فورية)</span>
                    </div>
                  )}
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      const reader = new FileReader();
                      reader.onload = (evt) => setProductPhoto(evt.target?.result as string);
                      reader.readAsDataURL(file);
                    }}
                    className="hidden"
                  />
                </div>
              </div>

              <div className="pt-4 flex justify-end">
                <button
                  type="button"
                  onClick={handleGenerateStrategy}
                  disabled={generatingStrategy}
                  className="px-6 py-3 rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white font-bold text-sm shadow-lg shadow-indigo-600/30 flex items-center gap-2 transition cursor-pointer disabled:opacity-50"
                >
                  {generatingStrategy ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>جاري تحليل استراتيجية الحملة...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4" />
                      <span>توليد الاستراتيجية والنصوص الإعلانية</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>

          <div className="space-y-6">
            <div className="rounded-3xl border border-slate-800 bg-slate-900/90 p-6 space-y-4">
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <Palette className="w-4 h-4 text-indigo-400" />
                <span>إرشادات الجودة الإعلانية</span>
              </h3>
              <ul className="space-y-3 text-xs text-slate-300 leading-relaxed">
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <span>
                    <strong>فصل الرؤية البصرية عن النصوص:</strong> يتم توليد صور عالية الجودة خالية
                    من التشوهات، بينما تتكفل طبقة التصميم برسم النصوص العربية بوضوح.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <span>
                    <strong>هندسة الإعلانات:</strong> بناء الخطاف (Hook)، والعنوان الجذاب، والنداء
                    للتفاعل (CTA) بناءً على أحدث معايير التسويق الرقمي.
                  </span>
                </li>
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* Step 2: AI Strategy & Copywriting */}
      {step === "strategy" && strategy && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2 space-y-6">
            <div className="rounded-3xl border border-slate-800 bg-slate-900/90 p-6 sm:p-8 space-y-6">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="p-2.5 rounded-xl bg-purple-500/10 border border-purple-500/30 text-purple-400">
                    <Wand2 className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-lg font-bold text-white">الاستراتيجية الإعلانية والنصوص</h2>
                    <p className="text-xs text-slate-400">
                      تم توليد الاستراتيجية التسويقية المخصصة لعملك
                    </p>
                  </div>
                </div>
              </div>

              <div className="space-y-4">
                <div className="p-4 rounded-2xl border border-slate-800 bg-slate-950/60 space-y-2">
                  <span className="text-[11px] font-mono text-indigo-400 uppercase font-bold">
                    مفهوم الحملة
                  </span>
                  <p className="text-xs text-slate-200 leading-relaxed">{strategy.concept}</p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="p-4 rounded-2xl border border-slate-800 bg-slate-950/60 space-y-1">
                    <span className="text-[11px] font-mono text-purple-400 uppercase font-bold">
                      الزاوية التسويقية
                    </span>
                    <p className="text-xs text-slate-200">{strategy.angle}</p>
                  </div>
                  <div className="p-4 rounded-2xl border border-slate-800 bg-slate-950/60 space-y-1">
                    <span className="text-[11px] font-mono text-emerald-400 uppercase font-bold">
                      الخطاف (Hook)
                    </span>
                    <p className="text-xs text-slate-200">{strategy.hook}</p>
                  </div>
                </div>

                <div className="p-5 rounded-2xl border border-indigo-500/30 bg-indigo-500/10 space-y-3">
                  <span className="text-[11px] font-mono text-indigo-300 uppercase font-bold">
                    النصوص المقترحة للإعلان
                  </span>
                  <div className="space-y-2">
                    <input
                      type="text"
                      value={strategy.headline}
                      onChange={(e) => setStrategy({ ...strategy, headline: e.target.value })}
                      className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-sm font-bold text-white"
                      placeholder="العنوان الرئيسي"
                    />
                    <textarea
                      rows={2}
                      value={strategy.bodyCopy}
                      onChange={(e) => setStrategy({ ...strategy, bodyCopy: e.target.value })}
                      className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-200 resize-none"
                      placeholder="نص الإعلان"
                    />
                  </div>
                </div>
              </div>

              <div className="pt-4 flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setStep("brief")}
                  className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold transition"
                >
                  الرجوع لتعديل الموجز
                </button>

                <button
                  type="button"
                  onClick={handleProceedToVisuals}
                  disabled={generatingImage}
                  className="px-6 py-3 rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white font-bold text-sm shadow-lg shadow-indigo-600/30 flex items-center gap-2 transition cursor-pointer disabled:opacity-50"
                >
                  {generatingImage ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>جاري إعداد التصميم الإعلاني...</span>
                    </>
                  ) : (
                    <>
                      <ImageIcon className="w-4 h-4" />
                      <span>
                        {productPhoto
                          ? "عرض المنتج مع إطار الإعلان"
                          : "توليد التصميم البصري للإعلان"}
                      </span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>

          <div className="space-y-6">
            <div className="rounded-3xl border border-slate-800 bg-slate-900/90 p-6 space-y-4">
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <Target className="w-4 h-4 text-indigo-400" />
                <span>الاتجاه البصري المقترح</span>
              </h3>
              <p className="text-xs text-slate-300 leading-relaxed bg-slate-950 p-4 rounded-2xl border border-slate-800">
                {strategy.visualDirection}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Step 3: Visual Poster Design & Arabic Typography */}
      {step === "visuals" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2 space-y-6">
            <div className="rounded-3xl border border-slate-800 bg-slate-900/90 p-6 sm:p-8 space-y-6">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400">
                    <ImageIcon className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-lg font-bold text-white">التصميم البصري وطباعة النصوص</h2>
                    <p className="text-xs text-slate-400">
                      معاينة البوستر الإعلاني مع طبقة النصوص العربية المتصلة
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {(["1:1", "4:5", "9:16"] as const).map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setAspectRatio(r)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                        aspectRatio === r
                          ? "bg-indigo-600 text-white"
                          : "bg-slate-800 text-slate-400 hover:text-white"
                      }`}
                    >
                      {r}
                    </button>
                  ))}
                </div>
              </div>

              {savedNotice && (
                <div className="p-3 rounded-xl border border-emerald-500/40 bg-emerald-500/10 text-xs text-emerald-300 flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{savedNotice}</span>
                </div>
              )}

              {/* Zoom & Pan Controls for Product Photo */}
              {productPhoto && adImageUrl === productPhoto && (
                <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-bold text-slate-200 flex items-center gap-2">
                      <ZoomIn className="w-4 h-4 text-indigo-400" />
                      <span>تحكم بموضع وزوم صورة المنتج</span>
                    </h4>
                    <button
                      type="button"
                      onClick={() => {
                        setPhotoZoom(1);
                        setPhotoPanX(0);
                        setPhotoPanY(0);
                      }}
                      className="text-[11px] text-indigo-400 underline cursor-pointer"
                    >
                      إعادة ضبط
                    </button>
                  </div>
                  <div className="space-y-2 text-xs">
                    <div className="flex justify-between text-slate-400">
                      <span>التقريب (Zoom): {photoZoom.toFixed(1)}x</span>
                    </div>
                    <input
                      type="range"
                      min="1"
                      max="2.5"
                      step="0.1"
                      value={photoZoom}
                      onChange={(e) => setPhotoZoom(parseFloat(e.target.value))}
                      className="w-full accent-indigo-500 cursor-pointer"
                    />
                    <div className="grid grid-cols-2 gap-3 pt-1">
                      <div>
                        <label className="text-[10px] text-slate-400 block mb-1">
                          إزاحة أفقية (X)
                        </label>
                        <input
                          type="range"
                          min="-150"
                          max="150"
                          value={photoPanX}
                          onChange={(e) => setPhotoPanX(parseInt(e.target.value))}
                          className="w-full accent-indigo-500 cursor-pointer"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] text-slate-400 block mb-1">
                          إزاحة رأسية (Y)
                        </label>
                        <input
                          type="range"
                          min="-150"
                          max="150"
                          value={photoPanY}
                          onChange={(e) => setPhotoPanY(parseInt(e.target.value))}
                          className="w-full accent-indigo-500 cursor-pointer"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Poster Preview */}
              <div className="relative w-full rounded-2xl overflow-hidden border border-slate-800 bg-black aspect-square flex items-center justify-center group shadow-2xl">
                {adImageUrl && (
                  <div className="absolute top-3 left-3 z-30 opacity-100 md:opacity-0 md:group-hover:opacity-100 transition">
                    <button
                      type="button"
                      onClick={async (e) => {
                        e.stopPropagation();
                        const dataUrl = await generateFlattenedAdCanvas();
                        handleShareMedia(
                          dataUrl,
                          `aura-ad-${aspectRatio.replace(":", "-")}-${Date.now()}.png`,
                          "image",
                        );
                      }}
                      className="p-2.5 rounded-xl bg-black/80 hover:bg-black text-white shadow-xl backdrop-blur-md border border-white/20 flex items-center gap-1.5 text-xs font-bold cursor-pointer transition"
                      title="مشاركة الصورة"
                    >
                      <Share2 className="w-4 h-4 text-indigo-400" />
                      <span className="hidden sm:inline">مشاركة</span>
                    </button>
                  </div>
                )}
                {adImageUrl ? (
                  <>
                    {productPhoto && adImageUrl === productPhoto ? (
                      <div className="absolute inset-0 overflow-hidden bg-black flex items-center justify-center">
                        <img
                          src={productPhoto}
                          alt="Product Cover"
                          style={{
                            transform: `scale(${photoZoom}) translate(${photoPanX}px, ${photoPanY}px)`,
                            transformOrigin: "center center",
                          }}
                          className="w-full h-full object-cover transition-transform duration-75"
                        />
                      </div>
                    ) : (
                      <img
                        src={adImageUrl}
                        alt="Ad Visual"
                        className="w-full h-full object-cover"
                      />
                    )}

                    {/* Top Soft Dark Gradient & Headline / Offer */}
                    <div
                      className="absolute top-0 inset-x-0 h-48 bg-gradient-to-b from-black/90 via-black/50 to-transparent p-6 flex flex-col justify-start z-20"
                      dir="rtl"
                    >
                      <div className="flex items-center justify-between mb-2">
                        <input
                          type="text"
                          value={badgeText}
                          onChange={(e) => setBadgeText(e.target.value)}
                          className="px-3 py-1 rounded-full bg-indigo-600/90 text-white text-[11px] font-bold shadow-md w-36 border-0 focus:outline-none text-center"
                        />
                        <span className="text-xs font-extrabold text-white/90 bg-black/50 px-3 py-1 rounded-lg backdrop-blur-md">
                          {brief.brandName || "العلامة التجارية"}
                        </span>
                      </div>
                      <div className="space-y-1 text-center max-w-lg mx-auto">
                        <h3 className="text-lg sm:text-xl font-black text-white drop-shadow-lg">
                          {strategy?.headline}
                        </h3>
                        <p className="text-sm sm:text-base font-extrabold text-amber-300 drop-shadow-md">
                          {brief.offer}
                        </p>
                      </div>
                    </div>

                    {/* Bottom Soft Dark Gradient & CTA / Contact */}
                    <div
                      className="absolute bottom-0 inset-x-0 h-32 bg-gradient-to-t from-black/90 via-black/50 to-transparent p-6 flex items-end justify-between z-20"
                      dir="rtl"
                    >
                      {brief.contactInfo?.trim() ? (
                        <span className="text-xs font-bold text-amber-300 bg-black/60 px-3 py-1.5 rounded-xl backdrop-blur-md">
                          {brief.contactInfo}
                        </span>
                      ) : (
                        <span />
                      )}
                      <span className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-extrabold text-xs shadow-xl">
                        {brief.ctaText || "اطلب الآن"}
                      </span>
                    </div>
                  </>
                ) : (
                  <Loader2 className="w-8 h-8 animate-spin text-indigo-400" />
                )}
              </div>

              <div className="pt-4 flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setStep("strategy")}
                  className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold transition"
                >
                  الرجوع للاستراتيجية
                </button>

                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={handleDownloadFlattenedImage}
                    className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold flex items-center gap-2 transition shadow-lg shadow-indigo-600/30"
                  >
                    <Download className="w-4 h-4" />
                    <span>تنزيل الإعلان المدمج (PNG)</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleSaveToGallery}
                    className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold flex items-center gap-2 transition"
                  >
                    <Layers className="w-4 h-4 text-indigo-400" />
                    <span>حفظ بالمعرض</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleTransitionToVideoStudio}
                    className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-500 hover:to-pink-500 text-white text-xs font-bold flex items-center gap-2 transition shadow-lg shadow-purple-600/30 cursor-pointer"
                  >
                    <Video className="w-4 h-4" />
                    <span>تحويل إلى فيديو تجاري</span>
                  </button>
                </div>
              </div>
            </div>
          </div>

          <div className="space-y-6">
            <div className="rounded-3xl border border-slate-800 bg-slate-900/90 p-6 space-y-4">
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <Share2 className="w-4 h-4 text-emerald-400" />
                <span>جاهز للنشر</span>
              </h3>
              <p className="text-xs text-slate-300 leading-relaxed">
                يتم تصدير الإعلان كملف PNG مسطح واحد بدقة 1080px+ يتضمن صورة المنتج مع أدوات التقريب
                والإزاحة، بالإضافة إلى طبقة النصوص العربية المتصلة في الأعلى والأسفل.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Step 4: Animated Video Commercial Studio */}
      {step === "video" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2 space-y-6">
            <div className="rounded-3xl border border-slate-800 bg-slate-900/90 p-6 sm:p-8 space-y-6">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="p-2.5 rounded-xl bg-purple-500/10 border border-purple-500/30 text-purple-400">
                    <Video className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-lg font-bold text-white">استوديو الفيديو التجاري</h2>
                    <p className="text-xs text-slate-400">
                      اختر بين خيار الفيديو المجاني أو استوديو الذكاء الاصطناعي
                    </p>
                  </div>
                </div>

                {/* Sub-tabs: Free Video vs AI Video */}
                <div className="flex items-center gap-2 bg-slate-950 p-1.5 rounded-2xl border border-slate-800">
                  <button
                    type="button"
                    onClick={() => setFreeVideoTab("free")}
                    className={`px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                      freeVideoTab === "free"
                        ? "bg-purple-600 text-white shadow-lg shadow-purple-600/30"
                        : "text-slate-400 hover:text-white"
                    }`}
                  >
                    فيديو مجاني (متصفح)
                  </button>
                  <button
                    type="button"
                    onClick={() => setFreeVideoTab("ai")}
                    className={`px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                      freeVideoTab === "ai"
                        ? "bg-indigo-600 text-white shadow-lg shadow-indigo-600/30"
                        : "text-slate-400 hover:text-white"
                    }`}
                  >
                    فيديو ذكي (Wan AI)
                  </button>
                </div>
              </div>

              {freeVideoTab === "free" ? (
                <div className="space-y-6">
                  <div className="p-5 rounded-2xl bg-purple-950/20 border border-purple-500/30 space-y-4">
                    <h3 className="text-sm font-bold text-purple-300 flex items-center gap-2">
                      <Sparkles className="w-4 h-4" />
                      <span>إعدادات الفيديو المجاني (محلي بالكامل عبر المتصفح)</span>
                    </h3>
                    <p className="text-xs text-slate-300 leading-relaxed">
                      يتم دمج صورة المنتج والنصوص العربية المتصلة مباشرة عبر الـ Canvas وتسجيل
                      الحركة بالمتصفح دون أي تكاليف أو استدعاءات خارجية.
                    </p>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      {/* Ratio */}
                      <div>
                        <label className="block text-xs font-medium text-slate-300 mb-1.5">
                          مقاس الفيديو
                        </label>
                        <div className="flex gap-2">
                          {(["1:1", "4:5", "9:16"] as const).map((r) => (
                            <button
                              key={r}
                              type="button"
                              onClick={() => setFreeVideoRatio(r)}
                              className={`flex-1 py-2 rounded-xl text-xs font-bold transition ${
                                freeVideoRatio === r
                                  ? "bg-purple-600 text-white"
                                  : "bg-slate-900 text-slate-400 border border-slate-700 hover:text-white"
                              }`}
                            >
                              {r}
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* Duration */}
                      <div>
                        <label className="block text-xs font-medium text-slate-300 mb-1.5">
                          مدة الفيديو (ثوانٍ)
                        </label>
                        <div className="flex gap-2">
                          {[6, 10, 15].map((d) => (
                            <button
                              key={d}
                              type="button"
                              onClick={() => setFreeVideoDuration(d)}
                              className={`flex-1 py-2 rounded-xl text-xs font-bold transition ${
                                freeVideoDuration === d
                                  ? "bg-purple-600 text-white"
                                  : "bg-slate-900 text-slate-400 border border-slate-700 hover:text-white"
                              }`}
                            >
                              {d}ث
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* Motion Preset */}
                      <div>
                        <label className="block text-xs font-medium text-slate-300 mb-1.5">
                          تأثير الحركة
                        </label>
                        <select
                          value={freeVideoMotion}
                          onChange={(e) =>
                            setFreeVideoMotion(
                              e.target.value as "zoom-in" | "zoom-out" | "pan" | "sweep",
                            )
                          }
                          className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white focus:outline-none"
                        >
                          <option value="zoom-in">تكبير بطيء (Slow Zoom In)</option>
                          <option value="zoom-out">تصغير بطيء (Slow Zoom Out)</option>
                          <option value="pan">حركة بانورامية (Pan)</option>
                          <option value="sweep">موجة ضوء ناعمة (Light Sweep)</option>
                        </select>
                      </div>
                    </div>

                    {/* Background Music Upload & Controls */}
                    <div className="pt-4 border-t border-purple-500/20 space-y-3">
                      <div className="flex items-center justify-between">
                        <label className="text-xs font-semibold text-purple-300">
                          الموسيقى الخلفية (MP3 أو WAV اختياري)
                        </label>
                        {bgMusicUrl && (
                          <button
                            type="button"
                            onClick={() => setBgMusicUrl(null)}
                            className="text-[11px] text-rose-400 underline cursor-pointer"
                          >
                            إزالة الموسيقى
                          </button>
                        )}
                      </div>

                      <div
                        onClick={() => musicInputRef.current?.click()}
                        className="border border-dashed border-purple-500/40 hover:border-purple-500 rounded-xl p-3 text-center cursor-pointer transition bg-purple-950/30 flex items-center justify-center gap-2 text-xs text-purple-200"
                      >
                        <Upload className="w-4 h-4" />
                        <span>
                          {bgMusicUrl
                            ? "تم اختيار ملف موسيقي (اضغط لتغييره)"
                            : "رفع ملف موسيقى MP3/WAV"}
                        </span>
                        <input
                          ref={musicInputRef}
                          type="file"
                          accept="audio/mp3,audio/wav,audio/*"
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (file) {
                              const url = URL.createObjectURL(file);
                              setBgMusicUrl(url);
                            }
                          }}
                          className="hidden"
                        />
                      </div>

                      {bgMusicUrl && (
                        <div className="space-y-3 bg-slate-950 p-3 rounded-xl border border-slate-800">
                          <div className="flex items-center justify-between">
                            <span className="text-[11px] text-slate-300">معاينة الصوت:</span>
                            <audio controls src={bgMusicUrl} className="h-8 w-48" />
                          </div>
                          <div className="grid grid-cols-2 gap-3">
                            <div>
                              <label className="text-[10px] text-slate-400 block mb-1">
                                وقت البدء (ثوانٍ): {bgMusicStartTime}ث
                              </label>
                              <input
                                type="range"
                                min="0"
                                max="30"
                                step="1"
                                value={bgMusicStartTime}
                                onChange={(e) => setBgMusicStartTime(parseInt(e.target.value))}
                                className="w-full accent-purple-500 cursor-pointer"
                              />
                            </div>
                            <div>
                              <label className="text-[10px] text-slate-400 block mb-1">
                                مستوى الصوت: {Math.round(bgMusicVolume * 100)}%
                              </label>
                              <input
                                type="range"
                                min="0"
                                max="1"
                                step="0.05"
                                value={bgMusicVolume}
                                onChange={(e) => setBgMusicVolume(parseFloat(e.target.value))}
                                className="w-full accent-purple-500 cursor-pointer"
                              />
                            </div>
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="pt-2 flex justify-end">
                      <button
                        type="button"
                        onClick={handleRecordFreeVideo}
                        disabled={isRecordingFree}
                        className="px-6 py-3 rounded-xl bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-500 hover:to-pink-500 text-white font-bold text-xs shadow-lg shadow-purple-600/30 flex items-center gap-2 transition cursor-pointer disabled:opacity-50"
                      >
                        {isRecordingFree ? (
                          <>
                            <Loader2 className="w-4 h-4 animate-spin" />
                            <span>جاري تسجيل الفيديو ({freeVideoProgress}%)...</span>
                          </>
                        ) : (
                          <>
                            <Video className="w-4 h-4" />
                            <span>بدء تسجيل الفيديو المجاني</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>

                  {freeVideoUrl && (
                    <div className="space-y-3 p-5 rounded-2xl bg-slate-950 border border-slate-800 relative group">
                      <div className="absolute top-8 left-8 z-30 opacity-100 md:opacity-0 md:group-hover:opacity-100 transition">
                        <button
                          type="button"
                          onClick={() =>
                            handleShareMedia(
                              freeVideoUrl,
                              `aura-free-video-${freeVideoRatio.replace(":", "-")}.${freeVideoFormatUsed.toLowerCase()}`,
                              "video",
                            )
                          }
                          className="p-2.5 rounded-xl bg-black/80 hover:bg-black text-white shadow-xl backdrop-blur-md border border-white/20 flex items-center gap-1.5 text-xs font-bold cursor-pointer transition"
                          title="مشاركة الفيديو"
                        >
                          <Share2 className="w-4 h-4 text-purple-400" />
                          <span className="hidden sm:inline">مشاركة</span>
                        </button>
                      </div>
                      <div className="flex items-center justify-between">
                        <h3 className="text-xs font-bold text-emerald-400">
                          الفيديو المجاني جاهز ✓ (تم التسجيل بصيغة {freeVideoFormatUsed})
                        </h3>
                        <span className="text-[11px] text-slate-400">متوافق تماماً مع متصفحك</span>
                      </div>
                      <video
                        controls
                        src={freeVideoUrl}
                        className="w-full rounded-2xl border border-slate-800 shadow-2xl aspect-video bg-black"
                      />
                      <div className="flex justify-end">
                        <a
                          href={freeVideoUrl}
                          download={`aura-free-video-${freeVideoRatio.replace(":", "-")}.${freeVideoFormatUsed.toLowerCase()}`}
                          className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center gap-2 transition shadow-lg shadow-emerald-600/30"
                        >
                          <Download className="w-4 h-4" />
                          <span>تنزيل الفيديو التجاري ({freeVideoFormatUsed})</span>
                        </a>
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div className="space-y-6">
                  {/* Storyboard table */}
                  <div className="space-y-3">
                    <h3 className="text-xs font-bold text-slate-300">
                      السيناريو الإعلاني (Storyboard)
                    </h3>
                    {storyboard.map((sc, idx) => (
                      <div
                        key={idx}
                        className="p-4 rounded-2xl border border-slate-800 bg-slate-950/70 space-y-3"
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-indigo-400">
                            المشهد {sc.sceneNumber} ({sc.duration} ثوانٍ)
                          </span>
                          <input
                            type="text"
                            value={sc.onScreenText}
                            onChange={(e) => {
                              const updated = [...storyboard];
                              updated[idx].onScreenText = e.target.value;
                              setStoryboard(updated);
                            }}
                            className="bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1 text-xs text-white w-48"
                            placeholder="النص على الشاشة"
                          />
                        </div>
                        <p className="text-xs text-slate-300">{sc.visualDesc}</p>
                        <div className="flex items-center gap-4 text-[11px] text-slate-400">
                          <span>
                            التعليق الصوتي: <strong>{sc.voiceover}</strong>
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>

                  {generatingVideo && (
                    <div className="space-y-2 p-4 rounded-2xl border border-indigo-500/30 bg-indigo-500/10 text-center">
                      <Loader2 className="w-6 h-6 animate-spin text-indigo-400 mx-auto" />
                      <p className="text-xs font-medium text-indigo-200">
                        جاري توليد وتحريك الفيديو التجاري عبر محرك Wan 2.2 ({videoProgress}%)...
                      </p>
                    </div>
                  )}

                  {videoUrl && (
                    <div className="space-y-3 relative group">
                      <div className="absolute top-3 left-3 z-30 opacity-100 md:opacity-0 md:group-hover:opacity-100 transition">
                        <button
                          type="button"
                          onClick={() =>
                            handleShareMedia(
                              videoUrl,
                              `aura-ad-commercial-${Date.now()}.mp4`,
                              "video",
                            )
                          }
                          className="p-2.5 rounded-xl bg-black/80 hover:bg-black text-white shadow-xl backdrop-blur-md border border-white/20 flex items-center gap-1.5 text-xs font-bold cursor-pointer transition"
                          title="مشاركة الفيديو"
                        >
                          <Share2 className="w-4 h-4 text-indigo-400" />
                          <span className="hidden sm:inline">مشاركة</span>
                        </button>
                      </div>
                      <h3 className="text-xs font-bold text-emerald-400">
                        الفيديو التجاري الجاهز ✓
                      </h3>
                      <video
                        controls
                        src={videoUrl}
                        className="w-full rounded-2xl border border-slate-800 shadow-2xl aspect-video bg-black"
                      />
                      <div className="flex justify-end">
                        <a
                          href={videoUrl}
                          download={`aura-ad-commercial-${Date.now()}.mp4`}
                          className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center gap-2 transition"
                        >
                          <Download className="w-4 h-4" />
                          <span>تحميل الفيديو التجاري</span>
                        </a>
                      </div>
                    </div>
                  )}

                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={handleGenerateVideoAd}
                      disabled={generatingVideo}
                      className="px-6 py-3 rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white font-bold text-sm shadow-lg shadow-indigo-600/30 flex items-center gap-2 transition cursor-pointer disabled:opacity-50"
                    >
                      {generatingVideo ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          <span>جاري إنتاج الفيديو...</span>
                        </>
                      ) : (
                        <>
                          <Video className="w-4 h-4" />
                          <span>بدء إنتاج وتحريك الفيديو التجاري (Wan AI)</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              )}

              <div className="pt-4 flex items-center justify-between border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setStep("visuals")}
                  className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold transition"
                >
                  الرجوع للتصميم الثابت
                </button>
              </div>
            </div>
          </div>

          <div className="space-y-6">
            <div className="rounded-3xl border border-slate-800 bg-slate-900/90 p-6 space-y-4">
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <Share2 className="w-4 h-4 text-emerald-400" />
                <span>جاهز للتسويق والنشر</span>
              </h3>
              <p className="text-xs text-slate-300 leading-relaxed">
                استخدم خيار الفيديو المجاني لتسجيل الفيديو فورياً وبدون أي قيود عبر متصفحك، أو
                استمتع بإنتاج الفيديو السينمائي عبر الذكاء الاصطناعي.
              </p>
            </div>
          </div>
        </div>
      )}

      {shareMenuMedia && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          dir="rtl"
        >
          <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 max-w-md w-full space-y-5 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <Share2 className="w-5 h-5 text-indigo-400" />
                <span>تم تنزيل الملف بنجاح</span>
              </h3>
              <button
                type="button"
                onClick={() => setShareMenuMedia(null)}
                className="text-slate-400 hover:text-white text-xs font-bold cursor-pointer"
              >
                ✕ إغلاق
              </button>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              نظرًا لعدم دعم متصفحك للمشاركة المباشرة للملفات، تم تنزيل الملف على جهازك. اختر المنصة
              أدناه للرفع اليدوي:
            </p>
            <div className="grid grid-cols-2 gap-3">
              <a
                href="https://www.instagram.com"
                target="_blank"
                rel="noreferrer"
                className="p-3 rounded-xl bg-pink-600/20 border border-pink-500/30 hover:bg-pink-600/30 text-pink-300 text-xs font-bold flex items-center justify-center gap-2 transition"
              >
                إنستغرام (Instagram)
              </a>
              <a
                href="https://www.facebook.com"
                target="_blank"
                rel="noreferrer"
                className="p-3 rounded-xl bg-blue-600/20 border border-blue-500/30 hover:bg-blue-600/30 text-blue-300 text-xs font-bold flex items-center justify-center gap-2 transition"
              >
                فيسبوك (Facebook)
              </a>
              <a
                href="https://www.tiktok.com"
                target="_blank"
                rel="noreferrer"
                className="p-3 rounded-xl bg-slate-800 border border-slate-700 hover:bg-slate-700 text-white text-xs font-bold flex items-center justify-center gap-2 transition"
              >
                تيك توك (TikTok)
              </a>
              <a
                href="https://www.youtube.com"
                target="_blank"
                rel="noreferrer"
                className="p-3 rounded-xl bg-rose-600/20 border border-rose-500/30 hover:bg-rose-600/30 text-rose-300 text-xs font-bold flex items-center justify-center gap-2 transition"
              >
                يوتيوب (YouTube)
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
