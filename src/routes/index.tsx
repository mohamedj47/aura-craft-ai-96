import { createFileRoute } from "@tanstack/react-router";
import { useState, useRef } from "react";
import { Lock, Mail, Download, Sparkles, Zap, Loader2, Upload, ImageIcon } from "lucide-react";
import { streamImage } from "@/lib/streamImage";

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

const SIZES: Record<Ratio, string> = {
  "1:1": "1024x1024",
  "16:9": "1536x1024",
  "9:16": "1024x1536",
};

type Creation = {
  id: number;
  url: string;
  prompt: string;
  ratio: Ratio;
  isFinal: boolean;
};

const TOKEN_COST = 5;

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

  return `${userPrompt}. ${demographicDirection}, realistic skin texture, natural facial variation, extremely detailed, 8k resolution, masterpiece, highly focused, sharp focus, professional photography, cinematic lighting`;
}

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

function downloadDataUrl(dataUrl: string, filename: string) {
  const a = document.createElement("a");
  a.href = dataUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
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

  // img2img state
  const [editPrompt, setEditPrompt] = useState("");
  const [uploadPreview, setUploadPreview] = useState<string | null>(null);
  const [editLoading, setEditLoading] = useState(false);
  const [editResult, setEditResult] = useState<string | null>(null);
  const [editResultFinal, setEditResultFinal] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const uploadedBase64Ref = useRef<string | null>(null);

  const handleGenerate = async () => {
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

    const finalPrompt = optimizePrompt(text, culturalBackground);
    const size = SIZES[ratio];
    const creationId = Date.now();

    try {
      await streamImage("/api/generate-image", { prompt: finalPrompt, size }, (dataUrl, isFinal) => {
        setCreations((prev) => {
          const existing = prev.find((c) => c.id === creationId);
          if (existing) {
            return prev.map((c) =>
              c.id === creationId ? { ...c, url: dataUrl, isFinal } : c,
            );
          }
          return [{ id: creationId, url: dataUrl, prompt: text, ratio, isFinal }, ...prev];
        });
      });
      setTokens((t) => Math.max(0, t - TOKEN_COST));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Generation failed. Please try again.");
      setCreations((prev) => prev.filter((c) => c.id !== creationId));
    } finally {
      setLoading(false);
    }
  };

  const handleDownload = (creation: Creation) => {
    if (creation.url.startsWith("data:")) {
      downloadDataUrl(creation.url, `auracraft-${creation.id}.png`);
    } else {
      window.open(creation.url, "_blank", "noopener,noreferrer");
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const base64 = await fileToBase64(file);
    uploadedBase64Ref.current = base64;
    setUploadPreview(base64);
    setEditResult(null);
    setEditResultFinal(false);
    setEditError(null);
  };

  const handleEditGenerate = async () => {
    if (editLoading) return;
    if (!uploadedBase64Ref.current) {
      setEditError("Upload an image first.");
      return;
    }
    const text = editPrompt.trim();
    if (!text) {
      setEditError("Enter a modification prompt.");
      return;
    }
    if (tokens < TOKEN_COST) {
      setEditError("Not enough tokens. You need 5 ⚡ per generation.");
      return;
    }
    setEditError(null);
    setEditLoading(true);
    setEditResult(null);
    setEditResultFinal(false);

    try {
      await streamImage(
        "/api/edit-image",
        { prompt: text, imageBase64: uploadedBase64Ref.current },
        (dataUrl, isFinal) => {
          setEditResult(dataUrl);
          if (isFinal) setEditResultFinal(true);
        },
      );
      setTokens((t) => Math.max(0, t - TOKEN_COST));
    } catch (err) {
      setEditError(err instanceof Error ? err.message : "Edit failed. Please try again.");
    } finally {
      setEditLoading(false);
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
          <button className="px-4 py-2 rounded-xl bg-indigo-600 text-white font-bold text-xs hover:bg-indigo-500 shadow-md transition">
            Get Started
          </button>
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
              {loading && creations.length === 0 && (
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
                    className={`w-full object-cover transition duration-300 group-hover:scale-105 ${c.isFinal ? "" : "blur-xl"}`}
                  />
                  <div className="absolute inset-x-0 bottom-0 p-3 bg-slate-950/80 backdrop-blur opacity-0 group-hover:opacity-100 transition flex items-center justify-between gap-2">
                    <p className="text-xs text-slate-300 line-clamp-2">{c.prompt}</p>
                    <button
                      type="button"
                      onClick={() => handleDownload(c)}
                      aria-label="Download image"
                      className="shrink-0 p-2 rounded-lg bg-indigo-600 text-white hover:bg-indigo-500 transition"
                    >
                      <Download className="w-4 h-4" />
                    </button>
                  </div>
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

        {/* Image-to-Image Editing Section */}
        <section className="grid grid-cols-1 md:grid-cols-2 gap-8">
          <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800 space-y-4">
            <h3 className="text-lg font-bold text-white flex items-center gap-2">
              <ImageIcon className="w-5 h-5 text-indigo-400" />
              <span>Image-to-Image Editing</span>
            </h3>
            <p className="text-xs text-slate-400">
              Upload an image, describe the modification (e.g. "change clothes to a suit"), and the AI will edit it while preserving the face and structure.
            </p>

            <div>
              <label className="block text-xs text-slate-400 mb-1">Upload Image</label>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleFileUpload}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="w-full py-3 rounded-xl bg-slate-950 border border-dashed border-slate-700 text-xs text-slate-400 hover:border-indigo-500 hover:text-indigo-300 transition flex items-center justify-center gap-2"
              >
                <Upload className="w-4 h-4" />
                <span>{uploadPreview ? "Change Image" : "Choose Image"}</span>
              </button>
            </div>

            {uploadPreview && (
              <div className="rounded-xl overflow-hidden border border-slate-800">
                <img src={uploadPreview} alt="Upload preview" className="w-full object-contain max-h-48" />
              </div>
            )}

            <div>
              <label className="block text-xs text-slate-400 mb-1">Modification Prompt</label>
              <textarea
                rows={3}
                value={editPrompt}
                onChange={(e) => setEditPrompt(e.target.value)}
                placeholder="Change background to a beach sunset, keep the face..."
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none focus:border-indigo-500"
              />
            </div>

            {editError && <p className="text-xs text-rose-400">{editError}</p>}

            <button
              type="button"
              onClick={handleEditGenerate}
              disabled={editLoading}
              className="w-full py-2.5 rounded-xl bg-indigo-600 font-bold text-xs text-white hover:bg-indigo-500 transition flex items-center justify-center gap-2 disabled:opacity-60"
            >
              {editLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Editing...</span>
                </>
              ) : (
                <span>Edit Image — 5 ⚡</span>
              )}
            </button>
          </div>

          {/* Edit result */}
          <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800 space-y-4 flex flex-col items-center justify-center min-h-[300px]">
            {editResult ? (
              <>
                <div className="rounded-xl overflow-hidden border border-slate-800 w-full">
                  <img
                    src={editResult}
                    alt="Edited result"
                    className={`w-full object-contain transition duration-300 ${editResultFinal ? "" : "blur-xl"}`}
                  />
                </div>
                {editResultFinal && (
                  <button
                    type="button"
                    onClick={() => downloadDataUrl(editResult!, `auracraft-edit-${Date.now()}.png`)}
                    className="px-4 py-2 rounded-xl bg-indigo-600 text-white font-bold text-xs hover:bg-indigo-500 transition flex items-center gap-2"
                  >
                    <Download className="w-4 h-4" />
                    <span>Download Edited Image</span>
                  </button>
                )}
              </>
            ) : editLoading ? (
              <Loader2 className="w-8 h-8 text-indigo-400 animate-spin" />
            ) : (
              <p className="text-xs text-slate-500 text-center">
                Edited image will appear here.
              </p>
            )}
          </div>
        </section>

        {/* Authentication & Contact Forms */}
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
