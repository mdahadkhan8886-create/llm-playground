import { useMemo } from 'react';
import { tokenizeForXRay } from '../utils/llmMath';

interface TokenXRayTextProps {
  text: string;
  enabled: boolean;
  isStreaming?: boolean;
}

const TOKEN_PALETTE = [
  'bg-sky-500/18 text-sky-100 border-sky-400/35 hover:bg-sky-500/30',
  'bg-violet-500/18 text-violet-100 border-violet-400/35 hover:bg-violet-500/30',
  'bg-emerald-500/18 text-emerald-100 border-emerald-400/35 hover:bg-emerald-500/30',
  'bg-amber-500/18 text-amber-100 border-amber-400/35 hover:bg-amber-500/30',
  'bg-rose-500/18 text-rose-100 border-rose-400/35 hover:bg-rose-500/30',
  'bg-cyan-500/18 text-cyan-100 border-cyan-400/35 hover:bg-cyan-500/30',
];

export function TokenXRayText({ text, enabled, isStreaming }: TokenXRayTextProps) {
  const tokens = useMemo(() => (enabled ? tokenizeForXRay(text) : []), [enabled, text]);

  if (!enabled) {
    return (
      <div className="whitespace-pre-wrap text-[15px] leading-relaxed text-slate-100">
        {text}
        {isStreaming && (
          <span className="ml-1 inline-block h-4 w-2 animate-pulse rounded-xs bg-sky-400 align-middle" />
        )}
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-700/60 bg-slate-950/60 px-3 py-2 text-xs text-slate-300">
        <span className="font-semibold text-sky-300">Token X-Ray Active:</span>
        <span>
          Each colored chip is one <strong className="text-white">subword token</strong> (how the AI reads &amp; generates text).
        </span>
        <span className="ml-auto rounded-md bg-slate-800 px-2 py-0.5 font-mono text-sky-200">
          {tokens.length} chunks
        </span>
      </div>
      <div className="flex flex-wrap items-baseline gap-1 font-mono text-[13px] leading-7">
        {tokens.map((tok, idx) => (
          <span
            key={`${idx}-${tok.tokenId}`}
            title={`Chunk #${idx + 1} | Simulated BPE ID: ${tok.tokenId} | "${tok.text}"`}
            className={`inline-block cursor-default rounded border px-1.5 py-0.5 transition-transform duration-150 hover:-translate-y-0.5 ${
              tok.isWhitespaceOnly
                ? 'border-slate-700/40 bg-slate-800/40 text-slate-500'
                : TOKEN_PALETTE[tok.colorIndex]
            }`}
          >
            {tok.displayText}
          </span>
        ))}
        {isStreaming && (
          <span className="ml-1 inline-block h-4 w-2 animate-pulse rounded-xs bg-sky-400 align-middle" />
        )}
      </div>
    </div>
  );
}
