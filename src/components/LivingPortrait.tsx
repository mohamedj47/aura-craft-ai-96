import { useCallback, useEffect, useRef, useState, type ChangeEvent } from "react";
import { motion } from "motion/react";
import { Upload, Video, Square, Download, Loader2 } from "lucide-react";

/**
 * LivingPortrait — Canvas-based portrait animator.
 *
 * Effects:
 * 1. Breathing: sinusoidal Y-axis mesh distortion.
 * 2. Micro-nystagmus: tiny jitter in the eye zone.
 * 3. Subsurface scattering: pulsing warm overlay.
 * 4. Parallax head tracking on mouse hover.
 * 5. MediaRecorder export to .webm (browser-native).
 */

const GRID = 20; // mesh grid divisions

export default function LivingPortrait() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const imageRef = useRef<HTMLImageElement | null>(null);
  const animRef = useRef<number>(0);
  const mouseRef = useRef({ x: 0.5, y: 0.5 });
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  const [imageSrc, setImageSrc] = useState<string | null>(null);
  const [recording, setRecording] = useState(false);
  const [exporting, setExporting] = useState(false);

  // --- File loading ---
  const loadFile = (file?: File) => {
    if (!file?.type.startsWith("image/")) return;
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      imageRef.current = img;
      setImageSrc(url);
    };
    img.src = url;
  };

  const onFileChange = (e: ChangeEvent<HTMLInputElement>) => loadFile(e.target.files?.[0]);

  // --- Animation loop ---
  const draw = useCallback((time: number) => {
    const canvas = canvasRef.current;
    const img = imageRef.current;
    if (!canvas || !img) { animRef.current = requestAnimationFrame(draw); return; }
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const W = canvas.width;
    const H = canvas.height;
    ctx.clearRect(0, 0, W, H);

    const t = time * 0.001;
    const mx = mouseRef.current.x;
    const my = mouseRef.current.y;

    // Parallax offset from mouse
    const parallaxX = (mx - 0.5) * 12;
    const parallaxY = (my - 0.5) * 8;

    // Draw mesh-distorted image (breathing + nystagmus)
    const cellW = W / GRID;
    const cellH = H / GRID;

    for (let row = 0; row < GRID; row++) {
      for (let col = 0; col < GRID; col++) {
        const sx = (col / GRID) * img.width;
        const sy = (row / GRID) * img.height;
        const sw = img.width / GRID;
        const sh = img.height / GRID;

        let dx = col * cellW + parallaxX;
        let dy = row * cellH + parallaxY;

        // Breathing: sinusoidal Y displacement stronger in mid-torso
        const breathAmp = 1.8 * Math.sin((row / GRID) * Math.PI);
        dy += Math.sin(t * 1.6) * breathAmp;

        // Micro-nystagmus in eye zone (rows 20-35% from top, cols 30-70%)
        const inEyeZone =
          row / GRID > 0.2 && row / GRID < 0.38 &&
          col / GRID > 0.3 && col / GRID < 0.7;
        if (inEyeZone) {
          dx += (Math.random() - 0.5) * 0.6;
          dy += (Math.random() - 0.5) * 0.4;
        }

        ctx.drawImage(img, sx, sy, sw, sh, dx, dy, cellW + 0.5, cellH + 0.5);
      }
    }

    // Subsurface scattering overlay — warm pulse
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

  // Resize canvas to container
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

  // Mouse tracking for parallax
  const onMouseMove = (e: React.MouseEvent) => {
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    mouseRef.current = {
      x: (e.clientX - rect.left) / rect.width,
      y: (e.clientY - rect.top) / rect.height,
    };
  };

  // --- Recording ---
  const startRecording = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    chunksRef.current = [];
    const stream = canvas.captureStream(60);
    const recorder = new MediaRecorder(stream, { mimeType: "video/webm; codecs=vp9" });
    recorder.ondataavailable = (e) => { if (e.data.size > 0) chunksRef.current.push(e.data); };
    recorder.onstop = () => {
      setExporting(true);
      const blob = new Blob(chunksRef.current, { type: "