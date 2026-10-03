import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { AlertTriangle, CheckCircle2, Play, Square, Terminal, Sparkles, ArrowRight } from "lucide-react";

export const Route = createFileRoute("/sandbox")({
  head: () => ({
    meta: [
      { title: "Video Sandbox — AuraCraft.ai" },
      { name: "description", content: "Test talking-video prompts with safe avatars, a keyword checker and a simulated generation log." },
      { property: "og:title", content: "Video Sandbox — AuraCraft.ai" },
      { property: "og:description", content: "Safe avatars, prompt checker and lip-sync preview for talking videos." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: SandboxPage,
});

const AVATARS = [
  { id: "nova", name: "Nova", skin: "#f1c27d", hair: "#3b2416", bg: "from-indigo-500 to-cyan-400" },
  { id: "omar", name: "Omar", skin: "#c68642", hair: "#1b1b1b", bg: "from-emerald-500 to-teal-400" },
  { id: "lina", name: "Lina", skin: "#e0ac69", hair: "#7a3e1d", bg: "from-rose-500 to-amber-400" },
  { id: "bot", name: "Robo", skin: "#94a3b8", hair: "#334155", bg: "from-violet-500 to-fuchsia-400" },
] as const;

// Words that commonly trigger provider filters, with neutral alternatives.
const FLAGS: Record<string, string> = {
  naked: "fully clothed", nude: "fully clothed", sexy: "elegant", kill: "stop", blood: "red paint",
  weapon: "tool", gun: "camera", violence: "action", drugs: "medicine", celebrity: "presenter",
  "عاري": "بملابس كاملة", "عارية": "بملابس كاملة", "سلاح": "أداة", "دم": "طلاء أحمر", "قتل": "إيقاف", "مثير": "أنيق",
};

function Avatar({ a, mouth }: { a: (typeof AVATARS)[number]; mouth: number }) {
  return (
    <svg viewBox="0 0 120 120" className="h-full w-full">
      <circle cx="60" cy="55" r="34" fill={a.skin} />
      <path d="M26 50 Q30 15 60 18 Q92 15 94 50 Q84 30 60 32 Q36 30 26 50Z" fill={a.hair} />
      <circle cx="47" cy="55" r="4" fill="#111" /><circle cx="73" cy="55" r="4" fill="#111" />
      <ellipse cx="60" cy="74" rx={9} ry={1.5 + mouth * 6} fill="#5b1a1a" />
      <path d="M30 120 Q30 92 60 92 Q90 92 90 120Z" fill="#1e293b" />
    </svg>
  );
}

function SandboxPage() {
  const [avatarId, setAvatarId] = useState<string>("nova");
  const [text, setText] = useState("أهلاً بيكم، النهارده هنتكلم عن الذكاء الاصطناعي.");
  const [movement, setMovement] = useState(50);
  const [gesture, setGesture] = useState("open-hands");
  const [blink, setBlink] = useState("minimal");
  const [intensity, setIntensity] = useState(40);
  const [blinkRate, setBlinkRate] = useState(12);
  const [camera, setCamera] = useState("medium");
  const [progress, setProgress] = useState(0);
  const [logs, setLogs] = useState<{ t: string; ok: boolean }[]>([]);
  const [playing, setPlaying] = useState(false);
  const [mouth, setMouth] = useState(0);
  const raf = useRef<number | null>(null);
  const avatar = AVATARS.find((a) => a.id === avatarId) ?? AVATARS[0];

  const hits = useMemo(() => {
    const lower = text.toLowerCase();
    return Object.keys(FLAGS).filter((w) => lower.includes(w));
  }, [text]);

  const script = `Subject speaks calmly to camera. Natural movement ${movement}%. Gesture: ${gesture}. Blink: ${blink} (${blinkRate}/min). Gesture intensity ${intensity}%. Camera: ${camera} shot. Fully clothed, neutral background, no on-screen text.`;

  useEffect(() => {
    if (!playing) { setMouth(0); return; }
    const start = performance.now();
    const loop = (now: number) => {
      const t = (now - start) / 1000;
      setMouth(Math.abs(Math.sin(t * 11) * Math.sin(t * 3.3)));
      if (t < Math.max(2, text.length * 0.07)) raf.current = requestAnimationFrame(loop);
      else setPlaying(false);
    };
    raf.current = requestAnimationFrame(loop);
    return () => { if (raf.current) cancelAnimationFrame(raf.current); };
  }, [playing, text.length]);

  const run = async () => {
    setLogs([]); setProgress(0);
    const steps = [
      { t: hits.length ? `Input Sanitization: ${hits.length} flagged term(s)` : "Input Sanitization: OK", ok: !hits.length },
      { t: "Avatar Verification: OK (pre-approved illustration)", ok: true },
      { t: hits.length ? "Safety Check: review flagged terms" : "Safety Check: clean", ok: !hits.length },
      { t: hits.length ? "Video Generation: halted (simulation)" : "Video Generation: Successful (simulation)", ok: !hits.length },
    ];
    for (const s of steps) {
      await new Promise((r) => setTimeout(r, 450));
      setLogs((l) => [...l, s]);
      if (!s.ok && s.t.startsWith("Video")) return;
    }
    if (hits.length) return;
    for (let p = 10; p <= 100; p += 10) { await new Promise((r) => setTimeout(r, 150)); setProgress(p); }
    setLogs((l) => [...l, { t: "Simulated API Response: 200 OK", ok: true }]);
    setPlaying(true);
  };

  const fixAll = () => {
    let out = text;
    for (const w of hits) out = out.replace(new RegExp(w, "gi"), FLAGS[w] ?? "");
    setText(out);
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 p-6">
      <div className="mx-auto max-w-6xl space-y-6">
        <header className="flex items-center justify-between">
          <h1 className="text-2xl font-bold flex items-center gap-2"><Sparkles className="h-5 w-5 text-cyan-400" />Video Sandbox</h1>
          <Link to="/" className="text-sm text-slate-400 hover:text-cyan-400">← AuraCraft Studio</Link>
        </header>

        <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
          <div className="space-y-6">
            <section className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5">
              <h2 className="mb-3 text-sm font-semibold text-slate-300">1. اختر شخصية آمنة</h2>
              <div className="grid grid-cols-4 gap-3">
                {AVATARS.map((a) => (
                  <button key={a.id} onClick={() => setAvatarId(a.id)}
                    className={`rounded-xl p-[2px] bg-gradient-to-br ${a.id === avatarId ? a.bg : "from-slate-800 to-slate-800"}`}>
                    <div className="rounded-[10px] bg-slate-900 p-2">
                      <div className="aspect-square"><Avatar a={a} mouth={0} /></div>
                      <p className="mt-1 text-xs text-slate-300">{a.name}</p>
                    </div>
                  </button>
                ))}
              </div>
            </section>

            <section className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5" dir="rtl">
              <h2 className="mb-3 text-sm font-semibold text-slate-300">2. نص الكلام</h2>
              <textarea value={text} onChange={(e) => setText(e.target.value)} rows={3}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 p-3 text-sm outline-none focus:border-cyan-400" />
              {hits.length > 0 ? (
                <div className="mt-3 rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-xs space-y-2">
                  <p className="flex items-center gap-2 text-amber-300"><AlertTriangle className="h-4 w-4" />كلمات قد تسبب رفض الطلب:</p>
                  <div className="flex flex-wrap gap-2">
                    {hits.map((w) => (
                      <span key={w} className="rounded bg-red-500/20 px-2 py-1 text-red-300">{w} <ArrowRight className="inline h-3 w-3" /> <span className="text-emerald-300">{FLAGS[w]}</span></span>
                    ))}
                  </div>
                  <button onClick={fixAll} className="rounded bg-emerald-500 px-3 py-1 font-semibold text-slate-950">استبدال الكل</button>
                </div>
              ) : (
                <p className="mt-2 flex items-center gap-2 text-xs text-emerald-400"><CheckCircle2 className="h-4 w-4" />النص آمن</p>
              )}
            </section>

            <section className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 space-y-4">
              <h2 className="text-sm font-semibold text-slate-300">3. Motion Optimizer</h2>
              <label className="block text-xs text-slate-400">Natural Movement: {movement}%
                <input type="range" min={0} max={100} value={movement} onChange={(e) => setMovement(+e.target.value)} className="mt-1 w-full accent-cyan-400" />
              </label>
              <div className="grid grid-cols-2 gap-3">
                <select value={gesture} onChange={(e) => setGesture(e.target.value)} className="rounded-lg border border-slate-700 bg-slate-950 p-2 text-sm">
                  <option value="open-hands">Open hands</option><option value="nodding">Nodding</option><option value="still">Still posture</option>
                </select>
                <select value={blink} onChange={(e) => setBlink(e.target.value)} className="rounded-lg border border-slate-700 bg-slate-950 p-2 text-sm">
                  <option value="minimal">Minimal blink</option><option value="natural">Natural blink</option>
                </select>
              </div>
              <label className="block text-xs text-slate-400">Gesture Intensity: {intensity}%
                <input type="range" min={0} max={100} value={intensity} onChange={(e) => setIntensity(+e.target.value)} className="mt-1 w-full accent-cyan-400" />
              </label>
              <label className="block text-xs text-slate-400">Blink Frequency: {blinkRate}/min
                <input type="range" min={5} max={30} value={blinkRate} onChange={(e) => setBlinkRate(+e.target.value)} className="mt-1 w-full accent-cyan-400" />
              </label>
              <select value={camera} onChange={(e) => setCamera(e.target.value)} className="w-full rounded-lg border border-slate-700 bg-slate-950 p-2 text-sm">
                <option value="medium">Camera: Medium shot</option><option value="close">Camera: Close-up</option><option value="wide">Camera: Wide shot</option>
              </select>
              <pre className="whitespace-pre-wrap rounded-lg bg-slate-950 p-3 text-xs text-cyan-300">{script}</pre>
            </section>
          </div>

          <div className="space-y-6">
            <section className="rounded-2xl p-[1px] bg-gradient-to-br from-cyan-400 to-emerald-500">
              <div className="rounded-2xl bg-slate-900 p-4">
                <div className={`relative aspect-square overflow-hidden rounded-xl bg-gradient-to-br ${avatar.bg} p-6`}>
                  <div style={{ transform: `scale(${camera === "close" ? 1.35 : camera === "wide" ? 0.8 : 1}) rotate(${playing ? Math.sin(mouth * 3) * intensity * 0.04 : 0}deg)`, transition: "transform .3s" }} className="h-full w-full"><Avatar a={avatar} mouth={mouth} /></div>
                  {progress > 0 && progress < 100 && (
                    <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-slate-950/70 text-xs">
                      <p>Rendering… {progress}%</p>
                      <div className="h-1.5 w-2/3 rounded bg-slate-700"><div className="h-full rounded bg-cyan-400" style={{ width: `${progress}%` }} /></div>
                    </div>
                  )}
                  <span className={`absolute left-2 top-2 rounded px-2 py-0.5 text-[10px] font-semibold ${playing ? "bg-red-500" : "bg-slate-800"}`}>{playing ? "● PLAYING" : "IDLE"}</span>
                </div>
                <div className="mt-3 flex gap-2">
                  <button onClick={run} className="flex-1 rounded-lg bg-cyan-400 py-2 text-sm font-semibold text-slate-950 flex items-center justify-center gap-2"><Play className="h-4 w-4" />Run Simulation</button>
                  <button onClick={() => setPlaying(false)} className="rounded-lg border border-slate-700 px-3"><Square className="h-4 w-4" /></button>
                </div>
              </div>
            </section>
            <section className="rounded-2xl border border-slate-800 bg-slate-950 p-4 font-mono text-xs">
              <h2 className="mb-2 flex items-center gap-2 text-slate-400"><Terminal className="h-4 w-4" />Diagnostic Log</h2>
              {logs.length === 0 && <p className="text-slate-600">› waiting...</p>}
              {logs.map((l, i) => (
                <p key={i} className={l.ok ? "text-emerald-400" : "text-amber-400"}>› {l.t}</p>
              ))}
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}
