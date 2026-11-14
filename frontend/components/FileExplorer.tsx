import React, { useState } from 'react';
import { 
  Folder, 
  FolderOpen, 
  FileCode, 
  FileText, 
  ChevronRight, 
  ChevronDown, 
  Search,
  Code2
} from 'lucide-react';

interface FileExplorerProps {
  files: Array<{ path: string; language: string }>;
  selectedFile: string | null;
  onSelectFile: (path: string) => void;
}

interface TreeNode {
  name: string;
  path: string;
  isFolder: boolean;
  children?: Record<string, TreeNode>;
  language?: string;
}

export const FileExplorer: React.FC<FileExplorerProps> = ({
  files,
  selectedFile,
  onSelectFile,
}) => {
  const [filterText, setFilterText] = useState('');
  const [collapsedFolders, setCollapsedFolders] = useState<Record<string, boolean>>({});

  // Build tree from flat file paths
  const tree: Record<string, TreeNode> = {};

  files.forEach((file) => {
    if (filterText && !file.path.toLowerCase().includes(filterText.toLowerCase())) {
      return;
    }

    const parts = file.path.split('/');
    let currentLevel = tree;

    parts.forEach((part, idx) => {
      const isLast = idx === parts.length - 1;
      const currentPath = parts.slice(0, idx + 1).join('/');

      if (!currentLevel[part]) {
        currentLevel[part] = {
          name: part,
          path: currentPath,
          isFolder: !isLast,
          children: !isLast ? {} : undefined,
          language: isLast ? file.language : undefined,
        };
      }
      if (!isLast && currentLevel[part].children) {
        currentLevel = currentLevel[part].children!;
      }
    });
  });

  const toggleFolder = (folderPath: string) => {
    setCollapsedFolders((prev) => ({
      ...prev,
      [folderPath]: !prev[folderPath],
    }));
  };

  const renderTree = (nodes: Record<string, TreeNode>, depth: number = 0) => {
    const sortedKeys = Object.keys(nodes).sort((a, b) => {
      const nodeA = nodes[a];
      const nodeB = nodes[b];
      if (nodeA.isFolder === nodeB.isFolder) {
        return a.localeCompare(b);
      }
      return nodeA.isFolder ? -1 : 1;
    });

    return sortedKeys.map((key) => {
      const node = nodes[key];
      const isCollapsed = collapsedFolders[node.path];

      if (node.isFolder) {
        return (
          <div key={node.path}>
            <button
              onClick={() => toggleFolder(node.path)}
              style={{ paddingLeft: `${depth * 14 + 10}px` }}
              className="w-full text-left py-1 pr-2 flex items-center gap-1.5 hover:bg-surfaceHover text-textMuted hover:text-textMain text-xs font-medium transition-colors"
            >
              {isCollapsed ? (
                <ChevronRight className="w-3.5 h-3.5 shrink-0 text-textMuted" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5 shrink-0 text-textMuted" />
              )}
              {isCollapsed ? (
                <Folder className="w-3.5 h-3.5 text-blue-400 shrink-0" />
              ) : (
                <FolderOpen className="w-3.5 h-3.5 text-blue-400 shrink-0" />
              )}
              <span className="truncate">{node.name}</span>
            </button>
            {!isCollapsed && node.children && renderTree(node.children, depth + 1)}
          </div>
        );
      }

      const isSelected = selectedFile === node.path;
      return (
        <button
          key={node.path}
          onClick={() => onSelectFile(node.path)}
          style={{ paddingLeft: `${depth * 14 + 22}px` }}
          className={`w-full text-left py-1.5 pr-2 flex items-center gap-2 text-xs transition-colors ${
            isSelected
              ? 'bg-blue-600/15 text-blue-400 font-semibold border-r-2 border-blue-500'
              : 'text-textMain hover:bg-surfaceHover'
          }`}
        >
          <FileCode className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
          <span className="truncate">{node.name}</span>
        </button>
      );
    });
  };

  return (
    <div className="h-full flex flex-col bg-surface border-r border-border select-none">
      <div className="p-3 border-b border-border flex items-center justify-between">
        <div className="flex items-center gap-2 text-xs font-bold text-textMain uppercase tracking-wider">
          <Code2 className="w-4 h-4 text-blue-400" />
          <span>Files ({files.length})</span>
        </div>
      </div>

      {/* Filter box */}
      <div className="p-2 border-b border-border">
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-textMuted absolute left-2.5 top-2.5" />
          <input
            type="text"
            value={filterText}
            onChange={(e) => setFilterText(e.target.value)}
            placeholder="Filter files..."
            className="w-full bg-background border border-border rounded-md pl-8 pr-2 py-1.5 text-xs text-textMain placeholder-textMuted/60 focus:outline-none focus:border-blue-500"
          />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto py-1">
        {files.length === 0 ? (
          <div className="p-4 text-center text-xs text-textMuted">No files scanned yet</div>
        ) : (
          renderTree(tree)
        )}
      </div>
    </div>
  );
};

