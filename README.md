# NeuroScope — Visual Groq LLM Playground

An interactive, beginner-friendly LLM playground powered by the **Groq API** that makes it easy to ask questions, tweak AI knobs (`Model`, `Temperature`, `Top-P`, `Penalties`, `Seed`, `Max Tokens`), and **visually see what changes and why**.

## Features

- **Ask & Explore**: Stream real-time answers from Groq models (`llama-3.1-8b-instant`, `llama-3.3-70b-versatile`, `openai/gpt-oss-120b`, `qwen/qwen3-32b`, plus live auto-fetched models from your account).
- **Compare A vs B + Visual Diff**: Run two configurations side-by-side simultaneously—or compare any two snapshots from history—with word-by-word diff highlights, speed/vocabulary deltas, and plain-English explanations of what changed.
- **Live Word Probability Weights**: Drag `Temperature` or `Top-P` and watch real softmax next-word probabilities and nucleus cutoffs update live.
- **Token X-Ray**: Toggle subword chunk coloring on any reply to see how LLMs read text in tokens rather than words.
- **Inside AI Lab**: Interactive toy neuron explaining what "neural weights" actually do (`input × weight + bias`), softmax dice roller, and live token splitter.
- **Demo Mode Included**: Preview every visual feature immediately, then click **Connect Groq Key** to stream live Groq LPU responses.

## Quick Start

```bash
npm install
npm run dev
```

Open `http://localhost:3000` in your browser, click **Connect Groq Key**, and paste your `gsk_...` key from [console.groq.com/keys](https://console.groq.com/keys) (or put `GROQ_API_KEY=gsk_...` in `.env.local`).
