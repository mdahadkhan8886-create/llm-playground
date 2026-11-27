import { useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Cpu,
  Dices,
  HelpCircle,
  Sparkles,
  Thermometer,
  Zap,
} from 'lucide-react';
import type { ModelInfo, SamplingConfig } from '../types/playground';
import { BEHAVIOR_PRESETS } from '../data/presets';
import { getTemperatureMood } from '../utils/llmMath';

interface ControlDockProps {
  config: SamplingConfig;
  models: ModelInfo[];
  onChange: (patch: Partial<SamplingConfig>) => void;
  title?: string;
  compact?: boolean;
}

export function ControlDock({
  config,
  models,
  onChange,
  title = 'AI Brain & Knobs',
  compact = false,
}: ControlDockProps) {
  const [showAdvanced, setShowAdvanced] = useState(false);

  const selectedModel = models.find((m) => m.id === config.model) ?? models[0];
  const mood = getTemperatureMood(config.temperature);

  const activePresetId = BEHAVIOR_PRESETS.find(
    (p) =>
      Math.abs((p.patch.temperature ?? -1) - config.temperature) < 0.05 &&
      Math.abs((p.patch.topP ?? -1) - config.topP) < 0.05
  )?.id;

  return (
    <div className="rounded-2xl border border-white/10 bg-slate-900/75 p-4 backdrop-blur-xl shadow-2xl space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-sky-400" />
          <h2 className="text-sm font-bold tracking-wide text-white">{title}</h2>
        </div>
        <span
          className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${mood.badgeClass}`}
        >
          {mood.label}
        </span>
      </div>

      {/* 1-Click Beginner Presets */}
      <div>
        <div className="mb-1.5 text-[11px] font-medium text-slate-400">
          Quick Mood Presets (1-Click):
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          {BEHAVIOR_PRESETS.map((preset) => {
            const isActive = activePresetId === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => onChange(preset.patch)}
                className={`rounded-xl border bg-gradient-to-br px-2.5 py-2 text-left transition active:scale-[0.98] ${
                  isActive
                    ? `${preset.accent} ring-1 ring-white/30`
                    : 'border-white/10 bg-slate-950/50 text-slate-300 hover:border-white/20 hover:bg-slate-900'
                }`}
              >
                <div className="text-xs font-semibold">{preset.name}</div>
                <div className="text-[10px] opacity-80">{preset.tagline}</div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Model Selector (= Neural Weights Switcher) */}
      <div className="rounded-xl border border-white/10 bg-slate-950/60 p-3 space-y-2">
        <div className="flex items-center justify-between">
          <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-200">
            <Cpu className="h-3.5 w-3.5 text-indigo-400" />
            AI Model (Swaps Weights)
          </label>
          {selectedModel && (
            <span className="rounded bg-indigo-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-200">
              {selectedModel.sizeLabel}
            </span>
          )}
        </div>
        <select
          value={config.model}
          onChange={(e) => onChange({ model: e.target.value })}
          className="w-full rounded-lg border border-white/15 bg-slate-900 px-2.5 py-2 text-xs font-medium text-white focus:border-sky-400 focus:outline-none"
        >
          {models.map((m) => (
            <option key={m.id} value={m.id}>
              {m.name} ({m.sizeLabel} • {m.speedBadge})
            </option>
          ))}
        </select>
        {selectedModel && !compact && (
          <p className="text-[11px] leading-relaxed text-slate-400">
            {selectedModel.summary}
          </p>
        )}
      </div>

      {/* Temperature Slider */}
      <div className="rounded-xl border border-white/10 bg-slate-950/60 p-3 space-y-2">
        <div className="flex items-center justify-between">
          <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-200">
            <Thermometer className="h-3.5 w-3.5" style={{ color: mood.accentHex }} />
            Temperature (Creativity)
          </label>
          <span
            className="rounded-md bg-slate-900 px-2 py-0.5 font-mono text-xs font-bold"
            style={{ color: mood.accentHex }}
          >
            {config.temperature.toFixed(2)}
          </span>
        </div>
        <input
          type="range"
          min={0}
          max={2}
          step={0.05}
          value={config.temperature}
          onChange={(e) => onChange({ temperature: Number(e.target.value) })}
          className="w-full cursor-pointer accent-sky-400"
        />
        <div className="flex justify-between text-[10px] text-slate-500">
          <span>0.0 Exact</span>
          <span>0.7 Balanced</span>
          <span>2.0 Wild</span>
        </div>
        {!compact && (
          <p className="text-[11px] leading-relaxed text-slate-400">
            {mood.description}
          </p>
        )}
      </div>

      {/* Top-P Nucleus Filter */}
      <div className="rounded-xl border border-white/10 bg-slate-950/60 p-3 space-y-2">
        <div className="flex items-center justify-between">
          <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-200">
            <Zap className="h-3.5 w-3.5 text-emerald-400" />
            Top-P (Word Pool Cutoff)
          </label>
          <span className="rounded-md bg-slate-900 px-2 py-0.5 font-mono text-xs font-bold text-emerald-300">
            {config.topP.toFixed(2)}
          </span>
        </div>
        <input
          type="range"
          min={0.1}
          max={1}
          step={0.05}
          value={config.topP}
          onChange={(e) => onChange({ topP: Number(e.target.value) })}
          className="w-full cursor-pointer accent-emerald-400"
        />
        <div className="flex justify-between text-[10px] text-slate-500">
          <span>0.1 Top 10% Safe</span>
          <span>1.0 All Words</span>
        </div>
        {!compact && (
          <p className="text-[11px] leading-relaxed text-slate-400">
            Keeps only the top {Math.round(config.topP * 100)}% probability mass of candidate words and cuts off weird long-tail picks.
          </p>
        )}
      </div>

      {/* Collapsible Advanced Knobs */}
      <div className="rounded-xl border border-white/10 bg-slate-950/40">
        <button
          type="button"
          onClick={() => setShowAdvanced((s) => !s)}
          className="flex w-full items-center justify-between px-3 py-2.5 text-xs font-semibold text-slate-300 hover:text-white"
        >
          <span>More Weight &amp; Output Knobs (Penalties, Length, Seed)</span>
          {showAdvanced ? (
            <ChevronUp className="h-4 w-4 text-slate-400" />
          ) : (
            <ChevronDown className="h-4 w-4 text-slate-400" />
          )}
        </button>

        {showAdvanced && (
          <div className="space-y-3 border-t border-white/10 p-3 text-xs">
            {/* Max Tokens */}
            <div>
              <div className="flex justify-between text-slate-300">
                <span>Max Reply Length (Tokens)</span>
                <span className="font-mono font-semibold text-sky-300">{config.maxTokens}</span>
              </div>
              <input
                type="range"
                min={64}
                max={2560}
                step={32}
                value={config.maxTokens}
                onChange={(e) => onChange({ maxTokens: Number(e.target.value) })}
                className="mt-1 w-full accent-sky-400"
              />
              <p className="text-[10px] text-slate-500">
                Stops generation once the reply hits this token count (~¾ of a word per token).
              </p>
            </div>

            {/* Frequency Penalty */}
            <div>
              <div className="flex justify-between text-slate-300">
                <span>Frequency Penalty (Stop Repeats)</span>
                <span className="font-mono font-semibold text-amber-300">
                  {config.frequencyPenalty.toFixed(1)}
                </span>
              </div>
              <input
                type="range"
                min={-1}
                max={2}
                step={0.1}
                value={config.frequencyPenalty}
                onChange={(e) => onChange({ frequencyPenalty: Number(e.target.value) })}
                className="mt-1 w-full accent-amber-400"
              />
              <p className="text-[10px] text-slate-500">
                Higher values lower the weight of words already repeated many times.
              </p>
            </div>

            {/* Presence Penalty */}
            <div>
              <div className="flex justify-between text-slate-300">
                <span>Presence Penalty (Fresh Topics)</span>
                <span className="font-mono font-semibold text-purple-300">
                  {config.presencePenalty.toFixed(1)}
                </span>
              </div>
              <input
                type="range"
                min={-1}
                max={2}
                step={0.1}
                value={config.presencePenalty}
                onChange={(e) => onChange({ presencePenalty: Number(e.target.value) })}
                className="mt-1 w-full accent-purple-400"
              />
              <p className="text-[10px] text-slate-500">
                Encourages introducing new words and ideas that haven&apos;t appeared yet.
              </p>
            </div>

            {/* Seed lock */}
            <div className="flex items-center justify-between gap-2 rounded-lg border border-white/10 bg-slate-900/70 p-2">
              <label className="flex items-center gap-2 text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={config.seedEnabled}
                  onChange={(e) => onChange({ seedEnabled: e.target.checked })}
                  className="rounded accent-sky-400"
                />
                <span>Lock Seed</span>
              </label>
              <div className="flex items-center gap-1">
                <input
                  type="number"
                  disabled={!config.seedEnabled}
                  value={config.seed}
                  onChange={(e) => onChange({ seed: Number(e.target.value) || 0 })}
                  className="w-20 rounded border border-white/10 bg-slate-950 px-2 py-1 font-mono text-xs text-white disabled:opacity-40"
                />
                <button
                  type="button"
                  disabled={!config.seedEnabled}
                  onClick={() => onChange({ seed: Math.floor(Math.random() * 9999) + 1 })}
                  className="rounded border border-white/10 bg-slate-800 p-1 text-slate-300 hover:text-white disabled:opacity-40"
                  title="Randomize seed"
                >
                  <Dices className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            {/* JSON mode */}
            <label className="flex items-center justify-between rounded-lg border border-white/10 bg-slate-900/70 p-2 cursor-pointer">
              <span className="text-slate-300">Force Structured JSON Output</span>
              <input
                type="checkbox"
                checked={config.jsonMode}
                onChange={(e) => onChange({ jsonMode: e.target.checked })}
                className="rounded accent-emerald-400"
              />
            </label>
          </div>
        )}
      </div>

      {!compact && (
        <div className="flex items-start gap-2 rounded-xl border border-sky-500/15 bg-sky-500/5 p-2.5 text-[11px] leading-relaxed text-slate-400">
          <HelpCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sky-400" />
          <span>
            <strong className="text-slate-200">Note on &ldquo;Weights&rdquo;:</strong> Cloud APIs keep neural weights fixed per model. Switching the <strong className="text-slate-200">Model</strong> swaps those trained weights, while <strong className="text-slate-200">Temp, Top-P &amp; Penalties</strong> alter the word probability weights live!
          </span>
        </div>
      )}
    </div>
  );
}
