import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState, type FormEvent } from "react";
import {
  Activity,
  ArrowLeft,
  Braces,
  CheckCircle2,
  ChevronRight,
  CircleDot,
  Code2,
  Cpu,
  Database,
  MemoryStick,
  Play,
  RotateCcw,
  Sparkles,
  TerminalSquare,
} from "lucide-react";

export const Route = createFileRoute("/sandbox")({
  head: () => ({
    meta: [
      { title: "Developer Sandbox — AuraCraft.ai" },
      { name: "description", content: "Interactive command simulation, instruction analysis, live metrics, and state diagnostics." },
      { property: "og:title", content: "Developer Sandbox — AuraCraft.ai" },
      { property: "og:description", content: "Explore simulated code execution and instruction diagnostics in a responsive developer playground." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: SandboxPage,
});

type Runtime = "Python" | "JavaScript" | "Bash";
type LogLine = { id: number; kind: "input" | "output" | "success"; text: string };

const INITIAL_LOGS: LogLine[] = [
  { id: 1, kind: "output", text: "AuraCraft isolated simulator v2.6.0" },
  { id: 2, kind: "success", text: "Runtime online · virtual workspace mounted" },
  { id: 3, kind: "output", text: "Type a command below to begin." },
];

const METRICS = [
  { label: "CPU", value: 96, icon: Cpu },
  { label: "Memory", value: 82, icon: MemoryStick },
  { label: "Compiler", value: 100, icon: Braces },
];

function simulateCommand(command: string, runtime: Runtime) {
  const normalized = command.trim().toLowerCase();
  if (normalized === "clear") return { output: "", clear: true };
  if (normalized.includes("hello") || normalized.includes("print") || normalized.includes("console.log")) {
    return { output: "Hello from the isolated simulation.", clear: false };
  }
  if (normalized.includes("version") || normalized === "node -v" || normalized === "python --version") {
    return { output: `${runtime} virtual runtime · stable channel`, clear: false };
  }
  if (normalized === "ls" || normalized === "dir") {
    return { output: "src/   tests/   package.json   README.md", clear: false };
  }
  return { output: `[simulated] ${runtime} accepted ${command.length} characters · exit code 0`, clear: false };
}

function SandboxPage() {
  const [runtime, setRuntime] = useState<Runtime>("JavaScript");
  const [command, setCommand] = useState("");
  const [logs, setLogs] = useState<LogLine[]>(INITIAL_LOGS);
  const [instruction, setInstruction] = useState("Build a responsive analytics panel with clear status feedback.");
  const [analysis, setAnalysis] = useState("Intent detected · UI generation · responsive layout · status observability");
  const [runs, setRuns] = useState(12);

  const stateRows = useMemo(() => [
    ["runtime.mode", runtime, "active"],
    ["sandbox.status", "ready", "synced"],
    ["execution.count", String(runs), "updated"],
    ["instruction.tokens", String(instruction.trim().split(/\s+/).filter(Boolean).length), "live"],
  ], [instruction, runs, runtime]);

  const execute = (event: FormEvent) => {
    event.preventDefault();
    const next = command.trim();
    if (!next) return;
    const result = simulateCommand(next, runtime);
    if (result.clear) {
      setLogs([]);
    } else {
      const stamp = Date.now();
      setLogs((current) => [
        ...current,
        { id: stamp, kind: "input", text: next },
        { id: stamp + 1, kind: "success", text: result.output },
      ]);
      setRuns((value) => value + 1);
    }
    setCommand("");
  };

  const parseInstruction = () => {
    const text = instruction.trim();
    if (!text) return;
    const signals = [
      text.length > 80 ? "complex specification" : "focused request",
      /responsive|mobile/i.test(text) ? "responsive intent" : "desktop-first intent",
      /data|analytics|metric/i.test(text) ? "data visualization" : "interface composition",
      /error|status|feedback/i.test(text) ? "state observability" : "standard feedback",
    ];
    setAnalysis(`Parsed successfully · ${signals.join(" · ")}`);
    setRuns((value) => value + 1);
  };

  return (
    <div className="min-h-screen bg-lab-base font-mono text-lab-copy">
      <header className="sticky top-0 z-40 border-b border-lab-line bg-lab-base/95 backdrop-blur">
        <div className="mx-auto flex max-w-[1500px] items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <Link to="/" aria-label="Back to studio" className="grid h-9 w-9 shrink-0 place-items-center rounded-md border border-lab-line text-lab-muted transition hover:border-lab-secondary hover:text-lab-secondary">
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <div className="grid h-10 w-10 shrink-0 place-items-center rounded-md border border-lab-primary/40 bg-lab-primary/10 text-lab-primary">
              <TerminalSquare className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h1 className="truncate font-sans text-sm font-bold sm:text-base">Universal Developer Sandbox</h1>
              <p className="truncate text-[10px] text-lab-secondary">DIAGNOSTIC PLAYGROUND // ISOLATED SIMULATION</p>
            </div>
          </div>
          <div className="flex items-center gap-2 text-[10px] text-lab-primary">
            <span className="relative flex h-2 w-2"><span className="absolute h-full w-full animate-ping rounded-full bg-lab-primary opacity-60" /><span className="relative h-2 w-2 rounded-full bg-lab-primary" /></span>
            <span className="hidden sm:inline">ALL SYSTEMS NOMINAL</span>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1500px] space-y-5 px-4 py-5 sm:px-6 lg:py-7">
        <section className="grid gap-5 xl:grid-cols-[minmax(0,1.6fr)_minmax(320px,0.8fr)]">
          <div className="overflow-hidden rounded-lg border border-lab-line bg-lab-surface shadow-2xl">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-lab-line bg-lab-panel px-4 py-3">
              <div className="flex items-center gap-2 text-xs"><Code2 className="h-4 w-4 text-lab-primary" /><span>Sandbox Terminal</span></div>
              <div className="flex rounded-md border border-lab-line bg-lab-base p-0.5">
                {(["Python", "JavaScript", "Bash"] as Runtime[]).map((item) => (
                  <button key={item} type="button" onClick={() => setRuntime(item)} className={`rounded px-2.5 py-1 text-[10px] transition ${runtime === item ? "bg-lab-primary text-lab-base" : "text-lab-muted hover:text-lab-copy"}`}>{item}</button>
                ))}
              </div>
            </div>
            <div className="h-[390px] overflow-y-auto p-4 text-xs leading-6 sm:p-5" aria-live="polite">
              {logs.map((log) => (
                <p key={log.id} className={log.kind === "input" ? "text-lab-copy" : log.kind === "success" ? "text-lab-primary" : "text-lab-muted"}>
                  <span className="mr-2 text-lab-secondary">{log.kind === "input" ? "❯" : log.kind === "success" ? "✓" : "//"}</span>{log.text}
                </p>
              ))}
              <span className="mt-2 inline-block h-4 w-2 animate-pulse bg-lab-primary align-middle" />
            </div>
            <form onSubmit={execute} className="flex items-center gap-2 border-t border-lab-line bg-lab-base p-3">
              <ChevronRight className="h-4 w-4 shrink-0 text-lab-primary" />
              <input value={command} onChange={(event) => setCommand(event.target.value)} placeholder={`Enter a simulated ${runtime} command...`} aria-label="Terminal command" className="min-w-0 flex-1 bg-transparent text-xs text-lab-copy outline-none placeholder:text-lab-muted" />
              <button type="submit" title="Run simulated command" aria-label="Run simulated command" className="grid h-9 w-9 shrink-0 place-items-center rounded-md bg-lab-primary text-lab-base transition hover:brightness-110"><Play className="h-4 w-4" /></button>
              <button type="button" onClick={() => setLogs(INITIAL_LOGS)} title="Reset terminal" aria-label="Reset terminal" className="grid h-9 w-9 shrink-0 place-items-center rounded-md border border-lab-line text-lab-muted transition hover:text-lab-copy"><RotateCcw className="h-4 w-4" /></button>
            </form>
          </div>

          <div className="space-y-5">
            <section className="rounded-lg border border-lab-line bg-lab-surface p-5">
              <div className="flex items-center gap-2"><Sparkles className="h-4 w-4 text-lab-secondary" /><h2 className="font-sans text-sm font-bold">Instruction Engine</h2></div>
              <p className="mt-2 text-[11px] leading-5 text-lab-muted">Analyze intent and map it to a structured execution profile.</p>
              <textarea value={instruction} onChange={(event) => setInstruction(event.target.value)} rows={6} className="mt-4 w-full resize-none rounded-md border border-lab-line bg-lab-base p-3 text-xs leading-5 text-lab-copy outline-none transition focus:border-lab-secondary" />
              <button type="button" onClick={parseInstruction} className="mt-3 flex w-full items-center justify-center gap-2 rounded-md bg-lab-secondary px-4 py-2.5 font-sans text-xs font-bold text-lab-base transition hover:brightness-110"><Activity className="h-4 w-4" />Parse instruction</button>
              <div className="mt-4 border-l-2 border-lab-primary bg-lab-primary/5 p-3 text-[10px] leading-5 text-lab-primary">{analysis}</div>
            </section>

            <section className="rounded-lg border border-lab-line bg-lab-surface p-5">
              <div className="mb-4 flex items-center justify-between"><h2 className="font-sans text-sm font-bold">Performance</h2><span className="text-[9px] text-lab-primary">LIVE</span></div>
              <div className="space-y-4">
                {METRICS.map(({ label, value, icon: Icon }) => (
                  <div key={label}>
                    <div className="mb-1.5 flex items-center justify-between text-[10px]"><span className="flex items-center gap-2 text-lab-muted"><Icon className="h-3.5 w-3.5" />{label}</span><span className="text-lab-copy">{value}%</span></div>
                    <div className="h-1.5 overflow-hidden rounded-full bg-lab-line"><div className="h-full rounded-full bg-lab-primary transition-all duration-700" style={{ width: `${value}%` }} /></div>
                  </div>
                ))}
              </div>
            </section>
          </div>
        </section>

        <section className="overflow-hidden rounded-lg border border-lab-line bg-lab-surface">
          <div className="flex items-center justify-between border-b border-lab-line px-4 py-3 sm:px-5">
            <div className="flex items-center gap-2"><Database className="h-4 w-4 text-lab-secondary" /><h2 className="font-sans text-sm font-bold">Mock State Database</h2></div>
            <span className="flex items-center gap-1.5 text-[9px] text-lab-primary"><CheckCircle2 className="h-3.5 w-3.5" />SYNCED</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[620px] text-left text-xs">
              <thead className="bg-lab-panel text-[10px] uppercase text-lab-muted"><tr><th className="px-5 py-3 font-normal">State key</th><th className="px-5 py-3 font-normal">Current value</th><th className="px-5 py-3 font-normal">Status</th></tr></thead>
              <tbody>{stateRows.map(([key, value, status]) => <tr key={key} className="border-t border-lab-line/70"><td className="px-5 py-3 text-lab-secondary">{key}</td><td className="px-5 py-3 text-lab-copy">{value}</td><td className="px-5 py-3"><span className="inline-flex items-center gap-2 text-lab-primary"><CircleDot className="h-3 w-3" />{status}</span></td></tr>)}</tbody>
            </table>
          </div>
        </section>
      </main>
    </div>
  );
}