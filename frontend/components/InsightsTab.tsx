import React, { useState, useEffect } from 'react';
import { 
  BarChart3, 
  ShieldCheck, 
  FileCode, 
  GitPullRequest, 
  AlertCircle, 
  CheckCircle, 
  Download, 
  BookOpen,
  Code
} from 'lucide-react';
import { Repository } from '../app/types';

interface InsightsTabProps {
  currentRepo: Repository | null;
  onOpenDocs: () => void;
}

export const InsightsTab: React.FC<InsightsTabProps> = ({ currentRepo, onOpenDocs }) => {
  const [securityData, setSecurityData] = useState<any>(null);
  const [prCount, setPrCount] = useState<number>(0);

  useEffect(() => {
    if (!currentRepo) return;
    fetch(`/api/v1/security/audit/${currentRepo.id}`)
      .then((res) => res.json())
      .then(setSecurityData)
      .catch(console.error);

    fetch(`/api/v1/review/prs/${currentRepo.id}`)
      .then((res) => res.json())
      .then((data) => setPrCount(data.pull_requests ? data.pull_requests.length : 0))
      .catch(console.error);
  }, [currentRepo]);

  const languages = currentRepo?.languages || {};
  const totalLangLines = Object.values(languages).reduce((a, b) => a + b, 0) || 1;

  return (
    <div className="h-full overflow-y-auto p-6 max-w-6xl mx-auto space-y-6">
      {/* Header */}
      <div className="bg-surface border border-border rounded-2xl p-6 shadow-sm flex items-center justify-between">
        <div>
          <div className="flex items-center gap-2">
            <BarChart3 className="w-6 h-6 text-blue-400" />
            <h2 className="text-xl font-bold text-white tracking-tight">Repository Insights & Architecture Audit</h2>
          </div>
          <p className="text-xs text-textMuted mt-1">
            Comprehensive telemetry, language composition, vector density, and security metrics for {currentRepo?.name}
          </p>
        </div>

        <button
          onClick={onOpenDocs}
          className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-semibold shadow-lg shadow-blue-500/20 transition-all"
        >
          <BookOpen className="w-4 h-4" />
          <span>View Technical Docs</span>
        </button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <div className="bg-surface border border-border p-4 rounded-xl">
          <span className="text-[11px] text-textMuted uppercase font-semibold block">Total Files</span>
          <span className="text-xl font-bold text-textMain mt-1 block">{currentRepo?.total_files || 0}</span>
        </div>
        <div className="bg-surface border border-border p-4 rounded-xl">
          <span className="text-[11px] text-textMuted uppercase font-semibold block">Lines of Code</span>
          <span className="text-xl font-bold text-textMain mt-1 block">{currentRepo?.total_lines || 0}</span>
        </div>
        <div className="bg-surface border border-border p-4 rounded-xl">
          <span className="text-[11px] text-textMuted uppercase font-semibold block">Vector Chunks</span>
          <span className="text-xl font-bold text-blue-400 mt-1 block">{currentRepo?.total_chunks || 0}</span>
        </div>
        <div className="bg-surface border border-border p-4 rounded-xl">
          <span className="text-[11px] text-textMuted uppercase font-semibold block">Security Score</span>
          <span className="text-xl font-bold text-emerald-400 mt-1 block">
            {securityData?.security_score ?? 95}/100
          </span>
        </div>
        <div className="bg-surface border border-border p-4 rounded-xl">
          <span className="text-[11px] text-textMuted uppercase font-semibold block">Pull Requests</span>
          <span className="text-xl font-bold text-purple-400 mt-1 block">{prCount} Open</span>
        </div>
        <div className="bg-surface border border-border p-4 rounded-xl">
          <span className="text-[11px] text-textMuted uppercase font-semibold block">Branch</span>
          <span className="text-xl font-bold text-textMain mt-1 block">{currentRepo?.default_branch || 'main'}</span>
        </div>
      </div>

      {/* Language Breakdown Bar */}
      <div className="bg-surface border border-border rounded-2xl p-6 shadow-sm space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-bold text-textMain uppercase tracking-wider">
            Language Composition
          </h3>
          <span className="text-xs text-textMuted font-mono">
            {Object.keys(languages).length} detected languages
          </span>
        </div>

        {/* Multi-colored bar */}
        <div className="w-full h-3 rounded-full overflow-hidden flex bg-background border border-border">
          {Object.entries(languages).map(([lang, lines], idx) => {
            const pct = Math.round((lines / totalLangLines) * 100);
            const colors = ['bg-blue-500', 'bg-indigo-500', 'bg-amber-500', 'bg-emerald-500', 'bg-purple-500'];
            return (
              <div
                key={lang}
                style={{ width: `${Math.max(5, pct)}%` }}
                className={`${colors[idx % colors.length]} h-full transition-all`}
                title={`${lang}: ${pct}%`}
              />
            );
          })}
        </div>

        {/* Legend */}
        <div className="flex flex-wrap gap-4 pt-1">
          {Object.entries(languages).map(([lang, lines], idx) => {
            const pct = Math.round((lines / totalLangLines) * 100);
            const dotColors = ['bg-blue-500', 'bg-indigo-500', 'bg-amber-500', 'bg-emerald-500', 'bg-purple-500'];
            return (
              <div key={lang} className="flex items-center gap-2 text-xs">
                <span className={`w-2.5 h-2.5 rounded-full ${dotColors[idx % dotColors.length]}`} />
                <span className="capitalize font-semibold text-textMain">{lang}</span>
                <span className="text-textMuted">({lines} lines, {pct}%)</span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Security Audit Findings */}
      {securityData && (
        <div className="bg-surface border border-border rounded-2xl p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-emerald-400" />
              <h3 className="text-xs font-bold text-textMain uppercase tracking-wider">
                Static Security & Compliance Scan
              </h3>
            </div>
            <span className="text-xs text-textMuted">
              {securityData.total_issues} issue(s) detected
            </span>
          </div>

          <div className="space-y-3">
            {securityData.findings?.map((f: any, idx: number) => (
              <div
                key={idx}
                className="p-4 rounded-xl bg-background border border-border hover:border-textMuted transition-colors space-y-2"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-red-500/10 text-red-400 border border-red-500/20">
                      {f.severity}
                    </span>
                    <span className="text-xs font-semibold text-textMain">{f.title}</span>
                  </div>
                  <span className="text-[11px] font-mono text-textMuted">
                    {f.file_path}:L{f.line}
                  </span>
                </div>
                <p className="text-xs text-textMuted">{f.explanation}</p>
                <div className="p-2 bg-surface rounded-lg font-mono text-xs text-textMain/80">
                  <code>{f.snippet}</code>
                </div>
                <p className="text-xs text-emerald-400 font-medium">
                  Remediation: {f.remediation}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

