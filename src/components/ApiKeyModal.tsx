import { useState } from 'react';
import { CheckCircle2, ExternalLink, KeyRound, ShieldCheck, Sparkles, X } from 'lucide-react';

interface ApiKeyModalProps {
  open: boolean;
  currentKey: string;
  hasServerKey: boolean;
  onClose: () => void;
  onVerifyAndSave: (key: string) => Promise<{ ok: boolean; count?: number; error?: string }>;
  onUseDemoMode: () => void;
}

export function ApiKeyModal({
  open,
  currentKey,
  hasServerKey,
  onClose,
  onVerifyAndSave,
  onUseDemoMode,
}: ApiKeyModalProps) {
  const [draftKey, setDraftKey] = useState(currentKey);
  const [testing, setTesting] = useState(false);
  const [status, setStatus] = useState<{ type: 'ok' | 'err'; msg: string } | null>(null);

  if (!open) return null;

  const handleConnect = async (e: React.FormEvent) => {
    e.preventDefault();
    setTesting(true);
    setStatus(null);
    const result = await onVerifyAndSave(draftKey.trim());
    setTesting(false);
    if (result.ok) {
      setStatus({
        type: 'ok',
        msg: `Connected! Loaded ${result.count ?? 0} live Groq models.`,
      });
      setTimeout(() => {
        onClose();
      }, 900);
    } else {
      setStatus({
        type: 'err',
        msg: result.error || 'Could not validate this Groq key.',
      });
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-md">
      <div className="relative w-full max-w-lg rounded-2xl border border-white/15 bg-slate-900 p-6 shadow-2xl">
        <button
          type="button"
          onClick={onClose}
          className="absolute right-4 top-4 rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-sky-400/30 bg-sky-500/15 text-sky-300">
            <KeyRound className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-white">Connect Your Groq API Key</h2>
            <p className="text-xs text-slate-400">
              Power real ultra-fast Llama, Qwen &amp; GPT-OSS models in this playground.
            </p>
          </div>
        </div>

        <form onSubmit={handleConnect} className="mt-5 space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-200">
              Groq API Key
            </label>
            <input
              type="password"
              value={draftKey}
              onChange={(e) => setDraftKey(e.target.value)}
              placeholder={hasServerKey ? 'Server .env key active (or paste override gsk_...)' : 'gsk_...'}
              className="w-full rounded-xl border border-white/15 bg-slate-950 px-3.5 py-2.5 font-mono text-sm text-white placeholder-slate-500 focus:border-sky-400 focus:outline-none"
            />
          </div>

          <div className="rounded-xl border border-white/10 bg-slate-950/60 p-3 text-xs text-slate-300 space-y-1.5">
            <div className="flex items-center gap-1.5 font-semibold text-emerald-300">
              <ShieldCheck className="h-4 w-4" />
              Stays Private on Your Machine
            </div>
            <p className="leading-relaxed text-slate-400">
              Your key is saved only in your browser&apos;s <code className="text-slate-200">localStorage</code> and sent through your own local Node proxy (<code className="text-slate-200">localhost</code>) straight to Groq—no third-party servers.
            </p>
            <a
              href="https://console.groq.com/keys"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 font-semibold text-sky-300 hover:text-sky-200"
            >
              Get a free Groq API key at console.groq.com <ExternalLink className="h-3 w-3" />
            </a>
          </div>

          {status && (
            <div
              className={`flex items-center gap-2 rounded-xl border p-3 text-xs ${
                status.type === 'ok'
                  ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-200'
                  : 'border-rose-400/40 bg-rose-500/15 text-rose-200'
              }`}
            >
              {status.type === 'ok' && <CheckCircle2 className="h-4 w-4 shrink-0" />}
              <span>{status.msg}</span>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <button
              type="button"
              onClick={() => {
                onUseDemoMode();
                onClose();
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-amber-400/30 bg-amber-500/10 px-3.5 py-2.5 text-xs font-semibold text-amber-200 hover:bg-amber-500/20"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Preview in Demo Mode First
            </button>

            <div className="flex items-center gap-2">
              {currentKey && (
                <button
                  type="button"
                  onClick={() => {
                    setDraftKey('');
                    void onVerifyAndSave('');
                  }}
                  className="rounded-xl border border-white/10 px-3 py-2.5 text-xs text-slate-300 hover:bg-slate-800"
                >
                  Clear Key
                </button>
              )}
              <button
                type="submit"
                disabled={testing || (!draftKey.trim() && !hasServerKey)}
                className="rounded-xl bg-gradient-to-r from-sky-500 to-indigo-500 px-5 py-2.5 text-xs font-bold text-white shadow-lg shadow-sky-500/25 transition hover:brightness-110 disabled:opacity-40"
              >
                {testing ? 'Connecting to Groq…' : 'Verify & Connect'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
