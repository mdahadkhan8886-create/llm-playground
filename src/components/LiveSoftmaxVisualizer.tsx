import { useMemo, useState } from 'react';
import { Dices, Flame, Sparkles, Filter } from 'lucide-react';
import {
  SOFTMAX_SCENARIOS,
  computeTokenProbabilities,
  getTemperatureMood,
} from '../utils/llmMath';

interface LiveSoftmaxVisualizerProps {
  temperature: number;
  topP: number;
  frequencyPenalty: number;
  presencePenalty: number;
  compact?: boolean;
  onOpenFullLab?: () => void;
}

export function LiveSoftmaxVisualizer({
  temperature,
  topP,
  frequencyPenalty,
  presencePenalty,
  compact = false,
  onOpenFullLab,
}: LiveSoftmaxVisualizerProps) {
  const [scenarioIdx, setScenarioIdx] = useState(0);
  const [pickedWord, setPickedWord] = useState<string | null>(null);
  const [rollHistory, setRollHistory] = useState<string[]>([]);

  const scenario = SOFTMAX_SCENARIOS[scenarioIdx] ?? SOFTMAX_SCENARIOS[0];

  const candidates = useMemo(
    () =>
      computeTokenProbabilities(
        scenario,
        temperature,
        topP,
        frequencyPenalty,
        presencePenalty
      ),
    [scenario, temperature, topP, frequencyPenalty, presencePenalty]
  );

  const mood = getTemperatureMood(temperature);
  const allowedPool = candidates.filter((c) => c.inTopP);

  const rollNextWord = () => {
    const totalAllowed = allowedPool.reduce((sum, c) => sum + c.probability, 0) || 1;
    let r = Math.random() * totalAllowed;
    let chosen = allowedPool[0]?.word ?? candidates[0].word;
    for (const item of allowedPool) {
      r -= item.probability;
      if (r <= 0) {
        chosen = item.word;
        break;
      }
    }
    setPickedWord(chosen);
    setRollHistory((prev) => [chosen, ...prev].slice(0, 8));
  };

  return (
    <div className="rounded-2xl border border-white/10 bg-slate-900/70 p-4 backdrop-blur-xl shadow-xl">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <Flame className="h-4 w-4 text-sky-400" />
            <h3 className="text-sm font-semibold text-white">
              Live Word Probability Weights
            </h3>
            <span
              className={`rounded-full border px-2 py-0.5 text-[11px] font-medium ${mood.badgeClass}`}
            >
              T = {temperature.toFixed(2)}
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-400">
            Drag <strong className="text-slate-200">Temperature</strong> or{' '}
            <strong className="text-slate-200">Top-P</strong> to see how the AI reshapes word probabilities right before picking the next word.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {!compact && (
            <div className="flex rounded-lg border border-white/10 bg-slate-950/60 p-0.5">
              {SOFTMAX_SCENARIOS.map((sc, idx) => (
                <button
                  key={sc.id}
                  type="button"
                  onClick={() => {
                    setScenarioIdx(idx);
                    setPickedWord(null);
                    setRollHistory([]);
                  }}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium transition ${
                    idx === scenarioIdx
                      ? 'bg-sky-500/20 text-sky-200'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {sc.title}
                </button>
              ))}
            </div>
          )}
          <button
            type="button"
            onClick={rollNextWord}
            className="inline-flex items-center gap-1.5 rounded-lg border border-sky-400/30 bg-sky-500/15 px-3 py-1.5 text-xs font-semibold text-sky-200 transition hover:bg-sky-500/25 active:scale-95"
          >
            <Dices className="h-3.5 w-3.5" />
            Pick Next Word
          </button>
        </div>
      </div>

      <div className="mt-3 rounded-xl border border-white/5 bg-slate-950/70 px-3 py-2 text-xs text-slate-300">
        <span className="text-slate-500">Prompt: </span>
        <span>{scenario.promptLead}</span>{' '}
        <span className="inline-flex items-center rounded-md border border-dashed border-sky-400/40 bg-sky-500/10 px-2 py-0.5 font-mono font-semibold text-sky-200">
          {pickedWord ?? '???'}
        </span>
      </div>

      <div className="mt-3 space-y-2">
        {candidates.map((item, idx) => {
          const pct = Math.round(item.probability * 1000) / 10;
          const isPicked = pickedWord === item.word;
          return (
            <div
              key={item.word}
              className={`group rounded-xl border px-3 py-2 transition-all duration-300 ${
                isPicked
                  ? 'border-emerald-400/60 bg-emerald-500/15 shadow-sm shadow-emerald-500/20'
                  : item.inTopP
                    ? 'border-white/10 bg-slate-950/50'
                    : 'border-white/5 bg-slate-950/25 opacity-45'
              }`}
            >
              <div className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-2">
                  <span className="w-4 font-mono text-[11px] text-slate-500">
                    #{idx + 1}
                  </span>
                  <span className="font-mono font-semibold text-slate-100">
                    {item.word}
                  </span>
                  {!item.inTopP && (
                    <span className="inline-flex items-center gap-1 rounded bg-rose-500/15 px-1.5 py-0.5 text-[10px] font-medium text-rose-300">
                      <Filter className="h-2.5 w-2.5" />
                      Cut by Top-P
                    </span>
                  )}
                  {item.alreadyAppeared && (
                    <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] text-amber-300">
                      Seen before{item.repeatedCount > 1 ? ` ×${item.repeatedCount}` : ''}
                    </span>
                  )}
                  {isPicked && (
                    <span className="inline-flex items-center gap-1 rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-200">
                      <Sparkles className="h-2.5 w-2.5" />
                      Chosen!
                    </span>
                  )}
                </div>
                <span className="font-mono font-semibold text-slate-200">
                  {pct.toFixed(1)}%
                </span>
              </div>
              <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-800">
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{
                    width: `${Math.max(2, pct)}%`,
                    background: item.inTopP
                      ? `linear-gradient(90deg, ${mood.accentHex}, #34d399)`
                      : '#475569',
                  }}
                />
              </div>
            </div>
          );
        })}
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
        <div>
          {rollHistory.length > 0 ? (
            <span>
              Recent picks:{' '}
              {rollHistory.map((w, i) => (
                <span
                  key={`${w}-${i}`}
                  className="mr-1 inline-block rounded bg-slate-800 px-1.5 py-0.5 font-mono text-slate-200"
                >
                  {w}
                </span>
              ))}
            </span>
          ) : (
            <span>
              {allowedPool.length} of {candidates.length} words allowed inside Top-P ({Math.round(topP * 100)}% pool)
            </span>
          )}
        </div>
        {compact && onOpenFullLab && (
          <button
            type="button"
            onClick={onOpenFullLab}
            className="font-semibold text-sky-300 hover:text-sky-200 underline underline-offset-2"
          >
            Open Interactive Weight Lab →
          </button>
        )}
      </div>
    </div>
  );
}
