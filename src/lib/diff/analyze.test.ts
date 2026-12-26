import { describe, expect, it } from "vitest";
import { analyzePatch } from "./analyze";
import { renderReviewBrief } from "./brief";
import { classifyPath } from "./classify";
import { parseUnifiedDiff } from "./parse";
import { SAMPLE_PATCHES } from "./samples";
import { findSecrets } from "./secrets";

describe("parseUnifiedDiff", () => {
  it("parses a multi-file git diff", () => {
    const result = parseUnifiedDiff(SAMPLE_PATCHES[0].patch);
    expect(result.files).toHaveLength(3);
    expect(result.files[0]?.displayPath).toBe("src/auth/session.ts");
    expect(result.files[0]?.additions).toBe(1);
    expect(result.files[0]?.deletions).toBe(4);
    expect(result.files[2]?.change).toBe("deleted");
  });

  it("rejects empty input", () => {
    const result = parseUnifiedDiff("   ");
    expect(result.files).toHaveLength(0);
    expect(result.warnings[0]).toMatch(/empty/i);
  });

  it("rejects non-diff text", () => {
    const result = parseUnifiedDiff("hello world");
    expect(result.files).toHaveLength(0);
    expect(result.warnings.join(" ")).toMatch(/unified diff/i);
  });
});

describe("classifyPath", () => {
  it("classifies common repository paths", () => {
    expect(classifyPath("package-lock.json")).toBe("lockfile");
    expect(classifyPath(".github/workflows/ci.yml")).toBe("ci");
    expect(classifyPath("src/auth/session.test.ts")).toBe("test");
    expect(classifyPath("migrations/004_drop_legacy.sql")).toBe("migration");
    expect(classifyPath("README.md")).toBe("docs");
    expect(classifyPath("src/lib/http.ts")).toBe("source");
  });
});

describe("findSecrets", () => {
  it("detects token-shaped values without needing the rest of the patch", () => {
    const hits = findSecrets('const token = "ghp_exampleTokenValue1234567890";', 4);
    expect(hits.some((hit) => hit.ruleId === "secret-github-token")).toBe(true);
  });
});

describe("analyzePatch", () => {
  it("flags the risky sample and orders it first", () => {
    const report = analyzePatch(SAMPLE_PATCHES[0].patch);
    expect(report.totals.critical).toBeGreaterThan(0);
    expect(report.findings.some((item) => item.ruleId === "tls-verify-disabled")).toBe(true);
    expect(report.findings.some((item) => item.ruleId === "deleted-test-file")).toBe(true);
    expect(report.reviewOrder[0]).toMatch(/session\.ts|http\.ts|session\.test\.ts/);
  });

  it("treats the docs sample as lower risk", () => {
    const report = analyzePatch(SAMPLE_PATCHES[1].patch);
    expect(report.totals.critical).toBe(0);
    expect(report.totals.files).toBe(3);
  });

  it("flags CI, lockfile, and migration changes", () => {
    const report = analyzePatch(SAMPLE_PATCHES[2].patch);
    const rules = report.findings.map((item) => item.ruleId);
    expect(rules).toContain("lockfile-change");
    expect(rules).toContain("ci-change");
    expect(rules).toContain("migration-change");
  });

  it("renders a markdown brief without secret values", () => {
    const brief = renderReviewBrief(analyzePatch(SAMPLE_PATCHES[0].patch));
    expect(brief).toContain("Rivermark review brief");
    expect(brief).not.toContain("ghp_exampleTokenValue1234567890");
  });
});
