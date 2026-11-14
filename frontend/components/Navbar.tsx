import React, { useState } from 'react';
import { 
  FolderGit2, 
  Plus, 
  Search, 
  BookOpen, 
  CheckCircle2, 
  Key,
  Code2,
  Network,
  GitPullRequest,
  ShieldAlert,
  BarChart3,
  Menu,
  X,
  Trash2
} from 'lucide-react';
import { Repository } from '../app/types';

interface NavbarProps {
  repositories: Repository[];
  currentRepo: Repository | null;
  onSelectRepo: (repo: Repository) => void;
  onDeleteRepo?: (repoId: string) => Promise<void>;
  onOpenConnectModal: () => void;
  onOpenDocs: () => void;
  onOpenSettings: () => void;
  activeTab: string;
  setActiveTab: (tab: string) => void;
}

const TABS = [
  { id: 'codebase', label: 'Codebase & AI', icon: Code2 },
  { id: 'search', label: 'Semantic Search', icon: Search },
  { id: 'graph', label: 'Dependency Graph', icon: Network },
  { id: 'pr_review', label: 'PR Reviewer', icon: GitPullRequest },
  { id: 'impact', label: 'Impact Analysis', icon: ShieldAlert },
  { id: 'insights', label: 'Insights & Audit', icon: BarChart3 },
];

export const Navbar: React.FC<NavbarProps> = ({
  repositories,
  currentRepo,
  onSelectRepo,
  onDeleteRepo,
  onOpenConnectModal,
  onOpenDocs,
  onOpenSettings,
  activeTab,
  setActiveTab
}) => {
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <header className="border-b border-slate-800 bg-slate-900/90 backdrop-blur-md px-3 sm:px-4 py-2 sticky top-0 z-30 shadow-lg">
      <div className="flex items-center justify-between gap-2 max-w-[1920px] mx-auto">
        {/* Brand & Repo Selector */}
        <div className="flex items-center gap-3 shrink-0">
          <div 
            className="flex items-center gap-2 cursor-pointer group" 
            onClick={() => setActiveTab('codebase')}
          >
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-blue-500 via-indigo-600 to-purple-600 flex items-center justify-center shadow-glow-sm text-white font-black text-base group-hover:scale-105 transition-transform">
              D
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="font-bold text-white text-sm tracking-tight">DevMind</span>
                <span className="text-[10px] uppercase font-bold px-1.5 py-0.2 rounded-full bg-blue-500/10 text-blue-400 border border-blue-500/25">
                  v1.0 AI
                </span>
              </div>
            </div>
          </div>

          {/* Repo Switcher Dropdown */}
          <div className="relative">
            <button
              onClick={() => setDropdownOpen(!dropdownOpen)}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-950/80 border border-slate-800 hover:border-slate-700 transition-colors text-xs text-slate-200 font-medium"
            >
              <FolderGit2 className="w-3.5 h-3.5 text-blue-400 shrink-0" />
              <span className="max-w-[130px] sm:max-w-[170px] truncate">
                {currentRepo ? `${currentRepo.owner}/${currentRepo.name}` : 'Select Repository'}
              </span>
              <span className="text-[10px] text-slate-500">▼</span>
            </button>

            {dropdownOpen && (
              <div className="absolute left-0 mt-1.5 w-80 bg-slate-900 border border-slate-800 rounded-xl shadow-2xl py-1 z-50">
                <div className="px-3 py-1.5 text-[10px] uppercase font-bold text-slate-400 border-b border-slate-800 flex items-center justify-between">
                  <span>Connected Repositories</span>
                  <span className="font-mono text-slate-500">{repositories.length} total</span>
                </div>
                <div className="max-h-64 overflow-y-auto divide-y divide-slate-800/40">
                  {repositories.length === 0 ? (
                    <div className="px-3 py-4 text-center text-xs text-slate-500">
                      No repositories connected
                    </div>
                  ) : (
                    repositories.map((repo) => (
                      <div
                        key={repo.id}
                        onClick={() => {
                          onSelectRepo(repo);
                          setDropdownOpen(false);
                        }}
                        className={`w-full text-left px-3 py-2 text-xs flex items-center justify-between hover:bg-slate-800/80 transition-colors cursor-pointer group ${
                          currentRepo?.id === repo.id ? 'bg-blue-600/15 text-blue-400 font-semibold' : 'text-slate-200'
                        }`}
                      >
                        <div className="flex flex-col min-w-0 pr-2">
                          <span className="truncate">{repo.owner}/{repo.name}</span>
                          <span className="text-[10px] text-slate-400 font-mono mt-0.5">
                            {repo.total_files} files • {repo.total_chunks} chunks
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          {onDeleteRepo && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                if (window.confirm(`Delete "${repo.owner}/${repo.name}" and remove all its embeddings?`)) {
                                  onDeleteRepo(repo.id);
                                }
                              }}
                              title="Delete repository"
                              className="p-1 rounded hover:bg-red-500/20 text-slate-500 hover:text-red-400 opacity-60 group-hover:opacity-100 transition-all"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    ))
                  )}
                </div>
                <div className="p-2 border-t border-slate-800">
                  <button
                    onClick={() => {
                      setDropdownOpen(false);
                      onOpenConnectModal();
                    }}
                    className="w-full flex items-center justify-center gap-1.5 py-1.5 px-3 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-medium transition-colors shadow-sm"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Connect New Repository
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Indexing Status Pill */}
          {currentRepo && (
            <div className="hidden xl:flex items-center gap-1.5 text-[11px] px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/25">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              <span>Indexed ({currentRepo.total_chunks} chunks)</span>
            </div>
          )}
        </div>

        {/* Main Tabs Navigation (Desktop & Tablet) */}
        <nav className="hidden md:flex items-center gap-1 bg-slate-950/80 p-1 rounded-xl border border-slate-800 overflow-x-auto no-scrollbar">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all whitespace-nowrap ${
                  isActive
                    ? 'bg-blue-600 text-white shadow-glow-sm'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Action Buttons Right */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            onClick={onOpenSettings}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-800/80 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-medium transition-colors"
            title="Configure OpenAI ChatGPT model and API key"
          >
            <Key className="w-3.5 h-3.5 text-amber-400" />
            <span className="hidden sm:inline">AI Settings</span>
          </button>

          <button
            onClick={onOpenDocs}
            className="hidden lg:flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-800/80 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-medium transition-colors"
          >
            <BookOpen className="w-3.5 h-3.5 text-blue-400" />
            <span>Docs</span>
          </button>

          <button
            onClick={onOpenConnectModal}
            className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold shadow-glow-sm transition-all"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Connect</span>
          </button>

          {/* Mobile hamburger menu button */}
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="md:hidden p-1.5 rounded-lg bg-slate-800 text-slate-300 hover:text-white"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer Menu */}
      {mobileMenuOpen && (
        <div className="md:hidden pt-3 pb-2 border-t border-slate-800 mt-2 space-y-1">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => {
                  setActiveTab(tab.id);
                  setMobileMenuOpen(false);
                }}
                className={`w-full text-left px-3 py-2 rounded-lg text-xs font-medium flex items-center gap-2 ${
                  isActive
                    ? 'bg-blue-600 text-white font-bold'
                    : 'text-slate-300 hover:bg-slate-800'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      )}
    </header>
  );
};
