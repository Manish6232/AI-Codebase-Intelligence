import React, { useState, useEffect } from 'react';
import { 
  GitPullRequest, 
  ShieldAlert, 
  CheckCircle, 
  AlertTriangle, 
  Loader2, 
  Code, 
  MessageSquare,
  Sparkles,
  CheckCircle2
} from 'lucide-react';
import { Repository, PRReviewData } from '../app/types';

interface PRReviewerTabProps {
  currentRepo: Repository | null;
}

const SAMPLE_SECURITY_DIFF = `diff --git a/backend/routes/users.js b/backend/routes/users.js
--- a/backend/routes/users.js
+++ b/backend/routes/users.js
@@ -14,6 +14,14 @@ router.get('/search', async (req, res) => {
+    // Direct string interpolation into query without escaping - High Severity SQL/NoSQL Injection
+    const query = { name: req.query.q };
+    const users = await User.find(query);
+    res.json(users);
+});
+
+router.post('/admin/reset', async (req, res) => {
+    // Missing authorization check and empty password assignment
+    await User.updateMany({}, { password: "adminPassword123" });
+    res.json({ status: "reset" });
+});
`;

export const PRReviewerTab: React.FC<PRReviewerTabProps> = ({ currentRepo }) => {
  const [prs, setPrs] = useState<any[]>([]);
  const [selectedPr, setSelectedPr] = useState<number | null>(null);
  const [customDiff, setCustomDiff] = useState('');
  const [showCustomDiff, setShowCustomDiff] = useState(false);
  const [reviewResult, setReviewResult] = useState<PRReviewData | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!currentRepo) return;
    fetch(`/api/v1/review/prs/${currentRepo.id}`)
      .then((res) => res.json())
      .then((data) => {
        if (data.pull_requests) {
          setPrs(data.pull_requests);
          if (data.pull_requests.length > 0) {
            setSelectedPr(data.pull_requests[0].number);
          }
        }
      })
      .catch(console.error);
  }, [currentRepo]);

  const handleRunReview = async (prNumber?: number) => {
    if (!currentRepo) return;
    setLoading(true);
    setReviewResult(null);

    try {
      const payload: any = { repository_id: currentRepo.id };
      if (customDiff.trim()) {
        payload.custom_diff = customDiff;
        payload.title = 'Custom PR Diff Review';
      } else if (prNumber || selectedPr) {
        payload.pr_number = prNumber || selectedPr;
      }

      const res = await fetch('/api/v1/review/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (res.ok) {
        const data = await res.json();
        setReviewResult(data.review);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="h-full overflow-y-auto p-6 max-w-6xl mx-auto space-y-6">
      {/* Header */}
      <div className="bg-surface border border-border rounded-2xl p-6 shadow-sm">
        <div className="flex items-center gap-3 mb-2">
          <div className="p-2.5 rounded-xl bg-purple-600/10 text-purple-400">
            <GitPullRequest className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-white tracking-tight">AI Assisted Pull Request Reviewer</h2>
            <p className="text-xs text-textMuted mt-0.5">
              Automated code reviews, security vulnerability scanning, and line-by-line developer feedback
            </p>
          </div>
        </div>

        {/* PR Selector Pills */}
        <div className="mt-5 pt-4 border-t border-border">
          <div className="flex items-center justify-between mb-3">
            <span className="text-[11px] font-semibold text-textMuted uppercase">
              Open Pull Requests in {currentRepo?.name} ({prs.length})
            </span>
            <button
              onClick={() => setShowCustomDiff(!showCustomDiff)}
              className="text-xs text-blue-400 hover:text-blue-300 font-medium flex items-center gap-1 transition-colors"
            >
              <Code className="w-3.5 h-3.5" />
              <span>{showCustomDiff ? 'Hide Custom Diff' : 'Paste Custom Git Diff'}</span>
            </button>
          </div>

          {prs.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {prs.map((pr) => (
                <div
                  key={pr.number}
                  onClick={() => {
                    setSelectedPr(pr.number);
                    setCustomDiff('');
                    handleRunReview(pr.number);
                  }}
                  className={`cursor-pointer p-4 rounded-xl border transition-all ${
                    selectedPr === pr.number && !customDiff
                      ? 'bg-blue-600/10 border-blue-500 shadow-md ring-1 ring-blue-500/20'
                      : 'bg-background hover:bg-surfaceHover border-border'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-[11px] font-bold text-blue-400 font-mono">
                      #{pr.number}
                    </span>
                    <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-surface border border-border text-textMuted">
                      By {pr.author}
                    </span>
                  </div>
                  <h4 className="text-xs font-semibold text-textMain line-clamp-1">{pr.title}</h4>
                  <div className="mt-2 flex items-center justify-between text-[11px] text-textMuted">
                    <span>Status: Open</span>
                    <span className="text-blue-400 font-medium">Click to Review →</span>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="p-5 rounded-xl bg-background border border-border text-center space-y-3">
              <div className="flex items-center justify-center gap-2 text-textMuted text-xs">
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                <span>No open pull requests found on GitHub for <strong>{currentRepo?.name}</strong>.</span>
              </div>
              <p className="text-[11px] text-textMuted">
                You can test the AI reviewer right now by loading a sample diff or pasting any git diff below.
              </p>
              <div className="flex items-center justify-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setCustomDiff(SAMPLE_SECURITY_DIFF);
                    setSelectedPr(null);
                    setShowCustomDiff(true);
                  }}
                  className="px-3 py-1.5 bg-blue-600/20 hover:bg-blue-600/30 text-blue-400 border border-blue-500/30 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Load Sample Security Diff</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowCustomDiff(true)}
                  className="px-3 py-1.5 bg-surface hover:bg-surfaceHover text-textMain border border-border rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors"
                >
                  <Code className="w-3.5 h-3.5 text-purple-400" />
                  <span>Paste Custom Diff</span>
                </button>
              </div>
            </div>
          )}

          {/* Expandable Custom Diff Box */}
          {showCustomDiff && (
            <div className="mt-4 pt-4 border-t border-border space-y-2 animate-in fade-in duration-150">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-textMain flex items-center gap-1.5">
                  <Code className="w-3.5 h-3.5 text-blue-400" />
                  <span>Custom Git Diff to Review:</span>
                </label>
                {customDiff && (
                  <button
                    onClick={() => setCustomDiff('')}
                    className="text-[11px] text-textMuted hover:text-white"
                  >
                    Clear Diff
                  </button>
                )}
              </div>
              <textarea
                value={customDiff}
                onChange={(e) => {
                  setCustomDiff(e.target.value);
                  setSelectedPr(null);
                }}
                rows={6}
                placeholder="diff --git a/src/app.js b/src/app.js&#10;--- a/src/app.js&#10;+++ b/src/app.js&#10;@@ -1,3 +1,5 @@&#10;+ const token = req.query.token;"
                className="w-full bg-background border border-border rounded-xl p-3 text-xs font-mono text-textMain placeholder-textMuted/50 focus:outline-none focus:border-blue-500 leading-relaxed"
              />
            </div>
          )}
        </div>
      </div>

      {/* Review Execution Button */}
      <div className="flex items-center justify-between">
        <span className="text-xs font-bold text-textMain uppercase tracking-wider">
          Review Report
        </span>
        <button
          onClick={() => handleRunReview()}
          disabled={loading}
          className="px-5 py-2 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white rounded-xl text-xs font-semibold flex items-center gap-2 shadow-lg shadow-blue-500/20 transition-all"
        >
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
          <span>Run AI Review</span>
        </button>
      </div>

      {/* Review Results Card */}
      {reviewResult && (
        <div className="space-y-4">
          {/* Recommendation Banner */}
          <div
            className={`p-5 rounded-2xl border flex items-start gap-4 ${
              reviewResult.recommendation === 'APPROVE'
                ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                : reviewResult.recommendation === 'REQUEST_CHANGES'
                ? 'bg-red-500/10 border-red-500/30 text-red-300'
                : 'bg-amber-500/10 border-amber-500/30 text-amber-300'
            }`}
          >
            {reviewResult.recommendation === 'APPROVE' ? (
              <CheckCircle className="w-6 h-6 shrink-0 text-emerald-400 mt-0.5" />
            ) : (
              <ShieldAlert className="w-6 h-6 shrink-0 text-red-400 mt-0.5" />
            )}
            <div>
              <div className="flex items-center gap-2">
                <span className="text-sm font-bold uppercase tracking-wider">
                  Recommendation: {reviewResult.recommendation.replace('_', ' ')}
                </span>
                <span className="text-xs px-2 py-0.5 rounded-full bg-surface/50 border border-current font-semibold">
                  {reviewResult.total_issues_found} issue(s) flagged
                </span>
              </div>
              <p className="text-xs mt-1 text-textMain/90">{reviewResult.summary_status}</p>
            </div>
          </div>

          {/* Security Findings */}
          {reviewResult.security_issues.length > 0 && (
            <div className="bg-surface border border-border rounded-2xl p-6 shadow-sm space-y-4">
              <div className="flex items-center gap-2 text-xs font-bold text-red-400 uppercase tracking-wider">
                <ShieldAlert className="w-4 h-4" />
                <span>Security Vulnerabilities Detected</span>
              </div>

              <div className="space-y-3">
                {reviewResult.security_issues.map((sec, idx) => (
                  <div
                    key={idx}
                    className="p-4 rounded-xl bg-background border border-red-500/30 space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="px-2 py-0.5 rounded bg-red-500/20 text-red-400 text-[10px] font-bold">
                          {sec.severity}
                        </span>
                        <span className="font-semibold text-xs text-textMain">{sec.title}</span>
                      </div>
                      <span className="font-mono text-[11px] text-textMuted">
                        {sec.file_path || (sec as any).file}:L{sec.line}
                      </span>
                    </div>

                    <p className="text-xs text-textMuted">{sec.explanation}</p>

                    <div className="p-2.5 rounded-lg bg-surface border border-border font-mono text-xs text-red-300">
                      <code>{sec.snippet || (sec as any).code}</code>
                    </div>

                    <div className="pt-1 text-xs text-emerald-400 flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                      <span><strong>Suggested Remediation:</strong> {sec.remediation || (sec as any).suggestion}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Inline Bot Comments */}
          {reviewResult.inline_comments.length > 0 && (
            <div className="bg-surface border border-border rounded-2xl p-6 shadow-sm space-y-4">
              <div className="flex items-center gap-2 text-xs font-bold text-blue-400 uppercase tracking-wider">
                <MessageSquare className="w-4 h-4" />
                <span>Automated Bot Review Comments</span>
              </div>

              <div className="space-y-3">
                {reviewResult.inline_comments.map((comment, idx) => (
                  <div key={idx} className="p-4 rounded-xl bg-background border border-border space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-blue-400 font-mono">{comment.author}</span>
                      <span className="text-textMuted font-mono">
                        {comment.file}:L{comment.line}
                      </span>
                    </div>
                    <div className="text-xs text-textMain whitespace-pre-wrap leading-relaxed">
                      {comment.comment}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

