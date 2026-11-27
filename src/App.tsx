import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  Bot,
  Cpu,
  FlaskConical,
  GitCompare,
  HelpCircle,
  History,
  KeyRound,
  Send,
  Sparkles,
  Square,
  Trash2,
  Wand2,
} from 'lucide-react';
import { ApiKeyModal } from './components/ApiKeyModal';
import { CompareArena } from './components/CompareArena';
import { ControlDock } from './components/ControlDock';
import { GuideModal } from './components/GuideModal';
import { InsideAILab } from './components/InsideAILab';
import { LiveSoftmaxVisualizer } from './components/LiveSoftmaxVisualizer';
import { NeuralCanvasBackground } from './components/NeuralCanvasBackground';
import { PipelineBanner } from './components/PipelineBanner';
import { ResponseCard } from './components/ResponseCard';
import {
  CURATED_MODELS,
  DEFAULT_CONFIG,
  EXPERIMENT_PROMPTS,
  SYSTEM_ROLE_CHIPS,
} from './data/presets';
import {
  buildGroqPayload,
  fetchGroqModels,
  fetchServerHealth,
  streamDemoSimulation,
  streamGroqChat,
} from './services/groqClient';
import type {
  ModelInfo,
  PlaygroundTab,
  RunMetrics,
  RunSnapshot,
  SamplingConfig,
} from './types/playground';
import { getTemperatureMood, tokenizeForXRay } from './utils/llmMath';

const STORAGE_KEY = 'neuroscope_groq_api_key';

const EMPTY_METRICS: RunMetrics = {
  ttftMs: null,
  totalMs: 0,
  promptTokens: 0,
  completionTokens: 0,
  totalTokens: 0,
  tokensPerSec: 0,
  wordCount: 0,
  uniqueWordRatio: 0,
};

export default function App() {
  const [activeTab, setActiveTab] = useState<PlaygroundTab>('ask');
  const [apiKey, setApiKey] = useState<string>(() => {
    try {
      return localStorage.getItem(STORAGE_KEY) ?? '';
    } catch {
      return '';
    }
  });
  const [hasServerKey, setHasServerKey] = useState(false);
  const [demoMode, setDemoMode] = useState(false);
  const [keyModalOpen, setKeyModalOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);

  const [models, setModels] = useState<ModelInfo[]>(CURATED_MODELS);
  const [config, setConfig] = useState<SamplingConfig>(DEFAULT_CONFIG);
  const [prompt, setPrompt] = useState(EXPERIMENT_PROMPTS[0].prompt);

  // History & Live Single Stream State
  const [history, setHistory] = useState<RunSnapshot[]>([]);
  const [activeRun, setActiveRun] = useState<RunSnapshot | null>(null);
  const [isStreaming, setIsStreaming] = useState(false);
  const [pipelinePhase, setPipelinePhase] = useState<
    'idle' | 'tokenizing' | 'thinking' | 'streaming' | 'done'
  >('idle');
  const [pinnedBaselineId, setPinnedBaselineId] = useState<string | null>(null);

  // Compare A vs B State
  const [comparePrompt, setComparePrompt] = useState(EXPERIMENT_PROMPTS[0].prompt);
  const [configA, setConfigA] = useState<SamplingConfig>({
    ...DEFAULT_CONFIG,
    temperature: 0.1,
    topP: 0.9,
  });
  const [configB, setConfigB] = useState<SamplingConfig>({
    ...DEFAULT_CONFIG,
    temperature: 1.45,
    topP: 1.0,
  });
  const [compareSourceMode, setCompareSourceMode] = useState<'arena' | 'snapshots'>('arena');
  const [isComparing, setIsComparing] = useState(false);
  const [liveRunA, setLiveRunA] = useState<RunSnapshot | null>(null);
  const [liveRunB, setLiveRunB] = useState<RunSnapshot | null>(null);
  const [snapAId, setSnapAId] = useState<string | null>(null);
  const [snapBId, setSnapBId] = useState<string | null>(null);

  const singleAbortRef = useRef<AbortController | null>(null);
  const compareAbortRef = useRef<AbortController | null>(null);
  const runCounterRef = useRef(0);

  const hasLiveAuth = Boolean(apiKey.trim() || hasServerKey);

  const syncConfigsToModels = useCallback((liveModels: ModelInfo[]) => {
    const fallbackId = liveModels[0]?.id;
    if (!fallbackId) return;
    const ensureValid = (prev: SamplingConfig) =>
      liveModels.some((m) => m.id === prev.model) ? prev : { ...prev, model: fallbackId };
    setConfig(ensureValid);
    setConfigA(ensureValid);
    setConfigB(ensureValid);
  }, []);

  // Check local server health and auto-load live models if key exists
  useEffect(() => {
    let active = true;
    fetchServerHealth()
      .then((health) => {
        if (!active) return;
        setHasServerKey(health.hasServerKey);
        if (apiKey.trim() || health.hasServerKey) {
          return fetchGroqModels(apiKey)
            .then((liveModels) => {
              if (!active) return;
              setModels(liveModels);
              syncConfigsToModels(liveModels);
            })
            .catch(() => {
              // Keep curated defaults if key is invalid or offline
            });
        }
      })
      .catch(() => {
        // Ignore startup health error
      });
    return () => {
      active = false;
    };
  }, [apiKey, syncConfigsToModels]);

  const handleVerifyAndSaveKey = useCallback(async (newKey: string) => {
    try {
      localStorage.setItem(STORAGE_KEY, newKey);
    } catch {
      // Ignore storage failures
    }
    setApiKey(newKey);
    if (!newKey && !hasServerKey) {
      setModels(CURATED_MODELS);
      return { ok: true, count: 0 };
    }
    try {
      const liveModels = await fetchGroqModels(newKey);
      setModels(liveModels);
      setDemoMode(false);
      syncConfigsToModels(liveModels);
      return { ok: true, count: liveModels.length };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'Failed to verify Groq API key',
      };
    }
  }, [hasServerKey, syncConfigsToModels]);

  const promptTokensCount = useMemo(
    () => tokenizeForXRay(prompt + config.systemPrompt).length,
    [prompt, config.systemPrompt]
  );

  const runSinglePrompt = async () => {
    const cleanPrompt = prompt.trim();
    if (!cleanPrompt || isStreaming) return;

    // If neither live key nor demo mode chosen yet, open key modal cleanly
    if (!hasLiveAuth && !demoMode) {
      setKeyModalOpen(true);
      return;
    }

    const useDemo = !hasLiveAuth || demoMode;
    runCounterRef.current += 1;
    const runId = `run-${Date.now()}-${runCounterRef.current}`;
    const label = `Run #${runCounterRef.current}`;

    const initialSnap: RunSnapshot = {
      id: runId,
      label,
      timestamp: Date.now(),
      prompt: cleanPrompt,
      config: { ...config },
      output: '',
      metrics: { ...EMPTY_METRICS, promptTokens: promptTokensCount },
      isDemo: useDemo,
      rawRequest: buildGroqPayload(cleanPrompt, config),
    };

    setActiveRun(initialSnap);
    setIsStreaming(true);
    setPipelinePhase('tokenizing');
    await new Promise((r) => setTimeout(r, 90));
    setPipelinePhase('thinking');

    const controller = new AbortController();
    singleAbortRef.current = controller;

    try {
      const runner = useDemo
        ? streamDemoSimulation(cleanPrompt, config, {
            signal: controller.signal,
            onToken: (text, metrics, reasoning) => {
              setPipelinePhase('streaming');
              setActiveRun((prev) =>
                prev ? { ...prev, output: text, reasoning, metrics } : prev
              );
            },
          })
        : streamGroqChat(cleanPrompt, config, apiKey, {
            signal: controller.signal,
            onToken: (text, metrics, reasoning) => {
              setPipelinePhase('streaming');
              setActiveRun((prev) =>
                prev ? { ...prev, output: text, reasoning, metrics } : prev
              );
            },
          });

      const finished = await runner;
      const completedSnap: RunSnapshot = {
        ...initialSnap,
        output: finished.output,
        reasoning: finished.reasoning,
        metrics: finished.metrics,
        rawRequest: finished.rawRequest,
      };
      setActiveRun(completedSnap);
      setHistory((prev) => [completedSnap, ...prev].slice(0, 20));
      setPipelinePhase('done');
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        setPipelinePhase('done');
      } else {
        const message = err instanceof Error ? err.message : 'Request failed';
        setActiveRun((prev) => (prev ? { ...prev, error: message } : prev));
        setPipelinePhase('idle');
      }
    } finally {
      setIsStreaming(false);
      singleAbortRef.current = null;
    }
  };

  const stopSingle = () => {
    singleAbortRef.current?.abort();
  };

  const runCompareBoth = async () => {
    const cleanPrompt = comparePrompt.trim();
    if (!cleanPrompt || isComparing) return;

    if (!hasLiveAuth && !demoMode) {
      setKeyModalOpen(true);
      return;
    }

    const useDemo = !hasLiveAuth || demoMode;
    const controller = new AbortController();
    compareAbortRef.current = controller;
    setIsComparing(true);

    const baseTime = Date.now();
    const initA: RunSnapshot = {
      id: `cmp-a-${baseTime}`,
      label: 'Setup A',
      timestamp: baseTime,
      prompt: cleanPrompt,
      config: { ...configA },
      output: '',
      metrics: { ...EMPTY_METRICS },
      isDemo: useDemo,
      rawRequest: buildGroqPayload(cleanPrompt, configA),
    };
    const initB: RunSnapshot = {
      id: `cmp-b-${baseTime}`,
      label: 'Setup B',
      timestamp: baseTime,
      prompt: cleanPrompt,
      config: { ...configB },
      output: '',
      metrics: { ...EMPTY_METRICS },
      isDemo: useDemo,
      rawRequest: buildGroqPayload(cleanPrompt, configB),
    };

    setLiveRunA(initA);
    setLiveRunB(initB);

    const execOne = async (
      cfg: SamplingConfig,
      setter: React.Dispatch<React.SetStateAction<RunSnapshot | null>>,
      initSnap: RunSnapshot
    ) => {
      try {
        const res = useDemo
          ? await streamDemoSimulation(cleanPrompt, cfg, {
              signal: controller.signal,
              onToken: (text, metrics, reasoning) =>
                setter((prev) => (prev ? { ...prev, output: text, reasoning, metrics } : prev)),
            })
          : await streamGroqChat(cleanPrompt, cfg, apiKey, {
              signal: controller.signal,
              onToken: (text, metrics, reasoning) =>
                setter((prev) => (prev ? { ...prev, output: text, reasoning, metrics } : prev)),
            });
        setter({
          ...initSnap,
          output: res.output,
          reasoning: res.reasoning,
          metrics: res.metrics,
          rawRequest: res.rawRequest,
        });
      } catch (err) {
        if (!(err instanceof DOMException && err.name === 'AbortError')) {
          const msg = err instanceof Error ? err.message : 'Failed';
          setter((prev) => (prev ? { ...prev, error: msg } : prev));
        }
      }
    };

    await Promise.all([
      execOne(configA, setLiveRunA, initA),
      execOne(configB, setLiveRunB, initB),
    ]);

    setIsComparing(false);
    compareAbortRef.current = null;
  };

  const openDiffWithPrevious = (currentRun: RunSnapshot) => {
    const baseline =
      (pinnedBaselineId && history.find((h) => h.id === pinnedBaselineId)) ||
      history.find((h) => h.id !== currentRun.id);
    if (!baseline) return;
    setSnapAId(baseline.id);
    setSnapBId(currentRun.id);
    setCompareSourceMode('snapshots');
    setActiveTab('compare');
  };

  const mood = getTemperatureMood(config.temperature);

  return (
    <div className="relative min-h-screen text-slate-100">
      <NeuralCanvasBackground
        temperature={activeTab === 'compare' ? configB.temperature : config.temperature}
        isStreaming={isStreaming || isComparing}
      />

      <div className="relative z-10 mx-auto max-w-[1440px] px-4 py-4 sm:px-6 lg:px-8">
        {/* Top Command Header */}
        <header className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-white/10 bg-slate-900/75 px-4 py-3 backdrop-blur-xl shadow-2xl">
          <div className="flex items-center gap-3">
            <div
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/15 shadow-lg transition-colors duration-500"
              style={{
                background: `linear-gradient(135deg, ${mood.accentHex}33, rgba(99, 102, 241, 0.25))`,
                borderColor: `${mood.accentHex}66`,
              }}
            >
              <Cpu className="h-5 w-5 text-white" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base font-extrabold tracking-tight text-white sm:text-lg">
                  NeuroScope
                </h1>
                <span className="rounded-full border border-sky-400/30 bg-sky-500/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-sky-200">
                  Groq LLM Lab
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Visual playground to tweak models, temperature &amp; weights—and see every change live.
              </p>
            </div>
          </div>

          {/* Primary Navigation Tabs */}
          <nav className="flex items-center rounded-xl border border-white/10 bg-slate-950/75 p-1 text-xs">
            <button
              type="button"
              onClick={() => setActiveTab('ask')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 font-semibold transition ${
                activeTab === 'ask'
                  ? 'bg-gradient-to-r from-sky-500/25 to-indigo-500/25 text-white border border-sky-400/30'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Bot className="h-3.5 w-3.5 text-sky-400" />
              Ask &amp; Explore
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('compare')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 font-semibold transition ${
                activeTab === 'compare'
                  ? 'bg-gradient-to-r from-purple-500/25 to-indigo-500/25 text-white border border-purple-400/30'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <GitCompare className="h-3.5 w-3.5 text-purple-400" />
              Compare A vs B
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('lab')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 font-semibold transition ${
                activeTab === 'lab'
                  ? 'bg-gradient-to-r from-emerald-500/25 to-sky-500/25 text-white border border-emerald-400/30'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <FlaskConical className="h-3.5 w-3.5 text-emerald-400" />
              Inside AI Lab
            </button>
          </nav>

          {/* Right Status Actions */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setGuideOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-slate-800/70 px-3 py-2 text-xs font-semibold text-slate-200 transition hover:bg-slate-800"
            >
              <HelpCircle className="h-3.5 w-3.5 text-sky-300" />
              How It Works
            </button>

            <button
              type="button"
              onClick={() => setKeyModalOpen(true)}
              className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-bold transition ${
                hasLiveAuth && !demoMode
                  ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25'
                  : demoMode
                    ? 'border-amber-400/40 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25'
                    : 'border-sky-400/50 bg-sky-500/20 text-sky-100 shadow-lg shadow-sky-500/15 hover:bg-sky-500/30'
              }`}
            >
              <KeyRound className="h-3.5 w-3.5" />
              {hasLiveAuth && !demoMode
                ? 'Groq Connected'
                : demoMode
                  ? 'Demo Mode (Connect Key)'
                  : 'Connect Groq Key'}
            </button>
          </div>
        </header>

        {/* Banner when user hasn't connected key yet */}
        {!hasLiveAuth && !demoMode && (
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-sky-400/30 bg-gradient-to-r from-sky-500/15 via-indigo-500/10 to-purple-500/15 px-4 py-3 text-xs backdrop-blur-xl">
            <div className="flex items-center gap-2.5 text-slate-200">
              <Sparkles className="h-4 w-4 shrink-0 text-sky-300" />
              <span>
                <strong>Ready when you are!</strong> Paste your free{' '}
                <strong className="text-sky-200">Groq API key</strong> to run live Llama / Qwen / GPT-OSS models, or preview the whole playground right now in Demo Mode.
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setDemoMode(true)}
                className="rounded-lg border border-amber-400/35 bg-amber-500/15 px-3 py-1.5 font-semibold text-amber-200 hover:bg-amber-500/25"
              >
                Try Demo Mode
              </button>
              <button
                type="button"
                onClick={() => setKeyModalOpen(true)}
                className="rounded-lg bg-sky-500 px-3 py-1.5 font-bold text-white hover:bg-sky-400"
              >
                Paste Groq Key
              </button>
            </div>
          </div>
        )}

        {/* TAB 1: ASK & EXPLORE */}
        {activeTab === 'ask' && (
          <div className="grid gap-6 lg:grid-cols-12">
            {/* Left Sidebar: AI Knobs */}
            <aside className="lg:col-span-4 xl:col-span-3 space-y-5">
              <ControlDock
                config={config}
                models={models}
                onChange={(patch) => setConfig((prev) => ({ ...prev, ...patch }))}
              />
            </aside>

            {/* Main Stage */}
            <main className="lg:col-span-8 xl:col-span-9 space-y-5">
              {/* Live 4-Step Pipeline */}
              <PipelineBanner
                phase={pipelinePhase}
                promptTokens={promptTokensCount}
                modelName={config.model}
                temperature={config.temperature}
                topP={config.topP}
                tokensPerSec={activeRun?.metrics.tokensPerSec ?? 0}
              />

              {/* Prompt & Role Composer */}
              <div className="rounded-2xl border border-white/10 bg-slate-900/75 p-5 backdrop-blur-xl shadow-2xl space-y-4">
                {/* System Personality / Role */}
                <div>
                  <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                    <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-300">
                      <Wand2 className="h-3.5 w-3.5 text-purple-400" />
                      AI Role / Personality (System Prompt)
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {SYSTEM_ROLE_CHIPS.map((chip) => {
                        const active = config.systemPrompt.trim() === chip.prompt.trim();
                        return (
                          <button
                            key={chip.label}
                            type="button"
                            onClick={() =>
                              setConfig((prev) => ({ ...prev, systemPrompt: chip.prompt }))
                            }
                            className={`rounded-lg border px-2 py-1 text-[11px] font-medium transition ${
                              active
                                ? 'border-purple-400/50 bg-purple-500/20 text-purple-100'
                                : 'border-white/10 bg-slate-950/60 text-slate-400 hover:text-white'
                            }`}
                          >
                            {chip.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  <input
                    type="text"
                    value={config.systemPrompt}
                    onChange={(e) =>
                      setConfig((prev) => ({ ...prev, systemPrompt: e.target.value }))
                    }
                    placeholder="Tell the AI how to behave (e.g., Explain like I am 10)..."
                    className="w-full rounded-xl border border-white/10 bg-slate-950/70 px-3.5 py-2 text-xs text-slate-200 placeholder-slate-500 focus:border-purple-400/50 focus:outline-none"
                  />
                </div>

                {/* User Question Box */}
                <div>
                  <div className="mb-1.5 flex items-center justify-between text-xs">
                    <span className="font-semibold text-white">Your Question</span>
                    <span className="font-mono text-[11px] text-slate-400">
                      ~{promptTokensCount} input tokens • ⌘/Ctrl + Enter to send
                    </span>
                  </div>
                  <textarea
                    value={prompt}
                    onChange={(e) => setPrompt(e.target.value)}
                    onKeyDown={(e) => {
                      if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
                        e.preventDefault();
                        void runSinglePrompt();
                      }
                    }}
                    rows={3}
                    placeholder="Ask anything! Then tweak Temperature, Model, or Top-P and ask again to see what changes..."
                    className="w-full rounded-xl border border-white/15 bg-slate-950/80 p-3.5 text-sm leading-relaxed text-white placeholder-slate-500 focus:border-sky-400 focus:outline-none"
                  />
                </div>

                {/* Starter Experiments + Send Button */}
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] font-medium text-slate-400">
                      Try an experiment:
                    </span>
                    {EXPERIMENT_PROMPTS.map((exp) => (
                      <button
                        key={exp.title}
                        type="button"
                        onClick={() => setPrompt(exp.prompt)}
                        title={exp.tip}
                        className="rounded-lg border border-white/10 bg-slate-950/60 px-2.5 py-1 text-[11px] text-slate-300 transition hover:border-sky-400/40 hover:text-white"
                      >
                        {exp.title}
                      </button>
                    ))}
                  </div>

                  {isStreaming ? (
                    <button
                      type="button"
                      onClick={stopSingle}
                      className="inline-flex items-center gap-2 rounded-xl bg-rose-500 px-5 py-2.5 text-sm font-bold text-white shadow-lg shadow-rose-500/25 hover:bg-rose-400"
                    >
                      <Square className="h-4 w-4 fill-current" />
                      Stop
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={!prompt.trim()}
                      onClick={() => void runSinglePrompt()}
                      className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-sky-500 via-indigo-500 to-purple-500 px-6 py-2.5 text-sm font-bold text-white shadow-lg shadow-sky-500/25 transition hover:brightness-110 active:scale-[0.98] disabled:opacity-40"
                    >
                      <Send className="h-4 w-4" />
                      Ask AI
                    </button>
                  )}
                </div>
              </div>

              {/* Active Response Card */}
              {activeRun ? (
                <ResponseCard
                  run={activeRun}
                  isStreaming={isStreaming}
                  canCompareWithPrevious={history.length >= 2}
                  isBaseline={pinnedBaselineId === activeRun.id}
                  onCompareWithPrevious={() => openDiffWithPrevious(activeRun)}
                  onPinBaseline={() =>
                    setPinnedBaselineId((prev) =>
                      prev === activeRun.id ? null : activeRun.id
                    )
                  }
                />
              ) : (
                <div className="rounded-2xl border border-dashed border-white/15 bg-slate-900/40 p-8 text-center">
                  <Activity className="mx-auto h-8 w-8 text-sky-400/70" />
                  <h3 className="mt-3 text-sm font-bold text-white">
                    Hit &ldquo;Ask AI&rdquo; to Watch Tokens &amp; Probabilities Come Alive
                  </h3>
                  <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed text-slate-400">
                    Run your question once, then slide <strong className="text-slate-200">Temperature</strong> or switch the <strong className="text-slate-200">Model</strong> and run again. Click <strong className="text-purple-300">See Changes vs Previous</strong> to inspect every word difference!
                  </p>
                </div>
              )}

              {/* Live Softmax Probability Widget right underneath so knob drags feel alive */}
              <LiveSoftmaxVisualizer
                temperature={config.temperature}
                topP={config.topP}
                frequencyPenalty={config.frequencyPenalty}
                presencePenalty={config.presencePenalty}
                compact
                onOpenFullLab={() => setActiveTab('lab')}
              />

              {/* Clickable Snapshot Run History */}
              {history.length > 0 && (
                <div className="rounded-2xl border border-white/10 bg-slate-900/70 p-4 backdrop-blur-xl">
                  <div className="mb-3 flex items-center justify-between">
                    <div className="flex items-center gap-2 text-xs font-bold text-white">
                      <History className="h-4 w-4 text-sky-400" />
                      Recent Snapshots ({history.length}) — Click any snapshot to inspect or pin as Baseline A
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setHistory([]);
                        setActiveRun(null);
                        setPinnedBaselineId(null);
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-white/10 px-2 py-1 text-[11px] text-slate-400 hover:text-rose-300"
                    >
                      <Trash2 className="h-3 w-3" /> Clear
                    </button>
                  </div>

                  <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
                    {history.map((item) => {
                      const isCurrent = activeRun?.id === item.id;
                      const isPinned = pinnedBaselineId === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => setActiveRun(item)}
                          className={`rounded-xl border p-3 text-left transition ${
                            isCurrent
                              ? 'border-sky-400/50 bg-sky-500/15'
                              : 'border-white/10 bg-slate-950/55 hover:border-white/25'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 text-[11px]">
                            <span className="font-bold text-white">{item.label}</span>
                            <span className="font-mono text-slate-400">
                              T={item.config.temperature.toFixed(2)} • {item.metrics.tokensPerSec} tok/s
                            </span>
                          </div>
                          <div className="mt-1 truncate font-mono text-[10px] text-indigo-300">
                            {item.config.model}
                            {isPinned ? ' • Pinned A' : ''}
                          </div>
                          <div className="mt-1 line-clamp-2 text-xs text-slate-300">
                            {item.output}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </main>
          </div>
        )}

        {/* TAB 2: COMPARE A vs B */}
        {activeTab === 'compare' && (
          <CompareArena
            prompt={comparePrompt}
            onPromptChange={setComparePrompt}
            configA={configA}
            configB={configB}
            onChangeA={(patch) => setConfigA((p) => ({ ...p, ...patch }))}
            onChangeB={(patch) => setConfigB((p) => ({ ...p, ...patch }))}
            models={models}
            isRunning={isComparing}
            onRunBoth={() => void runCompareBoth()}
            onStopBoth={() => compareAbortRef.current?.abort()}
            history={history}
            liveRunA={liveRunA}
            liveRunB={liveRunB}
            selectedSnapAId={snapAId}
            selectedSnapBId={snapBId}
            onSelectSnapA={setSnapAId}
            onSelectSnapB={setSnapBId}
            sourceMode={compareSourceMode}
            onSourceModeChange={setCompareSourceMode}
          />
        )}

        {/* TAB 3: INSIDE AI LAB */}
        {activeTab === 'lab' && (
          <InsideAILab
            temperature={config.temperature}
            topP={config.topP}
            frequencyPenalty={config.frequencyPenalty}
            presencePenalty={config.presencePenalty}
            onUpdateTemp={(val) => setConfig((prev) => ({ ...prev, temperature: val }))}
            onUpdateTopP={(val) => setConfig((prev) => ({ ...prev, topP: val }))}
          />
        )}
      </div>

      <ApiKeyModal
        open={keyModalOpen}
        currentKey={apiKey}
        hasServerKey={hasServerKey}
        onClose={() => setKeyModalOpen(false)}
        onVerifyAndSave={handleVerifyAndSaveKey}
        onUseDemoMode={() => setDemoMode(true)}
      />

      <GuideModal open={guideOpen} onClose={() => setGuideOpen(false)} />
    </div>
  );
}
