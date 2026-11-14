import React, { useState, useEffect } from 'react';
import { X, Key, Bot, Check, AlertCircle, Loader2, Sparkles, Zap, Cpu, Terminal, RefreshCw } from 'lucide-react';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSettingsSaved?: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  onClose,
  onSettingsSaved
}) => {
  const [provider, setProvider] = useState<'gemini' | 'groq' | 'openai' | 'ollama' | 'anthropic'>('gemini');
  const [apiKey, setApiKey] = useState('');
  const [model, setModel] = useState('gemini-1.5-flash');
  const [ollamaUrl, setOllamaUrl] = useState('http://localhost:11434');
  const [githubToken, setGithubToken] = useState('');

  // Stored state from backend
  const [backendSettings, setBackendSettings] = useState<any>({});
  const [loading, setLoading] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ status: 'ok' | 'error'; message: string } | null>(null);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setSuccess(false);
    setError(null);
    setTestResult(null);

    fetch('/api/v1/settings')
      .then((res) => res.json())
      .then((data) => {
        setBackendSettings(data);
        if (data.current_provider) {
          setProvider(data.current_provider);
        } else if (data.has_gemini_key) {
          setProvider('gemini');
        } else if (data.has_openai_key) {
          setProvider('openai');
        }
        if (data.current_model) {
          setModel(data.current_model);
        }
        if (data.ollama_base_url) {
          setOllamaUrl(data.ollama_base_url);
        }
      })
      .catch(console.error);
  }, [isOpen]);

  if (!isOpen) return null;

  const handleProviderChange = (p: 'gemini' | 'groq' | 'openai' | 'ollama' | 'anthropic') => {
    setProvider(p);
    setApiKey('');
    setTestResult(null);
    if (p === 'gemini') setModel('gemini-1.5-flash');
    if (p === 'groq') setModel('llama-3.3-70b-versatile');
    if (p === 'openai') setModel('gpt-4o-mini');
    if (p === 'ollama') setModel('qwen2.5-coder');
    if (p === 'anthropic') setModel('claude-3-5-sonnet-20241022');
  };

  const handleTestKey = async () => {
    setTesting(true);
    setTestResult(null);
    try {
      const res = await fetch('/api/v1/settings/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          provider,
          api_key: apiKey.trim() || undefined,
          model,
          ollama_base_url: ollamaUrl.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (data.status === 'ok') {
        setTestResult({
          status: 'ok',
          message: `Connected successfully to ${data.provider} (${data.model || model}) in ${data.latency_ms}ms!`,
        });
      } else {
        setTestResult({
          status: 'error',
          message: data.error || 'Connection test failed',
        });
      }
    } catch (err: any) {
      setTestResult({
        status: 'error',
        message: err.message || 'Network error during test',
      });
    } finally {
      setTesting(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setSuccess(false);

    try {
      const payload: any = {
        provider,
        default_llm_model: model,
      };

      if (provider === 'gemini' && apiKey.trim()) payload.gemini_api_key = apiKey.trim();
      if (provider === 'groq' && apiKey.trim()) payload.groq_api_key = apiKey.trim();
      if (provider === 'openai' && apiKey.trim()) payload.openai_api_key = apiKey.trim();
      if (provider === 'anthropic' && apiKey.trim()) payload.anthropic_api_key = apiKey.trim();
      if (provider === 'ollama') payload.ollama_base_url = ollamaUrl.trim();
      if (githubToken.trim()) payload.github_token = githubToken.trim();

      const res = await fetch('/api/v1/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (!res.ok) throw new Error('Failed to save settings');

      setSuccess(true);
      setApiKey('');
      if (onSettingsSaved) onSettingsSaved();
      setTimeout(() => {
        onClose();
      }, 1200);
    } catch (err: any) {
      setError(err.message || 'Error updating settings');
    } finally {
      setLoading(false);
    }
  };

  const currentKeyMasked =
    provider === 'gemini'
      ? backendSettings.masked_gemini_key
      : provider === 'groq'
      ? backendSettings.masked_groq_key
      : provider === 'openai'
      ? backendSettings.masked_openai_key
      : provider === 'anthropic'
      ? backendSettings.masked_anthropic_key
      : null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150 flex flex-col max-h-[92vh]">
        {/* Modal Header */}
        <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between bg-slate-900/90">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-blue-600/15 border border-blue-500/30 text-blue-400">
              <Bot className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-white text-base">AI Model & Agent Intelligence</h3>
              <p className="text-[11px] text-slate-400">Configure real LLM models to read and answer repo questions</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <form onSubmit={handleSave} className="p-5 space-y-4 overflow-y-auto flex-1">
          {error && (
            <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {success && (
            <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs flex items-center gap-2">
              <Check className="w-4 h-4 shrink-0" />
              <span>Settings saved! Real AI model is now active for all codebase queries.</span>
            </div>
          )}

          {/* Provider Selection Tabs */}
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-2">
              Select AI Engine Provider:
            </label>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => handleProviderChange('gemini')}
                className={`p-2.5 rounded-xl border text-left transition-all ${
                  provider === 'gemini'
                    ? 'bg-blue-600/20 border-blue-500 text-white shadow-sm ring-1 ring-blue-500/50'
                    : 'bg-slate-950 border-slate-800 text-slate-400 hover:border-slate-700'
                }`}
              >
                <div className="flex items-center gap-1.5 font-bold text-xs text-blue-400">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Google Gemini</span>
                </div>
                <div className="text-[10px] text-emerald-400 font-semibold mt-0.5">100% Free • 1M Context</div>
              </button>

              <button
                type="button"
                onClick={() => handleProviderChange('groq')}
                className={`p-2.5 rounded-xl border text-left transition-all ${
                  provider === 'groq'
                    ? 'bg-blue-600/20 border-blue-500 text-white shadow-sm ring-1 ring-blue-500/50'
                    : 'bg-slate-950 border-slate-800 text-slate-400 hover:border-slate-700'
                }`}
              >
                <div className="flex items-center gap-1.5 font-bold text-xs text-orange-400">
                  <Zap className="w-3.5 h-3.5" />
                  <span>Groq Cloud</span>
                </div>
                <div className="text-[10px] text-emerald-400 font-semibold mt-0.5">Free • 500 T/s Speed</div>
              </button>

              <button
                type="button"
                onClick={() => handleProviderChange('openai')}
                className={`p-2.5 rounded-xl border text-left transition-all ${
                  provider === 'openai'
                    ? 'bg-blue-600/20 border-blue-500 text-white shadow-sm ring-1 ring-blue-500/50'
                    : 'bg-slate-950 border-slate-800 text-slate-400 hover:border-slate-700'
                }`}
              >
                <div className="flex items-center gap-1.5 font-bold text-xs text-emerald-400">
                  <Bot className="w-3.5 h-3.5" />
                  <span>ChatGPT / OpenAI</span>
                </div>
                <div className="text-[10px] text-slate-400 mt-0.5">gpt-4o / mini</div>
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2 mt-2">
              <button
                type="button"
                onClick={() => handleProviderChange('ollama')}
                className={`p-2 rounded-xl border text-left transition-all ${
                  provider === 'ollama'
                    ? 'bg-blue-600/20 border-blue-500 text-white ring-1 ring-blue-500/50'
                    : 'bg-slate-950 border-slate-800 text-slate-400 hover:border-slate-700'
                }`}
              >
                <div className="flex items-center gap-1.5 font-bold text-xs text-indigo-400">
                  <Cpu className="w-3.5 h-3.5" />
                  <span>Local Ollama</span>
                </div>
                <div className="text-[10px] text-slate-400">100% Offline on Mac</div>
              </button>

              <button
                type="button"
                onClick={() => handleProviderChange('anthropic')}
                className={`p-2 rounded-xl border text-left transition-all ${
                  provider === 'anthropic'
                    ? 'bg-blue-600/20 border-blue-500 text-white ring-1 ring-blue-500/50'
                    : 'bg-slate-950 border-slate-800 text-slate-400 hover:border-slate-700'
                }`}
              >
                <div className="flex items-center gap-1.5 font-bold text-xs text-purple-400">
                  <Key className="w-3.5 h-3.5" />
                  <span>Anthropic Claude</span>
                </div>
                <div className="text-[10px] text-slate-400">Claude 3.5 Sonnet</div>
              </button>
            </div>
          </div>

          {/* Model Selection Dropdown */}
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1">
              Select Model:
            </label>
            <select
              value={model}
              onChange={(e) => setModel(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-blue-500 cursor-pointer font-mono"
            >
              {provider === 'gemini' && (
                <>
                  <option value="gemini-1.5-flash">gemini-1.5-flash (Recommended — Free, Fast & 1M Tokens)</option>
                  <option value="gemini-2.0-flash">gemini-2.0-flash (Next-Gen Gemini)</option>
                  <option value="gemini-1.5-pro">gemini-1.5-pro (Deep Code Reasoning)</option>
                </>
              )}
              {provider === 'groq' && (
                <>
                  <option value="llama-3.3-70b-versatile">llama-3.3-70b-versatile (Free, State of the Art)</option>
                  <option value="llama-3.1-8b-instant">llama-3.1-8b-instant (Fastest)</option>
                  <option value="mixtral-8x7b-32768">mixtral-8x7b-32768</option>
                </>
              )}
              {provider === 'openai' && (
                <>
                  <option value="gpt-4o">gpt-4o (Flagship — Deepest Code Understanding)</option>
                  <option value="gpt-4o-mini">gpt-4o-mini (Fast & Efficient)</option>
                  <option value="gpt-4-turbo">gpt-4-turbo</option>
                </>
              )}
              {provider === 'ollama' && (
                <>
                  <option value="qwen2.5-coder">qwen2.5-coder (Best Open-Source Code Model)</option>
                  <option value="llama3.2">llama3.2 (Meta Llama 3.2)</option>
                  <option value="codellama">codellama</option>
                  <option value="deepseek-coder">deepseek-coder</option>
                </>
              )}
              {provider === 'anthropic' && (
                <option value="claude-3-5-sonnet-20241022">claude-3-5-sonnet-20241022 (Industry Leading)</option>
              )}
            </select>
          </div>

          {/* API Key or Ollama URL Input */}
          {provider !== 'ollama' ? (
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-semibold text-slate-300">
                  {provider.toUpperCase()} API Key:
                </label>
                {currentKeyMasked && (
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded-md bg-slate-800 text-blue-400 border border-slate-700">
                    Saved: {currentKeyMasked}
                  </span>
                )}
              </div>
              <input
                type="password"
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                placeholder={currentKeyMasked ? 'Enter new key to replace' : 'Paste API Key here...'}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs font-mono text-slate-200 placeholder-slate-600 focus:outline-none focus:border-blue-500 transition-colors"
              />
              <div className="flex items-center justify-between mt-1 text-[11px]">
                {provider === 'gemini' && (
                  <p className="text-slate-400">
                    Get a 100% Free Key in 30 seconds at{' '}
                    <a
                      href="https://aistudio.google.com/app/apikey"
                      target="_blank"
                      rel="noreferrer"
                      className="text-blue-400 underline font-semibold"
                    >
                      aistudio.google.com
                    </a>{' '}
                    (No credit card required)
                  </p>
                )}
                {provider === 'groq' && (
                  <p className="text-slate-400">
                    Get a Free Key at{' '}
                    <a
                      href="https://console.groq.com/keys"
                      target="_blank"
                      rel="noreferrer"
                      className="text-blue-400 underline font-semibold"
                    >
                      console.groq.com/keys
                    </a>
                  </p>
                )}
                {provider === 'openai' && (
                  <p className="text-slate-400">
                    Requires positive credit balance at{' '}
                    <a
                      href="https://platform.openai.com/api-keys"
                      target="_blank"
                      rel="noreferrer"
                      className="text-blue-400 underline font-semibold"
                    >
                      platform.openai.com
                    </a>
                  </p>
                )}
                {provider === 'anthropic' && (
                  <p className="text-slate-400">
                    Get key from{' '}
                    <a
                      href="https://console.anthropic.com/"
                      target="_blank"
                      rel="noreferrer"
                      className="text-blue-400 underline font-semibold"
                    >
                      console.anthropic.com
                    </a>
                  </p>
                )}
              </div>
            </div>
          ) : (
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                Ollama Local Server URL:
              </label>
              <input
                type="text"
                value={ollamaUrl}
                onChange={(e) => setOllamaUrl(e.target.value)}
                placeholder="http://localhost:11434"
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs font-mono text-slate-200 placeholder-slate-600 focus:outline-none focus:border-blue-500"
              />
              <p className="text-[11px] text-slate-400 mt-1">
                Run in Terminal: <code className="text-blue-300 bg-slate-800 px-1 py-0.5 rounded">ollama run qwen2.5-coder</code>
              </p>
            </div>
          )}

          {/* Live Test Connection Button & Result */}
          <div className="pt-1">
            <button
              type="button"
              onClick={handleTestKey}
              disabled={testing}
              className="w-full py-2 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs text-slate-200 font-semibold flex items-center justify-center gap-2 transition-colors disabled:opacity-50"
            >
              {testing ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-400" />
                  <span>Testing {provider.toUpperCase()} Connection...</span>
                </>
              ) : (
                <>
                  <RefreshCw className="w-3.5 h-3.5 text-blue-400" />
                  <span>Test Connection & Verify Quota</span>
                </>
              )}
            </button>

            {testResult && (
              <div
                className={`mt-2 p-3 rounded-xl border text-xs flex items-start gap-2 ${
                  testResult.status === 'ok'
                    ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                    : 'bg-amber-500/10 border-amber-500/30 text-amber-300'
                }`}
              >
                {testResult.status === 'ok' ? (
                  <Check className="w-4 h-4 shrink-0 text-emerald-400 mt-0.5" />
                ) : (
                  <AlertCircle className="w-4 h-4 shrink-0 text-amber-400 mt-0.5" />
                )}
                <div className="leading-relaxed">
                  <span className="font-bold block">
                    {testResult.status === 'ok' ? 'Connection Verified' : 'Connection Warning / Error'}:
                  </span>
                  <span>{testResult.message}</span>
                </div>
              </div>
            )}
          </div>

          {/* Modal Actions */}
          <div className="pt-2 border-t border-slate-800 flex items-center justify-between">
            <span className="text-[11px] text-slate-500">Changes take effect immediately</span>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs text-slate-300 font-medium transition-colors"
              >
                Close
              </button>
              <button
                type="submit"
                disabled={loading}
                className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-xs text-white font-semibold flex items-center gap-1.5 shadow-lg shadow-blue-500/20 transition-all"
              >
                {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
                <span>Activate Real AI Model</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
