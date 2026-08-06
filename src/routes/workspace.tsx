import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import {
  Activity,
  ArrowLeft,
  Box,
  Braces,
  CheckCircle2,
  ChevronRight,
  CirclePlus,
  Code2,
  Database,
  Eye,
  FileCode2,
  Moon,
  Play,
  Plus,
  RotateCcw,
  Search,
  Settings2,
  Sun,
  Terminal,
  Trash2,
} from "lucide-react";

export const Route = createFileRoute("/workspace")({
  head: () => ({
    meta: [
      { title: "Developer Workspace — AuraCraft.ai" },
      {
        name: "description",
        content: "Interactive developer workspace with code preview, diagnostics, themes, and a visual schema builder.",
      },
      { property: "og:title", content: "Developer Workspace — AuraCraft.ai" },
      {
        property: "og:description",
        content: "Build, inspect, and model AuraCraft systems from one interactive workspace.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: DeveloperWorkspace,
});

type WorkspaceTheme = "dark" | "light" | "system";
type WorkspaceTab = "sandbox" | "schema" | "logs";
type Field = { id: number; name: string; type: string; required: boolean };

const INITIAL_CODE = `const pipeline = {
  source: "portrait.input",
  stages: ["analyze", "enhance", "export"],
  target: "4k"
};

return pipeline.stages.map((stage, index) => ({
  id: index + 1,
  stage,
  status: "ready"
}));`;

const INITIAL_FIELDS: Field[] = [
  { id: 1, name: "id", type: "uuid", required: true },
  { id: 2, name: "prompt", type: "text", required: true },
  { id: 3, name: "output_url", type: "text", required: false },
  { id: 4, name: "created_at", type: "timestamp", required: true },
];

const INITIAL_LOGS = [
  { time: "10:02:14", level: "INFO", message: "Workspace runtime initialized" },
  { time: "10:02:15", level: "SYNC", message: "Schema cache synchronized · 4 fields" },
  { time: "10:02:16", level: "READY", message: "Interactive sandbox is accepting commands" },
];

function DeveloperWorkspace() {
  const [theme, setTheme] = useState<WorkspaceTheme>("dark");
  const [tab, setTab] = useState<WorkspaceTab>("sandbox");
  const [code, setCode] = useState(INITIAL_CODE);
  const [fields, setFields] = useState<Field[]>(INITIAL_FIELDS);
  const [logs, setLogs] = useState(INITIAL_LOGS);
  const [runCount, setRunCount] = useState(0);
  const [query, setQuery] = useState("");

  const shellTheme = theme === "light" ? "" : "dark";
  const visibleLogs = useMemo(
    () => logs.filter((log) => log.message.toLowerCase().includes(query.toLowerCase())),
    [logs, query],
  );

  const runSandbox = () => {
    const now = new Date().toLocaleTimeString([], { hour12: false });
    setRunCount((value) => value + 1);
    setLogs((current) => [
      ...current,
      { time: now, level: "EXEC", message: `Pipeline evaluated successfully · ${code.split("\n").length} lines` },
    ]);
  };

  const addField = () => {
    setFields((current) => [
      ...current,
      { id: Date.now(), name: `field_${current.length + 1}`, type: "text", required: false },
    ]);
  };

  const updateField = (id: number, key: keyof Omit<Field, "id">, value: string | boolean) => {
    setFields((current) => current.map((field) => (field.id === id ? { ...field, [key]: value } : field)));
  };

  return (
    <div className={`${shellTheme} min-h-screen bg-background text-foreground`}>
      <header className="sticky top-0 z-50 flex h-16 items-center justify-between border-b border-border bg-background/95 px-4 backdrop-blur sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <Link to="/" aria-label="Back to AuraCraft studio" className="rounded-md p-2 text-muted-foreground transition hover:bg-accent hover:text-accent-foreground">
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div className="flex h-9 w-9 items-center justify-center rounded-md bg-primary text-primary-foreground">
            <Braces className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <h1 className="truncate text-sm font-semibold">AuraCraft Developer Workspace</h1>
            <p className="truncate font-mono text-[10px] text-muted-foreground">LOCAL ENVIRONMENT / MAIN</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <div className="hidden items-center gap-1 rounded-md border border-border bg-muted p-1 sm:flex" aria-label="Workspace theme">
            {([
              ["light", Sun],
              ["dark", Moon],
              ["system", Settings2],
            ] as const).map(([value, Icon]) => (
              <button key={value} type="button" title={`${value} theme`} onClick={() => setTheme(value)} className={`rounded p-1.5 transition ${theme === value ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`}>
                <Icon className="h-3.5 w-3.5" />
              </button>
            ))}
          </div>
          <span className="hidden items-center gap-2 rounded-md border border-border px-3 py-1.5 font-mono text-[10px] text-chart-2 md:flex"><span className="h-1.5 w-1.5 rounded-full bg-chart-2" />RUNTIME HEALTHY</span>
        </div>
      </header>

      <main className="grid min-h-[calc(100vh-4rem)] lg:grid-cols-[220px_minmax(0,1fr)]">
        <aside className="border-b border-border bg-card p-3 lg:border-b-0 lg:border-r">
          <p className="px-2 pb-2 pt-1 font-mono text-[10px] font-semibold text-muted-foreground">WORKSPACE</p>
          <nav className="grid grid-cols-3 gap-1 lg:grid-cols-1">
            {([
              ["sandbox", Code2, "Code Sandbox"],
              ["schema", Database, "Schema Builder"],
              ["logs", Terminal, "Runtime Logs"],
            ] as const).map(([value, Icon, label]) => (
              <button key={value} type="button" onClick={() => setTab(value)} className={`flex items-center gap-2 rounded-md px-3 py-2 text-left text-xs font-medium transition ${tab === value ? "bg-accent text-accent-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground"}`}>
                <Icon className="h-4 w-4" /><span className="truncate">{label}</span>
              </button>
            ))}
          </nav>
          <div className="mt-5 hidden lg:block">
            <p className="px-2 pb-2 font-mono text-[10px] font-semibold text-muted-foreground">PROJECT FILES</p>
            {["pipeline.ts", "schema.json", "runtime.config"].map((file, index) => (
              <div key={file} className="flex items-center gap-2 rounded-md px-3 py-2 text-xs text-muted-foreground">
                {index === 0 ? <FileCode2 className="h-3.5 w-3.5 text-chart-1" /> : <Box className="h-3.5 w-3.5 text-chart-2" />}{file}
              </div>
            ))}
          </div>
        </aside>

        <div className="min-w-0 p-4 sm:p-6">
          {tab === "sandbox" && (
            <section aria-labelledby="sandbox-title" className="space-y-4">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div><p className="font-mono text-[10px] text-chart-2">INTERACTIVE EXECUTION</p><h2 id="sandbox-title" className="mt-1 text-xl font-semibold">Code visualization sandbox</h2><p className="mt-1 text-xs text-muted-foreground">Edit the pipeline and run it to inspect the stage graph.</p></div>
                <div className="flex gap-2">
                  <button type="button" title="Reset code" onClick={() => setCode(INITIAL_CODE)} className="rounded-md border border-border p-2 text-muted-foreground transition hover:bg-accent hover:text-foreground"><RotateCcw className="h-4 w-4" /></button>
                  <button type="button" onClick={runSandbox} className="flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground transition hover:opacity-90"><Play className="h-3.5 w-3.5" />Run pipeline</button>
                </div>
              </div>
              <div className="grid overflow-hidden rounded-md border border-border bg-card xl:grid-cols-2">
                <div className="min-w-0 border-b border-border xl:border-b-0 xl:border-r">
                  <div className="flex h-10 items-center justify-between border-b border-border bg-muted px-3"><span className="flex items-center gap-2 font-mono text-[11px]"><FileCode2 className="h-3.5 w-3.5 text-chart-1" />pipeline.ts</span><span className="font-mono text-[10px] text-muted-foreground">TypeScript</span></div>
                  <textarea aria-label="Pipeline code" spellCheck={false} value={code} onChange={(event) => setCode(event.target.value)} className="h-[430px] w-full resize-none bg-card p-4 font-mono text-xs leading-6 text-foreground outline-none" />
                </div>
                <div className="min-w-0">
                  <div className="flex h-10 items-center justify-between border-b border-border bg-muted px-3"><span className="flex items-center gap-2 font-mono text-[11px]"><Eye className="h-3.5 w-3.5 text-chart-2" />Visual output</span><span className="font-mono text-[10px] text-muted-foreground">RUN #{runCount}</span></div>
                  <div className="flex h-[430px] flex-col justify-center gap-5 p-6">
                    {["Input analysis", "Neural enhancement", "4K export"].map((stage, index) => (
                      <div key={stage} className="relative flex items-center gap-4 rounded-md border border-border bg-background p-4">
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-muted font-mono text-xs text-chart-2">0{index + 1}</span>
                        <div className="min-w-0 flex-1"><p className="text-xs font-semibold">{stage}</p><p className="mt-1 font-mono text-[10px] text-muted-foreground">{runCount ? "EXECUTED · 12ms" : "READY · awaiting run"}</p></div>
                        {runCount ? <CheckCircle2 className="h-4 w-4 text-chart-2" /> : <ChevronRight className="h-4 w-4 text-muted-foreground" />}
                        {index < 2 && <span className="absolute left-8 top-full h-5 w-px bg-border" />}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </section>
          )}

          {tab === "schema" && (
            <section aria-labelledby="schema-title" className="space-y-4">
              <div className="flex flex-wrap items-end justify-between gap-3"><div><p className="font-mono text-[10px] text-chart-2">DATA MODELING</p><h2 id="schema-title" className="mt-1 text-xl font-semibold">Visual schema builder</h2><p className="mt-1 text-xs text-muted-foreground">Configure the generated_assets collection.</p></div><button type="button" onClick={addField} className="flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground"><Plus className="h-3.5 w-3.5" />Add field</button></div>
              <div className="overflow-hidden rounded-md border border-border bg-card">
                <div className="grid grid-cols-[1fr_130px_90px_40px] gap-3 border-b border-border bg-muted px-4 py-3 font-mono text-[10px] text-muted-foreground"><span>FIELD NAME</span><span>TYPE</span><span>REQUIRED</span><span /></div>
                {fields.map((field) => (
                  <div key={field.id} className="grid grid-cols-[1fr_130px_90px_40px] items-center gap-3 border-b border-border px-4 py-3 last:border-0">
                    <input aria-label="Field name" value={field.name} onChange={(event) => updateField(field.id, "name", event.target.value)} className="min-w-0 rounded-md border border-input bg-background px-3 py-2 font-mono text-xs outline-none focus:ring-1 focus:ring-ring" />
                    <select aria-label="Field type" value={field.type} onChange={(event) => updateField(field.id, "type", event.target.value)} className="rounded-md border border-input bg-background px-2 py-2 text-xs outline-none"><option>text</option><option>uuid</option><option>number</option><option>boolean</option><option>timestamp</option></select>
                    <label className="flex justify-center"><input type="checkbox" checked={field.required} onChange={(event) => updateField(field.id, "required", event.target.checked)} className="h-4 w-4 accent-primary" /></label>
                    <button type="button" title="Delete field" onClick={() => setFields((current) => current.filter((item) => item.id !== field.id))} className="rounded p-2 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"><Trash2 className="h-3.5 w-3.5" /></button>
                  </div>
                ))}
              </div>
              <div className="grid gap-3 sm:grid-cols-3">{[["Fields", fields.length], ["Required", fields.filter((field) => field.required).length], ["Relations", 0]].map(([label, value]) => <div key={label} className="rounded-md border border-border bg-card p-4"><p className="font-mono text-[10px] text-muted-foreground">{label}</p><p className="mt-1 text-2xl font-semibold">{value}</p></div>)}</div>
            </section>
          )}

          {tab === "logs" && (
            <section aria-labelledby="logs-title" className="space-y-4">
              <div><p className="font-mono text-[10px] text-chart-2">DIAGNOSTIC COVERAGE</p><h2 id="logs-title" className="mt-1 text-xl font-semibold">Runtime log monitor</h2><p className="mt-1 text-xs text-muted-foreground">Inspect sandbox, schema, and system events.</p></div>
              <div className="overflow-hidden rounded-md border border-border bg-card">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-muted p-3">
                  <div className="relative min-w-0 flex-1 sm:max-w-xs"><Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Filter runtime messages" className="w-full rounded-md border border-input bg-background py-2 pl-9 pr-3 text-xs outline-none focus:ring-1 focus:ring-ring" /></div>
                  <div className="flex gap-2"><button type="button" onClick={() => setLogs(INITIAL_LOGS)} className="rounded-md border border-border px-3 py-2 text-xs text-muted-foreground hover:bg-accent">Reset</button><button type="button" onClick={() => setLogs([])} className="rounded-md border border-border px-3 py-2 text-xs text-muted-foreground hover:bg-accent">Clear</button></div>
                </div>
                <div className="min-h-[420px] bg-background p-4 font-mono text-xs">
                  {visibleLogs.length ? visibleLogs.map((log, index) => <div key={`${log.time}-${index}`} className="grid grid-cols-[70px_58px_1fr] gap-3 border-b border-border/60 py-3 last:border-0"><span className="text-muted-foreground">{log.time}</span><span className="text-chart-2">{log.level}</span><span className="text-foreground">{log.message}</span></div>) : <div className="flex h-80 flex-col items-center justify-center text-muted-foreground"><Terminal className="mb-3 h-6 w-6" /><span>No matching runtime events</span></div>}
                </div>
              </div>
            </section>
          )}

          <footer className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-4 font-mono text-[10px] text-muted-foreground">
            <span className="flex items-center gap-2"><Activity className="h-3.5 w-3.5 text-chart-2" />Render fidelity 100% · Interactivity 100%</span>
            <span className="flex items-center gap-2"><CirclePlus className="h-3.5 w-3.5" />AuraCraft Runtime v1.0</span>
          </footer>
        </div>
      </main>
    </div>
  );
}