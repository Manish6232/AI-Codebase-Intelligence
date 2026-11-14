import React from 'react';
import { PrettyCodeSnippet } from './SyntaxHighlighter';
import { CheckCircle2, ChevronRight, Terminal } from 'lucide-react';

interface MarkdownRendererProps {
  content: string;
}

export const MarkdownRenderer: React.FC<MarkdownRendererProps> = ({ content }) => {
  if (!content) return null;

  // Split content by code blocks ```lang ... ```
  const codeBlockRegex = /```([a-zA-Z0-9_-]*)\n([\s\S]*?)```/g;
  const parts: React.ReactNode[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = codeBlockRegex.exec(content)) !== null) {
    const textBefore = content.substring(lastIndex, match.index);
    if (textBefore) {
      parts.push(renderTextMarkdown(textBefore, `text-${lastIndex}`));
    }

    const language = match[1]?.trim() || 'javascript';
    const codeSnippet = match[2]?.trimEnd();
    parts.push(
      <div key={`code-${match.index}`} className="my-2.5">
        <PrettyCodeSnippet code={codeSnippet} language={language} maxHeight="max-h-80" showLineNumbers={true} />
      </div>
    );

    lastIndex = match.index + match[0].length;
  }

  const remainingText = content.substring(lastIndex);
  if (remainingText) {
    parts.push(renderTextMarkdown(remainingText, `text-${lastIndex}`));
  }

  return <div className="space-y-2 text-xs leading-relaxed text-slate-200">{parts}</div>;
};

function renderTextMarkdown(text: string, keyPrefix: string): React.ReactNode {
  const lines = text.split('\n');
  const elements: React.ReactNode[] = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      elements.push(<div key={`${keyPrefix}-gap-${i}`} className="h-1" />);
      continue;
    }

    // Headers
    if (trimmed.startsWith('#### ')) {
      elements.push(
        <h4 key={`${keyPrefix}-h4-${i}`} className="text-xs font-bold text-slate-200 mt-2 mb-1">
          {renderInlineFormatting(trimmed.substring(5))}
        </h4>
      );
      continue;
    }
    if (trimmed.startsWith('### ')) {
      elements.push(
        <h3 key={`${keyPrefix}-h3-${i}`} className="text-xs font-bold text-blue-400 uppercase tracking-wider mt-3 mb-1.5 flex items-center gap-1.5">
          <span className="w-1.5 h-1.5 rounded-full bg-blue-400" />
          <span>{renderInlineFormatting(trimmed.substring(4))}</span>
        </h3>
      );
      continue;
    }
    if (trimmed.startsWith('## ')) {
      elements.push(
        <h2 key={`${keyPrefix}-h2-${i}`} className="text-sm font-bold text-white mt-3.5 mb-1.5 border-b border-slate-800 pb-1">
          {renderInlineFormatting(trimmed.substring(3))}
        </h2>
      );
      continue;
    }
    if (trimmed.startsWith('# ')) {
      elements.push(
        <h1 key={`${keyPrefix}-h1-${i}`} className="text-base font-extrabold text-white mt-4 mb-2 border-b border-slate-700 pb-1">
          {renderInlineFormatting(trimmed.substring(2))}
        </h1>
      );
      continue;
    }

    // Bullet Lists (- or *)
    if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
      elements.push(
        <div key={`${keyPrefix}-li-${i}`} className="flex items-start gap-2 pl-2 my-0.5">
          <ChevronRight className="w-3.5 h-3.5 text-blue-400 shrink-0 mt-0.5" />
          <span className="text-slate-300">{renderInlineFormatting(trimmed.substring(2))}</span>
        </div>
      );
      continue;
    }

    // Numbered lists e.g. "1. "
    const numMatch = trimmed.match(/^(\d+)\.\s+(.*)$/);
    if (numMatch) {
      elements.push(
        <div key={`${keyPrefix}-num-${i}`} className="flex items-start gap-2 pl-2 my-1">
          <span className="w-4 h-4 rounded-full bg-blue-500/10 text-blue-400 border border-blue-500/20 text-[10px] font-bold flex items-center justify-center shrink-0 mt-0.5 font-mono">
            {numMatch[1]}
          </span>
          <span className="text-slate-300">{renderInlineFormatting(numMatch[2])}</span>
        </div>
      );
      continue;
    }

    // Regular paragraph
    elements.push(
      <p key={`${keyPrefix}-p-${i}`} className="text-slate-300 leading-relaxed my-0.5">
        {renderInlineFormatting(line)}
      </p>
    );
  }

  return <div key={keyPrefix}>{elements}</div>;
}

function renderInlineFormatting(line: string): React.ReactNode {
  // Parse inline code `code` and bold **bold**
  const inlineRegex = /(`[^`]+`|\*\*[^*]+\*\*|\*[^*]+\*)/g;
  const parts: React.ReactNode[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = inlineRegex.exec(line)) !== null) {
    if (match.index > lastIndex) {
      parts.push(line.substring(lastIndex, match.index));
    }

    const token = match[0];
    if (token.startsWith('`') && token.endsWith('`')) {
      parts.push(
        <code
          key={`code-${match.index}`}
          className="px-1.5 py-0.5 rounded bg-slate-900 border border-slate-800 text-cyan-300 font-mono text-[11px]"
        >
          {token.slice(1, -1)}
        </code>
      );
    } else if (token.startsWith('**') && token.endsWith('**')) {
      parts.push(
        <strong key={`bold-${match.index}`} className="text-white font-bold">
          {token.slice(2, -2)}
        </strong>
      );
    } else if (token.startsWith('*') && token.endsWith('*')) {
      parts.push(
        <em key={`em-${match.index}`} className="text-slate-200 italic">
          {token.slice(1, -1)}
        </em>
      );
    }

    lastIndex = match.index + token.length;
  }

  if (lastIndex < line.length) {
    parts.push(line.substring(lastIndex));
  }

  return parts;
}
