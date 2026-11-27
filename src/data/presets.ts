import type { ModelInfo, SamplingConfig } from '../types/playground';

export const CURATED_MODELS: ModelInfo[] = [
  {
    id: 'qwen/qwen3.8-27b',
    name: 'Qwen 3.8 27B',
    family: 'Alibaba Cloud',
    sizeLabel: '27B Weights',
    speedBadge: 'Fast & Sharp',
    summary: 'Crisp 27-billion-parameter model. Replies instantly with strong clarity and creative range.',
    contextWindow: 131072,
  },
  {
    id: 'allam-2-7b',
    name: 'ALLaM 2 7B',
    family: 'SDAIA',
    sizeLabel: '7B Weights',
    speedBadge: 'Ultra Fast',
    summary: 'Compact 7-billion-parameter brain—great for comparing smaller vs larger neural weights.',
    contextWindow: 4096,
  },
  {
    id: 'openai/gpt-oss-20b',
    name: 'GPT-OSS 20B (Reasoning)',
    family: 'OpenAI Open-Weight',
    sizeLabel: '20B Weights',
    speedBadge: 'Thinks Step-by-Step',
    summary: 'Mid-sized open-weight reasoning model—watch its live thinking steps before the final reply!',
    contextWindow: 131072,
  },
  {
    id: 'openai/gpt-oss-120b',
    name: 'GPT-OSS 120B (Heavyweight)',
    family: 'OpenAI Open-Weight',
    sizeLabel: '120B Weights',
    speedBadge: 'Deep Reasoning',
    summary: 'Massive 120-billion-parameter reasoning powerhouse. Compare its depth against 7B and 27B!',
    contextWindow: 131072,
  },
];

export const DEFAULT_CONFIG: SamplingConfig = {
  model: 'qwen/qwen3.8-27b',
  temperature: 0.7,
  topP: 1.0,
  maxTokens: 1024,
  frequencyPenalty: 0,
  presencePenalty: 0,
  seedEnabled: false,
  seed: 42,
  systemPrompt: 'You are a clear, friendly AI guide. Give vivid, easy-to-follow answers.',
  jsonMode: false,
};

export interface PresetProfile {
  id: string;
  name: string;
  tagline: string;
  accent: string;
  patch: Partial<SamplingConfig>;
}

export const BEHAVIOR_PRESETS: PresetProfile[] = [
  {
    id: 'laser',
    name: 'Laser Facts',
    tagline: 'Consistent & predictable',
    accent: 'from-sky-500/20 to-cyan-500/10 border-sky-400/30 text-sky-200',
    patch: { temperature: 0.1, topP: 0.85, frequencyPenalty: 0, presencePenalty: 0 },
  },
  {
    id: 'balanced',
    name: 'Balanced',
    tagline: 'Natural everyday chat',
    accent: 'from-indigo-500/20 to-violet-500/10 border-indigo-400/30 text-indigo-200',
    patch: { temperature: 0.7, topP: 1.0, frequencyPenalty: 0, presencePenalty: 0 },
  },
  {
    id: 'creative',
    name: 'Creative Spark',
    tagline: 'Fresh & imaginative',
    accent: 'from-purple-500/20 to-fuchsia-500/10 border-purple-400/30 text-purple-200',
    patch: { temperature: 1.25, topP: 0.95, frequencyPenalty: 0.25, presencePenalty: 0.35 },
  },
  {
    id: 'wild',
    name: 'Wild Chaos',
    tagline: 'High randomness test',
    accent: 'from-rose-500/20 to-amber-500/10 border-rose-400/30 text-rose-200',
    patch: { temperature: 1.85, topP: 1.0, frequencyPenalty: 0.4, presencePenalty: 0.6 },
  },
];

export const SYSTEM_ROLE_CHIPS = [
  {
    label: 'Friendly Teacher',
    prompt: 'You are a clear, friendly AI guide. Give vivid, easy-to-follow answers.',
  },
  {
    label: 'Like I Am 10',
    prompt: 'Explain everything simply like you are talking to a curious 10-year-old using fun everyday comparisons.',
  },
  {
    label: '3-Bullet Ultra Brief',
    prompt: 'Answer strictly in 3 short, punchy bullet points. Zero fluff.',
  },
  {
    label: 'Sci-Fi Narrator',
    prompt: 'Answer accurately, but write in the dramatic voice of a spaceship AI computer.',
  },
];

export interface ExperimentPrompt {
  title: string;
  prompt: string;
  tip: string;
}

export const EXPERIMENT_PROMPTS: ExperimentPrompt[] = [
  {
    title: 'Time-Traveling Cat',
    prompt: 'Write a 3-sentence story about a curious cat who accidentally builds a time machine out of a toaster.',
    tip: 'Try Temp 0.1 vs 1.5 in Compare mode to see creativity explode!',
  },
  {
    title: 'Coffee Shop Names',
    prompt: 'Invent 6 catchy, original names for a cozy midnight coffee shop and explain each in one short line.',
    tip: 'Raise Presence Penalty or Temperature to stop cliché names.',
  },
  {
    title: 'Pizza Quantum Physics',
    prompt: 'Explain how a quantum computer works using only pizza metaphors in 4 sentences.',
    tip: 'Compare Llama 8B vs Llama 70B to see how bigger model weights reason!',
  },
  {
    title: 'Logic & Determinism',
    prompt: 'A bakery has 3 ovens. Each oven bakes 12 croissants in 20 minutes. How many croissants can they bake in 1 hour? Show short steps.',
    tip: 'Turn on Seed = 42 + Temp 0.0 and run twice to test reproducibility.',
  },
];

export function mergeLiveModels(rawModels: Array<Record<string, unknown>>): ModelInfo[] {
  const curatedMap = new Map(CURATED_MODELS.map((m) => [m.id, m]));
  const merged: ModelInfo[] = [];

  for (const raw of rawModels) {
    const id = String(raw.id || '');
    if (!id) continue;
    const known = curatedMap.get(id);
    if (known) {
      merged.push({
        ...known,
        contextWindow: typeof raw.context_window === 'number' ? raw.context_window : known.contextWindow,
        ownedBy: typeof raw.owned_by === 'string' ? raw.owned_by : known.family,
        isLive: true,
      });
      curatedMap.delete(id);
    } else {
      const sizeMatch = id.match(/(\d+b)/i);
      const owned = typeof raw.owned_by === 'string' ? raw.owned_by : 'Groq Cloud';
      merged.push({
        id,
        name: id,
        family: owned,
        sizeLabel: sizeMatch ? `${sizeMatch[1].toUpperCase()} Weights` : 'Cloud Model',
        speedBadge: id.includes('instant') ? 'Instant' : 'Groq LPU',
        summary: `Live model available on your Groq account (${owned}).`,
        contextWindow: typeof raw.context_window === 'number' ? raw.context_window : undefined,
        ownedBy: owned,
        isLive: true,
      });
    }
  }

  // Sort curated defaults first for beginner clarity
  const priorityOrder = new Map(CURATED_MODELS.map((m, i) => [m.id, i]));
  merged.sort((a, b) => {
    const pa = priorityOrder.get(a.id) ?? 999;
    const pb = priorityOrder.get(b.id) ?? 999;
    if (pa !== pb) return pa - pb;
    return a.id.localeCompare(b.id);
  });

  return merged.length > 0 ? merged : CURATED_MODELS;
}
