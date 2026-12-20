import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, Megaphone, Sparkles } from "lucide-react";
import AuraAdStudio from "@/components/AuraAdStudio";

export const Route = createFileRoute("/ad-studio")({
  head: () => ({
    meta: [
      { title: "Aura Ad Studio — AI Advertising & Commercial Production Suite | AuraCraft" },
      {
        name: "description",
        content:
          "Professional AI advertising and commercial production studio for creating persuasive copy, high-end visuals, accurate typography, and animated video commercials.",
      },
      { property: "og:title", content: "Aura Ad Studio — AuraCraft" },
      {
        property: "og:description",
        content:
          "Transform simple business ideas into professional advertising campaigns with AI copywriting, visual composition, and Wan 2.2 video commercials.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AdStudioRoute,
});

function AdStudioRoute() {
  return (
    <div className="min-h-screen bg-[#07090E] text-slate-100 font-sans">
      <header className="sticky top-0 z-50 flex items-center justify-between border-b border-slate-800 bg-[#0E111A]/90 px-6 py-4 backdrop-blur">
        <div className="flex items-center gap-3">
          <Link
            to="/home"
            aria-label="Back to Dashboard"
            className="rounded-lg p-2 text-slate-400 transition hover:bg-slate-800 hover:text-indigo-400"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-indigo-500/40 bg-indigo-500/10 text-indigo-400">
            <Megaphone className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-base font-bold text-slate-100">Aura Ad Studio</h1>
            <p className="font-mono text-xs text-indigo-400">
              AI ADVERTISING & COMMERCIAL PRODUCTION STUDIO
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <Link
            to="/"
            className="px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white transition shadow-lg shadow-indigo-600/30"
          >
            Open Image Studio
          </Link>
        </div>
      </header>

      <main className="py-4">
        <AuraAdStudio />
      </main>
    </div>
  );
}
