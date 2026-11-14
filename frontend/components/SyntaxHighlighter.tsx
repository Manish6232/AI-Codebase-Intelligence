import React, { useState } from 'react';
import { Copy, Check, Terminal } from 'lucide-react';

export function renderSyntaxLine(line: string, language: string = 'javascript'): React.ReactNode {
  if (!line) return <span>&nbsp;</span>;

  const trimmed = line.trim();
  // Comment checks
  if (trimmed.startsWith('//') || trimmed.startsWith('#') || trimmed.startsWith('/*') || trimmed.startsWith('*')) {
    return <span className="text-slate-500 italic">{line}</span>;
  }

  // Token regex for strings, keywords, booleans, numbers, functions, punctuation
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
      return <span key={idx} className="text-emerald-300 font-mono">{token}</span>;
    }
    if (token.startsWith('//') || token.startsWith('#')) {
      return <span key={idx} className="text-slate-500 italic font-mono">{token}</span>;
    }
    if (KEYWORDS.has(token)) {
      return <span key={idx} className="text-purple-400 font-semibold font-mono">{token}</span>;
    }
    if (SPECIAL.has(token)) {
      return <span key={idx} className="text-amber-400 font-semibold font-mono">{token}</span>;
    }
    if (/^\d+$/.test(token)) {
      return <span key={idx} className="text-amber-300 font-mono">{token}</span>;
    }
    // Check if function call
    if (/^[a-zA-Z_$][a-zA-Z0-9_$]*$/.test(token)) {
      const nextIndex = line.indexOf(token) + token.length;
      if (line.slice(nextIndex).trim().startsWith('(')) {
        return <span key={idx} className="text-cyan-300 font-mono">{token}</span>;
      }
      return <span key={idx} className="text-slate-200 font-mono">{token}</span>;
    }
    if (/^[{}()[\];,.<>:=+\-*/%&|^!~?]+$/.test(token)) {
      return <span key={idx} className="text-pink-400 font-mono">{token}</span>;
    }
    return <span key={idx} className="font-mono">{token}</span>;
  });
}

interface PrettyCodeSnippetProps {
  code: string;
  language?: string;
  maxHeight?: string;
  showLineNumbers?: boolean;
}

export const PrettyCodeSnippet: React.FC<PrettyCodeSnippetProps> = ({
  code,
  language = 'javascript',
  maxHeight = 'max-h-64',
  showLineNumbers = false,
}) => {
  const [copied, setCopied] = useState(false);
  const lines = code.split('\n');

  const handleCopy = () => {
    navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="rounded-xl border border-slate-800 bg-[#070b14] overflow-hidden shadow-inner group">
      {/* Code Header Bar */}
      <div className="px-3 py-1.5 bg-slate-900/90 border-b border-slate-800 flex items-center justify-between text-xs font-mono">
        <div className="flex items-center gap-2">
          <Terminal className="w-3.5 h-3.5 text-blue-400" />
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-300">
            {language}
          </span>
        </div>
        <button
          onClick={handleCopy}
          className="flex items-center gap-1 px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-[11px] text-slate-300 transition-colors"
          title="Copy code"
        >
          {copied ? (
            <>
              <Check className="w-3 h-3 text-emerald-400" />
              <span className="text-emerald-400 font-semibold">Copied!</span>
            </>
          ) : (
            <>
              <Copy className="w-3 h-3 text-slate-400" />
              <span>Copy</span>
            </>
          )}
        </button>
      </div>

      {/* Code Content */}
      <div className={`overflow-x-auto p-3 text-xs font-mono leading-relaxed ${maxHeight}`}>
        <table className="w-full border-collapse">
          <tbody>
            {lines.map((line, idx) => (
              <tr key={idx} className="hover:bg-slate-900/40">
                {showLineNumbers && (
                  <td className="w-8 text-right pr-3 select-none text-slate-600 font-mono text-[11px] align-top">
                    {idx + 1}
                  </td>
                )}
                <td className="whitespace-pre pl-1 text-slate-200">
                  {renderSyntaxLine(line, language)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
