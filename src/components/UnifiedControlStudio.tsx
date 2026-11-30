import { useEffect, useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  Activity,
  ArrowLeft,
  CheckCircle2,
  ChevronRight,
  Download,
  Edit3,
  FolderKanban,
  ImagePlus,
  Layers,
  LayoutDashboard,
  Loader2,
  Play,
  Plus,
  RotateCcw,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  X,
  AlertTriangle,
} from "lucide-react";
import { autoSaveGeneratedImage } from "@/lib/gallery-store";
import { evaluateLocalContentPolicy } from "@/lib/prompt-policy";
import CompliantAlternativeCard from "@/components/CompliantAlternativeCard";

export type ControlStudioTab = "dashboard" | "workspace" | "matrix";

export interface WorkspaceRecordItem {
  id: string;
  title: string;
  inputText: string;
  refinedOutput: string;
  generatedImageUrl?: string;
  imageSource?: string;
  lens: "35mm" | "50mm" | "85mm";
  lighting: string;
  ratio: "1:1" | "16:9" | "9:16";
  status: "ready" | "architected" | "generated" | "blocked";
  isCompliantAlternative?: boolean;
  durationMs?: number;
  updatedAt: string;
}

export interface ControlKnobsState {
  guidanceScale: number;
  contrastLevel: number;
  lightingTemperature: number;
  focalLengthMm: 35 | 50 | 85;
  aspectRatio: "1:1" | "16:9" | "9:16";
  lightingPreset: string;
  stylePreset: "editorial" | "cinematic" | "studio" | "raw";
  autoRefineOnAdd: boolean;
}

export interface ActivityLogEntry {
  id: string;
  timestamp: string;
  action: string;
  detail: string;
  outcome: "success" | "blocked" | "error" | "updated";
  durationMs?: number;
}

const STORAGE_KEYS = {
  tab: "auracraft_control_active_tab",
  items: "auracraft_control_workspace_items",
  knobs: "auracraft_control_knobs",
  logs: "auracraft_control_logs",
} as const;

const DEFAULT_KNOBS: ControlKnobsState = {
  guidanceScale: 7.5,
  contrastLevel: 55,
  lightingTemperature: 5600,
  focalLengthMm: 50,
  aspectRatio: "16:9",
  lightingPreset: "Soft Studio Chiaroscuro",
  stylePreset: "raw",
  autoRefineOnAdd: false,
};

const DEFAULT_ITEMS: WorkspaceRecordItem[] = [
  {
    id: "rec_arch_portrait",
    title: "Golden Hour Architectural Portrait",
    inputText:
      "Minimalist studio portrait by a sunlit concrete archway in warm late afternoon light",
    refinedOutput:
      "Editorial 50mm portrait beside a minimalist sunlit concrete archway, soft warm late afternoon chiaroscuro lighting, natural fabric textures, crisp depth of field.",
    lens: "50mm",
    lighting: "Soft Studio Chiaroscuro",
    ratio: "16:9",
    status: "architected",
    updatedAt: "Initial Preset",
  },
  {
    id: "rec_still_life",
    title: "Ceramic Atelier Still Life",
    inputText: "Handcrafted matte stoneware vase with dried olive branches on dark slate table",
    refinedOutput:
      "Close-up 85mm still life photograph of handcrafted matte ceramic stoneware and olive branches on dark charcoal slate, directional side window light, fine surface grain.",
    lens: "85mm",
    lighting: "Directional Rim Light",
    ratio: "1:1",
    status: "architected",
    updatedAt: "Initial Preset",
  },
  {
    id: "rec_alpine_dawn",
    title: "Alpine Lake Mist Study",
    inputText: "Calm mountain lake reflecting dawn mist and pine silhouettes under pastel sky",
    refinedOutput:
      "Wide 35mm landscape photograph of an alpine lake reflecting morning mist and pine ridges under soft dawn sky, balanced natural exposure, high dynamic range.",
    lens: "35mm",
    lighting: "Natural Ambient Diffused",
    ratio: "16:9",
    status: "ready",
    updatedAt: "Initial Preset",
  },
];

function readStoredJson<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export default function UnifiedControlStudio() {
  const [hydrated, setHydrated] = useState(false);
  const [activeTab, setActiveTab] = useState<ControlStudioTab>("dashboard");
  const [activeWorkspaceItems, setActiveWorkspaceItems] =
    useState<WorkspaceRecordItem[]>(DEFAULT_ITEMS);
  const [currentControlKnobs, setCurrentControlKnobs] = useState<ControlKnobsState>(DEFAULT_KNOBS);
  const [terminalTelemetryLogs, setTerminalTelemetryLogs] = useState<ActivityLogEntry[]>([]);

  const [searchQuery, setSearchQuery] = useState("");
  const [newTitle, setNewTitle] = useState("");
  const [newInputText, setNewInputText] = useState("");
  const [isCreating, setIsCreating] = useState(false);
  const [runningItemId, setRunningItemId] = useState<string | null>(null);
  const [generatingItemId, setGeneratingItemId] = useState<string | null>(null);
  const [previewItemId, setPreviewItemId] = useState<string | null>(null);
  const [selectedItem, setSelectedItem] = useState<WorkspaceRecordItem | null>(null);
  const [policyNotice, setPolicyNotice] = useState<string | null>(null);
  const [blockedPromptContext, setBlockedPromptContext] = useState<{
    itemId?: string;
    prompt: string;
  } | null>(null);

  useEffect(() => {
    setActiveTab(readStoredJson<ControlStudioTab>(STORAGE_KEYS.tab, "dashboard"));
    setActiveWorkspaceItems(
      readStoredJson<WorkspaceRecordItem[]>(STORAGE_KEYS.items, DEFAULT_ITEMS),
    );
    setCurrentControlKnobs(readStoredJson<ControlKnobsState>(STORAGE_KEYS.knobs, DEFAULT_KNOBS));
    setTerminalTelemetryLogs(readStoredJson<ActivityLogEntry[]>(STORAGE_KEYS.logs, []));
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(STORAGE_KEYS.tab, JSON.stringify(activeTab));
    } catch {
      // ignore storage quota errors
    }
  }, [activeTab, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(STORAGE_KEYS.items, JSON.stringify(activeWorkspaceItems));
    } catch {
      // ignore storage quota errors
    }
  }, [activeWorkspaceItems, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(STORAGE_KEYS.knobs, JSON.stringify(currentControlKnobs));
    } catch {
      // ignore storage quota errors
    }
  }, [currentControlKnobs, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(
        STORAGE_KEYS.logs,
        JSON.stringify(terminalTelemetryLogs.slice(0, 40)),
      );
    } catch {
      // ignore storage quota errors
    }
  }, [terminalTelemetryLogs, hydrated]);

  const appendLog = (
    action: string,
    detail: string,
    outcome: ActivityLogEntry["outcome"],
    durationMs?: number,
  ) => {
    const entry: ActivityLogEntry = {
      id: `log_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      timestamp: new Date().toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      }),
      action,
      detail,
      outcome,
      durationMs,
    };
    setTerminalTelemetryLogs((prev) => [entry, ...prev].slice(0, 40));
  };

  const updateKnob = <K extends keyof ControlKnobsState>(key: K, value: ControlKnobsState[K]) => {
    setCurrentControlKnobs((prev) => ({ ...prev, [key]: value }));
    appendLog("Parameter Updated", `${String(key)} -> ${String(value)}`, "updated");
  };

  const resetDefaults = () => {
    setCurrentControlKnobs(DEFAULT_KNOBS);
    appendLog("Parameters Reset", "Restored default studio control configuration", "updated");
  };

  const runPromptArchitect = async (itemId: string, rawInput: string) => {
    const preflight = evaluateLocalContentPolicy(rawInput);
    if (!preflight.allowed) {
      const msg =
        preflight.reason ||
        "Blocked by active safety filter: please keep prompts policy-compliant.";
      setPolicyNotice(`${msg} (No generation run / no credit deducted.)`);
      setBlockedPromptContext({ itemId, prompt: rawInput });
      setActiveWorkspaceItems((prev) =>
        prev.map((it) => (it.id === itemId ? { ...it, status: "blocked" } : it)),
      );
      appendLog("Policy Preflight", "Input rejected before server execution", "blocked");
      return;
    }

    setPolicyNotice(null);
    setBlockedPromptContext(null);
    setRunningItemId(itemId);
    const startedAt = performance.now();

    try {
      const res = await fetch("/api/prompt/architect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          input: rawInput,
          aspectRatio: currentControlKnobs.aspectRatio,
          lightingPreference: currentControlKnobs.lightingPreset,
          lensPreference: `${currentControlKnobs.focalLengthMm}mm`,
        }),
      });
      const elapsed = Math.round(performance.now() - startedAt);
      const data = (await res.json().catch(() => null)) as {
        ok?: boolean;
        architectedPrompt?: string;
        error?: string;
      } | null;

      if (!res.ok || !data?.ok || !data.architectedPrompt) {
        const errMsg = data?.error || `Server rejected request (${res.status})`;
        setPolicyNotice(errMsg);
        setActiveWorkspaceItems((prev) =>
          prev.map((it) => (it.id === itemId ? { ...it, status: "blocked" } : it)),
        );
        appendLog("Architect Run", errMsg, "blocked", elapsed);
        return;
      }

      const refined = data.architectedPrompt;
      setActiveWorkspaceItems((prev) =>
        prev.map((it) =>
          it.id === itemId
            ? {
                ...it,
                refinedOutput: refined,
                lens: `${currentControlKnobs.focalLengthMm}mm`,
                lighting: currentControlKnobs.lightingPreset,
                ratio: currentControlKnobs.aspectRatio,
                status: "architected",
                durationMs: elapsed,
                updatedAt: new Date().toLocaleTimeString([], {
                  hour: "2-digit",
                  minute: "2-digit",
                }),
              }
            : it,
        ),
      );
      setSelectedItem((curr) =>
        curr && curr.id === itemId
          ? {
              ...curr,
              refinedOutput: refined,
              status: "architected",
              durationMs: elapsed,
            }
          : curr,
      );
      appendLog("Architect Executed", `Refined "${rawInput.slice(0, 42)}..."`, "success", elapsed);
    } catch (err) {
      appendLog(
        "Architect Error",
        (err as Error)?.message || "Network error during refinement",
        "blocked",
      );
    } finally {
      setRunningItemId(null);
    }
  };

  const generateImageForRecord = async (item: WorkspaceRecordItem) => {
    const promptCandidate = (item.refinedOutput || item.inputText).trim();
    const promptPolicy = evaluateLocalContentPolicy(promptCandidate);
    const titlePolicy = item.title.trim()
      ? evaluateLocalContentPolicy(item.title)
      : { allowed: true };
    if (!promptPolicy.allowed || !titlePolicy.allowed) {
      const msg =
        promptPolicy.reason ||
        titlePolicy.reason ||
        "Blocked by active safety filter: please keep prompts policy-compliant.";
      setPolicyNotice(`${msg} (No generation run / no credit deducted.)`);
      setBlockedPromptContext({ itemId: item.id, prompt: promptCandidate });
      setActiveWorkspaceItems((prev) =>
        prev.map((it) => (it.id === item.id ? { ...it, status: "blocked" } : it)),
      );
      appendLog("Policy Preflight", "Image generation rejected by safety filter", "blocked");
      return;
    }

    setPolicyNotice(null);
    setBlockedPromptContext(null);
    setGeneratingItemId(item.id);
    const startedAt = performance.now();

    const ratio = currentControlKnobs.aspectRatio;
    const width = ratio === "16:9" ? 1024 : ratio === "9:16" ? 576 : 1024;
    const height = ratio === "16:9" ? 576 : ratio === "9:16" ? 1024 : 1024;

    const styledPrompt = `${promptCandidate}, ${currentControlKnobs.focalLengthMm}mm lens, ${currentControlKnobs.lightingPreset}`;

    let userToken = "";
    try {
      userToken = window.localStorage.getItem("auracraft_hf_token") || "";
    } catch {
      // ignore
    }
    const normalizedHeader = userToken
      .split(/[\s,;]+/)
      .map((s) => s.trim())
      .filter((s) => s.length >= 8)
      .join(",");

    try {
      const res = await fetch("/api/image/generate", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(normalizedHeader ? { "x-hf-token": normalizedHeader } : {}),
        },
        body: JSON.stringify({
          prompt: styledPrompt,
          width,
          height,
          ratio,
          style: currentControlKnobs.stylePreset,
          direct: !currentControlKnobs.autoRefineOnAdd,
          ...(userToken.trim() ? { hfToken: userToken.trim() } : {}),
        }),
      });
      const elapsed = Math.round(performance.now() - startedAt);
      const data = (await res.json().catch(() => null)) as {
        ok?: boolean;
        imageUrl?: string;
        source?: string;
        error?: string;
        errorCategory?: string;
      } | null;

      if (!res.ok || !data?.ok || !data.imageUrl) {
        const errMsg = data?.error || `Generation unavailable (${res.status})`;
        setPolicyNotice(errMsg);
        const logOutcome: ActivityLogEntry["outcome"] =
          data?.errorCategory === "safety_block" ? "blocked" : "error";
        appendLog("Image Generation", errMsg, logOutcome, elapsed);
        return;
      }

      const imageUrl = data.imageUrl;
      const source = data.source || "studio-engine";
      setActiveWorkspaceItems((prev) =>
        prev.map((it) =>
          it.id === item.id
            ? {
                ...it,
                generatedImageUrl: imageUrl,
                imageSource: source,
                status: "generated",
                durationMs: elapsed,
                updatedAt: new Date().toLocaleTimeString([], {
                  hour: "2-digit",
                  minute: "2-digit",
                }),
              }
            : it,
        ),
      );
      setPreviewItemId(item.id);
      setSelectedItem((curr) =>
        curr && curr.id === item.id
          ? {
              ...curr,
              generatedImageUrl: imageUrl,
              imageSource: source,
              status: "generated",
              durationMs: elapsed,
            }
          : curr,
      );
      appendLog("Image Generated", `${item.title} via ${source}`, "success", elapsed);

      try {
        await autoSaveGeneratedImage({
          id: `ctrl_${Date.now()}`,
          image_url: imageUrl,
          prompt: styledPrompt,
          ratio,
          width,
          height,
          source: `control-hub:${source}`,
        });
      } catch {
        // gallery save is optional
      }
    } catch (err) {
      appendLog(
        "Generation Error",
        (err as Error)?.message || "Network error during image generation",
        "error",
      );
    } finally {
      setGeneratingItemId(null);
    }
  };

  const handleCreateRecord = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanInput = newInputText.trim();
    if (!cleanInput) return;

    const inputPolicy = evaluateLocalContentPolicy(cleanInput);
    const titlePolicy = newTitle.trim() ? evaluateLocalContentPolicy(newTitle) : { allowed: true };
    if (!inputPolicy.allowed || !titlePolicy.allowed) {
      const msg =
        inputPolicy.reason ||
        titlePolicy.reason ||
        "Record blocked by safety policy. Only policy-compliant descriptions are allowed.";
      setPolicyNotice(msg);
      setBlockedPromptContext({ prompt: cleanInput });
      appendLog("Policy Preflight", "Blocked unsafe record submission", "blocked");
      return;
    }

    setPolicyNotice(null);
    setBlockedPromptContext(null);
    setIsCreating(true);
    const id = `rec_${Date.now()}`;
    const item: WorkspaceRecordItem = {
      id,
      title: newTitle.trim() || cleanInput.slice(0, 40),
      inputText: cleanInput,
      refinedOutput: "",
      lens: `${currentControlKnobs.focalLengthMm}mm`,
      lighting: currentControlKnobs.lightingPreset,
      ratio: currentControlKnobs.aspectRatio,
      status: "ready",
      updatedAt: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    };

    setActiveWorkspaceItems((prev) => [item, ...prev]);
    setNewTitle("");
    setNewInputText("");
    appendLog("Record Created", item.title, "updated");

    if (currentControlKnobs.autoRefineOnAdd) {
      await runPromptArchitect(id, cleanInput);
    }
    setIsCreating(false);
  };

  const handleDeleteRecord = (id: string) => {
    const target = activeWorkspaceItems.find((i) => i.id === id);
    setActiveWorkspaceItems((prev) => prev.filter((i) => i.id !== id));
    if (selectedItem?.id === id) setSelectedItem(null);
    if (target) {
      appendLog("Record Removed", target.title, "updated");
    }
  };

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return activeWorkspaceItems;
    return activeWorkspaceItems.filter(
      (it) =>
        it.title.toLowerCase().includes(q) ||
        it.inputText.toLowerCase().includes(q) ||
        it.refinedOutput.toLowerCase().includes(q),
    );
  }, [activeWorkspaceItems, searchQuery]);

  const stats = useMemo(() => {
    const total = activeWorkspaceItems.length;
    const architected = activeWorkspaceItems.filter((i) => i.status === "architected").length;
    const blocked = activeWorkspaceItems.filter((i) => i.status === "blocked").length;
    const timedRuns = activeWorkspaceItems.filter((i) => typeof i.durationMs === "number");
    const lastDurationMs = timedRuns.length > 0 ? timedRuns[0].durationMs : undefined;
    return { total, architected, blocked, lastDurationMs };
  }, [activeWorkspaceItems]);

  const normalizedMatrix = useMemo(
    () => [
      {
        key: "guidance_norm",
        label: "Guidance Scale",
        raw: `${currentControlKnobs.guidanceScale.toFixed(1)}`,
        normalized: ((currentControlKnobs.guidanceScale - 1) / 14).toFixed(3),
      },
      {
        key: "contrast_norm",
        label: "Contrast Weight",
        raw: `${currentControlKnobs.contrastLevel}%`,
        normalized: (currentControlKnobs.contrastLevel / 100).toFixed(3),
      },
      {
        key: "kelvin_norm",
        label: "Color Temp",
        raw: `${currentControlKnobs.lightingTemperature}K`,
        normalized: ((currentControlKnobs.lightingTemperature - 2500) / 6500).toFixed(3),
      },
      {
        key: "focal_norm",
        label: "Focal Length",
        raw: `${currentControlKnobs.focalLengthMm}mm`,
        normalized: ((currentControlKnobs.focalLengthMm - 24) / 76).toFixed(3),
      },
    ],
    [currentControlKnobs],
  );

  return (
    <div className="min-h-screen bg-[#090B10] text-zinc-100 flex flex-col">
      {/* Top Header */}
      <header className="sticky top-0 z-30 border-b border-zinc-800/80 bg-[#0D1017]/95 backdrop-blur-md px-5 py-3.5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-zinc-800 bg-[#141821] text-zinc-300 hover:text-white hover:border-zinc-700 text-xs font-semibold transition"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Studio</span>
          </Link>
          <div className="min-w-0">
            <h1 className="text-sm sm:text-base font-bold tracking-tight text-white truncate">
              AuraCraft Control Hub
            </h1>
            <p className="text-[11px] text-zinc-400 truncate">
              Cosmic Charcoal Prompt Parameters &amp; Structured Workspace
            </p>
          </div>
        </div>

        {/* Section Tabs */}
        <nav className="flex items-center gap-1 rounded-xl border border-zinc-800 bg-[#121620] p-1">
          <button
            type="button"
            onClick={() => setActiveTab("dashboard")}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer ${
              activeTab === "dashboard"
                ? "bg-indigo-600 text-white shadow-sm"
                : "text-zinc-400 hover:text-zinc-200"
            }`}
          >
            <LayoutDashboard className="w-3.5 h-3.5" />
            <span>Dashboard</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("workspace")}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer ${
              activeTab === "workspace"
                ? "bg-indigo-600 text-white shadow-sm"
                : "text-zinc-400 hover:text-zinc-200"
            }`}
          >
            <FolderKanban className="w-3.5 h-3.5" />
            <span>Workspace ({stats.total})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("matrix")}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer ${
              activeTab === "matrix"
                ? "bg-indigo-600 text-white shadow-sm"
                : "text-zinc-400 hover:text-zinc-200"
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>Parameters</span>
          </button>
        </nav>

        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-emerald-500/30 bg-emerald-950/30 text-emerald-300 text-[11px] font-semibold">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Policy Guard Active</span>
          </span>
          <button
            type="button"
            onClick={resetDefaults}
            className="px-2.5 py-1.5 rounded-lg border border-zinc-800 bg-[#141821] text-zinc-300 hover:text-white text-xs font-semibold inline-flex items-center gap-1.5 transition cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset</span>
          </button>
        </div>
      </header>

      {/* Main Responsive 3-Column Frame */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-[290px_minmax(0,1fr)_310px] gap-5 max-w-[1600px] w-full mx-auto p-5">
        {/* Left Sidebar: Control Knobs & Sliders */}
        <aside className="rounded-2xl border border-zinc-800/80 bg-[#10131A] p-4 space-y-5 h-fit shadow-lg">
          <div className="flex items-center justify-between border-b border-zinc-800/80 pb-3">
            <div className="flex items-center gap-2">
              <SlidersHorizontal className="w-4 h-4 text-indigo-400" />
              <h2 className="text-xs font-bold uppercase tracking-wider text-zinc-200">
                Control Knobs
              </h2>
            </div>
            <span className="text-[11px] font-mono text-zinc-500">Synced</span>
          </div>

          <div className="space-y-4">
            {/* Slider 1 */}
            <div className="space-y-1.5">
              <div className="flex justify-between text-xs">
                <label htmlFor="knob-guidance" className="text-zinc-300 font-medium">
                  Guidance Scale
                </label>
                <span className="font-mono text-indigo-300">
                  {currentControlKnobs.guidanceScale.toFixed(1)}
                </span>
              </div>
              <input
                id="knob-guidance"
                type="range"
                min={1}
                max={15}
                step={0.5}
                value={currentControlKnobs.guidanceScale}
                onChange={(e) => updateKnob("guidanceScale", parseFloat(e.target.value))}
                className="w-full accent-indigo-500 cursor-pointer"
              />
            </div>

            {/* Slider 2 */}
            <div className="space-y-1.5">
              <div className="flex justify-between text-xs">
                <label htmlFor="knob-contrast" className="text-zinc-300 font-medium">
                  Contrast Balance
                </label>
                <span className="font-mono text-indigo-300">
                  {currentControlKnobs.contrastLevel}%
                </span>
              </div>
              <input
                id="knob-contrast"
                type="range"
                min={0}
                max={100}
                step={1}
                value={currentControlKnobs.contrastLevel}
                onChange={(e) => updateKnob("contrastLevel", parseInt(e.target.value, 10))}
                className="w-full accent-indigo-500 cursor-pointer"
              />
            </div>

            {/* Slider 3 */}
            <div className="space-y-1.5">
              <div className="flex justify-between text-xs">
                <label htmlFor="knob-temp" className="text-zinc-300 font-medium">
                  Color Temperature
                </label>
                <span className="font-mono text-amber-300">
                  {currentControlKnobs.lightingTemperature}K
                </span>
              </div>
              <input
                id="knob-temp"
                type="range"
                min={2500}
                max={9000}
                step={100}
                value={currentControlKnobs.lightingTemperature}
                onChange={(e) => updateKnob("lightingTemperature", parseInt(e.target.value, 10))}
                className="w-full accent-amber-500 cursor-pointer"
              />
            </div>

            {/* Focal Length */}
            <div className="space-y-1.5 pt-1">
              <span className="text-xs text-zinc-300 font-medium block">Optics / Lens</span>
              <div className="grid grid-cols-3 gap-1.5">
                {([35, 50, 85] as const).map((mm) => (
                  <button
                    key={mm}
                    type="button"
                    onClick={() => updateKnob("focalLengthMm", mm)}
                    className={`py-1.5 rounded-lg text-xs font-mono font-semibold border transition cursor-pointer ${
                      currentControlKnobs.focalLengthMm === mm
                        ? "border-indigo-500 bg-indigo-600/20 text-indigo-200"
                        : "border-zinc-800 bg-[#151923] text-zinc-400 hover:text-zinc-200"
                    }`}
                  >
                    {mm}mm
                  </button>
                ))}
              </div>
            </div>

            {/* Aspect Ratio */}
            <div className="space-y-1.5">
              <span className="text-xs text-zinc-300 font-medium block">Frame Ratio</span>
              <div className="grid grid-cols-3 gap-1.5">
                {(["1:1", "16:9", "9:16"] as const).map((ratio) => (
                  <button
                    key={ratio}
                    type="button"
                    onClick={() => updateKnob("aspectRatio", ratio)}
                    className={`py-1.5 rounded-lg text-xs font-mono font-semibold border transition cursor-pointer ${
                      currentControlKnobs.aspectRatio === ratio
                        ? "border-indigo-500 bg-indigo-600/20 text-indigo-200"
                        : "border-zinc-800 bg-[#151923] text-zinc-400 hover:text-zinc-200"
                    }`}
                  >
                    {ratio}
                  </button>
                ))}
              </div>
            </div>

            {/* Style Preset */}
            <div className="space-y-1.5">
              <label htmlFor="knob-style" className="text-xs text-zinc-300 font-medium block">
                Artistic Style
              </label>
              <select
                id="knob-style"
                value={currentControlKnobs.stylePreset}
                onChange={(e) =>
                  updateKnob("stylePreset", e.target.value as ControlKnobsState["stylePreset"])
                }
                className="w-full rounded-lg border border-zinc-800 bg-[#151923] px-3 py-2 text-xs text-zinc-100 focus:border-indigo-500 focus:outline-none"
              >
                <option value="editorial">High Fashion Editorial</option>
                <option value="cinematic">Cinematic Glamour</option>
                <option value="studio">Classic Studio Portrait</option>
                <option value="raw">Natural 35mm Film</option>
              </select>
            </div>

            {/* Lighting Preset */}
            <div className="space-y-1.5">
              <label htmlFor="knob-lighting" className="text-xs text-zinc-300 font-medium block">
                Lighting Direction
              </label>
              <select
                id="knob-lighting"
                value={currentControlKnobs.lightingPreset}
                onChange={(e) => updateKnob("lightingPreset", e.target.value)}
                className="w-full rounded-lg border border-zinc-800 bg-[#151923] px-3 py-2 text-xs text-zinc-100 focus:border-indigo-500 focus:outline-none"
              >
                <option value="Soft Studio Chiaroscuro">Soft Studio Chiaroscuro</option>
                <option value="Golden Hour Rim Light">Golden Hour Rim Light</option>
                <option value="Natural Ambient Diffused">Natural Ambient Diffused</option>
                <option value="Cool Architectural Shade">Cool Architectural Shade</option>
              </select>
            </div>

            {/* Switch */}
            <label className="flex items-center justify-between rounded-xl border border-zinc-800/80 bg-[#151923] px-3 py-2.5 cursor-pointer">
              <span className="text-xs font-medium text-zinc-200">Auto-Refine on Add</span>
              <input
                type="checkbox"
                checked={currentControlKnobs.autoRefineOnAdd}
                onChange={(e) => updateKnob("autoRefineOnAdd", e.target.checked)}
                className="h-4 w-4 accent-indigo-500 cursor-pointer"
              />
            </label>
          </div>
        </aside>

        {/* Main Viewport */}
        <main className="space-y-5 min-w-0">
          {policyNotice && (
            <div className="rounded-xl border border-amber-500/40 bg-amber-950/30 px-4 py-3 text-xs text-amber-200 space-y-2.5">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 text-amber-400" />
                  <span>{policyNotice}</span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setPolicyNotice(null);
                    setBlockedPromptContext(null);
                  }}
                  className="text-amber-300 hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              {blockedPromptContext && (
                <CompliantAlternativeCard
                  compact
                  originalPrompt={blockedPromptContext.prompt}
                  onApprovePrompt={(approvedPrompt) => {
                    if (blockedPromptContext.itemId) {
                      setActiveWorkspaceItems((prev) =>
                        prev.map((it) =>
                          it.id === blockedPromptContext.itemId
                            ? {
                                ...it,
                                inputText: approvedPrompt,
                                refinedOutput: "",
                                isCompliantAlternative: true,
                                status: "ready",
                              }
                            : it,
                        ),
                      );
                    } else {
                      setNewInputText(approvedPrompt);
                    }
                    setPolicyNotice(null);
                    setBlockedPromptContext(null);
                  }}
                />
              )}
            </div>
          )}

          {/* Create / Add Form */}
          <form
            onSubmit={handleCreateRecord}
            className="rounded-2xl border border-zinc-800/80 bg-[#10131A] p-4 space-y-3 shadow-lg"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-zinc-200 flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-indigo-400" />
                <span>Add Workspace Concept Record</span>
              </span>
              <span className="text-[11px] font-mono text-zinc-500">
                {currentControlKnobs.focalLengthMm}mm · {currentControlKnobs.aspectRatio}
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <input
                type="text"
                placeholder="Title (optional)"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                className="rounded-lg border border-zinc-800 bg-[#151923] px-3 py-2 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-indigo-500 focus:outline-none"
              />
              <input
                type="text"
                placeholder="Describe a safe scene, portrait, or visual study..."
                value={newInputText}
                onChange={(e) => setNewInputText(e.target.value)}
                className="sm:col-span-2 rounded-lg border border-zinc-800 bg-[#151923] px-3 py-2 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={isCreating || !newInputText.trim()}
                className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-45 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add to Workspace</span>
              </button>
            </div>
          </form>

          {activeTab === "dashboard" && (
            <div className="space-y-5">
              {/* Bento Grid Stats */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="rounded-2xl border border-zinc-800/80 bg-[#10131A] p-4 space-y-1">
                  <p className="text-[11px] uppercase tracking-wider text-zinc-400">
                    Workspace Records
                  </p>
                  <p className="text-2xl font-bold text-white font-mono">{stats.total}</p>
                  <p className="text-[11px] text-zinc-500">Persisted in browser storage</p>
                </div>
                <div className="rounded-2xl border border-zinc-800/80 bg-[#10131A] p-4 space-y-1">
                  <p className="text-[11px] uppercase tracking-wider text-zinc-400">
                    Architected Prompts
                  </p>
                  <p className="text-2xl font-bold text-emerald-400 font-mono">
                    {stats.architected}
                  </p>
                  <p className="text-[11px] text-zinc-500">Refined via Prompt Architect</p>
                </div>
                <div className="rounded-2xl border border-zinc-800/80 bg-[#10131A] p-4 space-y-1">
                  <p className="text-[11px] uppercase tracking-wider text-zinc-400">
                    Last API Execution
                  </p>
                  <p className="text-2xl font-bold text-indigo-300 font-mono">
                    {stats.lastDurationMs !== undefined ? `${stats.lastDurationMs} ms` : "Ready"}
                  </p>
                  <p className="text-[11px] text-zinc-500">Measured server round-trip</p>
                </div>
              </div>

              {/* Active Items Quick List */}
              <section className="rounded-2xl border border-zinc-800/80 bg-[#10131A] p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-200">
                    Recent Workspace Items
                  </h3>
                  <button
                    type="button"
                    onClick={() => setActiveTab("workspace")}
                    className="text-xs text-indigo-400 hover:text-indigo-300 inline-flex items-center gap-1 cursor-pointer"
                  >
                    <span>Open Full Board</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="space-y-2.5">
                  {activeWorkspaceItems.slice(0, 4).map((item) => (
                    <div
                      key={item.id}
                      className="rounded-xl border border-zinc-800/80 bg-[#141821] p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:border-zinc-700 transition"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-white truncate">
                            {item.title}
                          </span>
                          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-zinc-800 text-zinc-300">
                            {item.lens} · {item.ratio}
                          </span>
                        </div>
                        <p className="text-xs text-zinc-400 truncate">
                          {item.refinedOutput || item.inputText}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          disabled={runningItemId === item.id}
                          onClick={() => runPromptArchitect(item.id, item.inputText)}
                          className="px-3 py-1.5 rounded-lg bg-zinc-800 border border-zinc-700 text-zinc-200 hover:bg-zinc-700 hover:text-white text-xs font-semibold inline-flex items-center gap-1 transition cursor-pointer"
                        >
                          <Play className="w-3 h-3" />
                          <span>{runningItemId === item.id ? "Refining..." : "Refine"}</span>
                        </button>
                        <button
                          type="button"
                          disabled={generatingItemId === item.id}
                          onClick={() => generateImageForRecord(item)}
                          className="px-3 py-1.5 rounded-lg bg-indigo-600 text-white hover:bg-indigo-500 disabled:opacity-50 text-xs font-semibold inline-flex items-center gap-1.5 transition cursor-pointer"
                        >
                          {generatingItemId === item.id ? (
                            <Loader2 className="w-3 h-3 animate-spin" />
                          ) : (
                            <ImagePlus className="w-3 h-3" />
                          )}
                          <span>{generatingItemId === item.id ? "Generating..." : "Generate"}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setSelectedItem(item)}
                          className="p-1.5 rounded-lg border border-zinc-800 bg-[#10131A] text-zinc-300 hover:text-white transition cursor-pointer"
                          aria-label="Inspect record"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </section>

              {/* Live Generated Image Canvas */}
              {(() => {
                const previewItem =
                  activeWorkspaceItems.find((i) => i.id === previewItemId && i.generatedImageUrl) ||
                  activeWorkspaceItems.find((i) => Boolean(i.generatedImageUrl));
                return (
                  <section className="rounded-2xl border border-zinc-800/80 bg-[#10131A] p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-200 flex items-center gap-2">
                        <ImagePlus className="w-4 h-4 text-indigo-400" />
                        <span>Generated Output Viewer</span>
                      </h3>
                      {previewItem?.generatedImageUrl && (
                        <a
                          href={previewItem.generatedImageUrl}
                          download={`${previewItem.id}.png`}
                          className="px-2.5 py-1 rounded-lg border border-zinc-700 bg-[#151923] text-xs font-semibold text-zinc-200 hover:text-white inline-flex items-center gap-1.5"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>Download</span>
                        </a>
                      )}
                    </div>
                    {previewItem?.generatedImageUrl ? (
                      <div className="space-y-2">
                        <div className="rounded-xl overflow-hidden border border-zinc-800 bg-[#090B10] flex items-center justify-center max-h-[420px]">
                          <img
                            src={previewItem.generatedImageUrl}
                            alt={previewItem.title}
                            className="max-h-[420px] w-auto object-contain"
                          />
                        </div>
                        <p className="text-[11px] text-zinc-400">
                          {previewItem.title} · {previewItem.imageSource || "Studio Engine"}
                          {previewItem.isCompliantAlternative
                            ? " · Compliant Alternative (Not Equivalent to Original)"
                            : ""}
                        </p>
                      </div>
                    ) : (
                      <div className="rounded-xl border border-dashed border-zinc-800 bg-[#0D1017] py-10 text-center text-xs text-zinc-500">
                        Click <span className="text-indigo-300 font-semibold">Generate</span> on any
                        workspace record to render a real image here.
                      </div>
                    )}
                  </section>
                );
              })()}
            </div>
          )}

          {activeTab === "workspace" && (
            <section className="rounded-2xl border border-zinc-800/80 bg-[#10131A] p-4 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-200">
                  Interactive Data Workspace
                </h3>
                <div className="relative w-full sm:w-64">
                  <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Filter workspace records..."
                    className="w-full rounded-lg border border-zinc-800 bg-[#151923] pl-8 pr-3 py-1.5 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-indigo-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="space-y-2.5">
                {filteredItems.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-xl border border-zinc-800/80 bg-[#141821] p-3.5 space-y-2 hover:border-zinc-700 transition"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h4 className="text-sm font-bold text-white">{item.title}</h4>
                          <span
                            className={`text-[10px] font-semibold px-2 py-0.5 rounded border ${
                              item.status === "architected"
                                ? "border-emerald-500/30 bg-emerald-950/30 text-emerald-300"
                                : item.status === "blocked"
                                  ? "border-amber-500/30 bg-amber-950/30 text-amber-300"
                                  : "border-zinc-700 bg-zinc-800/80 text-zinc-300"
                            }`}
                          >
                            {item.status}
                          </span>
                          <span className="text-[11px] font-mono text-zinc-500">
                            {item.lens} · {item.lighting}
                          </span>
                        </div>
                        <p className="text-xs text-zinc-400 mt-1">{item.inputText}</p>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          disabled={runningItemId === item.id}
                          onClick={() => runPromptArchitect(item.id, item.inputText)}
                          className="px-2.5 py-1.5 rounded-lg border border-zinc-700 bg-zinc-800 text-zinc-200 hover:bg-zinc-700 text-xs font-semibold inline-flex items-center gap-1 transition cursor-pointer"
                        >
                          <Play className="w-3 h-3" />
                          <span>{runningItemId === item.id ? "Refining" : "Refine"}</span>
                        </button>
                        <button
                          type="button"
                          disabled={generatingItemId === item.id}
                          onClick={() => generateImageForRecord(item)}
                          className="px-2.5 py-1.5 rounded-lg bg-indigo-600 text-white hover:bg-indigo-500 disabled:opacity-50 text-xs font-semibold inline-flex items-center gap-1 transition cursor-pointer"
                        >
                          {generatingItemId === item.id ? (
                            <Loader2 className="w-3 h-3 animate-spin" />
                          ) : (
                            <ImagePlus className="w-3 h-3" />
                          )}
                          <span>{generatingItemId === item.id ? "Generating" : "Generate"}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setSelectedItem(item)}
                          className="p-1.5 rounded-lg border border-zinc-800 bg-[#10131A] text-zinc-300 hover:text-white cursor-pointer"
                          aria-label="Edit record"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteRecord(item.id)}
                          className="p-1.5 rounded-lg border border-zinc-800 bg-[#10131A] text-zinc-400 hover:text-red-400 cursor-pointer"
                          aria-label="Delete record"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {item.refinedOutput && (
                      <div className="rounded-lg border border-zinc-800 bg-[#0D1017] p-2.5 text-xs text-zinc-300 font-mono leading-relaxed">
                        {item.refinedOutput}
                      </div>
                    )}
                    {item.generatedImageUrl && (
                      <div className="rounded-lg border border-zinc-800 bg-[#090B10] p-2 flex items-center justify-between gap-3">
                        <img
                          src={item.generatedImageUrl}
                          alt={item.title}
                          className="h-24 w-24 object-cover rounded border border-zinc-800"
                        />
                        <a
                          href={item.generatedImageUrl}
                          download={`${item.id}.png`}
                          className="px-3 py-1.5 rounded-lg border border-zinc-700 bg-[#151923] text-xs font-semibold text-zinc-200 hover:text-white inline-flex items-center gap-1.5"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>Download Image</span>
                        </a>
                      </div>
                    )}
                  </div>
                ))}

                {filteredItems.length === 0 && (
                  <p className="text-xs text-zinc-500 text-center py-8">
                    No matching workspace records found.
                  </p>
                )}
              </div>
            </section>
          )}

          {activeTab === "matrix" && (
            <section className="rounded-2xl border border-zinc-800/80 bg-[#10131A] p-4 space-y-4">
              <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-200">
                Normalized Control Parameter Table
              </h3>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-zinc-800 text-zinc-400">
                      <th className="py-2 pr-4 font-semibold">Parameter Key</th>
                      <th className="py-2 pr-4 font-semibold">Control</th>
                      <th className="py-2 pr-4 font-semibold">Current Value</th>
                      <th className="py-2 font-semibold">Normalized [0..1]</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-800/60 font-mono">
                    {normalizedMatrix.map((row) => (
                      <tr key={row.key} className="text-zinc-200">
                        <td className="py-2.5 pr-4 text-indigo-300">{row.key}</td>
                        <td className="py-2.5 pr-4 font-sans text-zinc-300">{row.label}</td>
                        <td className="py-2.5 pr-4">{row.raw}</td>
                        <td className="py-2.5 text-emerald-300">{row.normalized}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </main>

        {/* Right Sidebar: Real Activity & Execution History */}
        <aside className="rounded-2xl border border-zinc-800/80 bg-[#10131A] p-4 space-y-4 h-fit shadow-lg">
          <div className="flex items-center justify-between border-b border-zinc-800/80 pb-3">
            <div className="flex items-center gap-2">
              <Activity className="w-4 h-4 text-emerald-400" />
              <h2 className="text-xs font-bold uppercase tracking-wider text-zinc-200">
                Execution Activity
              </h2>
            </div>
            {terminalTelemetryLogs.length > 0 && (
              <button
                type="button"
                onClick={() => setTerminalTelemetryLogs([])}
                className="text-[11px] text-zinc-400 hover:text-white cursor-pointer"
              >
                Clear
              </button>
            )}
          </div>

          <div className="space-y-2 max-h-[540px] overflow-y-auto pr-1">
            {terminalTelemetryLogs.length === 0 ? (
              <p className="text-xs text-zinc-500 py-6 text-center">
                Adjust controls or run a workspace record to inspect real execution events.
              </p>
            ) : (
              terminalTelemetryLogs.map((log) => (
                <div
                  key={log.id}
                  className="rounded-xl border border-zinc-800/80 bg-[#141821] p-2.5 space-y-1 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-zinc-200 inline-flex items-center gap-1.5">
                      {log.outcome === "success" ? (
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                      ) : log.outcome === "blocked" ? (
                        <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
                      ) : log.outcome === "error" ? (
                        <AlertTriangle className="w-3.5 h-3.5 text-rose-400" />
                      ) : (
                        <SlidersHorizontal className="w-3.5 h-3.5 text-indigo-400" />
                      )}
                      <span>{log.action}</span>
                    </span>
                    <span className="text-[10px] font-mono text-zinc-500">{log.timestamp}</span>
                  </div>
                  <p className="text-[11px] text-zinc-400 break-words">{log.detail}</p>
                  {typeof log.durationMs === "number" && (
                    <span className="inline-block text-[10px] font-mono text-indigo-300">
                      {log.durationMs} ms
                    </span>
                  )}
                </div>
              ))
            )}
          </div>
        </aside>
      </div>

      {/* Modal Slide-Over Inspector */}
      {selectedItem && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-2xl border border-zinc-800 bg-[#11141C] p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
              <h3 className="text-sm font-bold text-white">Inspect &amp; Edit Record</h3>
              <button
                type="button"
                onClick={() => setSelectedItem(null)}
                className="text-zinc-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-3">
              <div className="space-y-1">
                <label className="text-xs text-zinc-400">Title</label>
                <input
                  type="text"
                  value={selectedItem.title}
                  onChange={(e) => setSelectedItem({ ...selectedItem, title: e.target.value })}
                  className="w-full rounded-lg border border-zinc-800 bg-[#161B26] px-3 py-2 text-xs text-white focus:border-indigo-500 focus:outline-none"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs text-zinc-400">Input Concept</label>
                <textarea
                  rows={3}
                  value={selectedItem.inputText}
                  onChange={(e) => setSelectedItem({ ...selectedItem, inputText: e.target.value })}
                  className="w-full rounded-lg border border-zinc-800 bg-[#161B26] px-3 py-2 text-xs text-white focus:border-indigo-500 focus:outline-none"
                />
              </div>
              {selectedItem.refinedOutput && (
                <div className="space-y-1">
                  <label className="text-xs text-zinc-400">Architected Output</label>
                  <div className="rounded-lg border border-zinc-800 bg-[#0B0E14] p-3 text-xs text-zinc-300 font-mono leading-relaxed">
                    {selectedItem.refinedOutput}
                  </div>
                </div>
              )}
              {selectedItem.generatedImageUrl && (
                <div className="space-y-1">
                  <label className="text-xs text-zinc-400">Generated Preview</label>
                  <div className="rounded-lg border border-zinc-800 bg-[#090B10] p-2 flex justify-center">
                    <img
                      src={selectedItem.generatedImageUrl}
                      alt={selectedItem.title}
                      className="max-h-52 rounded object-contain"
                    />
                  </div>
                </div>
              )}
            </div>
            <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  const titleCheck = selectedItem.title.trim()
                    ? evaluateLocalContentPolicy(selectedItem.title)
                    : { allowed: true };
                  const textCheck = evaluateLocalContentPolicy(selectedItem.inputText);
                  if (!titleCheck.allowed || !textCheck.allowed) {
                    setPolicyNotice(textCheck.reason || "Blocked by active safety policy.");
                    setBlockedPromptContext({
                      itemId: selectedItem.id,
                      prompt: selectedItem.inputText,
                    });
                    return;
                  }
                  setActiveWorkspaceItems((prev) =>
                    prev.map((it) => (it.id === selectedItem.id ? selectedItem : it)),
                  );
                  appendLog("Record Saved", selectedItem.title, "updated");
                  setSelectedItem(null);
                }}
                className="px-3.5 py-2 rounded-lg border border-zinc-700 bg-[#181D28] text-xs font-semibold text-white hover:bg-zinc-800 cursor-pointer"
              >
                Save Changes
              </button>
              <button
                type="button"
                disabled={runningItemId === selectedItem.id}
                onClick={() => runPromptArchitect(selectedItem.id, selectedItem.inputText)}
                className="px-3.5 py-2 rounded-lg border border-zinc-700 bg-zinc-800 hover:bg-zinc-700 text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Play className="w-3.5 h-3.5" />
                <span>Refine Prompt</span>
              </button>
              <button
                type="button"
                disabled={generatingItemId === selectedItem.id}
                onClick={() => generateImageForRecord(selectedItem)}
                className="px-3.5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer"
              >
                {generatingItemId === selectedItem.id ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <ImagePlus className="w-3.5 h-3.5" />
                )}
                <span>Generate Image</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
