import type { ModelInfo, RunMetrics, SamplingConfig } from '../types/playground';
import { estimateWordStats, tokenizeForXRay } from '../utils/llmMath';
import { mergeLiveModels } from '../data/presets';

export interface HealthResponse {
  ok: boolean;
  hasServerKey: boolean;
  port: number;
}

export async function fetchServerHealth(): Promise<HealthResponse> {
  const res = await fetch('/api/health');
  if (!res.ok) {
    throw new Error('Could not reach local playground server');
  }
  return res.json();
}

export async function fetchGroqModels(apiKey: string): Promise<ModelInfo[]> {
  const headers: Record<string, string> = {};
  if (apiKey.trim()) {
    headers['x-groq-api-key'] = apiKey.trim();
  }
  const res = await fetch('/api/groq/models', { headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const message = data?.error?.message || `Failed to load Groq models (${res.status})`;
    throw new Error(message);
  }
  return mergeLiveModels(Array.isArray(data.models) ? data.models : []);
}

export function buildGroqPayload(prompt: string, config: SamplingConfig): Record<string, unknown> {
  const messages: Array<{ role: string; content: string }> = [];
  if (config.systemPrompt.trim()) {
    messages.push({ role: 'system', content: config.systemPrompt.trim() });
  }
  const userContent =
    config.jsonMode && !prompt.toLowerCase().includes('json')
      ? `${prompt.trim()}\n\nRespond strictly as a valid JSON object.`
      : prompt.trim();
  messages.push({ role: 'user', content: userContent });

  const payload: Record<string, unknown> = {
    model: config.model,
    messages,
    temperature: Number(config.temperature.toFixed(2)),
    top_p: Number(config.topP.toFixed(2)),
    max_completion_tokens: config.maxTokens,
    stream: true,
  };

  if (config.frequencyPenalty !== 0) {
    payload.frequency_penalty = Number(config.frequencyPenalty.toFixed(2));
  }
  if (config.presencePenalty !== 0) {
    payload.presence_penalty = Number(config.presencePenalty.toFixed(2));
  }
  if (config.seedEnabled) {
    payload.seed = config.seed;
  }
  if (config.jsonMode) {
    payload.response_format = { type: 'json_object' };
  }

  return payload;
}

export interface StreamCallbacks {
  onToken: (fullText: string, metrics: RunMetrics, reasoningText: string) => void;
  signal?: AbortSignal;
}

export async function streamGroqChat(
  prompt: string,
  config: SamplingConfig,
  apiKey: string,
  callbacks: StreamCallbacks
): Promise<{ output: string; reasoning: string; metrics: RunMetrics; rawRequest: Record<string, unknown> }> {
  const payload = buildGroqPayload(prompt, config);
  const startTime = performance.now();

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (apiKey.trim()) {
    headers['x-groq-api-key'] = apiKey.trim();
  }

  const res = await fetch('/api/groq/chat', {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
    signal: callbacks.signal,
  });

  if (!res.ok) {
    const errJson = await res.json().catch(() => ({}));
    const msg = errJson?.error?.message || `Groq API returned HTTP ${res.status}`;
    throw new Error(msg);
  }

  if (!res.body) {
    throw new Error('Streaming body missing from response');
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();

  let buffer = '';
  let currentEvent = 'message';
  let fullText = '';
  let reasoningText = '';
  let ttftMs: number | null = null;
  let remainingRequests: string | null = null;
  let remainingTokens: string | null = null;
  let promptTokens = tokenizeForXRay(prompt + config.systemPrompt).length;
  let completionTokens = 0;
  let reasoningTokens = 0;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split(/\r?\n/);
    buffer = lines.pop() ?? '';

    for (const line of lines) {
      if (line.startsWith('event:')) {
        currentEvent = line.slice(6).trim();
        continue;
      }
      if (!line.startsWith('data:')) {
        if (line.trim() === '') currentEvent = 'message';
        continue;
      }
      const dataStr = line.slice(5).trim();
      if (!dataStr || dataStr === '[DONE]') continue;

      let parsed: Record<string, any>;
      try {
        parsed = JSON.parse(dataStr);
      } catch {
        continue;
      }

      if (currentEvent === 'groq_meta') {
        remainingRequests = parsed.remainingRequests ?? null;
        remainingTokens = parsed.remainingTokens ?? null;
        continue;
      }

      if (currentEvent === 'groq_error') {
        throw new Error(parsed.message || 'Groq streaming error');
      }

      const delta = parsed.choices?.[0]?.delta;
      const deltaReasoning = delta?.reasoning;
      const deltaContent = delta?.content;

      if (typeof deltaReasoning === 'string' && deltaReasoning.length > 0) {
        if (ttftMs === null) {
          ttftMs = Math.round(performance.now() - startTime);
        }
        reasoningText += deltaReasoning;
      }

      if (typeof deltaContent === 'string' && deltaContent.length > 0) {
        if (ttftMs === null) {
          ttftMs = Math.round(performance.now() - startTime);
        }
        fullText += deltaContent;
      }

      const usage = parsed.x_groq?.usage || parsed.usage;
      if (usage) {
        if (typeof usage.prompt_tokens === 'number') promptTokens = usage.prompt_tokens;
        if (typeof usage.completion_tokens === 'number') completionTokens = usage.completion_tokens;
        if (typeof usage.completion_tokens_details?.reasoning_tokens === 'number') {
          reasoningTokens = usage.completion_tokens_details.reasoning_tokens;
        }
      }

      const elapsedMs = Math.max(1, performance.now() - startTime);
      const approxOutTokens =
        completionTokens || tokenizeForXRay(fullText + reasoningText).length;
      const stats = estimateWordStats(fullText);

      callbacks.onToken(
        fullText,
        {
          ttftMs,
          totalMs: Math.round(elapsedMs),
          promptTokens,
          completionTokens: approxOutTokens,
          reasoningTokens: reasoningTokens || undefined,
          totalTokens: promptTokens + approxOutTokens,
          tokensPerSec: Math.round((approxOutTokens / (elapsedMs / 1000)) * 10) / 10,
          wordCount: stats.wordCount,
          uniqueWordRatio: stats.uniqueWordRatio,
          remainingRequests,
          remainingTokens,
        },
        reasoningText
      );
    }
  }

  const totalMs = Math.max(1, Math.round(performance.now() - startTime));
  const finalOutTokens =
    completionTokens || tokenizeForXRay(fullText + reasoningText).length;
  const finalStats = estimateWordStats(fullText);

  const finalMetrics: RunMetrics = {
    ttftMs: ttftMs ?? totalMs,
    totalMs,
    promptTokens,
    completionTokens: finalOutTokens,
    reasoningTokens: reasoningTokens || undefined,
    totalTokens: promptTokens + finalOutTokens,
    tokensPerSec: Math.round((finalOutTokens / (totalMs / 1000)) * 10) / 10,
    wordCount: finalStats.wordCount,
    uniqueWordRatio: finalStats.uniqueWordRatio,
    remainingRequests,
    remainingTokens,
  };

  return {
    output: fullText,
    reasoning: reasoningText,
    metrics: finalMetrics,
    rawRequest: payload,
  };
}

/**
 * Interactive Demo Simulator used ONLY when user explicitly chooses Demo Mode before adding a Groq key.
 * Reflects Temperature, Model size, Top-P, Penalties, and System role so every knob visibly alters output!
 */
export async function streamDemoSimulation(
  prompt: string,
  config: SamplingConfig,
  callbacks: StreamCallbacks
): Promise<{ output: string; reasoning: string; metrics: RunMetrics; rawRequest: Record<string, unknown> }> {
  const payload = buildGroqPayload(prompt, config);
  const startTime = performance.now();

  const isSmall = config.model.includes('8b');
  const isHeavy = config.model.includes('70b') || config.model.includes('120b');
  const isLowTemp = config.temperature <= 0.35;
  const isHighTemp = config.temperature >= 1.15;

  let text = '';
  if (config.jsonMode) {
    text = JSON.stringify(
      {
        mode: 'demo_simulation',
        prompt_summary: prompt.slice(0, 60),
        model_brain: config.model,
        temperature_behavior: isLowTemp ? 'deterministic_precise' : isHighTemp ? 'creative_divergent' : 'balanced',
        answer: isLowTemp
          ? 'Focused answer: low temperature concentrates probability on the single most likely next words.'
          : 'Imaginative answer: higher temperature unlocks vivid phrasing and surprising word combinations!',
      },
      null,
      2
    );
  } else if (isLowTemp) {
    text = isHeavy
      ? `Here is a crisp, high-precision answer from ${config.model} (Temperature ${config.temperature.toFixed(2)}):\n\n1. Because Temperature is very low, the model picks the highest-probability words almost every step.\n2. Larger model weights (${config.model}) organize the reasoning cleanly with steady structure.\n3. Running this again with the same settings will produce nearly identical phrasing.`
      : `Direct answer (${config.model}, Temp ${config.temperature.toFixed(2)}): With low temperature, probability concentrates on the safest words. Notice how straightforward and predictable each sentence stays compared to higher settings!`;
  } else if (isHighTemp) {
    const twists = [
      'like glowing fireflies dancing across a midnight circuit board',
      'spinning electric metaphors out of thin air like a cosmic DJ',
      'painting unexpected colors onto every single token choice',
    ];
    const twistIdx = (Math.round(config.temperature * 10) + (config.seedEnabled ? config.seed : prompt.length)) % twists.length;
    const penNote =
      config.presencePenalty > 0.2
        ? ' Your Presence Penalty is also pushing the AI toward brand-new ideas instead of circling back!'
        : '';
    text = `Whoa—welcome to high-temperature territory (${config.temperature.toFixed(2)}) on ${config.model}!\n\nAt this heat, word probabilities flatten out, so wild phrases step onto the stage—${twists[twistIdx]}.${penNote} Compare this side-by-side against Temp 0.1 to watch the vocabulary scatter and sparkle!`;
  } else {
    text = `Balanced response (${config.model}, Temp ${config.temperature.toFixed(2)}, Top-P ${config.topP.toFixed(2)}):\n\nThink of Temperature as a creativity dial, Top-P as a word-pool filter, and the Model selector as swapping between brains of different sizes. Connect your Groq API key in the top bar anytime to stream real answers to "${prompt.slice(0, 48)}${prompt.length > 48 ? '…' : ''}" at hundreds of tokens per second!`;
  }

  if (config.maxTokens < 80) {
    text = text.slice(0, Math.max(60, config.maxTokens * 3)) + '… [stopped at max_tokens]';
  }

  const tokens = text.match(/\S+\s*/g) ?? [text];
  const delayMs = isSmall ? 14 : isHeavy ? 26 : 19;
  let current = '';
  let ttftMs: number | null = null;
  const promptTokens = tokenizeForXRay(prompt + config.systemPrompt).length;

  for (let i = 0; i < tokens.length; i++) {
    if (callbacks.signal?.aborted) {
      throw new DOMException('Aborted', 'AbortError');
    }
    await new Promise((resolve) => setTimeout(resolve, delayMs));
    if (ttftMs === null) {
      ttftMs = Math.round(performance.now() - startTime);
    }
    current += tokens[i];
    const elapsedMs = Math.max(1, performance.now() - startTime);
    const outTokens = tokenizeForXRay(current).length;
    const stats = estimateWordStats(current);
    callbacks.onToken(
      current,
      {
        ttftMs,
        totalMs: Math.round(elapsedMs),
        promptTokens,
        completionTokens: outTokens,
        totalTokens: promptTokens + outTokens,
        tokensPerSec: Math.round((outTokens / (elapsedMs / 1000)) * 10) / 10,
        wordCount: stats.wordCount,
        uniqueWordRatio: stats.uniqueWordRatio,
      },
      ''
    );
  }

  const totalMs = Math.max(1, Math.round(performance.now() - startTime));
  const outTokens = tokenizeForXRay(current).length;
  const stats = estimateWordStats(current);
  return {
    output: current,
    reasoning: '',
    metrics: {
      ttftMs: ttftMs ?? totalMs,
      totalMs,
      promptTokens,
      completionTokens: outTokens,
      totalTokens: promptTokens + outTokens,
      tokensPerSec: Math.round((outTokens / (totalMs / 1000)) * 10) / 10,
      wordCount: stats.wordCount,
      uniqueWordRatio: stats.uniqueWordRatio,
    },
    rawRequest: payload,
  };
}
