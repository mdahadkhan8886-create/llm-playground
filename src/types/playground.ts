export type PlaygroundTab = 'ask' | 'compare' | 'lab';

export interface ModelInfo {
  id: string;
  name: string;
  family: string;
  sizeLabel: string;
  speedBadge: string;
  summary: string;
  contextWindow?: number;
  ownedBy?: string;
  isLive?: boolean;
}

export interface SamplingConfig {
  model: string;
  temperature: number;
  topP: number;
  maxTokens: number;
  frequencyPenalty: number;
  presencePenalty: number;
  seedEnabled: boolean;
  seed: number;
  systemPrompt: string;
  jsonMode: boolean;
}

export interface TokenChunk {
  text: string;
  displayText: string;
  tokenId: number;
  colorIndex: number;
  isWhitespaceOnly: boolean;
}

export interface RunMetrics {
  ttftMs: number | null;
  totalMs: number;
  promptTokens: number;
  completionTokens: number;
  reasoningTokens?: number;
  totalTokens: number;
  tokensPerSec: number;
  wordCount: number;
  uniqueWordRatio: number;
  remainingRequests?: string | null;
  remainingTokens?: string | null;
}

export interface RunSnapshot {
  id: string;
  label: string;
  timestamp: number;
  prompt: string;
  config: SamplingConfig;
  output: string;
  reasoning?: string;
  metrics: RunMetrics;
  isDemo: boolean;
  error?: string;
  rawRequest: Record<string, unknown>;
}

export interface CandidateToken {
  word: string;
  baseLogit: number;
  repeatedCount: number;
  alreadyAppeared: boolean;
  probability: number;
  inTopP: boolean;
  cumulativeProb: number;
}

export interface DiffSegment {
  type: 'equal' | 'added' | 'removed';
  text: string;
}

export interface ComparisonAnalysis {
  segments: DiffSegment[];
  similarityPct: number;
  changedWordCount: number;
  wordDelta: number;
  vocabDeltaPct: number;
  speedDelta: number;
  insights: string[];
}
