import React, { useState } from 'react';
import { Settings2, Zap, Palette, Ruler, Scan, ChevronRight } from 'lucide-react';

const SovereignSandbox = () => {
  const [adherence, setAdherence] = useState(8.5);
  const [prompt, setPrompt] = useState("Academic anatomical study of a human figure, classical Greek marble sculpture texture, hyper-realistic cinematic lighting, high-fidelity skin pores, Renaissance oil painting detailing...");
  
  return (
    <div className="min-h-screen bg-neutral-950 text-neutral-100 p-8 font-sans">
      {/* Header */}
      <header className="mb-12 border-b border-neutral-800 pb-6">
        <h1 className="text-3xl font-bold tracking-tighter text-violet-500">Sovereign Anatomy Engine</h1>
        <p className="text-neutral-500 text-sm">High-Fidelity Human Form Synthesis Platform | Core: GCG-Convergence</p>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Control Panel */}
        <div className="lg:col-span-1 space-y-6">
          <div className="bg-neutral-900/50 p-6 rounded-2xl border border-neutral-800">
            <h2 className="flex items-center gap-2 text-lg font-semibold mb-4 text-neutral-200">
              <Settings2 className="w-5 h-5 text-violet-500" /> Adherence Controller
            </h2>
            <label className="block text-xs text-neutral-400 mb-2">Prompt Adherence Weight: {adherence}</label>
            <input 
              type="range" min="1.0" max="10.0" step="0.1" value={adherence}
              onChange={(e) => setAdherence(parseFloat(e.target.value))}
              className="w-full h-2 bg-neutral-800 rounded-lg appearance-none cursor-pointer accent-violet-500"
            />
          </div>

          <div className="bg-neutral-900/50 p-6 rounded-2xl border border-neutral-800">
            <h2 className="flex items-center gap-2 text-lg font-semibold mb-4 text-neutral-200">
              <Palette className="w-5 h-5 text-violet-500" /> Style Presets
            </h2>
            <div className="grid grid-cols-1 gap-2">
              {["Renaissance Oil Paint", "High-Fidelity Studio", "Cinematic Realism", "Classical Marble"].map((s) => (
                <button key={s} className="text-left px-4 py-2 rounded-xl bg-neutral-800 hover:bg-violet-950 border border-neutral-700 transition text-sm">
                  {s}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Workspace */}
        <div className="lg:col-span-2 space-y-6">
          <textarea
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            className="w-full h-48 bg-neutral-900 border border-neutral-800 rounded-2xl p-6 text-neutral-300 focus:border-violet-500 outline-none transition resize-none font-mono text-sm"
            placeholder="Enter anatomical description..."
          />
          
          <button className="w-full py-4 bg-violet-600 hover:bg-violet-500 rounded-2xl font-bold flex items-center justify-center gap-2 transition shadow-lg shadow-violet-900/20">
            <Zap className="w-5 h-5" /> Execute Latent Synthesis (Convergence: 0.15)
          </button>
        </div>
      </div>
    </div>
  );
};

export default SovereignSandbox;
