import type { ReviewReport } from "./types";

export function renderReviewBrief(report: ReviewReport, title = "Rivermark review brief"): string {
  const lines: string[] = [
    `# ${title}`,
    "",
    `Files: ${report.totals.files}`,
    `Additions: ${report.totals.additions}`,
    `Deletions: ${report.totals.deletions}`,
    `Findings: ${report.totals.findings} (${report.totals.critical} critical, ${report.totals.high} high)`,
    "",
    "## Suggested review order",
    "",
  ];

  report.reviewOrder.forEach((path, index) => {
    lines.push(`${index + 1}. \`${path}\``);
  });

  lines.push("", "## Findings", "");

  if (report.findings.length === 0) {
    lines.push("No deterministic findings. Still read the patch.");
  } else {
    for (const finding of report.findings) {
      const where = finding.line ? `${finding.path}:${finding.line}` : finding.path;
      lines.push(`- **${finding.severity}** \`${finding.ruleId}\` at \`${where}\`: ${finding.title}. ${finding.detail}`);
    }
  }

  if (report.parseWarnings.length > 0) {
    lines.push("", "## Parse warnings", "");
    for (const warning of report.parseWarnings) {
      lines.push(`- ${warning}`);
    }
  }

  lines.push(
    "",
    "_Generated locally by Rivermark. Findings are heuristics, not a security audit._",
    "",
  );

  return lines.join("\n");
}
