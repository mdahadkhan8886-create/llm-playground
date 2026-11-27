import { useMemo, useState } from 'react';
import { Brain, Cpu, RotateCcw, Sparkles, Sliders } from 'lucide-react';
import { LiveSoftmaxVisualizer } from './LiveSoftmaxVisualizer';
import { tokenizeForXRay } from '../utils/llmMath';

interface InsideAILabProps {
  temperature: number;
  topP: number;
  frequencyPenalty: number;
  presencePenalty: number;
  onUpdateTemp: (val: number) => void;
  onUpdateTopP: (val: number) => void;
}

export function InsideAILab({
  temperature,
  topP,
  frequencyPenalty,
  presencePenalty,
  onUpdateTemp,
  onUpdateTopP,
}: InsideAILabProps) {
  // Interactive mini neural-weight sandbox state
  const [inputs, setInputs] = useState({ facts: 0.8, humor: 0.3, brevity: 0.6 });
  const [weights, setWeights] = useState({ wFacts: 1.4, wHumor: -0.9, wBrevity: 0.7, bias: -0.2 });
  const [tokenSampleText, setTokenSampleText] = useState(
    'Unbelievable! Groq LPUs generate 500+ tokens/sec in 2026.'
  );

  const rawScore = useMemo(() => {
    return (
      inputs.facts * weights.wFacts +
      inputs.humor * weights.wHumor +
      inputs.brevity * weights.wBrevity +
      weights.bias
    );
  }, [inputs, weights]);

  const sigmoidProb = useMemo(() => 1 / (1 + Math.exp(-rawScore)), [rawScore]);
  const sampleTokens = useMemo(() => tokenizeForXRay(tokenSampleText), [tokenSampleText]);

  const wireStyle = (w: number) => {
    const abs = Math.min(2, Math.abs(w));
    return {
      stroke: w >= 0 ? '#38bdf8' : '#fb7185',
      strokeWidth: 1.5 + abs * 3.2,
      opacity: 0.25 + (abs / 2) * 0.75,
    };
  };

  return (
    <div className="space-y-6">
      {/* Intro Hero */}
      <div className="rounded-2xl border border-sky-400/20 bg-gradient-to-r from-sky-500/10 via-indigo-500/10 to-purple-500/10 p-5 backdrop-blur-xl">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-sky-400/30 bg-sky-500/15 px-3 py-1 text-xs font-semibold text-sky-200">
              <Sparkles className="h-3.5 w-3.5" />
              Visual AI Explainer — Zero Math PhD Required
            </div>
            <h2 className="mt-2.5 text-xl font-bold text-white">
              What Actually Happens When You Change Model, Weights &amp; Temperature?
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-300">
              Think of an LLM in two layers: <strong className="text-sky-200">1) Model Weights</strong> are the frozen knowledge inside the brain (you swap them when changing from an 8B to a 70B model). <strong className="text-purple-200">2) Temperature &amp; Top-P</strong> are live probability filters that decide how boldly the AI picks its very next word!
            </p>
          </div>
          <div className="flex flex-col gap-2 rounded-xl border border-white/10 bg-slate-950/60 p-3 text-xs text-slate-300 min-w-[230px]">
            <div className="flex items-center justify-between gap-4">
              <span className="text-slate-400">Temperature</span>
              <span className="font-mono font-bold text-sky-300">{temperature.toFixed(2)}</span>
            </div>
            <input
              type="range"
              min={0}
              max={2}
              step={0.05}
              value={temperature}
              onChange={(e) => onUpdateTemp(Number(e.target.value))}
              className="accent-sky-400"
            />
            <div className="mt-1 flex items-center justify-between gap-4">
              <span className="text-slate-400">Top-P Cutoff</span>
              <span className="font-mono font-bold text-emerald-300">{topP.toFixed(2)}</span>
            </div>
            <input
              type="range"
              min={0.1}
              max={1}
              step={0.05}
              value={topP}
              onChange={(e) => onUpdateTopP(Number(e.target.value))}
              className="accent-emerald-400"
            />
          </div>
        </div>
      </div>

      {/* Station 1: Softmax Probability Weights */}
      <LiveSoftmaxVisualizer
        temperature={temperature}
        topP={topP}
        frequencyPenalty={frequencyPenalty}
        presencePenalty={presencePenalty}
      />

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Station 2: Interactive Toy Neuron ("What are Neural Weights?") */}
        <div className="rounded-2xl border border-white/10 bg-slate-900/70 p-5 backdrop-blur-xl shadow-xl">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Brain className="h-5 w-5 text-indigo-400" />
              <h3 className="text-base font-semibold text-white">
                What Are &ldquo;Neural Weights&rdquo;? (Interactive Neuron)
              </h3>
            </div>
            <button
              type="button"
              onClick={() => {
                setInputs({ facts: 0.8, humor: 0.3, brevity: 0.6 });
                setWeights({ wFacts: 1.4, wHumor: -0.9, wBrevity: 0.7, bias: -0.2 });
              }}
              className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-slate-800/80 px-2.5 py-1 text-xs text-slate-300 hover:bg-slate-800"
            >
              <RotateCcw className="h-3 w-3" /> Reset
            </button>
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
            Every AI model is built from billions of tiny dials called <strong className="text-slate-200">weights</strong>. Drag the <strong className="text-sky-300">Weight</strong> sliders below: positive weights (blue) amplify a signal, negative weights (pink) suppress it!
          </p>

          {/* Animated SVG Network Diagram */}
          <div className="mt-4 rounded-xl border border-white/10 bg-slate-950/80 p-3">
            <svg viewBox="0 0 420 190" className="h-44 w-full">
              {/* Synapse lines */}
              <line x1="95" y1="35" x2="275" y2="95" {...wireStyle(weights.wFacts)} strokeLinecap="round" />
              <line x1="95" y1="95" x2="275" y2="95" {...wireStyle(weights.wHumor)} strokeLinecap="round" />
              <line x1="95" y1="155" x2="275" y2="95" {...wireStyle(weights.wBrevity)} strokeLinecap="round" />

              {/* Weight labels on wires */}
              <rect x="155" y="42" width="52" height="20" rx="6" fill="#0f172a" stroke="#334155" />
              <text x="181" y="56" textAnchor="middle" fill="#e2e8f0" fontSize="10" fontFamily="monospace">
                w₁={weights.wFacts.toFixed(1)}
              </text>

              <rect x="155" y="85" width="52" height="20" rx="6" fill="#0f172a" stroke="#334155" />
              <text x="181" y="99" textAnchor="middle" fill="#e2e8f0" fontSize="10" fontFamily="monospace">
                w₂={weights.wHumor.toFixed(1)}
              </text>

              <rect x="155" y="128" width="52" height="20" rx="6" fill="#0f172a" stroke="#334155" />
              <text x="181" y="142" textAnchor="middle" fill="#e2e8f0" fontSize="10" fontFamily="monospace">
                w₃={weights.wBrevity.toFixed(1)}
              </text>

              {/* Input Nodes */}
              {[
                { y: 35, label: 'Facts', val: inputs.facts },
                { y: 95, label: 'Humor', val: inputs.humor },
                { y: 155, label: 'Brevity', val: inputs.brevity },
              ].map((node) => (
                <g key={node.label}>
                  <circle cx="70" cy={node.y} r="24" fill="#1e293b" stroke="#64748b" strokeWidth="1.5" />
                  <text x="70" y={node.y - 2} textAnchor="middle" fill="#cbd5e1" fontSize="10" fontWeight="600">
                    {node.label}
                  </text>
                  <text x="70" y={node.y + 11} textAnchor="middle" fill="#38bdf8" fontSize="10" fontFamily="monospace">
                    {node.val.toFixed(1)}
                  </text>
                </g>
              ))}

              {/* Output Neuron */}
              <circle
                cx="305"
                cy="95"
                r="36"
                fill={sigmoidProb >= 0.5 ? 'rgba(56, 189, 248, 0.18)' : 'rgba(251, 113, 133, 0.18)'}
                stroke={sigmoidProb >= 0.5 ? '#38bdf8' : '#fb7185'}
                strokeWidth="2.5"
              />
              <text x="305" y="89" textAnchor="middle" fill="#f8fafc" fontSize="11" fontWeight="700">
                Neuron
              </text>
              <text x="305" y="106" textAnchor="middle" fill="#7dd3fc" fontSize="13" fontFamily="monospace" fontWeight="700">
                {Math.round(sigmoidProb * 100)}%
              </text>

              {/* Verdict text */}
              <text x="360" y="90" fill="#94a3b8" fontSize="10">
                Style:
              </text>
              <text
                x="360"
                y="106"
                fill={sigmoidProb >= 0.5 ? '#34d399' : '#fda4af'}
                fontSize="11"
                fontWeight="700"
              >
                {sigmoidProb >= 0.65 ? 'Strict Pro' : sigmoidProb >= 0.45 ? 'Balanced' : 'Playful'}
              </text>
            </svg>
          </div>

          {/* Sliders for Weights & Inputs */}
          <div className="mt-4 grid grid-cols-2 gap-3 text-xs">
            <div className="space-y-2 rounded-xl border border-white/5 bg-slate-950/50 p-3">
              <div className="font-semibold text-slate-200 flex items-center gap-1.5">
                <Sliders className="h-3.5 w-3.5 text-sky-400" /> Prompt Signals (Inputs)
              </div>
              {[
                { key: 'facts', label: 'Need Facts', val: inputs.facts },
                { key: 'humor', label: 'Want Jokes', val: inputs.humor },
                { key: 'brevity', label: 'Keep Short', val: inputs.brevity },
              ].map((item) => (
                <label key={item.key} className="block">
                  <div className="flex justify-between text-slate-400">
                    <span>{item.label}</span>
                    <span className="font-mono text-slate-200">{item.val.toFixed(1)}</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.1}
                    value={item.val}
                    onChange={(e) =>
                      setInputs((prev) => ({ ...prev, [item.key]: Number(e.target.value) }))
                    }
                    className="w-full accent-indigo-400"
                  />
                </label>
              ))}
            </div>

            <div className="space-y-2 rounded-xl border border-white/5 bg-slate-950/50 p-3">
              <div className="font-semibold text-slate-200 flex items-center gap-1.5">
                <Cpu className="h-3.5 w-3.5 text-purple-400" /> Learned Weights
              </div>
              {[
                { key: 'wFacts', label: 'Weight w₁ (Facts)', val: weights.wFacts },
                { key: 'wHumor', label: 'Weight w₂ (Humor)', val: weights.wHumor },
                { key: 'wBrevity', label: 'Weight w₃ (Brevity)', val: weights.wBrevity },
              ].map((item) => (
                <label key={item.key} className="block">
                  <div className="flex justify-between text-slate-400">
                    <span>{item.label}</span>
                    <span className="font-mono text-slate-200">
                      {item.val >= 0 ? `+${item.val.toFixed(1)}` : item.val.toFixed(1)}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={-2}
                    max={2}
                    step={0.1}
                    value={item.val}
                    onChange={(e) =>
                      setWeights((prev) => ({ ...prev, [item.key]: Number(e.target.value) }))
                    }
                    className="w-full accent-sky-400"
                  />
                </label>
              ))}
            </div>
          </div>

          <div className="mt-3 rounded-xl border border-indigo-400/20 bg-indigo-500/10 px-3 py-2 text-[11px] text-indigo-200">
            <strong>Takeaway:</strong> Groq hosts models with <strong>8B to 120B</strong> fixed weights. You can&apos;t rewrite those 70B weights via an API—instead, you switch <em>which</em> model brain runs, and tune Temperature/Top-P to reshape output word probabilities!
          </div>
        </div>

        {/* Station 3: Live Tokenizer Playground */}
        <div className="rounded-2xl border border-white/10 bg-slate-900/70 p-5 backdrop-blur-xl shadow-xl flex flex-col">
          <h3 className="text-base font-semibold text-white">
            How AI Reads Text: Live Token Splitter
          </h3>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
            AI models don&apos;t read whole words or single letters—they chop text into <strong className="text-slate-200">tokens</strong> (word chunks, spaces, punctuation, and numbers). Type anything below to see it split!
          </p>

          <textarea
            value={tokenSampleText}
            onChange={(e) => setTokenSampleText(e.target.value)}
            rows={3}
            placeholder="Type any sentence, emoji, code, or numbers..."
            className="mt-3 w-full rounded-xl border border-white/10 bg-slate-950/70 p-3 text-sm text-white placeholder-slate-500 focus:border-sky-400/50 focus:outline-none"
          />

          <div className="mt-3 grid grid-cols-3 gap-2 text-center">
            <div className="rounded-xl border border-white/5 bg-slate-950/60 p-2.5">
              <div className="text-lg font-bold font-mono text-sky-300">
                {sampleTokens.length}
              </div>
              <div className="text-[11px] text-slate-400">Approx. Tokens</div>
            </div>
            <div className="rounded-xl border border-white/5 bg-slate-950/60 p-2.5">
              <div className="text-lg font-bold font-mono text-emerald-300">
                {tokenSampleText.trim() ? tokenSampleText.trim().split(/\s+/).length : 0}
              </div>
              <div className="text-[11px] text-slate-400">Human Words</div>
            </div>
            <div className="rounded-xl border border-white/5 bg-slate-950/60 p-2.5">
              <div className="text-lg font-bold font-mono text-purple-300">
                {tokenSampleText.length}
              </div>
              <div className="text-[11px] text-slate-400">Characters</div>
            </div>
          </div>

          <div className="mt-3 flex-1 rounded-xl border border-white/10 bg-slate-950/80 p-3">
            <div className="mb-2 text-[11px] font-medium text-slate-400">
              Visual BPE Token Chunks (hover any chip to see its simulated ID):
            </div>
            <div className="flex flex-wrap gap-1.5 font-mono text-xs leading-6">
              {sampleTokens.map((tok, i) => {
                const colors = [
                  'border-sky-400/35 bg-sky-500/15 text-sky-100',
                  'border-purple-400/35 bg-purple-500/15 text-purple-100',
                  'border-emerald-400/35 bg-emerald-500/15 text-emerald-100',
                  'border-amber-400/35 bg-amber-500/15 text-amber-100',
                  'border-rose-400/35 bg-rose-500/15 text-rose-100',
                ];
                return (
                  <span
                    key={`${i}-${tok.tokenId}`}
                    title={`Token ID: ${tok.tokenId}`}
                    className={`rounded border px-1.5 py-0.5 ${colors[i % colors.length]}`}
                  >
                    {tok.displayText}
                  </span>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
