import React, { useState, useEffect } from 'react';
import { 
  X, 
  Github, 
  Sparkles, 
  Loader2, 
  AlertCircle, 
  Lock, 
  ExternalLink, 
  CheckCircle2, 
  Search, 
  GitBranch,
  ShieldCheck,
  ArrowRight
} from 'lucide-react';

interface ConnectRepoModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (repoId: string) => void;
}

// Helper to safely parse API responses and report friendly errors if backend URL is missing
const parseApiResponse = async (res: Response) => {
  const contentType = res.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    return await res.json();
  }
  const text = await res.text();
  if (text.includes('DNS_HOSTNAME_RESOLVED_PRIVATE') || text.includes('The page could not be found')) {
    throw new Error('Backend URL is not connected in Vercel. Please add BACKEND_URL=https://ai-codebase-intelligence-o0nw.onrender.com in Vercel Settings and click Redeploy.');
  }
  throw new Error(`Server returned HTTP ${res.status}: ${text.slice(0, 140)}`);
};

export const ConnectRepoModal: React.FC<ConnectRepoModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
}) => {
  const [activeTab, setActiveTab] = useState<'url' | 'private'>('url');

  // Manual URL Connect Form State
  const [url, setUrl] = useState('');
  const [branch, setBranch] = useState('main');
  const [token, setToken] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Private Repos & Permission Request State
  const [privateToken, setPrivateToken] = useState('');
  const [fetchingRepos, setFetchingRepos] = useState(false);
  const [userRepos, setUserRepos] = useState<any[]>([]);
  const [repoSearch, setRepoSearch] = useState('');
  const [isAuthorized, setIsAuthorized] = useState(false);
  const [permissionRequested, setPermissionRequested] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setError(null);
    // Check if backend already has a saved GITHUB_TOKEN
    fetch('/api/v1/repositories/github/my-repos')
      .then((res) => res.json())
      .then((data) => {
        if (data.authenticated && data.repositories) {
          setIsAuthorized(true);
          setUserRepos(data.repositories);
        }
      })
      .catch(() => {});
  }, [isOpen]);

  if (!isOpen) return null;

  // Submit via direct URL
  const handleSubmitUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const res = await fetch('/api/v1/repositories/connect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          url: url.trim(),
          branch: branch.trim() || 'main',
          token: token.trim() || undefined,
        }),
      });

      const data = await parseApiResponse(res);
      if (!res.ok) {
        throw new Error(data.detail || 'Failed to connect repository');
      }

      onSuccess(data.id);
      onClose();
    } catch (err: any) {
      if (err.message?.includes('private') || err.message?.includes('404')) {
        setError('🔒 This repository appears to be private. Please switch to the "Private Repositories" tab to authorize GitHub access.');
      } else {
        setError(err.message || 'Error connecting repository');
      }
    } finally {
      setLoading(false);
    }
  };

  // Step 1: Open GitHub permission grant page
  const handleOpenGitHubPermission = () => {
    setPermissionRequested(true);
    const githubAuthUrl =
      'https://github.com/settings/tokens/new?scopes=repo,read:org,read:user&description=DevMind+Codebase+Intelligence';
    window.open(githubAuthUrl, '_blank', 'noopener,noreferrer');
  };

  // Step 2: Fetch and verify private repos with token
  const handleFetchPrivateRepos = async (tokenOverride?: string) => {
    const t = (tokenOverride || privateToken).trim();
    if (!t) {
      setError('Please enter your GitHub token to fetch your private repositories.');
      return;
    }

    setFetchingRepos(true);
    setError(null);

    try {
      const res = await fetch(`/api/v1/repositories/github/my-repos?token=${encodeURIComponent(t)}`);
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.detail || 'Failed to fetch GitHub repositories');
      }

      setIsAuthorized(true);
      setUserRepos(data.repositories || []);
    } catch (err: any) {
      setError(err.message || 'Could not verify GitHub permission. Please check your token.');
    } finally {
      setFetchingRepos(false);
    }
  };

  // Step 3: Index a chosen private repo
  const handleConnectPrivateRepo = async (repo: any) => {
    setLoading(true);
    setError(null);

    try {
      const res = await fetch('/api/v1/repositories/connect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          url: repo.html_url,
          branch: repo.default_branch || 'main',
          token: privateToken.trim() || undefined,
        }),
      });

      const data = await parseApiResponse(res);
      if (!res.ok) {
        throw new Error(data.detail || 'Failed to index private repository');
      }

      onSuccess(data.id);
      onClose();
    } catch (err: any) {
      setError(err.message || 'Error connecting private repository');
    } finally {
      setLoading(false);
    }
  };

  // Instant demo repo
  const handleLoadDemo = async () => {
    setError(null);
    setLoading(true);
    try {
      const res = await fetch('/api/v1/repositories/connect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          url: 'https://github.com/devmind/devmind-cloud-core',
          branch: 'main',
        }),
      });
      const data = await parseApiResponse(res);
      onSuccess(data.id);
      onClose();
    } catch (err: any) {
      setError(err.message || 'Error loading demo repository');
    } finally {
      setLoading(false);
    }
  };

  // Filter repos by search
  const filteredRepos = userRepos.filter((r) =>
    r.full_name?.toLowerCase().includes(repoSearch.toLowerCase())
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-xl shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150 flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between bg-slate-900/90">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-blue-600/15 border border-blue-500/30 text-blue-400">
              <Github className="w-5 h-5 text-white" />
            </div>
            <div>
              <h3 className="font-bold text-white text-base">Connect GitHub Repository</h3>
              <p className="text-[11px] text-slate-400">Index public and private codebases into DevMind</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Switcher */}
        <div className="flex items-center border-b border-slate-800 px-5 pt-2 bg-slate-950/60">
          <button
            type="button"
            onClick={() => setActiveTab('url')}
            className={`pb-2.5 px-3 text-xs font-semibold border-b-2 transition-all flex items-center gap-1.5 ${
              activeTab === 'url'
                ? 'border-blue-500 text-blue-400 font-bold'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <span>🌐 Connect by URL</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('private')}
            className={`pb-2.5 px-3 text-xs font-semibold border-b-2 transition-all flex items-center gap-1.5 ${
              activeTab === 'private'
                ? 'border-blue-500 text-blue-400 font-bold'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Lock className="w-3.5 h-3.5 text-purple-400" />
            <span>🔒 Private Repositories & Permission</span>
          </button>
        </div>

        <div className="p-5 space-y-4 overflow-y-auto flex-1">
          {error && (
            <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span className="leading-relaxed">{error}</span>
            </div>
          )}

          {activeTab === 'url' ? (
            /* TAB 1: Direct URL Connect */
            <>
              {/* Quick Demo Option */}
              <div className="p-3.5 rounded-xl bg-gradient-to-r from-blue-950/60 via-indigo-950/40 to-slate-900 border border-blue-500/30 flex items-center justify-between">
                <div>
                  <div className="flex items-center gap-1.5 text-blue-300 font-semibold text-xs">
                    <Sparkles className="w-3.5 h-3.5 text-blue-400" />
                    <span>Instant Demo Repository</span>
                  </div>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    Preloaded microservice with JWT Auth, FastAPI routes, and Qdrant vectors.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={loading}
                  onClick={handleLoadDemo}
                  className="px-3 py-1.5 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-xs font-semibold transition-colors shrink-0"
                >
                  Load Demo
                </button>
              </div>

              <div className="relative flex items-center justify-center my-2">
                <div className="border-t border-slate-800 w-full"></div>
                <span className="bg-slate-900 px-3 text-[10px] text-slate-500 uppercase tracking-wider font-semibold">
                  Or enter repository URL
                </span>
              </div>

              <form onSubmit={handleSubmitUrl} className="space-y-3.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    GitHub Repository URL <span className="text-red-400">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={url}
                    onChange={(e) => setUrl(e.target.value)}
                    placeholder="https://github.com/owner/repository"
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs font-mono text-slate-200 placeholder-slate-600 focus:outline-none focus:border-blue-500 transition-colors"
                  />
                  <p className="text-[11px] text-slate-500 mt-1">
                    Public repo example: <code>https://github.com/Manish6232/Clean-City-Reports</code>
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">Branch</label>
                    <input
                      type="text"
                      value={branch}
                      onChange={(e) => setBranch(e.target.value)}
                      placeholder="main"
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs font-mono text-slate-200 placeholder-slate-600 focus:outline-none focus:border-blue-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">
                      GitHub Token <span className="text-[10px] text-slate-500 font-normal">(For Private Repos)</span>
                    </label>
                    <input
                      type="password"
                      value={token}
                      onChange={(e) => setToken(e.target.value)}
                      placeholder="ghp_xxxx or github_pat_xxxx"
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs font-mono text-slate-200 placeholder-slate-600 focus:outline-none focus:border-blue-500"
                    />
                  </div>
                </div>

                <div className="pt-2 flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={onClose}
                    className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs text-slate-300 font-medium transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={loading || !url.trim()}
                    className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-xs text-white font-semibold flex items-center gap-1.5 shadow-lg shadow-blue-500/20 transition-all"
                  >
                    {loading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    <span>Scan & Index Repository</span>
                  </button>
                </div>
              </form>
            </>
          ) : (
            /* TAB 2: Private Repositories & Permission Grant Flow */
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-purple-950/20 border border-purple-500/30 space-y-2">
                <div className="flex items-center gap-2 text-purple-400 font-bold text-xs">
                  <Lock className="w-4 h-4" />
                  <span>Private Repository Authorization Flow</span>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">
                  To index your private GitHub codebases, GitHub requires you to approve access with the <code>repo</code> scope. Once approved, all your private repositories appear here automatically.
                </p>
              </div>

              {/* Step 1 & Step 2 Workflow */}
              <div className="space-y-3">
                <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between gap-3">
                  <div className="space-y-0.5">
                    <span className="text-xs font-bold text-white flex items-center gap-1.5">
                      <span>Step 1: Approve Access on GitHub</span>
                      {permissionRequested && (
                        <span className="text-[10px] text-emerald-400 font-normal flex items-center gap-1">
                          <CheckCircle2 className="w-3 h-3" /> Opened in new tab
                        </span>
                      )}
                    </span>
                    <p className="text-[11px] text-slate-400">
                      Opens GitHub with pre-selected read permissions (<code>repo</code>, <code>read:org</code>). Click <strong>"Generate token"</strong> and copy it.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleOpenGitHubPermission}
                    className="px-3.5 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-semibold flex items-center gap-1.5 shadow-lg shadow-purple-500/20 shrink-0 transition-all"
                  >
                    <span>Request Permission</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 space-y-2.5">
                  <span className="text-xs font-bold text-white block">
                    Step 2: Paste Approved Token & Load Private Repos
                  </span>
                  <div className="flex gap-2">
                    <input
                      type="password"
                      value={privateToken}
                      onChange={(e) => setPrivateToken(e.target.value)}
                      placeholder="Paste token here (ghp_... or github_pat_...)"
                      className="flex-1 bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs font-mono text-slate-200 placeholder-slate-600 focus:outline-none focus:border-blue-500"
                    />
                    <button
                      type="button"
                      disabled={fetchingRepos}
                      onClick={() => handleFetchPrivateRepos()}
                      className="px-4 py-2 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-xs font-semibold rounded-xl flex items-center gap-1.5 shadow-md shadow-blue-500/20 shrink-0 transition-all"
                    >
                      {fetchingRepos ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <ShieldCheck className="w-3.5 h-3.5" />
                      )}
                      <span>Authorize & Load</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Step 3: List of Private Repositories */}
              {isAuthorized && (
                <div className="space-y-3 pt-2 border-t border-slate-800 animate-in fade-in duration-150">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-white">Your Authorized Repositories</span>
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 font-bold">
                        {userRepos.length} Available
                      </span>
                    </div>
                    <div className="relative w-44">
                      <Search className="w-3 h-3 text-slate-500 absolute left-2.5 top-2.5" />
                      <input
                        type="text"
                        value={repoSearch}
                        onChange={(e) => setRepoSearch(e.target.value)}
                        placeholder="Search repos..."
                        className="w-full bg-slate-950 border border-slate-800 rounded-lg pl-7 pr-2.5 py-1 text-[11px] text-slate-200 focus:outline-none focus:border-blue-500"
                      />
                    </div>
                  </div>

                  <div className="max-h-60 overflow-y-auto space-y-2 pr-1">
                    {filteredRepos.length > 0 ? (
                      filteredRepos.map((r) => (
                        <div
                          key={r.full_name}
                          className="p-3 rounded-xl bg-slate-950 border border-slate-800 hover:border-slate-700 flex items-center justify-between gap-3 transition-colors"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2">
                              <span className="font-mono text-xs font-bold text-slate-100 truncate">
                                {r.full_name}
                              </span>
                              {r.private ? (
                                <span className="text-[10px] px-2 py-0.5 rounded-full bg-purple-500/15 text-purple-300 border border-purple-500/30 font-semibold flex items-center gap-1 shrink-0">
                                  <Lock className="w-2.5 h-2.5" />
                                  <span>Private</span>
                                </span>
                              ) : (
                                <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-800 text-slate-400 font-semibold shrink-0">
                                  Public
                                </span>
                              )}
                            </div>
                            {r.description && (
                              <p className="text-[11px] text-slate-400 truncate mt-0.5">
                                {r.description}
                              </p>
                            )}
                            <div className="flex items-center gap-3 text-[10px] text-slate-500 font-mono mt-1">
                              <span className="flex items-center gap-1">
                                <GitBranch className="w-3 h-3" />
                                {r.default_branch}
                              </span>
                            </div>
                          </div>

                          <button
                            type="button"
                            disabled={loading}
                            onClick={() => handleConnectPrivateRepo(r)}
                            className="px-3 py-1.5 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white rounded-lg text-xs font-semibold flex items-center gap-1 shrink-0 shadow-sm transition-all"
                          >
                            <span>Index Repo</span>
                            <ArrowRight className="w-3 h-3" />
                          </button>
                        </div>
                      ))
                    ) : (
                      <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 text-center text-xs text-slate-400">
                        No repositories matching "{repoSearch}".
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
