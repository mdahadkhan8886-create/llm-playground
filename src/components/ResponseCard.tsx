import { useState } from 'react';
import {
  Check,
  Code2,
  Copy,
  GitCompare,
  Layers,
  Sparkles,
  Timer,
  Zap,
} from 'lucide-react';
import type { RunSnapshot } from '../types/playground';
import { getTemperatureMood } from '../utils/llmMath';
import { TokenXRayText } from './TokenXRayText';

interface ResponseCardProps {
  run: RunSnapshot;
  isStreaming?: boolean;
  canCompareWithPrevious?: boolean;
  isBaseline?: boolean;
  onCompareWithPrevious?: () => void;
  onPinBaseline?: () => void;
}

export function ResponseCard({
  run,
  isStreaming = false,
  canCompareWithPrevious = false,
  isBaseline = false,
  onCompareWithPrevious,
  onPinBaseline,
}: ResponseCardProps) {
  const [xray, setXray] = useState(false);
  const [showJson, setShowJson] = useState(false);
  const [copied, setCopied] = useState(false);

  const mood = getTemperatureMood(run.config.temperature);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(run.output);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // Ignore clipboard failures on non-HTTPS contexts
    }
  };

  return (
    <div
      className={`rounded-2xl border bg-slate-900/75 p-5 backdrop-blur-xl shadow-2xl transition-all duration-300 ${
        isStreaming
          ? 'border-sky-400/50 shadow-sky-500/15'
          : 'border-white/10'
      }`}
    >
      {/* Header Badges */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-lg bg-indigo-500/20 border border-indigo-400/30 px-2.5 py-1 text-xs font-semibold text-indigo-200">
            {run.label}
          </span>
          <span className="rounded-lg border border-white/10 bg-slate-950/70 px-2.5 py-1 font-mono text-xs text-slate-200">
            {run.config.model}
          </span>
          <span
            className={`rounded-lg border px-2 py-1 text-xs font-semibold ${mood.badgeClass}`}
          >
            Temp {run.config.temperature.toFixed(2)} • {mood.label}
          </span>
          <span className="rounded-lg border border-white/10 bg-slate-950/50 px-2 py-1 font-mono text-[11px] text-slate-300">
            Top-P {run.config.topP.toFixed(2)}
          </span>
          {run.isDemo ? (
            <span className="rounded-lg border border-amber-400/30 bg-amber-500/15 px-2 py-1 text-[11px] font-medium text-amber-200">
              Demo Simulator
            </span>
          ) : (
            <span className="rounded-lg border border-emerald-400/30 bg-emerald-500/15 px-2 py-1 text-[11px] font-medium text-emerald-200">
              Live Groq LPU
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setXray((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${
              xray
                ? 'border-sky-400/50 bg-sky-500/20 text-sky-200'
                : 'border-white/10 bg-slate-800/70 text-slate-300 hover:bg-slate-800'
            }`}
          >
            <Layers className="h-3.5 w-3.5" />
            Token X-Ray
          </button>

          {canCompareWithPrevious && onCompareWithPrevious && !isStreaming && (
            <button
              type="button"
              onClick={onCompareWithPrevious}
              className="inline-flex items-center gap-1.5 rounded-lg border border-purple-400/35 bg-purple-500/15 px-2.5 py-1.5 text-xs font-semibold text-purple-200 transition hover:bg-purple-500/25"
            >
              <GitCompare className="h-3.5 w-3.5" />
              See Changes vs Previous
            </button>
          )}

          {onPinBaseline && !isStreaming && (
            <button
              type="button"
              onClick={onPinBaseline}
              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
                isBaseline
                  ? 'border-emerald-400/50 bg-emerald-500/15 text-emerald-200'
                  : 'border-white/10 bg-slate-800/70 text-slate-300 hover:bg-slate-800'
              }`}
            >
              {isBaseline ? 'Pinned as A' : 'Pin as A'}
            </button>
          )}

          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-slate-800/70 px-2.5 py-1.5 text-xs text-slate-300 hover:bg-slate-800"
            title="Copy answer"
          >
            {copied ? (
              <Check className="h-3.5 w-3.5 text-emerald-400" />
            ) : (
              <Copy className="h-3.5 w-3.5" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setShowJson((s) => !s)}
            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs transition ${
              showJson
                ? 'border-amber-400/40 bg-amber-500/15 text-amber-200'
                : 'border-white/10 bg-slate-800/70 text-slate-300 hover:bg-slate-800'
            }`}
            title="Inspect raw API JSON"
          >
            <Code2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Prompt recap */}
      <div className="mt-3 rounded-xl border border-white/5 bg-slate-950/50 px-3 py-2 text-xs text-slate-400">
        <span className="font-semibold text-slate-300">You asked:</span> {run.prompt}
      </div>

      {/* Reasoning / Chain-of-Thought Trace (for reasoning models like GPT-OSS) */}
      {run.reasoning && (
        <details
          open={isStreaming && !run.output}
          className="mt-3 rounded-xl border border-indigo-400/25 bg-indigo-950/30 px-3.5 py-2.5 text-xs"
        >
          <summary className="cursor-pointer select-none font-semibold text-indigo-200 flex items-center justify-between gap-2">
            <span>
              Inside Its Head: AI Reasoning Steps
              {isStreaming && !run.output ? ' (thinking live…)' : ''}
            </span>
            {run.metrics.reasoningTokens ? (
              <span className="font-mono text-[10px] text-indigo-300">
                {run.metrics.reasoningTokens} thinking tokens
              </span>
            ) : null}
          </summary>
          <div className="mt-2 max-h-48 overflow-auto whitespace-pre-wrap border-t border-indigo-400/15 pt-2 font-mono text-[11px] leading-relaxed text-indigo-100/80">
            {run.reasoning}
          </div>
        </details>
      )}

      {/* Body or Error */}
      <div className="mt-4 min-h-[84px]">
        {run.error ? (
          <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-sm text-rose-200">
            <strong>Error:</strong> {run.error}
          </div>
        ) : run.output ? (
          <TokenXRayText text={run.output} enabled={xray} isStreaming={isStreaming} />
        ) : run.reasoning ? (
          <div className="flex items-center gap-2 text-sm text-indigo-300">
            <Sparkles className="h-4 w-4 animate-spin text-indigo-400" />
            <span>Thinking through the answer before writing…</span>
          </div>
        ) : (
          <div className="flex items-center gap-2 text-sm text-slate-400">
            <Sparkles className="h-4 w-4 animate-spin text-sky-400" />
            <span>Model weights computing next token probabilities…</span>
          </div>
        )}
      </div>

      {/* Telemetry Speedometer Bar */}
      <div className="mt-5 grid grid-cols-2 gap-2 border-t border-white/10 pt-3 sm:grid-cols-4">
        <div className="rounded-xl border border-white/5 bg-slate-950/60 px-3 py-2">
          <div className="flex items-center gap-1 text-[10px] text-slate-400">
            <Zap className="h-3 w-3 text-amber-400" />
            Generation Speed
          </div>
          <div className="mt-0.5 font-mono text-sm font-bold text-white">
            {run.metrics.tokensPerSec}{' '}
            <span className="text-[11px] font-normal text-slate-400">tok/s</span>
          </div>
        </div>

        <div className="rounded-xl border border-white/5 bg-slate-950/60 px-3 py-2">
          <div className="flex items-center gap-1 text-[10px] text-slate-400">
            <Timer className="h-3 w-3 text-sky-400" />
            First Word (TTFT)
          </div>
          <div className="mt-0.5 font-mono text-sm font-bold text-white">
            {run.metrics.ttftMs ?? '—'}{' '}
            <span className="text-[11px] font-normal text-slate-400">ms</span>
          </div>
        </div>

        <div className="rounded-xl border border-white/5 bg-slate-950/60 px-3 py-2">
          <div className="text-[10px] text-slate-400">Tokens (In / Out)</div>
          <div className="mt-0.5 font-mono text-sm font-bold text-white">
            {run.metrics.promptTokens} / {run.metrics.completionTokens}
          </div>
        </div>

        <div className="rounded-xl border border-white/5 bg-slate-950/60 px-3 py-2">
          <div className="text-[10px] text-slate-400">Vocabulary Variety</div>
          <div className="mt-0.5 font-mono text-sm font-bold text-emerald-300">
            {run.metrics.uniqueWordRatio}%{' '}
            <span className="text-[11px] font-normal text-slate-400">
              ({run.metrics.wordCount} words)
            </span>
          </div>
        </div>
      </div>

      {/* Expandable Under-the-Hood JSON */}
      {showJson && (
        <div className="mt-4 rounded-xl border border-amber-400/20 bg-slate-950/90 p-3">
          <div className="mb-2 flex items-center justify-between text-xs text-amber-200">
            <span className="font-semibold">Under the Hood: Exact API Payload Sent to Groq</span>
            {run.metrics.remainingRequests && (
              <span className="font-mono text-[11px] text-slate-400">
                Rate remaining: {run.metrics.remainingRequests} req
              </span>
            )}
          </div>
          <pre className="max-h-60 overflow-auto font-mono text-[11px] leading-relaxed text-slate-300">
            {JSON.stringify(run.rawRequest, null, 2)}
          </pre>
        </div>
      )}
    </div>
  );
}
