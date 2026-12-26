import { isNoiseKind } from "./classify";
import { findSecrets } from "./secrets";
import type { DiffFile, Finding, Severity } from "./types";

const SEVERITY_SCORE: Record<Severity, number> = {
  critical: 40,
  high: 24,
  medium: 12,
  low: 5,
  info: 1,
};

function finding(
  file: DiffFile,
  ruleId: string,
  severity: Severity,
  title: string,
  detail: string,
  line?: number,
): Finding {
  return {
    id: `${file.id}:${ruleId}:${line ?? "file"}`,
    ruleId,
    severity,
    title,
    detail,
    path: file.displayPath,
    line,
  };
}

function addedLines(file: DiffFile) {
  return file.hunks.flatMap((hunk) =>
    hunk.lines.filter((line) => line.kind === "add"),
  );
}

function deletedLines(file: DiffFile) {
  return file.hunks.flatMap((hunk) =>
    hunk.lines.filter((line) => line.kind === "del"),
  );
}

function pathLooksSensitive(path: string): boolean {
  return /(auth|oauth|session|jwt|crypto|secret|permission|rbac|acl|password|token)/i.test(
    path,
  );
}

export function analyzeFile(file: DiffFile): { findings: Finding[]; riskScore: number; noise: boolean } {
  const findings: Finding[] = [];
  const noise = isNoiseKind(file.kind);

  if (file.binary) {
    findings.push(
      finding(
        file,
        "binary-change",
        "low",
        "Binary file changed",
        "Review the binary separately. Rivermark cannot show a textual hunk for this file.",
      ),
    );
  }

  if (file.kind === "lockfile") {
    findings.push(
      finding(
        file,
        "lockfile-change",
        "medium",
        "Lockfile changed",
        "Dependency pins moved. Check the matching manifest and whether the upgrade is intentional.",
      ),
    );
  }

  if (file.kind === "ci") {
    findings.push(
      finding(
        file,
        "ci-change",
        "high",
        "CI workflow changed",
        "Pipeline changes can skip tests, widen permissions, or leak secrets through logs.",
      ),
    );
  }

  if (file.kind === "migration") {
    findings.push(
      finding(
        file,
        "migration-change",
        "high",
        "Database migration changed",
        "Schema changes can lock tables, drop data, or break older application versions.",
      ),
    );
  }

  if (file.kind === "config") {
    findings.push(
      finding(
        file,
        "config-change",
        "medium",
        "Configuration changed",
        "Confirm environment defaults, feature flags, and deployment settings still match production.",
      ),
    );
  }

  if (pathLooksSensitive(file.displayPath) && file.kind !== "docs") {
    findings.push(
      finding(
        file,
        "security-path",
        "high",
        "Security-sensitive path changed",
        "This path looks related to authentication, secrets, or permissions. Read every hunk.",
      ),
    );
  }

  if (file.kind === "test" && file.change === "deleted") {
    findings.push(
      finding(
        file,
        "deleted-test-file",
        "high",
        "Test file deleted",
        "A whole test file was removed. Confirm the coverage still exists elsewhere.",
      ),
    );
  }

  const deletedTestLines = deletedLines(file).filter((line) =>
    /\b(it|test|describe|assert|expect)\b/.test(line.text),
  );
  if (file.kind === "test" && deletedTestLines.length > 0 && file.change !== "deleted") {
    findings.push(
      finding(
        file,
        "deleted-test-lines",
        "medium",
        "Test assertions or cases removed",
        `${deletedTestLines.length} deleted test line(s) mention cases or assertions.`,
        deletedTestLines[0]?.oldLine,
      ),
    );
  }

  for (const line of addedLines(file)) {
    const lineNo = line.newLine;
    for (const hit of findSecrets(line.text, lineNo ?? 0)) {
      findings.push(
        finding(
          file,
          hit.ruleId,
          "critical",
          hit.title,
          "A credential-shaped value was added. Rivermark does not print the value. Rotate it if this patch was shared.",
          hit.line || undefined,
        ),
      );
    }

    if (/NODE_TLS_REJECT_UNAUTHORIZED\s*=\s*['"]?0/.test(line.text) || /verify\s*=\s*False/.test(line.text)) {
      findings.push(
        finding(
          file,
          "tls-verify-disabled",
          "critical",
          "TLS verification disabled",
          "An added line turns off certificate verification.",
          lineNo,
        ),
      );
    }

    if (/Access-Control-Allow-Origin['"]?\s*[:=]\s*['"]\*['"]/.test(line.text)) {
      findings.push(
        finding(
          file,
          "cors-wildcard",
          "high",
          "Wildcard CORS origin added",
          "An added line allows any origin. Confirm this is intentional and unauthenticated.",
          lineNo,
        ),
      );
    }

    if (/\beval\s*\(/.test(line.text) || /\bnew Function\s*\(/.test(line.text)) {
      findings.push(
        finding(
          file,
          "dynamic-eval",
          "high",
          "Dynamic code execution added",
          "eval or Function construction can turn data into code.",
          lineNo,
        ),
      );
    }
  }

  const churn = file.additions + file.deletions;
  if (!noise && churn >= 300) {
    findings.push(
      finding(
        file,
        "massive-churn",
        "medium",
        "Large file change",
        `${churn} lines changed in one file. Split the review or read it in smaller passes.`,
      ),
    );
  }

  if (file.kind === "source" && file.additions >= 40 && file.change !== "deleted") {
    findings.push(
      finding(
        file,
        "substantial-source-change",
        "info",
        "Substantial source change",
        "This file gained a sizable amount of source. Check whether a matching test changed in the same patch.",
      ),
    );
  }

  const riskScore = Math.min(
    100,
    findings.reduce((sum, item) => sum + SEVERITY_SCORE[item.severity], 0) +
      Math.min(20, Math.floor(churn / 40)),
  );

  return { findings, riskScore, noise };
}

export function severityRank(severity: Severity): number {
  switch (severity) {
    case "critical":
      return 0;
    case "high":
      return 1;
    case "medium":
      return 2;
    case "low":
      return 3;
    default:
      return 4;
  }
}
