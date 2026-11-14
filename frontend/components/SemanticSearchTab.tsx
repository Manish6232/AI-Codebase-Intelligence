import React, { useState } from 'react';
import { Search, Loader2, Sparkles, RefreshCw, FileCode, CheckCircle2 } from 'lucide-react';
import { Repository } from '../app/types';
import { PrettyCodeSnippet } from './SyntaxHighlighter';

interface SemanticSearchTabProps {
  currentRepo: Repository | null;
  onSelectResult: (filePath: string, line: number) => void;
}

export const SemanticSearchTab: React.FC<SemanticSearchTabProps> = ({
  currentRepo,
  onSelectResult,
}) => {
  const [query, setQuery] = useState('Where is user authentication handled?');
  const [limit, setLimit] = useState(10);
  const [results, setResults] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);

  const exampleQueries = [
    'Where is user authentication handled?',
    'JWT token generation and verification',
    'Database ORM models and schema',
    'FastAPI routing endpoints',
    'CORS middleware configuration',
    'Security vulnerabilities and SQL queries'
  ];

  const handleSearch = async (targetQuery?: string) => {
    const q = targetQuery || query;
    if (!currentRepo || !q.trim()) return;

    setLoading(true);
    setSearched(true);
    try {
      const res = await fetch(
        `/api/v1/search?repository_id=${currentRepo.id}&query=${encodeURIComponent(q)}&limit=${limit}`
      );
      if (res.ok) {
        const data = await res.json();
        setResults(data.results || []);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="h-full overflow-y-auto p-6 max-w-6xl mx-auto space-y-6">
      {/* Hero Header */}
      <div className="bg-surface border border-border rounded-2xl p-6 shadow-sm">
        <div className="flex items-center gap-3 mb-2">
          <div className="p-2.5 rounded-xl bg-blue-600/10 text-blue-400">
            <Search className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-white tracking-tight">Codebase Semantic Search</h2>
            <p className="text-xs text-textMuted mt-0.5">
              Search your entire codebase using natural language queries powered by dense vector embeddings
            </p>
          </div>
        </div>

        {/* Index Status Metrics Row */}
        <div className="mt-5 grid grid-cols-2 sm:grid-cols-4 gap-4 pt-4 border-t border-border">
          <div>
            <span className="text-[11px] text-textMuted uppercase font-semibold block">Index Status</span>
            <div className="flex items-center gap-1.5 mt-1 text-emerald-400 font-bold text-sm">
              <CheckCircle2 className="w-4 h-4" />
              <span>✓ Ready</span>
            </div>
          </div>
          <div>
            <span className="text-[11px] text-textMuted uppercase font-semibold block">Files Indexed</span>
            <span className="text-base font-bold text-textMain mt-1 block">
              {currentRepo?.total_files || 0}
            </span>
          </div>
          <div>
            <span className="text-[11px] text-textMuted uppercase font-semibold block">Total Embeddings</span>
            <span className="text-base font-bold text-textMain mt-1 block">
              {currentRepo?.total_chunks || 0}
            </span>
          </div>
          <div>
            <span className="text-[11px] text-textMuted uppercase font-semibold block">Vector Dimension</span>
            <span className="text-base font-bold text-blue-400 mt-1 block">384 Dense</span>
          </div>
        </div>
      </div>

      {/* Query Search Card */}
      <div className="bg-surface border border-border rounded-2xl p-6 shadow-sm space-y-4">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSearch();
          }}
          className="flex flex-col sm:flex-row gap-3"
        >
          <div className="flex-1 relative">
            <Search className="w-4 h-4 text-textMuted absolute left-3.5 top-3.5" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Enter natural language query e.g. Where is user authentication handled?"
              className="w-full bg-background border border-border rounded-xl pl-10 pr-4 py-2.5 text-sm text-textMain placeholder-textMuted/60 focus:outline-none focus:border-blue-500 transition-colors"
            />
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1.5 px-3 py-2 bg-background border border-border rounded-xl text-xs text-textMuted">
              <span>Results:</span>
              <select
                value={limit}
                onChange={(e) => setLimit(Number(e.target.value))}
                className="bg-transparent text-textMain font-semibold focus:outline-none cursor-pointer"
              >
                <option value={5}>5</option>
                <option value={10}>10</option>
                <option value={20}>20</option>
              </select>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="px-6 py-2.5 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white rounded-xl text-xs font-semibold flex items-center gap-2 shadow-lg shadow-blue-500/20 transition-all shrink-0"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
              <span>Search</span>
            </button>
          </div>
        </form>

        {/* Example Queries Chips */}
        <div>
          <span className="text-[11px] text-textMuted font-medium block mb-2">Example queries:</span>
          <div className="flex flex-wrap gap-2">
            {exampleQueries.map((ex, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => {
                  setQuery(ex);
                  handleSearch(ex);
                }}
                className="px-3 py-1.5 rounded-lg bg-background hover:bg-surfaceHover border border-border hover:border-blue-500/50 text-xs text-textMain transition-colors"
              >
                {ex}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Search Results List */}
      <div className="space-y-3">
        <div className="flex items-center justify-between px-1">
          <h3 className="text-sm font-bold text-textMain uppercase tracking-wide">
            Search Results
          </h3>
          {searched && (
            <span className="text-xs text-textMuted">
              {results.length} result(s) found
            </span>
          )}
        </div>

        {results.length === 0 && searched && !loading && (
          <div className="p-8 text-center bg-surface border border-border rounded-xl text-textMuted text-xs">
            No code chunks matched your query. Try broadening your query terms.
          </div>
        )}

        {results.map((res, idx) => (
          <div
            key={idx}
            className="bg-surface border border-border hover:border-blue-500/40 rounded-xl p-4 shadow-sm transition-all space-y-3 group"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <FileCode className="w-4 h-4 text-blue-400" />
                <span className="font-mono text-xs font-bold text-textMain group-hover:text-blue-400 transition-colors">
                  {res.file_path}
                </span>
                <span className="text-[11px] text-textMuted font-mono">
                  Lines {res.start_line}-{res.end_line} | .{res.language}
                </span>
              </div>

              <div className="flex items-center gap-3">
                <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-blue-500/10 text-blue-400 border border-blue-500/20">
                  {res.score}% match
                </span>
                <button
                  onClick={() => onSelectResult(res.file_path, res.start_line)}
                  className="px-2.5 py-1 bg-surfaceHover hover:bg-border text-xs text-textMain rounded-md font-medium transition-colors"
                >
                  View in Code
                </button>
              </div>
            </div>

            {/* Code snippet block with pretty syntax coloring */}
            <div className="pt-1">
              <PrettyCodeSnippet
                code={res.content}
                language={res.language}
                showLineNumbers={true}
                maxHeight="max-h-52"
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

