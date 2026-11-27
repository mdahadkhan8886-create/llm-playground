import { ArrowRight, BrainCircuit, CheckCircle2, Filter, Hash, Radio } from 'lucide-react';

interface PipelineBannerProps {
  phase: 'idle' | 'tokenizing' | 'thinking' | 'streaming' | 'done';
  promptTokens: number;
  modelName: string;
  temperature: number;
  topP: number;
  tokensPerSec: number;
}

export function PipelineBanner({
  phase,
  promptTokens,
  modelName,
  temperature,
  topP,
  tokensPerSec,
}: PipelineBannerProps) {
  const steps = [
    {
      id: 'tokens',
      title: '1. Prompt → Tokens',
      detail: `${promptTokens} input chunks`,
      icon: Hash,
      active: phase === 'tokenizing',
      complete: phase === 'thinking' || phase === 'streaming' || phase === 'done',
    },
    {
      id: 'brain',
      title: '2. Model Weights',
      detail: modelName,
      icon: BrainCircuit,
      active: phase === 'thinking',
      complete: phase === 'streaming' || phase === 'done',
    },
    {
      id: 'filter',
      title: '3. Probability Knobs',
      detail: `T ${temperature.toFixed(2)} • Top-P ${topP.toFixed(2)}`,
      icon: Filter,
      active: phase === 'thinking' || phase === 'streaming',
      complete: phase === 'done',
    },
    {
      id: 'stream',
      title: '4. Word Stream',
      detail: tokensPerSec > 0 ? `${tokensPerSec} tok/s` : 'Ready',
      icon: Radio,
      active: phase === 'streaming',
      complete: phase === 'done',
    },
  ];

  return (
    <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
      {steps.map((step, idx) => {
        const Icon = step.complete ? CheckCircle2 : step.icon;
        return (
          <div
            key={step.id}
            className={`relative flex items-center gap-2.5 rounded-xl border px-3 py-2 transition-all duration-300 ${
              step.active
                ? 'border-sky-400/60 bg-sky-500/15 shadow-lg shadow-sky-500/10'
                : step.complete
                  ? 'border-emerald-400/35 bg-emerald-500/10'
                  : 'border-white/10 bg-slate-900/55'
            }`}
          >
            <div
              className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${
                step.active
                  ? 'bg-sky-400/20 text-sky-300 animate-pulse'
                  : step.complete
                    ? 'bg-emerald-400/20 text-emerald-300'
                    : 'bg-slate-800 text-slate-400'
              }`}
            >
              <Icon className="h-4 w-4" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="truncate text-[11px] font-semibold text-white">
                {step.title}
              </div>
              <div className="truncate font-mono text-[10px] text-slate-400">
                {step.detail}
              </div>
            </div>
            {idx < steps.length - 1 && (
              <ArrowRight className="hidden h-3 w-3 shrink-0 text-slate-600 lg:block" />
            )}
          </div>
        );
      })}
    </div>
  );
}
