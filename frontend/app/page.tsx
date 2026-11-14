'use client';

import React, { useState, useEffect } from 'react';
import { Navbar } from '../components/Navbar';
import { ConnectRepoModal } from '../components/ConnectRepoModal';
import { FileExplorer } from '../components/FileExplorer';
import { CodeViewer } from '../components/CodeViewer';
import { ChatPane } from '../components/ChatPane';
import { SemanticSearchTab } from '../components/SemanticSearchTab';
import { DependencyGraphTab } from '../components/DependencyGraphTab';
import { PRReviewerTab } from '../components/PRReviewerTab';
import { ImpactAnalysisTab } from '../components/ImpactAnalysisTab';
import { InsightsTab } from '../components/InsightsTab';
import { DocsModal } from '../components/DocsModal';
import { SettingsModal } from '../components/SettingsModal';
import { Repository, ChatMessage, Citation } from './types';

export default function Home() {
  const [repositories, setRepositories] = useState<Repository[]>([]);
  const [currentRepo, setCurrentRepo] = useState<Repository | null>(null);
  const [files, setFiles] = useState<Array<{ path: string; language: string }>>([]);
  const [selectedFile, setSelectedFile] = useState<string | null>(null);
  const [fileContent, setFileContent] = useState<string>('');
  const [highlightLine, setHighlightLine] = useState<number | null>(null);
  const [highlightRange, setHighlightRange] = useState<[number, number] | null>(null);

  const [activeTab, setActiveTab] = useState<string>('codebase');
  const [mobileSubTab, setMobileSubTab] = useState<'files' | 'code' | 'chat'>('code');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isChatLoading, setIsChatLoading] = useState(false);

  const [isConnectModalOpen, setIsConnectModalOpen] = useState(false);
  const [isDocsModalOpen, setIsDocsModalOpen] = useState(false);
  const [isSettingsModalOpen, setIsSettingsModalOpen] = useState(false);
  const [impactTargetFile, setImpactTargetFile] = useState<string | null>(null);

  // Fetch repositories on mount
  const fetchRepositories = async () => {
    try {
      const res = await fetch('/api/v1/repositories');
      if (res.ok) {
        const data = await res.json();
        setRepositories(data);
        if (data.length > 0 && !currentRepo) {
          setCurrentRepo(data[0]);
        }
      }
    } catch (e) {
      console.error('Error fetching repositories:', e);
    }
  };

  useEffect(() => {
    fetchRepositories();
  }, []);

  // Fetch files when current repo changes
  useEffect(() => {
    if (!currentRepo) return;

    fetch(`/api/v1/repositories/${currentRepo.id}/files`)
      .then((res) => res.json())
      .then((data) => {
        if (data.files && data.files.length > 0) {
          setFiles(data.files);
          setSelectedFile(data.files[0].path);
        } else {
          setFiles([]);
          setSelectedFile(null);
          setFileContent('');
        }
      })
      .catch(console.error);

    // Fetch chat history for this repo
    fetch(`/api/v1/chat/history/${currentRepo.id}`)
      .then((res) => res.json())
      .then((data) => setMessages(data || []))
      .catch(console.error);
  }, [currentRepo]);

  // Fetch file content when selected file changes
  useEffect(() => {
    if (!currentRepo || !selectedFile) return;

    fetch(`/api/v1/repositories/${currentRepo.id}/files/${selectedFile}`)
      .then((res) => res.json())
      .then((data) => {
        setFileContent(data.content || '');
      })
      .catch(console.error);
  }, [currentRepo, selectedFile]);

  const handleSendMessage = async (queryText: string, agentType: string) => {
    if (!currentRepo) return;

    const userMessage: ChatMessage = {
      id: Date.now().toString(),
      agent_type: agentType,
      role: 'user',
      content: queryText,
    };
    setMessages((prev) => [...prev, userMessage]);
    setIsChatLoading(true);

    try {
      const res = await fetch('/api/v1/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          repository_id: currentRepo.id,
          query: queryText,
          agent_type: agentType,
        }),
      });

      if (res.ok) {
        const data = await res.json();
        const assistantMessage: ChatMessage = {
          id: data.id,
          agent_type: data.agent_type,
          role: 'assistant',
          content: data.content,
          citations: data.citations || [],
          model_used: data.model_used,
        };
        setMessages((prev) => [...prev, assistantMessage]);
      }
    } catch (e) {
      console.error('Chat error:', e);
    } finally {
      setIsChatLoading(false);
    }
  };

  const handleJumpToCitation = (citation: Citation) => {
    setActiveTab('codebase');
    setSelectedFile(citation.file_path);
    setHighlightRange([citation.start_line, citation.end_line]);
    setHighlightLine(citation.start_line);
  };

  const handleSelectFromSearch = (filePath: string, line: number) => {
    setActiveTab('codebase');
    setSelectedFile(filePath);
    setHighlightLine(line);
    setHighlightRange([line, line + 10]);
  };

  const handleAnalyzeImpactFromGraph = (filePath: string) => {
    setImpactTargetFile(filePath);
    setActiveTab('impact');
  };

  const handleConnectSuccess = (newRepoId: string) => {
    fetchRepositories().then(() => {
      // Find new repo
      fetch(`/api/v1/repositories/${newRepoId}`)
        .then((r) => r.json())
        .then((repo) => {
          if (repo) setCurrentRepo(repo);
        });
    });
  };

  return (
    <div className="flex flex-col h-screen w-screen overflow-hidden bg-background">
      <Navbar
        repositories={repositories}
        currentRepo={currentRepo}
        onSelectRepo={(repo) => setCurrentRepo(repo)}
        onOpenConnectModal={() => setIsConnectModalOpen(true)}
        onOpenDocs={() => setIsDocsModalOpen(true)}
        onOpenSettings={() => setIsSettingsModalOpen(true)}
        activeTab={activeTab}
        setActiveTab={setActiveTab}
      />

      <main className="flex-1 overflow-hidden">
        {activeTab === 'codebase' && (
          <div className="h-full flex flex-col overflow-hidden">
            {/* Mobile View Toggle Bar (Only visible on small screens < md) */}
            <div className="md:hidden flex items-center justify-around bg-slate-900 border-b border-slate-800 p-1.5 text-xs">
              <button
                onClick={() => setMobileSubTab('files')}
                className={`px-3 py-1 rounded-md font-semibold ${mobileSubTab === 'files' ? 'bg-blue-600 text-white' : 'text-slate-400'}`}
              >
                📁 Files ({files.length})
              </button>
              <button
                onClick={() => setMobileSubTab('code')}
                className={`px-3 py-1 rounded-md font-semibold ${mobileSubTab === 'code' ? 'bg-blue-600 text-white' : 'text-slate-400'}`}
              >
                📄 Code Viewer
              </button>
              <button
                onClick={() => setMobileSubTab('chat')}
                className={`px-3 py-1 rounded-md font-semibold ${mobileSubTab === 'chat' ? 'bg-blue-600 text-white' : 'text-slate-400'}`}
              >
                🤖 AI Chat
              </button>
            </div>

            {/* Main Split Grid */}
            <div className="flex-1 grid grid-cols-1 md:grid-cols-12 overflow-hidden">
              {/* File Explorer (Col 1-2 on desktop, toggled on mobile) */}
              <div className={`${mobileSubTab === 'files' ? 'block' : 'hidden'} md:block md:col-span-3 lg:col-span-2 h-full overflow-hidden`}>
                <FileExplorer
                  files={files}
                  selectedFile={selectedFile}
                  onSelectFile={(path) => {
                    setSelectedFile(path);
                    setHighlightLine(null);
                    setHighlightRange(null);
                    setMobileSubTab('code');
                  }}
                />
              </div>

              {/* Code Viewer (Col 3-7 on desktop, toggled on mobile) */}
              <div className={`${mobileSubTab === 'code' ? 'block' : 'hidden'} md:block md:col-span-5 lg:col-span-6 h-full overflow-hidden`}>
                <CodeViewer
                  filePath={selectedFile}
                  content={fileContent}
                  highlightLine={highlightLine}
                  highlightRange={highlightRange}
                />
              </div>

              {/* AI Assistant Chat (Col 8-12 on desktop, toggled on mobile) */}
              <div className={`${mobileSubTab === 'chat' ? 'block' : 'hidden'} md:block md:col-span-4 lg:col-span-4 h-full overflow-hidden`}>
                <ChatPane
                  repositoryId={currentRepo?.id || ''}
                  repoName={currentRepo ? `${currentRepo.owner}/${currentRepo.name}` : ''}
                  messages={messages}
                  onSendMessage={handleSendMessage}
                  onJumpToCitation={(citation) => {
                    handleJumpToCitation(citation);
                    setMobileSubTab('code');
                  }}
                  isLoading={isChatLoading}
                />
              </div>
            </div>
          </div>
        )}

        {activeTab === 'search' && (
          <SemanticSearchTab
            currentRepo={currentRepo}
            onSelectResult={handleSelectFromSearch}
          />
        )}

        {activeTab === 'graph' && (
          <DependencyGraphTab
            currentRepo={currentRepo}
            onSelectNode={(path) => {
              setSelectedFile(path);
              setActiveTab('codebase');
            }}
            onAnalyzeImpact={handleAnalyzeImpactFromGraph}
          />
        )}

        {activeTab === 'pr_review' && (
          <PRReviewerTab currentRepo={currentRepo} />
        )}

        {activeTab === 'impact' && (
          <ImpactAnalysisTab
            currentRepo={currentRepo}
            initialFile={impactTargetFile}
            onSelectFile={(path) => {
              setSelectedFile(path);
              setActiveTab('codebase');
            }}
          />
        )}

        {activeTab === 'insights' && (
          <InsightsTab
            currentRepo={currentRepo}
            onOpenDocs={() => setIsDocsModalOpen(true)}
          />
        )}
      </main>

      {/* Connect Modal */}
      <ConnectRepoModal
        isOpen={isConnectModalOpen}
        onClose={() => setIsConnectModalOpen(false)}
        onSuccess={handleConnectSuccess}
      />

      {/* Docs Modal */}
      <DocsModal
        isOpen={isDocsModalOpen}
        onClose={() => setIsDocsModalOpen(false)}
        currentRepo={currentRepo}
      />

      {/* AI Settings Modal */}
      <SettingsModal
        isOpen={isSettingsModalOpen}
        onClose={() => setIsSettingsModalOpen(false)}
      />
    </div>
  );
}

