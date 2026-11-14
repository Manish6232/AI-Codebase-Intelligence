import React, { useState, useEffect } from 'react';
import { ShieldAlert, AlertTriangle, CheckCircle2, ArrowRight, Layers, FileCode, Play } from 'lucide-react';
import { Repository } from '../app/types';

interface ImpactAnalysisTabProps {
  currentRepo: Repository | null;
  initialFile?: string | null;
  onSelectFile: (filePath: string) => void;
}

export const ImpactAnalysisTab: React.FC<ImpactAnalysisTabProps> = ({
  currentRepo,
  initialFile,
  onSelectFile,
}) => {
  const [targetFile, setTargetFile] = useState(initialFile || 'src/auth/jwt.py');
  const [impactData, setImpactData] = useState<any>(null);
  const [loading, setLoading] = useState(false);

  const runAnalysis = async (fileToAnalyze: string) => {
    if (!currentRepo || !fileToAnalyze) return;
    setLoading(true);
    try {
      const res = await fetch('/api/v1/impact/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          repository_id: currentRepo.id,
          target_file: fileToAnalyze,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        setImpactData(data.impact);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (initialFile) {
      setTargetFile(initialFile);
      runAnalysis(initialFile);
    } else if (currentRepo) {
      runAnalysis(targetFile);
    }
  }, [initialFile, currentRepo]);

  return (
    <div className="h-full overflow-y-auto p-6 max-w-5xl mx-auto space-y-6">
      {/* Header */}
      <div className="bg-surface border border-border rounded-2xl p-6 shadow-sm">
        <div className="flex items-center gap-3 mb-2">
          <div className="p-2.5 rounded-xl bg-amber-500/10 text-amber-400">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-white tracking-tight">Repository Change Impact Analysis</h2>
            <p className="text-xs text-textMuted mt-0.5">
              Simulate modifying any file or function to calculate its blast radius and downstream dependencies
            </p>
          </div>
        </div>

        {/* Input Bar */}
        <div className="mt-5 pt-4 border-t border-border flex flex-col sm:flex-row gap-3">
          <input
            type="text"
            value={targetFile}
            onChange={(e) => setTargetFile(e.target.value)}
            placeholder="Enter file path e.g. src/auth/jwt.py"
            className="flex-1 bg-background border border-border rounded-xl px-4 py-2.5 text-xs font-mono text-textMain placeholder-textMuted/60 focus:outline-none focus:border-blue-500"
          />
          <button
            onClick={() => runAnalysis(targetFile)}
            disabled={loading || !targetFile.trim()}
            className="px-5 py-2.5 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white rounded-xl text-xs font-semibold flex items-center gap-2 shadow-lg shadow-blue-500/20 transition-all shrink-0"
          >
            <Play className="w-3.5 h-3.5" />
            <span>Simulate Blast Radius</span>
          </button>
        </div>
      </div>

      {impactData && (
        <div className="space-y-6">
          {/* Risk Level Banner */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-surface border border-border p-5 rounded-2xl">
              <span className="text-[11px] text-textMuted font-semibold uppercase block">Risk Assessment</span>
              <span
                className={`text-xl font-black mt-1 block ${
                  impactData.risk_level === 'CRITICAL'
                    ? 'text-red-400'
                    : impactData.risk_level === 'HIGH'
                    ? 'text-amber-400'
                    : 'text-emerald-400'
                }`}
              >
                {impactData.risk_level} RISK
              </span>
            </div>

            <div className="bg-surface border border-border p-5 rounded-2xl">
              <span className="text-[11px] text-textMuted font-semibold uppercase block">Blast Radius Score</span>
              <span className="text-xl font-black text-blue-400 mt-1 block">
                {impactData.blast_radius_score}%
              </span>
            </div>

            <div className="bg-surface border border-border p-5 rounded-2xl">
              <span className="text-[11px] text-textMuted font-semibold uppercase block">Total Impacted Files</span>
              <span className="text-xl font-black text-textMain mt-1 block">
                {impactData.total_impacted_files || 0}
              </span>
            </div>
          </div>

          {/* Direct & Transitive Dependents */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-surface border border-border rounded-2xl p-5 space-y-3">
              <h4 className="text-xs font-bold text-textMain uppercase tracking-wider flex items-center gap-2">
                <FileCode className="w-4 h-4 text-blue-400" />
                <span>Direct Dependents ({impactData.direct_dependents.length})</span>
              </h4>
              <p className="text-[11px] text-textMuted">
                Files that directly import or invoke symbols from {targetFile}.
              </p>
              <div className="space-y-1.5">
                {impactData.direct_dependents.length === 0 ? (
                  <span className="text-xs text-textMuted italic">No direct dependents found.</span>
                ) : (
                  impactData.direct_dependents.map((dep: string, i: number) => (
                    <div
                      key={i}
                      onClick={() => onSelectFile(dep)}
                      className="cursor-pointer p-2.5 rounded-lg bg-background hover:bg-surfaceHover border border-border text-xs font-mono text-textMain flex items-center justify-between"
                    >
                      <span className="truncate">{dep}</span>
                      <ArrowRight className="w-3.5 h-3.5 text-textMuted" />
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="bg-surface border border-border rounded-2xl p-5 space-y-3">
              <h4 className="text-xs font-bold text-textMain uppercase tracking-wider flex items-center gap-2">
                <Layers className="w-4 h-4 text-indigo-400" />
                <span>Transitive Ripple Impact ({impactData.transitive_dependents.length})</span>
              </h4>
              <p className="text-[11px] text-textMuted">
                Modules that depend on the direct dependents of this component.
              </p>
              <div className="space-y-1.5">
                {impactData.transitive_dependents.length === 0 ? (
                  <span className="text-xs text-textMuted italic">No transitive ripple detected.</span>
                ) : (
                  impactData.transitive_dependents.map((dep: string, i: number) => (
                    <div
                      key={i}
                      onClick={() => onSelectFile(dep)}
                      className="cursor-pointer p-2.5 rounded-lg bg-background hover:bg-surfaceHover border border-border text-xs font-mono text-textMain flex items-center justify-between"
                    >
                      <span className="truncate">{dep}</span>
                      <ArrowRight className="w-3.5 h-3.5 text-textMuted" />
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>

          {/* Recommended Tests */}
          <div className="bg-surface border border-border rounded-2xl p-5 space-y-3">
            <h4 className="text-xs font-bold text-textMain uppercase tracking-wider flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
              <span>Recommended Regression Test Suites</span>
            </h4>
            <div className="flex flex-wrap gap-2">
              {impactData.recommended_tests.map((test: string, idx: number) => (
                <span
                  key={idx}
                  className="px-3 py-1.5 rounded-lg bg-emerald-500/10 text-emerald-300 border border-emerald-500/20 text-xs font-mono"
                >
                  pytest {test}
                </span>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

