export interface Repository {
  id: string;
  name: string;
  owner: string;
  url: string;
  default_branch: string;
  description: string;
  total_files: number;
  total_lines: number;
  total_chunks: number;
  indexing_status: 'pending' | 'scanning' | 'indexing' | 'completed' | 'failed';
  languages: Record<string, number>;
}

export interface Citation {
  file_path: string;
  start_line: number;
  end_line: number;
  symbol_name?: string;
  language?: string;
  relevance_score?: number;
  snippet?: string;
}

export interface ChatMessage {
  id: string;
  agent_type: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  citations?: Citation[];
  created_at?: string;
  model_used?: string;
}

export interface GraphNode {
  id: string;
  label: string;
  path: string;
  language: string;
  lines: number;
  symbols_count: number;
  group: string;
  inDegree: number;
  outDegree: number;
  importance: number;
}

export interface GraphEdge {
  source: string;
  target: string;
  relation: string;
}

export interface GraphData {
  nodes: GraphNode[];
  edges: GraphEdge[];
  stats: {
    total_nodes: number;
    total_edges: number;
    is_dag: boolean;
    density: number;
  };
}

export interface SecurityFinding {
  rule_id: string;
  title: string;
  severity: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';
  category: string;
  file_path: string;
  line: number;
  snippet: string;
  explanation: string;
  remediation: string;
}

export interface PRReviewData {
  title: string;
  author: string;
  recommendation: 'APPROVE' | 'REQUEST_CHANGES' | 'COMMENT';
  summary_status: string;
  changed_files_count: number;
  total_issues_found: number;
  security_issues: SecurityFinding[];
  inline_comments: Array<{
    file: string;
    line: number;
    author: string;
    type: string;
    comment: string;
  }>;
  quality_observations: string[];
}

