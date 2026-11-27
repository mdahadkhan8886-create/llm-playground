import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import express from 'express';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/**
 * Load simple KEY=VALUE pairs from .env / .env.local without extra dependencies.
 * Existing process.env values always win.
 */
function loadLocalEnv() {
  for (const filename of ['.env.local', '.env']) {
    const filePath = path.join(__dirname, filename);
    if (!fs.existsSync(filePath)) continue;
    const raw = fs.readFileSync(filePath, 'utf8');
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const eqIdx = trimmed.indexOf('=');
      if (eqIdx === -1) continue;
      const key = trimmed.slice(0, eqIdx).trim();
      let val = trimmed.slice(eqIdx + 1).trim();
      if (
        (val.startsWith('"') && val.endsWith('"')) ||
        (val.startsWith("'") && val.endsWith("'"))
      ) {
        val = val.slice(1, -1);
      }
      if (key && !(key in process.env)) {
        process.env[key] = val;
      }
    }
  }
}

loadLocalEnv();

const GROQ_BASE_URL = 'https://api.groq.com/openai/v1';
const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

function resolveApiKey(req) {
  const headerKey = req.headers['x-groq-api-key'];
  if (typeof headerKey === 'string' && headerKey.trim()) {
    return headerKey.trim();
  }
  return (process.env.GROQ_API_KEY || '').trim();
}

async function createApp() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      hasServerKey: Boolean((process.env.GROQ_API_KEY || '').trim()),
      port: PORT,
    });
  });

  app.get('/api/groq/models', async (req, res) => {
    const apiKey = resolveApiKey(req);
    if (!apiKey) {
      return res.status(401).json({
        error: {
          message: 'No Groq API key provided. Paste your gsk_... key in the top bar.',
          type: 'missing_api_key',
        },
      });
    }

    try {
      const upstream = await fetch(`${GROQ_BASE_URL}/models`, {
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
      });

      const data = await upstream.json().catch(() => ({}));
      if (!upstream.ok) {
        return res.status(upstream.status).json(data);
      }

      const rawList = Array.isArray(data.data) ? data.data : [];
      const chatModels = rawList.filter((m) => {
        const id = String(m.id || '').toLowerCase();
        return (
          !id.includes('whisper') &&
          !id.includes('tts') &&
          !id.includes('orpheus') &&
          !id.includes('guard') &&
          !id.includes('safeguard')
        );
      });

      res.json({
        models: chatModels,
        totalCount: rawList.length,
      });
    } catch (err) {
      res.status(502).json({
        error: {
          message: err instanceof Error ? err.message : 'Failed to reach Groq API',
          type: 'upstream_error',
        },
      });
    }
  });

  app.post('/api/groq/chat', async (req, res) => {
    const apiKey = resolveApiKey(req);
    if (!apiKey) {
      return res.status(401).json({
        error: {
          message: 'No Groq API key provided. Paste your gsk_... key or try Demo Mode.',
          type: 'missing_api_key',
        },
      });
    }

    const {
      model,
      messages,
      temperature,
      top_p,
      max_completion_tokens,
      frequency_penalty,
      presence_penalty,
      seed,
      stream = true,
      response_format,
    } = req.body || {};

    if (!model || !Array.isArray(messages) || messages.length === 0) {
      return res.status(400).json({
        error: {
          message: 'Request must include a model and non-empty messages array.',
          type: 'invalid_request',
        },
      });
    }

    const payload = {
      model,
      messages,
      stream: Boolean(stream),
    };

    if (typeof temperature === 'number' && !Number.isNaN(temperature)) {
      payload.temperature = Math.min(2, Math.max(0, temperature));
    }
    if (typeof top_p === 'number' && !Number.isNaN(top_p)) {
      payload.top_p = Math.min(1, Math.max(0.01, top_p));
    }
    if (typeof max_completion_tokens === 'number' && max_completion_tokens > 0) {
      payload.max_completion_tokens = Math.round(max_completion_tokens);
    }
    if (typeof frequency_penalty === 'number' && !Number.isNaN(frequency_penalty)) {
      payload.frequency_penalty = Math.min(2, Math.max(-2, frequency_penalty));
    }
    if (typeof presence_penalty === 'number' && !Number.isNaN(presence_penalty)) {
      payload.presence_penalty = Math.min(2, Math.max(-2, presence_penalty));
    }
    if (typeof seed === 'number' && Number.isInteger(seed)) {
      payload.seed = seed;
    }
    if (response_format && response_format.type === 'json_object') {
      payload.response_format = { type: 'json_object' };
    }

    const controller = new AbortController();
    res.on('close', () => {
      if (!res.writableEnded) {
        controller.abort();
      }
    });

    try {
      const upstream = await fetch(`${GROQ_BASE_URL}/chat/completions`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });

      if (!upstream.ok) {
        const errBody = await upstream.json().catch(async () => ({
          error: { message: await upstream.text().catch(() => 'Groq API error') },
        }));
        return res.status(upstream.status).json(errBody);
      }

      if (!payload.stream) {
        const json = await upstream.json();
        return res.json(json);
      }

      res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache, no-transform');
      res.setHeader('Connection', 'keep-alive');
      res.flushHeaders?.();

      const meta = {
        remainingRequests: upstream.headers.get('x-ratelimit-remaining-requests'),
        remainingTokens: upstream.headers.get('x-ratelimit-remaining-tokens'),
      };
      res.write(`event: groq_meta\ndata: ${JSON.stringify(meta)}\n\n`);

      if (!upstream.body) {
        res.end();
        return;
      }

      const reader = upstream.body.getReader();
      const decoder = new TextDecoder();

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        res.write(decoder.decode(value, { stream: true }));
      }
      res.end();
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        return;
      }
      if (!res.headersSent) {
        res.status(502).json({
          error: {
            message: err instanceof Error ? err.message : 'Groq streaming failed',
            type: 'upstream_error',
          },
        });
      } else {
        res.write(
          `event: groq_error\ndata: ${JSON.stringify({
            message: err instanceof Error ? err.message : 'Stream interrupted',
          })}\n\n`
        );
        res.end();
      }
    }
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.join(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  return app;
}

export { createApp };

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  createApp()
    .then((app) => {
      app.listen(PORT, () => {
        console.log(`NeuroScope Groq LLM Playground running at http://localhost:${PORT}`);
      });
    })
    .catch((err) => {
      console.error('Failed to start server:', err);
      process.exit(1);
    });
}
