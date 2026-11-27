import { Brain, Flame, GitCompare, Layers, X } from 'lucide-react';

interface GuideModalProps {
  open: boolean;
  onClose: () => void;
}

export function GuideModal({ open, onClose }: GuideModalProps) {
  if (!open) return null;

  const cards = [
    {
      icon: Brain,
      color: 'text-indigo-300 border-indigo-400/30 bg-indigo-500/15',
      title: '1. Model = Which Brain & Weights',
      body: 'An LLM has billions of learned "weights" (e.g., 8B vs 70B). Switching the Model swaps the trained brain! Larger weights usually give deeper reasoning and cleaner nuance, while smaller weights reply even faster.',
    },
    {
      icon: Flame,
      color: 'text-rose-300 border-rose-400/30 bg-rose-500/15',
      title: '2. Temperature = Creativity Dial',
      body: 'At 0.1, the AI always picks the safest, most predictable next word. Around 0.7, it sounds natural. Above 1.3, it flattens word probability weights so surprising, creative, or wild words can win.',
    },
    {
      icon: Layers,
      color: 'text-emerald-300 border-emerald-400/30 bg-emerald-500/15',
      title: '3. Top-P, Penalties & Tokens',
      body: 'Top-P trims weird long-tail words from the pool. Frequency/Presence Penalties nudge the AI away from repeating words. Toggle "Token X-Ray" on any reply to see the word-chunks the AI actually reads!',
    },
    {
      icon: GitCompare,
      color: 'text-sky-300 border-sky-400/30 bg-sky-500/15',
      title: '4. Compare A vs B to See Changes',
      body: 'Don’t guess what changed! Use "See Changes vs Previous" or "Compare A vs B" to run two settings side-by-side on the same question and inspect every added/changed word and speed metric.',
    },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-md">
      <div className="relative w-full max-w-2xl rounded-2xl border border-white/15 bg-slate-900 p-6 shadow-2xl">
        <button
          type="button"
          onClick={onClose}
          className="absolute right-4 top-4 rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>

        <h2 className="text-xl font-bold text-white">
          Beginner&apos;s Cheat Sheet: How This Playground Works
        </h2>
        <p className="mt-1 text-xs text-slate-400">
          Four simple ideas that explain 95% of how modern AI language models behave.
        </p>

        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          {cards.map((c) => {
            const Icon = c.icon;
            return (
              <div
                key={c.title}
                className="rounded-xl border border-white/10 bg-slate-950/60 p-4 space-y-2"
              >
                <div className={`inline-flex rounded-lg border p-2 ${c.color}`}>
                  <Icon className="h-4 w-4" />
                </div>
                <h3 className="text-sm font-bold text-white">{c.title}</h3>
                <p className="text-xs leading-relaxed text-slate-300">{c.body}</p>
              </div>
            );
          })}
        </div>

        <div className="mt-5 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl bg-sky-500 px-5 py-2 text-xs font-bold text-white hover:bg-sky-400"
          >
            Got It — Let&apos;s Experiment!
          </button>
        </div>
      </div>
    </div>
  );
}
