export type FileKind =
  | "source"
  | "test"
  | "docs"
  | "config"
  | "ci"
  | "lockfile"
  | "migration"
  | "generated"
  | "binary"
  | "other";

export type FileChange = "added" | "deleted" | "modified" | "renamed" | "copied";

export type Severity = "critical" | "high" | "medium" | "low" | "info";

export type DiffLineKind = "context" | "add" | "del" | "meta";

export interface DiffLine {
  kind: DiffLineKind;
  text: string;
  oldLine?: number;
  newLine?: number;
}

export interface DiffHunk {
  header: string;
  oldStart: number;
  oldCount: number;
  newStart: number;
  newCount: number;
  lines: DiffLine[];
}

export interface DiffFile {
  id: string;
  oldPath: string;
  newPath: string;
  displayPath: string;
  change: FileChange;
  kind: FileKind;
  binary: boolean;
  hunks: DiffHunk[];
  additions: number;
  deletions: number;
}

export interface Finding {
  id: string;
  ruleId: string;
  severity: Severity;
  title: string;
  detail: string;
  path: string;
  line?: number;
}

export interface FileAnalysis {
  file: DiffFile;
  findings: Finding[];
  riskScore: number;
  noise: boolean;
}

export interface ReviewReport {
  files: FileAnalysis[];
  findings: Finding[];
  totals: {
    files: number;
    additions: number;
    deletions: number;
    findings: number;
    critical: number;
    high: number;
  };
  reviewOrder: string[];
  parseWarnings: string[];
}

export interface ParseResult {
  files: DiffFile[];
  warnings: string[];
}
