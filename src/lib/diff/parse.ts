import { classifyPath } from "./classify";
import type {
  DiffFile,
  DiffHunk,
  DiffLine,
  FileChange,
  ParseResult,
} from "./types";

const HUNK_RE = /^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@(.*)$/;

function stripPrefix(path: string): string {
  if (path === "/dev/null") return path;
  return path.replace(/^[ab]\//, "");
}

function unquote(path: string): string {
  const trimmed = path.trim();
  if (trimmed.startsWith('"') && trimmed.endsWith('"')) {
    try {
      return JSON.parse(trimmed) as string;
    } catch {
      return trimmed.slice(1, -1);
    }
  }
  return trimmed;
}

function parseGitHeader(line: string): { oldPath: string; newPath: string } | null {
  const match = /^diff --git (.+) (.+)$/.exec(line);
  if (!match) return null;
  return {
    oldPath: stripPrefix(unquote(match[1])),
    newPath: stripPrefix(unquote(match[2])),
  };
}

function displayPath(oldPath: string, newPath: string): string {
  if (newPath && newPath !== "/dev/null") return newPath;
  if (oldPath && oldPath !== "/dev/null") return oldPath;
  return "unknown";
}

function inferChange(
  oldPath: string,
  newPath: string,
  renamed: boolean,
  copied: boolean,
): FileChange {
  if (copied) return "copied";
  if (renamed || (oldPath !== newPath && oldPath !== "/dev/null" && newPath !== "/dev/null")) {
    return "renamed";
  }
  if (oldPath === "/dev/null") return "added";
  if (newPath === "/dev/null") return "deleted";
  return "modified";
}

function makeFileId(path: string, index: number): string {
  return `${index}:${path}`;
}

export function parseUnifiedDiff(input: string): ParseResult {
  const warnings: string[] = [];
  const text = input.replace(/^\uFEFF/, "").replaceAll("\r\n", "\n");
  if (!text.trim()) {
    return { files: [], warnings: ["The patch is empty."] };
  }

  const lines = text.split("\n");
  const files: DiffFile[] = [];

  let i = 0;
  while (i < lines.length) {
    const line = lines[i] ?? "";
    if (
      line.startsWith("diff --git ") ||
      line.startsWith("--- ") ||
      line.startsWith("Index: ")
    ) {
      break;
    }
    i += 1;
  }

  if (i >= lines.length) {
    return {
      files: [],
      warnings: ["No unified diff headers were found. Paste a git diff, GitHub .diff, or .patch file."],
    };
  }

  while (i < lines.length) {
    const line = lines[i] ?? "";

    if (!line.trim()) {
      i += 1;
      continue;
    }

    let oldPath = "";
    let newPath = "";
    let renamed = false;
    let copied = false;
    let binary = false;
    const hunks: DiffHunk[] = [];

    if (line.startsWith("diff --git ")) {
      const header = parseGitHeader(line);
      if (!header) {
        warnings.push(`Could not parse git header: ${line}`);
        i += 1;
        continue;
      }
      oldPath = header.oldPath;
      newPath = header.newPath;
      i += 1;
    } else if (line.startsWith("Index: ")) {
      oldPath = line.slice("Index: ".length).trim();
      newPath = oldPath;
      i += 1;
    }

    while (i < lines.length) {
      const meta = lines[i] ?? "";
      if (meta.startsWith("diff --git ") || (meta.startsWith("--- ") && hunks.length > 0)) {
        break;
      }
      if (meta.startsWith("@@ ")) break;

      if (meta.startsWith("rename from ")) {
        renamed = true;
        oldPath = meta.slice("rename from ".length).trim();
      } else if (meta.startsWith("rename to ")) {
        renamed = true;
        newPath = meta.slice("rename to ".length).trim();
      } else if (meta.startsWith("copy from ")) {
        copied = true;
        oldPath = meta.slice("copy from ".length).trim();
      } else if (meta.startsWith("copy to ")) {
        copied = true;
        newPath = meta.slice("copy to ".length).trim();
      } else if (meta.startsWith("--- ")) {
        oldPath = stripPrefix(unquote(meta.slice(4).split("\t")[0] ?? ""));
      } else if (meta.startsWith("+++ ")) {
        newPath = stripPrefix(unquote(meta.slice(4).split("\t")[0] ?? ""));
      } else if (
        meta.startsWith("Binary files ") ||
        meta === "GIT binary patch" ||
        meta.startsWith("Binary file ")
      ) {
        binary = true;
      } else if (meta.startsWith("new file mode ")) {
        oldPath = "/dev/null";
      } else if (meta.startsWith("deleted file mode ")) {
        newPath = "/dev/null";
      }

      i += 1;
      if (i < lines.length && (lines[i] ?? "").startsWith("diff --git ")) break;
    }

    while (i < lines.length && (lines[i] ?? "").startsWith("@@ ")) {
      const hunkHeader = lines[i] ?? "";
      const parsed = HUNK_RE.exec(hunkHeader);
      if (!parsed) {
        warnings.push(`Malformed hunk header: ${hunkHeader}`);
        i += 1;
        continue;
      }

      const oldStart = Number(parsed[1]);
      const oldCount = parsed[2] === undefined ? 1 : Number(parsed[2]);
      const newStart = Number(parsed[3]);
      const newCount = parsed[4] === undefined ? 1 : Number(parsed[4]);
      const hunkLines: DiffLine[] = [];
      let oldLine = oldStart;
      let newLine = newStart;
      i += 1;

      while (i < lines.length) {
        const hunkLine = lines[i] ?? "";
        if (
          hunkLine.startsWith("@@ ") ||
          hunkLine.startsWith("diff --git ") ||
          hunkLine.startsWith("--- ")
        ) {
          break;
        }
        if (hunkLine.startsWith("\\")) {
          hunkLines.push({ kind: "meta", text: hunkLine });
          i += 1;
          continue;
        }
        if (hunkLine.startsWith("+")) {
          hunkLines.push({
            kind: "add",
            text: hunkLine.slice(1),
            newLine,
          });
          newLine += 1;
        } else if (hunkLine.startsWith("-")) {
          hunkLines.push({
            kind: "del",
            text: hunkLine.slice(1),
            oldLine,
          });
          oldLine += 1;
        } else if (hunkLine.startsWith(" ") || hunkLine === "") {
          hunkLines.push({
            kind: "context",
            text: hunkLine.startsWith(" ") ? hunkLine.slice(1) : hunkLine,
            oldLine,
            newLine,
          });
          oldLine += 1;
          newLine += 1;
        } else {
          break;
        }
        i += 1;
      }

      hunks.push({
        header: hunkHeader,
        oldStart,
        oldCount,
        newStart,
        newCount,
        lines: hunkLines,
      });
    }

    if (!oldPath && !newPath) {
      if (line.startsWith("diff --git ") || line.startsWith("--- ")) {
        warnings.push("Skipped a file block with no paths.");
      }
      continue;
    }

    const path = displayPath(oldPath || "/dev/null", newPath || "/dev/null");
    const additions = hunks.reduce(
      (sum, hunk) => sum + hunk.lines.filter((item) => item.kind === "add").length,
      0,
    );
    const deletions = hunks.reduce(
      (sum, hunk) => sum + hunk.lines.filter((item) => item.kind === "del").length,
      0,
    );

    files.push({
      id: makeFileId(path, files.length),
      oldPath: oldPath || path,
      newPath: newPath || path,
      displayPath: path,
      change: inferChange(oldPath || path, newPath || path, renamed, copied),
      kind: classifyPath(path, binary),
      binary,
      hunks,
      additions,
      deletions,
    });
  }

  if (files.length === 0) {
    warnings.push("The patch parsed, but no file changes were found.");
  }

  return { files, warnings };
}
