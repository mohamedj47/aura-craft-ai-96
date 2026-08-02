import { createFileRoute, Link } from "@tanstack/react-router";
import { useState, useRef, useCallback, useEffect } from "react";
import { Download, ArrowLeft, Upload, Zap, Activity, Terminal } from "lucide-react";
import artifactHands from "@/assets/artifact-hands.jpg";
import artifactTexture from "@/assets/artifact-texture.jpg";
import artifactNoise from "@/assets/artifact-noise.jpg";

export const Route = createFileRoute("/enhance")({
  head: () => ({
    meta: [
      { title: "4K Enhancement Lab — AuraCraft.ai" },
      {
        name: "description",
        content:
          "Enhance AI-generated images to simulated 4K UHD quality with artifact correction, denoising, and edge sharpening.",
      },
      { property: "og:title", content: "4K Enhancement Lab — AuraCraft.ai" },
      {
        property: "og:description",
        content: "Neural super-resolution simulator. Correct artifacts, upscale to 4K, and export.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: EnhanceLab,
});

const SAMPLE_IMAGES = [
  { src: artifactHands, label: "Portrait Artifacts" },
  { src: artifactTexture, label: "Blurred Texture" },
  { src: artifactNoise, label: "Noise & Banding" },
];

type LogEntry = { ts: number; msg: string };

function EnhanceLab() {
  const [imageSrc, setImageSrc] = useState<string | null>(null);
  const [denoise, setDenoise] = useState(50);
  const [artifactFix, setArtifactFix] = useState(60);
  const [sharpen, setSharpen] = useState(40);
  const [processing, setProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [enhanced, setEnhanced] = useState(false);
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [sliderPos, setSliderPos] = useState(50);
  const [ssim, setSsim] = useState(0);
  const [psnr, setPsnr] = useState(0);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const originalCanvasRef = useRef<HTMLCanvasElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const logRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (logRef.current) logRef.current.scrollTop = logRef.current.scrollHeight;
  }, [logs]);

  const addLog = useCallback((msg: string) => {
    setLogs((prev) => [...prev, { ts: Date.now(), msg }]);
  }, []);

  const loadImage = useCallback(
    (src: string) => {
      setEnhanced(false);
      setProgress(0);
      setLogs([]);
      setSsim(0);
      setPsnr(0);
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.onload = () => {
        // draw original
        const origCanvas = originalCanvasRef.current;
        const canvas = canvasRef.current;
        if (!origCanvas || !canvas) return;
        origCanvas.width = img.width;
        origCanvas.height = img.height;
        canvas.width = img.width;
        canvas.height = img.height;
        const octx = origCanvas.getContext("2d")!;
        octx.drawImage(img, 0, 0);
        const ctx = canvas.getContext("2d")!;
        ctx.drawImage(img, 0, 0);
        setImageSrc(src);
      };
      img.src = src;
    },
    [],
  );

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => loadImage(reader.result as string);
    reader.readAsDataURL(file);
  };

  const applyEnhancement = useCallback(async () => {
    const canvas = canvasRef.current;
    const origCanvas = originalCanvasRef.current;
    if (!canvas || !origCanvas) return;

    setProcessing(true);
    setEnhanced(false);
    setProgress(0);
    setLogs([]);

    const steps = [
      "[INIT] Loading Sub-Pixel Convolutional Layer weights...",
      "[PROC] Applying bicubic kernel interpolation (4× upscale tensor)...",
      `[PROC] Denoise strength: ${denoise}% — Gaussian NLM filter active...`,
      `[PROC] Artifact correction level: ${artifactFix}% — localized GAN inpainting...`,
      `[PROC] Edge sharpening: ${sharpen}% — Laplacian pyramid reconstruction...`,
      "[CALC] Computing SSIM structural similarity map...",
      "[CALC] Computing PSNR peak signal-to-noise ratio...",
      "[DONE] 4K UHD reconstruction