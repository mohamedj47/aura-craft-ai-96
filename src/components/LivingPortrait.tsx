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
  const offscreenRef = useRef<OffscreenCanvas | null>(null);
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
      if (typeof OffscreenCanvas !== "undefined") {
        const offscreen = new OffscreenCanvas(img.naturalWidth, img.naturalHeight);
        const offscreenContext = offscreen.getContext("2d");
        offscreenContext?.drawImage(img, 0, 0);
        offscreenRef.current = offscreen;
      }
      setImageSrc(url);
    };
    img.src = url;
  };

  const onFileChange = (e: ChangeEvent<HTMLInputElement>) => loadFile(e.target.files?.[0]);

  // --- Animation loop ---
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

    // Parallax offset from mouse
    const parallaxX = (mx - 0.5) * 12;
    const parallaxY = (my - 0.5) * 8;

    // Draw mesh-distorted image (breathing + nystagmus)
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

        // Breathing: sinusoidal Y displacement stronger in mid-torso
        const breathAmp = 1.8 * Math.sin((row / GRID) * Math.PI);
        dy += Math.sin(t * 1.6) * breathAmp;

        // Micro-nystagmus in eye zone (rows 20-35% from top, cols 30-70%)
        const inEyeZone =
          row / GRID > 0.2 && row / GRID < 0.38 && col / GRID > 0.3 && col / GRID < 0.7;
        if (inEyeZone) {
          dx += (Math.random() - 0.5) * 0.6;
          dy += (Math.random() - 0.5) * 0.4;
        }

        ctx.drawImage(source, sx, sy, sw, sh, dx, dy, cellW + 0.5, cellH + 0.5);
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
    const preferredTypes = [
      "video/mp4;codecs=avc1",
      "video/mp4",
      "video/webm;codecs=vp9",
      "video/webm",
    ];
    const mimeType = preferredTypes.find((type) => MediaRecorder.isTypeSupported(type));
    const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
    recorder.ondataavailable = (e) => {
      if (e.data.size > 0) chunksRef.current.push(e.data);
    };
    recorder.onstop = () => {
      setExporting(true);
      const outputType = recorder.mimeType || "video/webm";
      const extension = outputType.includes("mp4") ? "mp4" : "webm";
      const blob = new Blob(chunksRef.current, { type: outputType });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `auracraft-living-portrait-${Date.now()}.${extension}`;
      anchor.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setExporting(false);
    };
    recorder.start();
    recorderRef.current = recorder;
    setRecording(true);
  };

  const stopRecording = () => {
    recorderRef.current?.stop();
    recorderRef.current?.stream.getTracks().forEach((track) => track.stop());
    setRecording(false);
  };

  return (
    <section className="border-t border-slate-800 pt-10">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="font-mono text-xs font-bold text-indigo-400">CANVAS LIFE SYNTHESIS</p>
          <h2 className="mt-1 text-2xl font-extrabold text-white">Living Portrait Engine</h2>
        </div>
        <span className="font-mono text-[10px] text-slate-500">60 FPS · CLIENT-SIDE</span>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_280px]">
        <div
          ref={containerRef}
          onMouseMove={onMouseMove}
          onMouseLeave={() => {
            mouseRef.current = { x: 0.5, y: 0.5 };
          }}
          className="relative aspect-[4/5] max-h-[680px] overflow-hidden rounded-2xl border border-slate-800 bg-slate-900"
        >
          <canvas ref={canvasRef} className="h-full w-full" />
          {!imageSrc && (
            <label className="absolute inset-0 flex cursor-pointer flex-col items-center justify-center gap-3 text-center">
              <span className="flex h-14 w-14 items-center justify-center rounded-xl border border-indigo-500/30 bg-indigo-500/10 text-indigo-400">
                <Upload className="h-6 w-6" />
              </span>
              <span className="text-sm font-bold text-slate-200">Upload a portrait to animate</span>
              <span className="text-xs text-slate-500">PNG, JPG or WEBP</span>
              <input type="file" accept="image/*" onChange={onFileChange} className="hidden" />
            </label>
          )}
          {recording && (
            <span className="absolute left-4 top-4 flex items-center gap-2 rounded-lg bg-slate-950/80 px-3 py-1.5 font-mono text-xs text-rose-400">
              <span className="h-2 w-2 animate-pulse rounded-full bg-rose-500" /> REC
            </span>
          )}
        </div>

        <aside className="h-fit space-y-4 rounded-2xl border border-slate-800 bg-slate-900 p-5">
          <div>
            <h3 className="text-sm font-bold text-white">Avatar Controller</h3>
            <p className="mt-1 text-xs leading-5 text-slate-500">
              Move your pointer across the portrait to direct the simulated head pose.
            </p>
          </div>
          {[
            "Sinusoidal breathing mesh",
            "Micro-nystagmus eye field",
            "Subsurface warmth pulse",
            "Pointer parallax tracking",
          ].map((label) => (
            <div
              key={label}
              className="flex items-center gap-2 border-b border-slate-800 pb-3 text-xs text-slate-300"
            >
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
              {label}
            </div>
          ))}
          <label className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-slate-700 px-4 py-2.5 text-xs font-bold text-slate-200 transition hover:border-indigo-500">
            <Upload className="h-4 w-4" /> Replace portrait
            <input type="file" accept="image/*" onChange={onFileChange} className="hidden" />
          </label>
          {!recording ? (
            <motion.button
              type="button"
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              onClick={startRecording}
              disabled={!imageSrc || exporting}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-3 text-xs font-bold text-white disabled:opacity-40"
            >
              {exporting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Video className="h-4 w-4" />
              )}
              Record Cinematic Video
            </motion.button>
          ) : (
            <motion.button
              type="button"
              whileTap={{ scale: 0.98 }}
              onClick={stopRecording}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-rose-600 px-4 py-3 text-xs font-bold text-white"
            >
              <Square className="h-4 w-4" /> Stop & Download
            </motion.button>
          )}
          <p className="flex items-center justify-center gap-1.5 text-center text-[10px] text-slate-500">
            <Download className="h-3 w-3" />
            MP4 when supported · WebM fallback
          </p>
        </aside>
      </div>
    </section>
  );
}
