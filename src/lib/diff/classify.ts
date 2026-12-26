import type { FileKind } from "./types";

const LOCKFILES = new Set([
  "package-lock.json",
  "yarn.lock",
  "pnpm-lock.yaml",
  "npm-shrinkwrap.json",
  "cargo.lock",
  "poetry.lock",
  "pipfile.lock",
  "composer.lock",
  "gemfile.lock",
  "go.sum",
  "bun.lockb",
  "bun.lock",
]);

const SOURCE_EXT = new Set([
  ".ts",
  ".tsx",
  ".js",
  ".jsx",
  ".mjs",
  ".cjs",
  ".py",
  ".go",
  ".rs",
  ".java",
  ".kt",
  ".rb",
  ".php",
  ".cs",
  ".swift",
  ".c",
  ".cc",
  ".cpp",
  ".h",
  ".hpp",
  ".scala",
  ".ex",
  ".exs",
]);

function basename(path: string): string {
  const parts = path.replaceAll("\\", "/").split("/");
  return parts[parts.length - 1] ?? path;
}

function extname(path: string): string {
  const base = basename(path).toLowerCase();
  const idx = base.lastIndexOf(".");
  return idx >= 0 ? base.slice(idx) : "";
}

export function classifyPath(path: string, binary = false): FileKind {
  if (binary) return "binary";

  const normalized = path.replaceAll("\\", "/").toLowerCase();
  const base = basename(normalized);

  if (LOCKFILES.has(base)) return "lockfile";

  if (
    normalized.includes("/dist/") ||
    normalized.startsWith("dist/") ||
    normalized.includes("/build/") ||
    normalized.startsWith("build/") ||
    normalized.includes("/.next/") ||
    base.endsWith(".min.js") ||
    base.endsWith(".min.css") ||
    base.endsWith(".map") ||
    base.endsWith(".snap") ||
    base.endsWith(".generated.ts") ||
    base.endsWith(".pb.go")
  ) {
    return "generated";
  }

  if (
    normalized.includes("/.github/workflows/") ||
    normalized.startsWith(".github/workflows/") ||
    base === ".gitlab-ci.yml" ||
    base === "jenkinsfile" ||
    base === "azure-pipelines.yml" ||
    normalized.includes("/.circleci/")
  ) {
    return "ci";
  }

  if (
    /(^|\/)(migrations?|migrate)\//.test(normalized) ||
    /^\d{3,}[_-].+\.(sql|ts|js)$/.test(base)
  ) {
    return "migration";
  }

  if (
    /\.(test|spec)\.[cm]?[jt]sx?$/.test(base) ||
    normalized.includes("/__tests__/") ||
    normalized.includes("/tests/") ||
    normalized.includes("/test/") ||
    base.endsWith("_test.go") ||
    base.endsWith("_test.py")
  ) {
    return "test";
  }

  if (
    base.endsWith(".md") ||
    base.endsWith(".mdx") ||
    base.endsWith(".rst") ||
    normalized.startsWith("docs/") ||
    normalized.includes("/docs/")
  ) {
    return "docs";
  }

  if (
    base.startsWith(".env") ||
    base === "dockerfile" ||
    base.startsWith("docker-compose") ||
    base === "tsconfig.json" ||
    base === "package.json" ||
    [".yml", ".yaml", ".toml", ".ini", ".cfg", ".conf", ".json"].includes(
      extname(base),
    )
  ) {
    return "config";
  }

  if (SOURCE_EXT.has(extname(base))) return "source";

  return "other";
}

export function isNoiseKind(kind: FileKind): boolean {
  return kind === "lockfile" || kind === "generated" || kind === "binary";
}
