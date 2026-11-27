import type {
  CandidateToken,
  ComparisonAnalysis,
  DiffSegment,
  SamplingConfig,
  TokenChunk,
} from '../types/playground';

export interface SoftmaxScenario {
  id: string;
  title: string;
  promptLead: string;
  candidates: Array<{
    word: string;
    baseLogit: number;
    repeatedCount?: number;
    alreadyAppeared?: boolean;
  }>;
}

export const SOFTMAX_SCENARIOS: SoftmaxScenario[] = [
  {
    id: 'sky',
    title: 'Everyday Sentence',
    promptLead: 'When the storm finally passed, the sky turned bright...',
    candidates: [
      { word: 'blue', baseLogit: 5.4 },
      { word: 'orange', baseLogit: 3.9 },
      { word: 'golden', baseLogit: 3.5, alreadyAppeared: true },
      { word: 'emerald', baseLogit: 1.9 },
      { word: 'electric', baseLogit: 1.2 },
      { word: 'banana', baseLogit: -0.4 },
    ],
  },
  {
    id: 'coffee',
    title: 'Creative Naming',
    promptLead: 'A cozy name for a late-night robot coffee shop is...',
    candidates: [
      { word: 'ByteBrew', baseLogit: 4.5, repeatedCount: 2, alreadyAppeared: true },
      { word: 'EspressoBot', baseLogit: 4.1, repeatedCount: 1, alreadyAppeared: true },
      { word: 'MoonCircuit', baseLogit: 3.4 },
      { word: 'VelvetGear', baseLogit: 2.8 },
      { word: 'NeonKettle', baseLogit: 2.1 },
      { word: 'QuantumMug', baseLogit: 0.9 },
    ],
  },
  {
    id: 'math',
    title: 'Fact / Logic',
    promptLead: 'The chemical symbol for water is H2...',
    candidates: [
      { word: 'O', baseLogit: 8.2 },
      { word: 'O2', baseLogit: 2.0 },
      { word: 'SO4', baseLogit: 0.4 },
      { word: 'OH', baseLogit: -0.3 },
      { word: 'N', baseLogit: -1.4 },
      { word: 'pizza', baseLogit: -3.2 },
    ],
  },
];

/**
 * Applies temperature scaling, frequency/presence penalties, softmax normalization,
 * and Top-P nucleus filtering to candidate logits so users can see the exact math live.
 */
export function computeTokenProbabilities(
  scenario: SoftmaxScenario,
  temperature: number,
  topP: number,
  frequencyPenalty = 0,
  presencePenalty = 0
): CandidateToken[] {
  const safeTemp = Math.max(0.05, temperature);

  const adjusted = scenario.candidates.map((c) => {
    const repCount = c.repeatedCount ?? 0;
    const appeared = Boolean(c.alreadyAppeared);
    const penalized =
      c.baseLogit - repCount * frequencyPenalty - (appeared ? presencePenalty : 0);
    return {
      word: c.word,
      baseLogit: c.baseLogit,
      repeatedCount: repCount,
      alreadyAppeared: appeared,
      scaledLogit: penalized / safeTemp,
    };
  });

  const maxLogit = Math.max(...adjusted.map((a) => a.scaledLogit));
  const exps = adjusted.map((a) => Math.exp(a.scaledLogit - maxLogit));
  const sumExp = exps.reduce((acc, v) => acc + v, 0) || 1;

  const withProb = adjusted
    .map((a, idx) => ({
      word: a.word,
      baseLogit: a.baseLogit,
      repeatedCount: a.repeatedCount,
      alreadyAppeared: a.alreadyAppeared,
      probability: exps[idx] / sumExp,
    }))
    .sort((a, b) => b.probability - a.probability);

  let cumulative = 0;
  return withProb.map((item, idx) => {
    const prevCumulative = cumulative;
    cumulative += item.probability;
    // Always include at least the top token, then include tokens while cumulative before adding was < topP
    const inTopP = idx === 0 || prevCumulative < topP;
    return {
      ...item,
      inTopP,
      cumulativeProb: Math.min(1, cumulative),
    };
  });
}

function hashTokenId(text: string): number {
  let hash = 2166136261;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return Math.abs(hash) % 128000;
}

/**
 * Visual subword tokenizer approximation (BPE-inspired) for educational Token X-Ray.
 * Helps beginners see how words, spaces, prefixes, suffixes, and punctuation split into tokens.
 */
export function tokenizeForXRay(text: string): TokenChunk[] {
  if (!text) return [];
  const rawPieces = text.match(/(\s*[A-Za-z]+|\s*\d+|\s*[^\sA-Za-z\d]+|\s+)/g) ?? [text];
  const chunks: TokenChunk[] = [];

  for (const piece of rawPieces) {
    const leadingSpace = piece.match(/^\s+/)?.[0] ?? '';
    const body = piece.slice(leadingSpace.length);

    if (!body) {
      chunks.push({
        text: piece,
        displayText: piece.replace(/\n/g, '↵\n').replace(/ /g, '·'),
        tokenId: hashTokenId(piece),
        colorIndex: chunks.length % 6,
        isWhitespaceOnly: true,
      });
      continue;
    }

    // Break longer words into realistic subword pieces (~4-6 chars or common suffixes)
    const subParts: string[] = [];
    if (/^[A-Za-z]{8,}$/.test(body)) {
      const suffixMatch = body.match(/^(.*?)(ing|tion|ment|ness|able|less|ship|ology|ized|ies|ers|ful|ly)$/i);
      if (suffixMatch && suffixMatch[1].length >= 3) {
        const stem = suffixMatch[1];
        if (stem.length > 6) {
          subParts.push(stem.slice(0, Math.ceil(stem.length / 2)), stem.slice(Math.ceil(stem.length / 2)));
        } else {
          subParts.push(stem);
        }
        subParts.push(suffixMatch[2]);
      } else {
        for (let i = 0; i < body.length; i += 5) {
          subParts.push(body.slice(i, i + 5));
        }
      }
    } else if (/^\d{4,}$/.test(body)) {
      for (let i = 0; i < body.length; i += 3) {
        subParts.push(body.slice(i, i + 3));
      }
    } else {
      subParts.push(body);
    }

    subParts.forEach((part, idx) => {
      const fullText = (idx === 0 ? leadingSpace : '') + part;
      chunks.push({
        text: fullText,
        displayText: fullText.replace(/\n/g, '↵\n').replace(/ /g, '·'),
        tokenId: hashTokenId(fullText),
        colorIndex: chunks.length % 6,
        isWhitespaceOnly: false,
      });
    });
  }

  return chunks;
}

export function estimateWordStats(text: string): { wordCount: number; uniqueWordRatio: number } {
  const words = text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s'-]/gu, ' ')
    .split(/\s+/)
    .filter(Boolean);

  if (words.length === 0) {
    return { wordCount: 0, uniqueWordRatio: 0 };
  }
  const unique = new Set(words);
  return {
    wordCount: words.length,
    uniqueWordRatio: Math.round((unique.size / words.length) * 100),
  };
}

/**
 * Word-level LCS diff between baseline output A and compared output B,
 * plus plain-English insights explaining why the outputs diverged.
 */
export function compareResponses(
  baselineText: string,
  targetText: string,
  baselineConfig: SamplingConfig,
  targetConfig: SamplingConfig,
  baselineSpeed: number,
  targetSpeed: number
): ComparisonAnalysis {
  const aTokens = baselineText.match(/\S+\s*/g) ?? [];
  const bTokens = targetText.match(/\S+\s*/g) ?? [];

  const n = aTokens.length;
  const m = bTokens.length;

  // Fallback for very long responses so diff stays instant
  const limit = 450;
  const aSlice = aTokens.slice(0, limit);
  const bSlice = bTokens.slice(0, limit);
  const lenA = aSlice.length;
  const lenB = bSlice.length;

  const dp: Uint16Array[] = Array.from({ length: lenA + 1 }, () => new Uint16Array(lenB + 1));
  for (let i = lenA - 1; i >= 0; i--) {
    for (let j = lenB - 1; j >= 0; j--) {
      if (aSlice[i].trim() === bSlice[j].trim()) {
        dp[i][j] = dp[i + 1][j + 1] + 1;
      } else {
        dp[i][j] = dp[i + 1][j] >= dp[i][j + 1] ? dp[i + 1][j] : dp[i][j + 1];
      }
    }
  }

  const rawSegs: DiffSegment[] = [];
  let i = 0;
  let j = 0;
  let equalCount = 0;

  while (i < lenA && j < lenB) {
    if (aSlice[i].trim() === bSlice[j].trim()) {
      rawSegs.push({ type: 'equal', text: bSlice[j] });
      equalCount++;
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      rawSegs.push({ type: 'removed', text: aSlice[i] });
      i++;
    } else {
      rawSegs.push({ type: 'added', text: bSlice[j] });
      j++;
    }
  }
  while (i < lenA) {
    rawSegs.push({ type: 'removed', text: aSlice[i++] });
  }
  while (j < lenB) {
    rawSegs.push({ type: 'added', text: bSlice[j++] });
  }
  if (n > limit) {
    rawSegs.push({ type: 'removed', text: '…(truncated diff) ' });
  }
  if (m > limit) {
    rawSegs.push({ type: 'added', text: bTokens.slice(limit).join('') });
  }

  // Merge adjacent segments of identical type for clean rendering
  const segments: DiffSegment[] = [];
  for (const seg of rawSegs) {
    const prev = segments[segments.length - 1];
    if (prev && prev.type === seg.type) {
      prev.text += seg.text;
    } else {
      segments.push({ ...seg });
    }
  }

  const maxTokens = Math.max(lenA, lenB, 1);
  const similarityPct = Math.round((equalCount / maxTokens) * 100);
  const changedWordCount = rawSegs.filter((s) => s.type !== 'equal').length;

  const statsA = estimateWordStats(baselineText);
  const statsB = estimateWordStats(targetText);
  const wordDelta = statsB.wordCount - statsA.wordCount;
  const vocabDeltaPct = statsB.uniqueWordRatio - statsA.uniqueWordRatio;
  const speedDelta = Math.round(targetSpeed - baselineSpeed);

  const insights: string[] = [];
  if (baselineConfig.model !== targetConfig.model) {
    insights.push(
      `Model Brain switched (${baselineConfig.model} → ${targetConfig.model}), changing the trained neural weights behind every word choice.`
    );
  }
  if (Math.abs(targetConfig.temperature - baselineConfig.temperature) >= 0.15) {
    const dir = targetConfig.temperature > baselineConfig.temperature ? 'higher' : 'lower';
    insights.push(
      `Temperature went ${dir} (${baselineConfig.temperature.toFixed(2)} → ${targetConfig.temperature.toFixed(2)}), ${
        dir === 'higher'
          ? 'flattening word probabilities so less predictable phrasing could win.'
          : 'sharpening probability onto the single safest next word.'
      }`
    );
  }
  if (Math.abs(targetConfig.topP - baselineConfig.topP) >= 0.1) {
    insights.push(
      `Top-P cutoff changed (${baselineConfig.topP.toFixed(2)} → ${targetConfig.topP.toFixed(2)}), ${
        targetConfig.topP < baselineConfig.topP
          ? 'trimming long-tail word choices.'
          : 'widening the pool of allowed candidate words.'
      }`
    );
  }
  if (
    baselineConfig.frequencyPenalty !== targetConfig.frequencyPenalty ||
    baselineConfig.presencePenalty !== targetConfig.presencePenalty
  ) {
    insights.push(
      `Penalties shifted (Freq ${baselineConfig.frequencyPenalty} → ${targetConfig.frequencyPenalty}, Pres ${baselineConfig.presencePenalty} → ${targetConfig.presencePenalty}), nudging repetition vs fresh vocabulary.`
    );
  }
  if (baselineConfig.systemPrompt.trim() !== targetConfig.systemPrompt.trim()) {
    insights.push('System role / instructions changed, steering tone and structure before generation began.');
  }
  if (insights.length === 0) {
    insights.push(
      similarityPct >= 95
        ? 'Same settings produced nearly identical output (deterministic or near-deterministic sampling).'
        : 'Even with identical knobs, random sampling picked a fresh wording path!'
    );
  }

  return {
    segments,
    similarityPct,
    changedWordCount,
    wordDelta,
    vocabDeltaPct,
    speedDelta,
    insights,
  };
}

export function getTemperatureMood(temp: number): {
  label: string;
  description: string;
  accentHex: string;
  badgeClass: string;
  glowClass: string;
} {
  if (temp <= 0.35) {
    return {
      label: 'Laser Focused',
      description: 'Almost always picks the #1 highest-probability word. Best for facts, math, and code.',
      accentHex: '#38bdf8',
      badgeClass: 'bg-sky-500/15 text-sky-300 border-sky-400/30',
      glowClass: 'shadow-sky-500/20',
    };
  }
  if (temp <= 0.95) {
    return {
      label: 'Balanced & Natural',
      description: 'Mixes top words with smooth variety. Ideal for clear explanations and conversation.',
      accentHex: '#818cf8',
      badgeClass: 'bg-indigo-500/15 text-indigo-300 border-indigo-400/30',
      glowClass: 'shadow-indigo-500/20',
    };
  }
  if (temp <= 1.4) {
    return {
      label: 'Creative & Bold',
      description: 'Boosts surprise words and metaphors. Great for brainstorming, stories, and naming.',
      accentHex: '#c084fc',
      badgeClass: 'bg-purple-500/15 text-purple-300 border-purple-400/30',
      glowClass: 'shadow-purple-500/20',
    };
  }
  return {
    label: 'Wild & Experimental',
    description: 'Flattens probabilities so rare words compete! Expect quirky twists or playful chaos.',
    accentHex: '#fb7185',
    badgeClass: 'bg-rose-500/15 text-rose-300 border-rose-400/30',
    glowClass: 'shadow-rose-500/25',
  };
}
