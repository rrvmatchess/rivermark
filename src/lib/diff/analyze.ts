import { parseUnifiedDiff } from "./parse";
import { analyzeFile, severityRank } from "./risk";
import type { FileAnalysis, ReviewReport } from "./types";

export function analyzePatch(input: string): ReviewReport {
  const parsed = parseUnifiedDiff(input);
  const files: FileAnalysis[] = parsed.files.map((file) => {
    const result = analyzeFile(file);
    return {
      file,
      findings: result.findings,
      riskScore: result.riskScore,
      noise: result.noise,
    };
  });

  files.sort((a, b) => {
    if (a.noise !== b.noise) return a.noise ? 1 : -1;
    if (b.riskScore !== a.riskScore) return b.riskScore - a.riskScore;
    return b.file.additions + b.file.deletions - (a.file.additions + a.file.deletions);
  });

  const sourceChanged = parsed.files.some(
    (file) => file.kind === "source" && file.additions + file.deletions > 0,
  );
  const testsChanged = parsed.files.some((file) => file.kind === "test");
  const patchFindings = files.flatMap((item) => item.findings);

  if (sourceChanged && !testsChanged) {
    patchFindings.push({
      id: "patch:source-without-tests",
      ruleId: "source-without-tests",
      severity: "medium",
      title: "Source changed without tests",
      detail:
        "The patch edits source files and does not touch any test file. Confirm coverage another way before approving.",
      path: "(patch)",
    });
  }

  const findings = patchFindings.sort(
    (a, b) => severityRank(a.severity) - severityRank(b.severity),
  );

  const additions = parsed.files.reduce((sum, file) => sum + file.additions, 0);
  const deletions = parsed.files.reduce((sum, file) => sum + file.deletions, 0);

  return {
    files,
    findings,
    totals: {
      files: parsed.files.length,
      additions,
      deletions,
      findings: findings.length,
      critical: findings.filter((item) => item.severity === "critical").length,
      high: findings.filter((item) => item.severity === "high").length,
    },
    reviewOrder: files.map((item) => item.file.displayPath),
    parseWarnings: parsed.warnings,
  };
}
