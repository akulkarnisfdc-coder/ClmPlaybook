export type ClauseSeverity = 'critical' | 'major' | 'minor';
export type ClauseCategory =
  | 'regulatory'
  | 'data_protection'
  | 'liability'
  | 'termination'
  | 'financial'
  | 'governance'
  | 'operational'
  | 'general';
export type ClauseResult = 'matched' | 'failed' | 'partial';

export interface PlaybookClause {
  id: string;
  name: string;
  description: string;
  requirementText: string;
  fallbackText: string;
  severity: ClauseSeverity;
  category: ClauseCategory;
  keywords: string[];
}

export interface Playbook {
  id: string;
  name: string;
  description: string;
  version: string;
  createdAt: string;
  updatedAt: string;
  isBuiltIn: boolean;
  clauses: PlaybookClause[];
}

export interface DocumentChunk {
  index: number;
  text: string;
  startChar: number;
  endChar: number;
  approximateTokens: number;
}

export interface ParsedDocument {
  id: string;
  rawText: string;
  chunks: DocumentChunk[];
  totalPages: number;
  fileName: string;
  fileSizeBytes: number;
  parseTimeMs: number;
}

export interface ClauseAnalysisResult {
  clauseId: string;
  clauseName: string;
  result: ClauseResult;
  confidence: number;
  explanation: string;
  relevantText: string;
  fallbackText: string;
  severity: ClauseSeverity;
  category: ClauseCategory;
}

export interface AnalysisReport {
  id: string;
  fileName: string;
  playbookId: string;
  playbookName: string;
  analyzedAt: string;
  totalClauses: number;
  matched: number;
  failed: number;
  partial: number;
  score: number;
  clauses: ClauseAnalysisResult[];
}

export interface UploadResponse {
  documentId: string;
  fileName: string;
  totalChunks: number;
  estimatedPages: number;
  fileSizeBytes: number;
}

export interface ProgressEvent {
  type: 'progress' | 'complete' | 'error';
  progress: number;
  currentClause?: string;
  report?: AnalysisReport;
  error?: string;
}
