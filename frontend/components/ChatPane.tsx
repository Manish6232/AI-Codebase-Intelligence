import React, { useState, useRef, useEffect } from 'react';
import { 
  Send, 
  Bot, 
  User, 
  Sparkles, 
  Bug, 
  CheckSquare, 
  Network, 
  ShieldAlert, 
  Wrench, 
  Loader2, 
  FileText,
  CornerDownLeft,
  ExternalLink,
  Trash2
} from 'lucide-react';
import { ChatMessage, Citation } from '../app/types';
import { MarkdownRenderer } from './MarkdownRenderer';

interface ChatPaneProps {
  repositoryId: string;
  repoName: string;
  messages: ChatMessage[];
  onSendMessage: (query: string, agentType: string) => Promise<void>;
  onClearHistory?: () => Promise<void>;
  onJumpToCitation: (citation: Citation) => void;
  isLoading: boolean;
}

const AGENT_TYPES = [
  { id: 'qa', name: 'Codebase Q&A', icon: Bot, desc: 'Answers questions & traces logic flow' },
  { id: 'debug', name: 'Debugging Specialist', icon: Bug, desc: 'Explains errors & root causes' },
  { id: 'test_gen', name: 'Unit Test Agent', icon: CheckSquare, desc: 'Generates unit & integration tests' },
  { id: 'architecture', name: 'Architecture & LLD', icon: Network, desc: 'Low-level design & component relationships' },
  { id: 'security', name: 'AppSec Reviewer', icon: ShieldAlert, desc: 'Audits vulnerabilities & OWASP threats' },
  { id: 'refactor', name: 'Refactoring Agent', icon: Wrench, desc: 'Code modernization & optimizations' },
];

const SUGGESTED_PROMPTS = [
  "Where is user authentication handled in this project?",
  "Explain the project structure and main components",
  "Identify dependencies and API relationships",
  "Generate unit tests for JWT token validation",
  "Audit this codebase for security vulnerabilities"
];

export const ChatPane: React.FC<ChatPaneProps> = ({
  repositoryId,
  repoName,
  messages,
  onSendMessage,
  onClearHistory,
  onJumpToCitation,
  isLoading,
}) => {
  const [query, setQuery] = useState('');
  const [selectedAgent, setSelectedAgent] = useState('qa');
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isLoading]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim() || isLoading) return;
    const text = query.trim();
    setQuery('');
    await onSendMessage(text, selectedAgent);
  };

  const handlePromptClick = async (promptText: string) => {
    if (isLoading) return;
    await onSendMessage(promptText, selectedAgent);
  };

  return (
    <div className="h-full flex flex-col bg-surface border-l border-border">
      {/* Agent Selection Header */}
      <div className="p-3 border-b border-border bg-background">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-blue-400" />
            <span className="text-xs font-bold text-textMain uppercase tracking-wide">
              AI Codebase Assistant
            </span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-[10px] text-textMuted font-mono truncate max-w-[130px]" title={repoName}>
              {repoName}
            </span>
            {onClearHistory && messages.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  if (window.confirm("Clear all chat messages for this repository?")) {
                    onClearHistory();
                  }
                }}
                title="Clear chat history"
                className="p-1 rounded hover:bg-red-500/10 text-slate-500 hover:text-red-400 transition-colors"
              >
                <Trash2 className="w-3 h-3" />
              </button>
            )}
          </div>
        </div>

        {/* Agent Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
          {AGENT_TYPES.map((agent) => {
            const Icon = agent.icon;
            const isSelected = selectedAgent === agent.id;
            return (
              <button
                key={agent.id}
                onClick={() => setSelectedAgent(agent.id)}
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium whitespace-nowrap transition-colors shrink-0 ${
                  isSelected
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'bg-surface hover:bg-surfaceHover text-textMuted hover:text-textMain border border-border'
                }`}
                title={agent.desc}
              >
                <Icon className="w-3 h-3" />
                <span>{agent.name}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Messages Stream */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {messages.length === 0 ? (
          <div className="h-full flex flex-col justify-center items-center text-center p-6 space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-blue-600/10 border border-blue-500/20 flex items-center justify-center text-blue-400">
              <Bot className="w-6 h-6" />
            </div>
            <div>
              <h4 className="text-sm font-semibold text-textMain">
                Ask anything about {repoName}
              </h4>
              <p className="text-xs text-textMuted max-w-sm mt-1">
                DevMind retrieves relevant code chunks via Qdrant vector index, explains architecture, and provides line citations.
              </p>
            </div>

            {/* Prompt suggestions */}
            <div className="w-full max-w-md space-y-1.5 pt-2">
              <span className="text-[11px] font-semibold text-textMuted uppercase block text-left">
                Suggested questions:
              </span>
              {SUGGESTED_PROMPTS.map((prompt, idx) => (
                <button
                  key={idx}
                  onClick={() => handlePromptClick(prompt)}
                  className="w-full text-left p-2.5 rounded-lg bg-background hover:bg-surfaceHover border border-border text-xs text-textMain hover:border-blue-500/50 transition-all flex items-center justify-between group"
                >
                  <span className="truncate pr-2">{prompt}</span>
                  <CornerDownLeft className="w-3.5 h-3.5 text-textMuted group-hover:text-blue-400 shrink-0" />
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex flex-col space-y-2 ${
                msg.role === 'user' ? 'items-end' : 'items-start'
              }`}
            >
              {/* Message Header */}
              <div className="flex items-center gap-1.5 text-[11px] text-textMuted px-1">
                {msg.role === 'user' ? (
                  <>
                    <span>You</span>
                    <User className="w-3 h-3 text-textMuted" />
                  </>
                ) : (
                  <>
                    <Bot className="w-3 h-3 text-blue-400" />
                    <span className="font-medium text-blue-400">
                      DevMind {msg.agent_type ? `(${msg.agent_type})` : ''}
                    </span>
                    {msg.model_used && (
                      <span className="text-[10px] text-textMuted/60">• {msg.model_used}</span>
                    )}
                  </>
                )}
              </div>

              {/* Message Bubble */}
              <div
                className={`p-3.5 rounded-2xl text-xs leading-relaxed max-w-[95%] shadow-sm ${
                  msg.role === 'user'
                    ? 'bg-blue-600 text-white rounded-tr-none'
                    : 'bg-slate-900/90 border border-slate-800 text-slate-100 rounded-tl-none shadow-md'
                }`}
              >
                {msg.role === 'user' ? (
                  <div className="whitespace-pre-wrap font-sans text-xs">{msg.content}</div>
                ) : (
                  <MarkdownRenderer content={msg.content} />
                )}

                {/* Citations / Source Badges */}
                {msg.citations && msg.citations.length > 0 && (
                  <div className="mt-3 pt-3 border-t border-border/60">
                    <div className="text-[10px] font-semibold uppercase text-textMuted mb-1.5 flex items-center gap-1">
                      <FileText className="w-3 h-3 text-blue-400" />
                      <span>Direct Source Citations:</span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {msg.citations.map((cite, cIdx) => (
                        <button
                          key={cIdx}
                          onClick={() => onJumpToCitation(cite)}
                          className="flex items-center gap-1.5 px-2 py-1 rounded bg-surface hover:bg-surfaceHover border border-border text-[11px] text-blue-400 hover:border-blue-500 font-mono transition-all group"
                        >
                          <span className="font-semibold">{cite.file_path}</span>
                          <span className="text-textMuted">
                            L{cite.start_line}-{cite.end_line}
                          </span>
                          {cite.relevance_score && (
                            <span className="text-[9px] px-1 rounded bg-blue-500/20 text-blue-300">
                              {cite.relevance_score}%
                            </span>
                          )}
                          <ExternalLink className="w-2.5 h-2.5 opacity-60 group-hover:opacity-100" />
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          ))
        )}

        {isLoading && (
          <div className="flex items-center gap-2 text-xs text-textMuted p-2">
            <Loader2 className="w-4 h-4 animate-spin text-blue-400" />
            <span>DevMind is scanning code chunks and generating response...</span>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Chat Input Bar */}
      <form onSubmit={handleSubmit} className="p-3 border-t border-border bg-background">
        <div className="relative flex items-center">
          <input
            type="text"
            value={query}
            disabled={isLoading}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={`Ask ${repoName} with ${selectedAgent} agent...`}
            className="w-full bg-surface border border-border rounded-xl pl-4 pr-12 py-3 text-xs text-textMain placeholder-textMuted/60 focus:outline-none focus:border-blue-500 transition-colors shadow-inner"
          />
          <button
            type="submit"
            disabled={isLoading || !query.trim()}
            className="absolute right-2 p-2 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-40 text-white transition-colors"
          >
            {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
          </button>
        </div>
      </form>
    </div>
  );
};

