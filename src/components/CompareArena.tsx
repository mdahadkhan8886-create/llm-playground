import { useMemo } from 'react';
import {
  ArrowLeftRight,
  GitCompare,
  Play,
  Sparkles,
  Square,
  TrendingUp,
} from 'lucide-react';
import type { ModelInfo, RunSnapshot, SamplingConfig } from '../types/playground';
import { EXPERIMENT_PROMPTS } from '../data/presets';
import { compareResponses } from '../utils/llmMath';
import { ControlDock } from './ControlDock';
import { ResponseCard } from './ResponseCard';

interface CompareArenaProps {
  prompt: string;
  onPromptChange: (val: string) => void;
  configA: SamplingConfig;
  configB: SamplingConfig;
  onChangeA: (patch: Partial<SamplingConfig>) => void;
  onChangeB: (patch: Partial<SamplingConfig>) => void;
  models: ModelInfo[];
  isRunning: boolean;
  onRunBoth: () => void;
  onStopBoth: () => void;
  history: RunSnapshot[];
  liveRunA: RunSnapshot | null;
  liveRunB: RunSnapshot | null;
  selectedSnapAId: string | null;
  selectedSnapBId: string | null;
  onSelectSnapA: (id: string) => void;
  onSelectSnapB: (id: string) => void;
  sourceMode: 'arena' | 'snapshots';
  onSourceModeChange: (mode: 'arena' | 'snapshots') => void;
}

export function CompareArena({
  prompt,
  onPromptChange,
  configA,
  configB,
  onChangeA,
  onChangeB,
  models,
  isRunning,
  onRunBoth,
  onStopBoth,
  history,
  liveRunA,
  liveRunB,
  selectedSnapAId,
  selectedSnapBId,
  onSelectSnapA,
  onSelectSnapB,
  sourceMode,
  onSourceModeChange,
}: CompareArenaProps) {

  const snapA =
    sourceMode === 'snapshots'
      ? history.find((h) => h.id === selectedSnapAId) ?? history[1] ?? null
      : liveRunA;

  const snapB =
    sourceMode === 'snapshots'
      ? history.find((h) => h.id === selectedSnapBId) ?? history[0] ?? null
      : liveRunB;

  const analysis = useMemo(() => {
    if (!snapA?.output || !snapB?.output) return null;
    return compareResponses(
      snapA.output,
      snapB.output,
      snapA.config,
      snapB.config,
      snapA.metrics.tokensPerSec,
      snapB.metrics.tokensPerSec
    );
  }, [snapA, snapB]);

  const applyClassicExperiment = (kind: 'temp' | 'model' | 'topP') => {
    if (kind === 'temp') {
      onChangeA({ temperature: 0.1, topP: 0.9, model: configA.model });
      onChangeB({ temperature: 1.5, topP: 1.0, model: configA.model });
    } else if (kind === 'model') {
      const smallOrFirst =
        models.find((m) => m.id.includes('7b') || m.id.includes('8b'))?.id ??
        models[0]?.id ??
        configA.model;
      const largeOrSecond =
        models.find((m) => m.id.includes('120b') || m.id.includes('70b') || m.id.includes('27b'))?.id ??
        models[1]?.id ??
        models[0]?.id ??
        configB.model;
      onChangeA({ model: smallOrFirst, temperature: 0.7 });
      onChangeB({
        model: largeOrSecond !== smallOrFirst ? largeOrSecond : (models[1]?.id ?? smallOrFirst),
        temperature: 0.7,
      });
    } else {
      onChangeA({ topP: 0.2, temperature: 1.0 });
      onChangeB({ topP: 1.0, temperature: 1.0 });
    }
  };

  return (
    <div className="space-y-6">
      {/* Mode Switch & Classic Experiments */}
      <div className="rounded-2xl border border-white/10 bg-slate-900/75 p-4 backdrop-blur-xl">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-base font-bold text-white">
              <GitCompare className="h-5 w-5 text-purple-400" />
              Side-by-Side Comparison &amp; Diff Lab
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              Ask the exact same question to <strong className="text-sky-300">Setup A</strong> and{' '}
              <strong className="text-purple-300">Setup B</strong> at once, and watch every word difference highlight automatically.
            </p>
          </div>

          <div className="flex rounded-xl border border-white/10 bg-slate-950/70 p-1 text-xs">
            <button
              type="button"
              onClick={() => onSourceModeChange('arena')}
              className={`rounded-lg px-3 py-1.5 font-semibold transition ${
                sourceMode === 'arena'
                  ? 'bg-purple-500/25 text-purple-100'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Live A vs B Race
            </button>
            <button
              type="button"
              onClick={() => onSourceModeChange('snapshots')}
              className={`rounded-lg px-3 py-1.5 font-semibold transition ${
                sourceMode === 'snapshots'
                  ? 'bg-purple-500/25 text-purple-100'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Compare History ({history.length})
            </button>
          </div>
        </div>

        {sourceMode === 'arena' ? (
          <div className="mt-4 space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-medium text-slate-400">
                1-Click Experiments:
              </span>
              <button
                type="button"
                onClick={() => applyClassicExperiment('temp')}
                className="rounded-lg border border-sky-400/25 bg-sky-500/10 px-2.5 py-1 text-xs font-medium text-sky-200 hover:bg-sky-500/20"
              >
                Temp 0.1 (Focused) vs 1.5 (Wild)
              </button>
              <button
                type="button"
                onClick={() => applyClassicExperiment('model')}
                className="rounded-lg border border-indigo-400/25 bg-indigo-500/10 px-2.5 py-1 text-xs font-medium text-indigo-200 hover:bg-indigo-500/20"
              >
                Small vs Large Model Brain
              </button>
              <button
                type="button"
                onClick={() => applyClassicExperiment('topP')}
                className="rounded-lg border border-emerald-400/25 bg-emerald-500/10 px-2.5 py-1 text-xs font-medium text-emerald-200 hover:bg-emerald-500/20"
              >
                Top-P 0.2 (Narrow) vs 1.0 (Wide)
              </button>
              <button
                type="button"
                onClick={() => {
                  const prevA = { ...configA };
                  onChangeA(configB);
                  onChangeB(prevA);
                }}
                className="ml-auto inline-flex items-center gap-1 rounded-lg border border-white/10 bg-slate-800/70 px-2.5 py-1 text-xs text-slate-300 hover:text-white"
              >
                <ArrowLeftRight className="h-3.5 w-3.5" /> Swap A &amp; B
              </button>
            </div>

            <div className="flex flex-col gap-2 sm:flex-row">
              <input
                type="text"
                value={prompt}
                onChange={(e) => onPromptChange(e.target.value)}
                onKeyDown={(e) => {
                  if ((e.metaKey || e.ctrlKey) && e.key === 'Enter' && !isRunning) {
                    onRunBoth();
                  }
                }}
                placeholder="Ask one question to test Setup A vs Setup B..."
                className="flex-1 rounded-xl border border-white/15 bg-slate-950/75 px-4 py-3 text-sm text-white placeholder-slate-500 focus:border-purple-400 focus:outline-none"
              />
              {isRunning ? (
                <button
                  type="button"
                  onClick={onStopBoth}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-rose-500/80 px-5 py-3 text-sm font-semibold text-white transition hover:bg-rose-500"
                >
                  <Square className="h-4 w-4 fill-current" />
                  Stop Both
                </button>
              ) : (
                <button
                  type="button"
                  disabled={!prompt.trim()}
                  onClick={onRunBoth}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-sky-500 via-indigo-500 to-purple-500 px-5 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-500/25 transition hover:brightness-110 disabled:opacity-40"
                >
                  <Play className="h-4 w-4 fill-current" />
                  Run A vs B
                </button>
              )}
            </div>

            <div className="flex flex-wrap gap-1.5">
              {EXPERIMENT_PROMPTS.map((exp) => (
                <button
                  key={exp.title}
                  type="button"
                  onClick={() => onPromptChange(exp.prompt)}
                  className="rounded-lg border border-white/10 bg-slate-950/50 px-2.5 py-1 text-[11px] text-slate-300 hover:border-purple-400/40 hover:text-white"
                  title={exp.tip}
                >
                  Try: {exp.title}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-sky-400/20 bg-slate-950/60 p-3">
              <label className="block text-xs font-semibold text-sky-300 mb-1.5">
                Baseline Snapshot (A)
              </label>
              <select
                value={snapA?.id ?? ''}
                onChange={(e) => onSelectSnapA(e.target.value)}
                className="w-full rounded-lg border border-white/10 bg-slate-900 px-3 py-2 text-xs text-white"
              >
                {history.length === 0 && <option value="">No runs yet</option>}
                {history.map((h) => (
                  <option key={h.id} value={h.id}>
                    {h.label} — {h.config.model} (T={h.config.temperature.toFixed(2)}) •{' '}
                    {h.prompt.slice(0, 35)}
                  </option>
                ))}
              </select>
            </div>

            <div className="rounded-xl border border-purple-400/20 bg-slate-950/60 p-3">
              <label className="block text-xs font-semibold text-purple-300 mb-1.5">
                Compared Snapshot (B)
              </label>
              <select
                value={snapB?.id ?? ''}
                onChange={(e) => onSelectSnapB(e.target.value)}
                className="w-full rounded-lg border border-white/10 bg-slate-900 px-3 py-2 text-xs text-white"
              >
                {history.length === 0 && <option value="">No runs yet</option>}
                {history.map((h) => (
                  <option key={h.id} value={h.id}>
                    {h.label} — {h.config.model} (T={h.config.temperature.toFixed(2)}) •{' '}
                    {h.prompt.slice(0, 35)}
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}
      </div>

      {/* Side-by-Side Config Dials in Live Race mode */}
      {sourceMode === 'arena' && (
        <div className="grid gap-5 lg:grid-cols-2">
          <ControlDock
            title="Setup A (Baseline)"
            config={configA}
            models={models}
            onChange={onChangeA}
            compact
          />
          <ControlDock
            title="Setup B (Challenger)"
            config={configB}
            models={models}
            onChange={onChangeB}
            compact
          />
        </div>
      )}

      {/* Side-by-Side Responses */}
      {(snapA || snapB) && (
        <div className="grid gap-5 lg:grid-cols-2">
          <div>
            {snapA ? (
              <ResponseCard run={snapA} isStreaming={isRunning && sourceMode === 'arena'} />
            ) : (
              <div className="rounded-2xl border border-dashed border-white/15 p-8 text-center text-sm text-slate-400">
                Waiting for Snapshot A…
              </div>
            )}
          </div>
          <div>
            {snapB ? (
              <ResponseCard run={snapB} isStreaming={isRunning && sourceMode === 'arena'} />
            ) : (
              <div className="rounded-2xl border border-dashed border-white/15 p-8 text-center text-sm text-slate-400">
                Waiting for Snapshot B…
              </div>
            )}
          </div>
        </div>
      )}

      {/* Visual Word-by-Word Diff & Insights */}
      {analysis && !isRunning && (
        <div className="rounded-2xl border border-purple-400/25 bg-slate-900/80 p-5 backdrop-blur-xl shadow-2xl space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
            <div className="flex items-center gap-2">
              <TrendingUp className="h-5 w-5 text-emerald-400" />
              <h3 className="text-base font-bold text-white">
                What Changed Between A and B?
              </h3>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="rounded-lg border border-sky-400/30 bg-sky-500/15 px-2.5 py-1 font-mono font-semibold text-sky-200">
                {analysis.similarityPct}% Word Overlap
              </span>
              <span className="rounded-lg border border-white/10 bg-slate-950/70 px-2.5 py-1 font-mono text-slate-200">
                Length: {analysis.wordDelta >= 0 ? `+${analysis.wordDelta}` : analysis.wordDelta} words
              </span>
              <span className="rounded-lg border border-white/10 bg-slate-950/70 px-2.5 py-1 font-mono text-emerald-300">
                Variety: {analysis.vocabDeltaPct >= 0 ? `+${analysis.vocabDeltaPct}%` : `${analysis.vocabDeltaPct}%`}
              </span>
              <span className="rounded-lg border border-white/10 bg-slate-950/70 px-2.5 py-1 font-mono text-amber-300">
                Speed: {analysis.speedDelta >= 0 ? `+${analysis.speedDelta}` : analysis.speedDelta} tok/s
              </span>
            </div>
          </div>

          {/* Plain-English Insights */}
          <div className="rounded-xl border border-indigo-400/20 bg-indigo-500/10 p-3 space-y-1.5">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-indigo-200">
              <Sparkles className="h-3.5 w-3.5" />
              Why did the AI answer differently?
            </div>
            <ul className="list-disc pl-5 space-y-1 text-xs text-slate-200">
              {analysis.insights.map((line, i) => (
                <li key={i}>{line}</li>
              ))}
            </ul>
          </div>

          {/* Highlighted Diff View */}
          <div>
            <div className="mb-2 flex flex-wrap items-center gap-3 text-[11px] text-slate-400">
              <span className="font-semibold text-slate-200">Word-by-Word Visual Diff:</span>
              <span className="inline-flex items-center gap-1">
                <span className="inline-block h-2.5 w-2.5 rounded bg-emerald-500/40 border border-emerald-400/60" />
                Added / Changed in B
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="inline-block h-2.5 w-2.5 rounded bg-rose-500/35 border border-rose-400/50" />
                Removed from A
              </span>
            </div>
            <div className="rounded-xl border border-white/10 bg-slate-950/80 p-4 text-[14px] leading-relaxed">
              {analysis.segments.map((seg, idx) => {
                if (seg.type === 'equal') {
                  return (
                    <span key={idx} className="text-slate-200">
                      {seg.text}
                    </span>
                  );
                }
                if (seg.type === 'added') {
                  return (
                    <span
                      key={idx}
                      className="rounded bg-emerald-500/20 px-1 py-0.5 text-emerald-200 border-b border-emerald-400/50"
                    >
                      {seg.text}
                    </span>
                  );
                }
                return (
                  <span
                    key={idx}
                    className="rounded bg-rose-500/15 px-1 py-0.5 text-rose-300/80 line-through"
                  >
                    {seg.text}
                  </span>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
