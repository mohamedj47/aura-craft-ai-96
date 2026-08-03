import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { Lock, Mail, Download, Sparkles, Zap, Loader2, ScanLine, Video } from "lucide-react";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "AuraCraft.ai — AI Image Generation Studio" },
      {
        name: "description",
        content:
          "Generate stunning AI images instantly with AuraCraft.ai. Pick an aspect ratio, describe your idea, and craft visuals in seconds.",
      },
      { property: "og:title", content: "AuraCraft.ai — AI Image Generation Studio" },
      {
        property: "og:description",
        content: "Describe it, generate it, download it. AuraCraft.ai turns prompts into art.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

type Ratio = "1:1" | "16:9" | "9:16";

type CulturalBackground =
  | "Middle Eastern / Mediterranean"
  | "Egyptian"
  | "European"
  | "Latin American"
  | "African"
  | "Asian"
  | "Diverse";

const RATIOS: Record<Ratio, { width: number; height: number }> = {
  "1:1": { width: 1024, height: 1024 },
  "16:9": { width: 1024, height: 576 },
  "9:16": { width: 576, height: 1024 },
};

type Creation = {
  id: number;
  url: string;
  prompt: string;
  ratio: Ratio;
  videoUrl?: string;
  videoLoading?: boolean;
};

const TOKEN_COST = 5;
const VIDEO_DURATION_MS = 4_000;

const IMAGE_API_BASE_URL = (import.meta.env['VITE_IMAGE_API_URL'] as string | undefined) || "https://image.pollinations.ai/prompt";

const CULTURAL_BACKGROUNDS: Array<{
  value: CulturalBackground;
  label: string;
}> = [
  { value: "Middle Eastern / Mediterranean", label: "عربية / شرق أوسطية" },
  { value: "Egyptian", label: "مصرية" },
  { value: "European", label: "أوروبية" },
  { value: "Latin American", label: "لاتينية" },
  { value: "African", label: "أفريقية" },
  { value: "Asian", label: "آسيوية" },
  { value: "Diverse", label: "متنوعة" },
];

function optimizePrompt(userPrompt: string, background: CulturalBackground) {
  const demographicDirection =
    background === "Diverse"
      ? "If people are present, depict a naturally diverse mix of distinct backgrounds and facial features"
      : `If people are present, depict authentic ${background} facial features and cultural context`;

  return `${userPrompt}. ${demographicDirection}, realistic skin texture, natural facial variation, highly detailed, photorealistic`;
}

async function animateImageToVideo(imageUrl: string, ratio: Ratio) {
  const response = await fetch(imageUrl);
  if (!response.ok) throw new Error("Could not load the generated image");
  const bitmap = await createImageBitmap(await response.blob());
  const { width, height } = RATIOS[ratio];
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Canvas is unavailable");

  const stream = canvas.captureStream(30);
  const mimeType = MediaRecorder.isTypeSupported("video/webm;codecs=vp9")
    ? "video/webm;codecs=vp9"
    : "video/webm";
  const recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 8_000_000 });
  const chunks: Blob[] = [];
  recorder.ondataavailable = (event) => {
    if (event.data.size > 0) chunks.push(event.data);
  };

  const completed = new Promise<Blob>((resolve, reject) => {
    recorder.onerror = () => reject(new Error("Video encoding failed"));
    recorder.onstop = () => resolve(new Blob(chunks, { type: mimeType }));
  });

  recorder.start();
  const startedAt = performance.now();
  const render = (now: number) => {
    const progress = Math.min(1, (now - startedAt) / VIDEO_DURATION_MS);
    const eased = progress * progress * (3 - 2 * progress);
    const scale = 1 + eased * 0.1;
    const drawWidth = width * scale;
    const drawHeight = height * scale;
    const driftX = (width - drawWidth) * (0.25 + eased * 0.5);
    const driftY = (height - drawHeight) * (0.35 + eased * 0.3);
    context.clearRect(0, 0, width, height);
    context.drawImage(bitmap, driftX, driftY, drawWidth, drawHeight);
    if (progress < 1) requestAnimationFrame(render);
    else recorder.stop();
  };
  requestAnimationFrame(render);

  const videoBlob = await completed;
  bitmap.close();
  stream.getTracks().forEach((track) => track.stop());
  return URL.createObjectURL(videoBlob);
}

function Index() {
  const [tokens, setTokens] = useState(150);
  const [prompt, setPrompt] = useState("");
  const [ratio, setRatio] = useState<Ratio>("1:1");
  const [culturalBackground, setCulturalBackground] =
    useState<CulturalBackground>("Middle Eastern / Mediterranean");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [creations, setCreations] = useState<Creation[]>([]);

  const handleGenerate = () => {
    if (loading) return;
    const text = prompt.trim();
    if (!text) {
      setError("Enter a prompt to start generating.");
      return;
    }
    if (tokens < TOKEN_COST) {
      setError("Not enough tokens. You need 5 ⚡ per generation.");
      return;
    }
    setError(null);
    setLoading(true);

    const { width, height } = RATIOS[ratio];
    const finalPrompt = optimizePrompt(text, culturalBackground);
    
    const url = `${IMAGE_API_BASE_URL}/${encodeURIComponent(
      finalPrompt,
    )}?width=${width}&height=${height}&seed=${Math.floor(Math.random() * 100000)}&nologo=true`;

    const img = new Image();
    img.onload = () => {
      setTokens((t) => Math.max(0, t - TOKEN_COST));
      setCreations((prev) => [{ id: Date.now(), url, prompt: text, ratio }, ...prev]);
      setLoading(false);
    };
    img.onerror = () => {
      setError("Generation failed. Please try again.");
      setLoading(false);
    };
    img.src = url;
  };

  const handleDownload = async (creation: Creation) => {
    try {
      const res = await fetch(creation.url);
      const blob = await res.blob();
      const href = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = href;
      a.download = `auracraft-${creation.id}.jpg`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(href);
    } catch {
      window.open(creation.url, "_blank", "noopener,noreferrer");
    }
  };

  const handleMakeVideo = async (creation: Creation) => {
    setCreations((prev) =>
      prev.map((c) => (c.id === creation.id ? { ...c, videoLoading: true } : c)),
    );
    try {
      const videoUrl = await animateImageToVideo(creation.url, creation.ratio);
      setCreations((prev) =>
        prev.map((c) =>
          c.id === creation.id ? { ...c, videoUrl, videoLoading: false } : c,
        ),
      );
    } catch {
      setError("Video generation failed. Try again.");
      setCreations((prev) =>
        prev.map((c) => (c.id === creation.id ? { ...c, videoLoading: false } : c)),
      );
    }
  };

  return (
    <div className="bg-slate-950 text-slate-100 min-h-screen font-sans">
      <header className="border-b border-slate-800 bg-slate-900/80 backdrop-blur sticky top-0 z-50 px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-indigo-600 flex items-center justify-center font-bold text-lg text-white shadow-lg shadow-indigo-500/30">
            A
          </div>
          <div>
            <h1 className="font-bold text-lg text-white">auracraft.ai</h1>
            <p className="text-xs text-indigo-400 font-mono">AI Image Generation Studio</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <div
            data-testid="token-balance"
            className="px-3.5 py-1.5 rounded-lg bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 text-xs font-mono font-bold flex items-center gap-1.5"
          >
            <Zap className="w-3.5 h-3.5" />
            <span>{tokens} ⚡ tokens</span>
          </div>
          <Link to="/enhance" className="px-4 py-2 rounded-xl bg-indigo-600 text-white font-bold text-xs hover:bg-indigo-500 shadow-md transition flex items-center gap-2">
            <ScanLine className="w-3.5 h-3.5" />
            <span>4K Enhance</span>
          </Link>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-6 py-12 space-y-12">
        <section className="text-center space-y-4 py-12 border-b border-slate-800">
          <span className="px-3 py-1 rounded-full text-xs font-mono font-bold bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
            AURACRAFT SYNTHESIS ENGINE ACTIVE
          </span>
          <h2 className="text-4xl sm:text-5xl font-extrabold text-white tracking-tight">
            Welcome to auracraft.ai
          </h2>
          <p className="text-slate-400 max-w-2xl mx-auto text-sm sm:text-base">
            Describe anything you can imagine, choose an aspect ratio, and craft high quality AI
            imagery in seconds — each generation costs 5 ⚡ tokens.
          </p>
        </section>

        <section className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Sidebar controls */}
          <aside className="p-6 rounded-2xl bg-slate-900 border border-slate-800 space-y-4 h-fit">
            <h3 className="text-lg font-bold text-white flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-indigo-400" />
              <span>Image Generation</span>
            </h3>

            <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-slate-950 border border-slate-800">
              <span className="text-xs text-slate-400">Balance</span>
              <span className="text-xs font-mono font-bold text-indigo-300">{tokens} ⚡ tokens</span>
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1">Prompt</label>
              <textarea
                rows={4}
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder="A neon cyberpunk city in the rain, cinematic lighting..."
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none focus:border-indigo-500"
              />
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1">Aspect Ratio</label>
              <div className="grid grid-cols-3 gap-2">
                {(Object.keys(RATIOS) as Ratio[]).map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setRatio(r)}
                    className={
                      r === ratio
                        ? "py-2 rounded-xl bg-indigo-600 text-white font-bold text-xs transition"
                        : "py-2 rounded-xl bg-slate-800 text-slate-300 font-bold text-xs hover:bg-slate-700 transition"
                    }
                  >
                    {r}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1">
                الملامح / الخلفية الثقافية
              </label>
              <select
                value={culturalBackground}
                onChange={(e) => setCulturalBackground(e.target.value as CulturalBackground)}
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none focus:border-indigo-500"
              >
                {CULTURAL_BACKGROUNDS.map((background) => (
                  <option key={background.value} value={background.value}>
                    {background.label}
                  </option>
                ))}
              </select>
            </div>

            {error && <p className="text-xs text-rose-400">{error}</p>}

            <button
              type="button"
              onClick={handleGenerate}
              disabled={loading}
              className="w-full py-2.5 rounded-xl bg-indigo-600 font-bold text-xs text-white hover:bg-indigo-500 transition flex items-center justify-center gap-2 disabled:opacity-60"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Generating...</span>
                </>
              ) : (
                <span>Generate — 5 ⚡</span>
              )}
            </button>
          </aside>

          {/* Generation feed */}
          <div className="lg:col-span-2 space-y-4">
            <h3 className="text-lg font-bold text-white">Your Creations</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              {loading && (
                <div className="rounded-2xl bg-slate-900 border border-slate-800 aspect-square flex items-center justify-center animate-pulse">
                  <Loader2 className="w-6 h-6 text-indigo-400 animate-spin" />
                </div>
              )}
              {creations.map((c) => (
                <div
                  key={c.id}
                  className="group relative overflow-hidden rounded-2xl bg-slate-900 border border-slate-800 hover:border-indigo-500/50 transition shadow-lg"
                >
                  <img
                    src={c.url}
                    alt={c.prompt}
                    loading="lazy"
                    className="w-full object-cover transition duration-300 group-hover:scale-105"
                  />
                  <div className="absolute inset-x-0 bottom-0 p-3 bg-slate-950/80 backdrop-blur opacity-0 group-hover:opacity-100 transition flex items-center justify-between gap-2">
                    <p className="text-xs text-slate-300 line-clamp-2">{c.prompt}</p>
                    <div className="flex gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleMakeVideo(c)}
                        disabled={!!c.videoLoading || !!c.videoUrl}
                        aria-label="Convert to video"
                        className="p-2 rounded-lg bg-emerald-600 text-white hover:bg-emerald-500 transition disabled:opacity-50"
                      >
                        {c.videoLoading ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <Video className="w-4 h-4" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDownload(c)}
                        aria-label="Download image"
                        className="p-2 rounded-lg bg-indigo-600 text-white hover:bg-indigo-500 transition"
                      >
                        <Download className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                  {c.videoUrl && (
                    <div className="absolute inset-0 bg-slate-950 flex flex-col items-center justify-center gap-3">
                      <video
                        src={c.videoUrl}
                        controls
                        autoPlay
                        loop
                        muted
                        playsInline
                        className="w-full h-full object-cover rounded-2xl"
                      />
                      <a
                        href={c.videoUrl}
                        download={`auracraft-video-${c.id}.webm`}
                        className="absolute bottom-3 right-3 p-2 rounded-lg bg-indigo-600 text-white hover:bg-indigo-500 transition"
                      >
                        <Download className="w-4 h-4" />
                      </a>
                    </div>
                  )}
                </div>
              ))}
              {!loading && creations.length === 0 && (
                <p className="text-xs text-slate-500">
                  No creations yet — write a prompt and hit Generate.
                </p>
              )}
            </div>
          </div>
        </section>

        {/* Synthetic Authentication & Contact Forms */}
        <section className="grid grid-cols-1 md:grid-cols-2 gap-8">
          <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800 space-y-4">
            <h3 className="text-lg font-bold text-white flex items-center gap-2">
              <Lock className="w-5 h-5 text-indigo-400" />
              <span>Authentication Portal</span>
            </h3>
            <form action="/api/auth/login" method="POST" className="space-y-3">
              <div>
                <label className="block text-xs text-slate-400 mb-1">Username or Email</label>
                <input
                  type="text"
                  name="username"
                  placeholder="user@example.com"
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none focus:border-indigo-500"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Password</label>
                <input
                  type="password"
                  name="password"
                  placeholder="••••••••"
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none focus:border-indigo-500"
                />
              </div>
              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-indigo-600 font-bold text-xs text-white hover:bg-indigo-500 transition"
              >
                Sign In to Account
              </button>
            </form>
          </div>

          <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800 space-y-4">
            <h3 className="text-lg font-bold text-white flex items-center gap-2">
              <Mail className="w-5 h-5 text-indigo-400" />
              <span>Send Inquiry / Feedback</span>
            </h3>
            <form action="/api/contact" method="POST" className="space-y-3">
              <div>
                <label className="block text-xs text-slate-400 mb-1">Your Full Name</label>
                <input
                  type="text"
                  name="name"
                  placeholder="John Doe"
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none focus:border-indigo-500"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Email Address</label>
                <input
                  type="email"
                  name="email"
                  placeholder="john@domain.com"
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none focus:border-indigo-500"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Message</label>
                <textarea
                  name="message"
                  rows={3}
                  placeholder="Enter message here..."
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none focus:border-indigo-500"
                />
              </div>
              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-slate-800 font-bold text-xs text-slate-200 hover:bg-slate-700 transition"
              >
                Submit Message
              </button>
            </form>
          </div>
        </section>
      </main>
    </div>
  );
}
