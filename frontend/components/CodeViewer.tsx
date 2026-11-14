import React, { useEffect, useRef } from 'react';
import { Copy, Check, FileCode, Code2, Sparkles } from 'lucide-react';

interface CodeViewerProps {
  filePath: string | null;
  content: string;
  highlightLine?: number | null;
  highlightRange?: [number, number] | null;
}

// Tokenize and colorize code lines for syntax highlighting
function renderSyntaxLine(line: string, language: string): React.ReactNode {
  if (!line) return <span>&nbsp;</span>;

  // Comment check
  const trimmed = line.trim();
  if (trimmed.startsWith('//') || trimmed.startsWith('#') || trimmed.startsWith('/*') || trimmed.startsWith('*')) {
    return <span className="text-slate-500 italic">{line}</span>;
  }

  // Regex to match strings, keywords, numbers, function calls, punctuation
  const tokenRegex = /(".*?"|'.*?'|`.*?`|\/\/.*$|#.*$|\b(?:const|let|var|function|def|class|import|export|from|return|async|await|if|else|try|catch|except|for|while|new|require|default|case|switch|break|continue|throw|typeof|interface|type)\b|\b(?:true|false|null|undefined|None|True|False|this|self)\b|\b\d+\b|[a-zA-Z_$][a-zA-Z0-9_$]*(?=\s*\()|[{}()[\];,.<>:=+\-*/%&|^!~?]+|[a-zA-Z_$][a-zA-Z0-9_$]*|\s+)/g;

  const matches = line.match(tokenRegex);
  if (!matches) return <span>{line}</span>;

  const KEYWORDS = new Set([
    'const', 'let', 'var', 'function', 'def', 'class', 'import', 'export', 'from',
    'return', 'async', 'await', 'if', 'else', 'try', 'catch', 'except', 'for',
    'while', 'new', 'require', 'default', 'case', 'switch', 'break', 'continue',
    'throw', 'typeof', 'interface', 'type'
  ]);

  const SPECIAL = new Set(['true', 'false', 'null', 'undefined', 'None', 'True', 'False', 'this', 'self']);

  return matches.map((token, idx) => {
    if (token.startsWith('"') || token.startsWith("'") || token.startsWith('`')) {
      return <span key={idx} className="text-emerald-300">{token}</span>;
    }
    if (token.startsWith('//') || token.startsWith('#')) {
      return <span key={idx} className="text-slate-500 italic">{token}</span>;
    }
    if (KEYWORDS.has(token)) {
      return <span key={idx} className="text-purple-400 font-semibold">{token}</span>;
    }
    if (SPECIAL.has(token)) {
      return <span key={idx} className="text-amber-400 font-semibold">{token}</span>;
    }
    if (/^\d+$/.test(token)) {
      return <span key={idx} className="text-amber-300 font-mono">{token}</span>;
    }
    // Check if next character in line was an open parenthesis -> function call
    if (/^[a-zA-Z_$][a-zA-Z0-9_$]*$/.test(token)) {
      const nextIndex = line.indexOf(token) + token.length;
      if (line.slice(nextIndex).trim().startsWith('(')) {
        return <span key={idx} className="text-cyan-300">{token}</span>;
      }
      return <span key={idx} className="text-slate-200">{token}</span>;
    }
    if (/^[{}()[\];,.<>:=+\-*/%&|^!~?]+$/.test(token)) {
      return <span key={idx} className="text-slate-400 font-bold">{token}</span>;
    }
    return <span key={idx}>{token}</span>;
  });
}

export const CodeViewer: React.FC<CodeViewerProps> = ({
  filePath,
  content,
  highlightLine,
  highlightRange,
}) => {
  const [copied, setCopied] = React.useState(false);
  const lineRefs = useRef<{ [key: number]: HTMLTableRowElement | null }>({});

  useEffect(() => {
    const targetLine = highlightLine || (highlightRange ? highlightRange[0] : null);
    if (targetLine && lineRefs.current[targetLine]) {
      lineRefs.current[targetLine]?.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
      });
    }
  }, [highlightLine, highlightRange, content]);

  const handleCopy = () => {
    navigator.clipboard.writeText(content);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (!filePath) {
    return (
      <div className="h-full flex flex-col items-center justify-center text-center p-8 text-slate-500 bg-[#090d16]">
        <div className="w-16 h-16 rounded-2xl bg-slate-900 border border-slate-800 flex items-center justify-center mb-4 text-slate-600">
          <Code2 className="w-8 h-8 stroke-[1.5]" />
        </div>
        <h4 className="text-sm font-semibold text-slate-200">No file selected</h4>
        <p className="text-xs max-w-xs mt-1.5 text-slate-400">
          Click any file in the explorer tree on the left, or click a citation in the AI chat to view colorized source code.
        </p>
      </div>
    );
  }

  const lines = content.split('\n');
  const language = filePath.split('.').pop() || 'text';

  return (
    <div className="h-full flex flex-col bg-[#070b14] border-r border-slate-800 overflow-hidden select-text">
      {/* File Header Bar */}
      <div className="px-4 py-2.5 bg-slate-900/90 backdrop-blur-md border-b border-slate-800 flex items-center justify-between z-10">
        <div className="flex items-center gap-2 text-xs font-mono text-slate-200 truncate">
          <div className="w-2.5 h-2.5 rounded-full bg-blue-500 shadow-glow-sm" />
          <span className="font-bold text-slate-100 truncate">{filePath}</span>
          <span className="text-slate-400 text-[11px] px-1.5 py-0.5 rounded bg-slate-800 border border-slate-700">
            {lines.length} lines
          </span>
        </div>

        <button
          onClick={handleCopy}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 border border-slate-700 transition-colors shadow-sm"
        >
          {copied ? (
            <>
              <Check className="w-3.5 h-3.5 text-emerald-400" />
              <span className="text-emerald-400 font-semibold">Copied!</span>
            </>
          ) : (
            <>
              <Copy className="w-3.5 h-3.5 text-slate-400" />
              <span>Copy</span>
            </>
          )}
        </button>
      </div>

      {/* Code with Line Numbers & Syntax Coloring */}
      <div className="flex-1 overflow-auto font-mono text-xs p-3 leading-relaxed">
        <table className="w-full border-collapse">
          <tbody>
            {lines.map((line, idx) => {
              const lineNum = idx + 1;
              const isHighlighted =
                highlightLine === lineNum ||
                (highlightRange && lineNum >= highlightRange[0] && lineNum <= highlightRange[1]);

              return (
                <tr
                  key={lineNum}
                  ref={(el) => {
                    lineRefs.current[lineNum] = el;
                  }}
                  className={`leading-relaxed group transition-colors ${
                    isHighlighted
                      ? 'bg-blue-600/25 border-l-4 border-blue-400 shadow-inner'
                      : 'hover:bg-slate-900/50'
                  }`}
                >
                  <td className="w-12 text-right pr-4 text-slate-600 select-none font-mono text-[11px] align-top">
                    {lineNum}
                  </td>
                  <td className="whitespace-pre font-mono text-slate-200 pl-3 overflow-x-visible">
                    {renderSyntaxLine(line, language)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};
