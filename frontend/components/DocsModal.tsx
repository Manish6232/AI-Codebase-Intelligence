import React, { useState, useEffect } from 'react';
import { X, BookOpen, Download, Copy, Check, Loader2 } from 'lucide-react';
import { Repository } from '../app/types';

interface DocsModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentRepo: Repository | null;
}

export const DocsModal: React.FC<DocsModalProps> = ({
  isOpen,
  onClose,
  currentRepo,
}) => {
  const [markdown, setMarkdown] = useState('');
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!isOpen || !currentRepo) return;
    setLoading(true);
    fetch(`/api/v1/docs/generate/${currentRepo.id}`)
      .then((res) => res.json())
      .then((data) => setMarkdown(data.markdown || ''))
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [isOpen, currentRepo]);

  if (!isOpen) return null;

  const handleCopy = () => {
    navigator.clipboard.writeText(markdown);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownload = () => {
    const blob = new Blob([markdown], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${currentRepo?.name || 'repository'}-architecture-docs.md`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
      <div className="bg-surface border border-border rounded-2xl w-full max-w-4xl h-[85vh] shadow-2xl flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="px-6 py-4 border-b border-border flex items-center justify-between">
          <div className="flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-blue-400" />
            <h3 className="font-bold text-white text-base">
              Generated Technical Documentation
            </h3>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleCopy}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-surfaceHover hover:bg-border text-xs text-textMain transition-colors"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'Copied' : 'Copy MD'}</span>
            </button>

            <button
              onClick={handleDownload}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-xs text-white font-medium shadow-sm transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download .md</span>
            </button>

            <button
              onClick={onClose}
              className="text-textMuted hover:text-white p-1 rounded-md transition-colors ml-2"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Markdown Content */}
        <div className="flex-1 overflow-y-auto p-6 bg-background font-mono text-xs text-textMain/90 leading-relaxed select-text whitespace-pre-wrap">
          {loading ? (
            <div className="h-full flex items-center justify-center gap-2 text-textMuted">
              <Loader2 className="w-5 h-5 animate-spin text-blue-400" />
              <span>Synthesizing system architecture and API specifications...</span>
            </div>
          ) : (
            markdown
          )}
        </div>
      </div>
    </div>
  );
};

