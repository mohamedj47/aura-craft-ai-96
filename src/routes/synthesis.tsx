import { createFileRoute, Link } from "@tanstack/react-router";
import { Video, Layers, ShieldCheck } from "lucide-react";
import ImageToVideo from "@/components/ImageToVideo";

export const Route = createFileRoute("/synthesis")({
  head: () => ({
    meta: [
      { title: "Professional AI Video Studio (Wan 2.2) — AuraCraft.ai" },
      {
        name: "description",
        content:
          "Cinematic image-to-video kinematics studio powered by Wan 2.2, advanced camera controls, motion adjustments, character references, and multi-shot timeline.",
      },
      { property: "og:title", content: "Professional AI Video Studio — AuraCraft.ai" },
      { property: "og:type", content: "video.other" },
    ],
  }),
  component: SynthesisRoute,
});

function SynthesisRoute() {
  return (
    <div className="space-y-6">
      {/* Studio Header Banner */}
      <div className="rounded-2xl bg-gradient-to-r from-[#131622] via-[#171B2A] to-[#131622] border border-slate-800 p-6 shadow-xl flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-indigo-600 to-purple-600 flex items-center justify-center shadow-lg shadow-indigo-600/30">
            <Video className="w-6 h-6 text-white" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-bold tracking-tight text-white">
                Professional AI Video Studio
              </h1>
              <span className="px-2.5 py-0.5 rounded-full bg-indigo-500/10 border border-indigo-500/30 text-[11px] font-mono text-indigo-400">
                Wan 2.2 Kinematics
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              استوديو توليد وحركة الفيديو المتقدم مع التحكم الكامل بالكاميرا، الإطارات، المراجع
              الشخصية وقائمة التصدير.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-900/80 border border-slate-800 text-xs text-slate-300">
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
            <span>ZeroGPU Quota Guard Active</span>
          </div>
          <Link
            to="/gallery"
            className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 transition flex items-center gap-2 shadow"
          >
            <Layers className="w-4 h-4 text-indigo-400" />
            <span>عرض المعرض</span>
          </Link>
        </div>
      </div>

      {/* Video Studio Main Content */}
      <div className="rounded-2xl bg-[#131622] border border-slate-800 shadow-2xl overflow-hidden">
        <ImageToVideo />
      </div>
    </div>
  );
}
