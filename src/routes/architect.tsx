import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, Sparkles, Wand2 } from "lucide-react";
import PromptArchitect from "@/components/PromptArchitect";

export const Route = createFileRoute("/architect")({
  head: () => ({
    meta: [
      { title: "Creative Prompt Architect — AuraCraft.ai" },
      {
        name: "description",
        content:
          "Transform simple concepts into visually stunning prompts with volumetric lighting, 85mm prime optics, hyper-realistic textures, and professional directives.",
      },
      { property: "og:title", content: "Creative Prompt Architect — AuraCraft.ai" },
      {
        property: "og:description",
        content:
          "Professional prompt engineering suite for Midjourney, DALL-E 3, Stable Diffusion, and Flux.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ArchitectRoute,
});

function ArchitectRoute() {
  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 font-sans">
      <header className="sticky top-0 z-50 flex items-center justify-between border-b border-slate-800 bg-slate-900/90 px-6 py-4 backdrop-blur">
        <div className="flex items-center gap-3">
          <Link
            to="/"
            aria-label="Back to Studio"
            className="rounded-lg p-2 text-slate-400 transition hover:bg-slate-800 hover:text-amber-400"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-amber-500/40 bg-amber-500/10 text-amber-400">
            <Sparkles className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-base font-bold text-slate-100">Creative Prompt Architect</h1>
            <p className="font-mono text-xs text-amber-400">
              VISUAL EXPANSION & ATMOSPHERIC ENGINE
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <Link
            to="/"
            className="px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 transition"
          >
            Open Image Studio
          </Link>
        </div>
      </header>

      <main className="py-2">
        <PromptArchitect
          onApplyToStudio={(prompt) => {
            sessionStorage.setItem("auracraft_architected_prompt", prompt);
            window.location.href = "/";
          }}
        />
      </main>
    </div>
  );
}
