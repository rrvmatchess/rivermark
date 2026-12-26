"use client";

import {
  AlertTriangle,
  Check,
  ClipboardCopy,
  FileUp,
  Moon,
  Sun,
  Trash2,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { analyzePatch } from "@/lib/diff/analyze";
import { renderReviewBrief } from "@/lib/diff/brief";
import { SAMPLE_PATCHES } from "@/lib/diff/samples";
import type { FileAnalysis, ReviewReport, Severity } from "@/lib/diff/types";

type Theme = "light" | "dark";

const THEME_KEY = "rivermark.theme";
const CHECK_KEY = "rivermark.checked";

function severityClass(severity: Severity): string {
  if (severity === "critical") return "text-[var(--critical)]";
  if (severity === "high") return "text-[var(--high)]";
  if (severity === "medium") return "text-[var(--medium)]";
  return "text-[var(--ink-soft)]";
}

function hashText(value: string): string {
  let hash = 0;
  for (let i = 0; i < value.length; i += 1) {
    hash = (hash * 31 + value.charCodeAt(i)) | 0;
  }
  return String(hash);
}

export function RivermarkApp() {
  const [theme, setTheme] = useState<Theme>(() =>
    typeof document !== "undefined" && document.documentElement.classList.contains("dark")
      ? "dark"
      : "light",
  );
  const [draft, setDraft] = useState("");
  const [report, setReport] = useState<ReviewReport | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [activePath, setActivePath] = useState<string | null>(null);
  const [checked, setChecked] = useState<Record<string, boolean>>({});
  const [copied, setCopied] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
    window.localStorage.setItem(THEME_KEY, theme);
  }, [theme]);

  const activeFile = useMemo(() => {
    if (!report || !activePath) return report?.files[0] ?? null;
    return report.files.find((item) => item.file.displayPath === activePath) ?? report.files[0] ?? null;
  }, [activePath, report]);

  function review(text: string) {
    const next = analyzePatch(text);
    if (next.totals.files === 0) {
      setReport(null);
      setError(next.parseWarnings[0] ?? "Rivermark could not read that patch.");
      return;
    }
    setError(null);
    setDraft(text);
    setReport(next);
    setActivePath(next.files[0]?.file.displayPath ?? null);
    const key = `${CHECK_KEY}.${hashText(text)}`;
    const stored = window.localStorage.getItem(key);
    setChecked(stored ? (JSON.parse(stored) as Record<string, boolean>) : {});
  }

  function persistChecked(next: Record<string, boolean>) {
    setChecked(next);
    if (!draft) return;
    window.localStorage.setItem(`${CHECK_KEY}.${hashText(draft)}`, JSON.stringify(next));
  }

  async function onFile(file: File) {
    const text = await file.text();
    review(text);
  }

  async function copyBrief() {
    if (!report) return;
    try {
      await navigator.clipboard.writeText(renderReviewBrief(report));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      setError("Clipboard access was blocked. Allow clipboard permission, or copy the findings manually.");
    }
  }

  function reset() {
    setDraft("");
    setReport(null);
    setError(null);
    setActivePath(null);
    setChecked({});
  }

  return (
    <div className="min-h-screen">
      <header className="border-b border-[var(--rule)] bg-[var(--paper-raised)]">
        <div className="mx-auto flex max-w-[1400px] flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <div className="min-w-0">
            <p className="font-serif text-2xl tracking-tight">Rivermark</p>
            <p className="text-sm text-[var(--ink-soft)]">Read the risky hunks first. The patch stays in this browser.</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {report ? (
              <>
                <button
                  type="button"
                  onClick={copyBrief}
                  className="inline-flex min-h-11 items-center gap-2 rounded-md border border-[var(--rule)] px-3 text-sm"
                >
                  {copied ? <Check size={16} /> : <ClipboardCopy size={16} />}
                  {copied ? "Brief copied" : "Copy brief"}
                </button>
                <button
                  type="button"
                  onClick={reset}
                  className="inline-flex min-h-11 items-center gap-2 rounded-md border border-[var(--rule)] px-3 text-sm"
                >
                  <Trash2 size={16} />
                  Clear
                </button>
              </>
            ) : null}
            <button
              type="button"
              aria-label={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"}
              onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
              className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-md border border-[var(--rule)]"
              suppressHydrationWarning
            >
              {theme === "dark" ? <Sun size={16} /> : <Moon size={16} />}
            </button>
          </div>
        </div>
      </header>

      {!report ? (
        <main className="mx-auto grid max-w-[1400px] gap-8 px-4 py-8 sm:px-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(280px,0.8fr)]">
          <section className="rounded-xl border border-[var(--rule)] bg-[var(--paper-raised)] p-5 shadow-[var(--shadow)]">
            <h1 className="font-serif text-4xl leading-tight sm:text-5xl">
              Drop a patch. See where the change runs deepest.
            </h1>
            <p className="mt-4 max-w-2xl text-[var(--ink-soft)]">
              Rivermark parses a git diff, GitHub <code>.diff</code>, or <code>.patch</code> file,
              ranks files by deterministic risk rules, and writes a review brief. No account, no upload,
              no model.
            </p>
            <label className="mt-6 block text-sm font-medium" htmlFor="patch-input">
              Patch text
            </label>
            <textarea
              id="patch-input"
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              placeholder="Paste a unified diff here"
              className="mt-2 min-h-[280px] w-full rounded-lg border border-[var(--rule)] bg-[var(--paper)] p-3 font-mono text-sm"
            />
            {error ? (
              <p className="mt-3 flex items-start gap-2 text-sm text-[var(--critical)]" role="alert">
                <AlertTriangle size={16} className="mt-0.5 shrink-0" />
                {error}
              </p>
            ) : null}
            <div className="mt-4 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => review(draft)}
                className="inline-flex min-h-11 items-center rounded-md bg-[var(--accent)] px-4 text-sm text-[var(--accent-ink)]"
              >
                Review patch
              </button>
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="inline-flex min-h-11 items-center gap-2 rounded-md border border-[var(--rule)] px-4 text-sm"
              >
                <FileUp size={16} />
                Open file
              </button>
              <input
                ref={fileRef}
                type="file"
                accept=".diff,.patch,.txt"
                className="hidden"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (file) void onFile(file);
                }}
              />
            </div>
          </section>

          <aside className="space-y-4">
            <h2 className="font-serif text-2xl">Try a sample</h2>
            {SAMPLE_PATCHES.map((sample) => (
              <button
                key={sample.id}
                type="button"
                onClick={() => review(sample.patch)}
                className="block w-full rounded-xl border border-[var(--rule)] bg-[var(--paper-raised)] p-4 text-left"
              >
                <span className="block font-medium">{sample.name}</span>
                <span className="mt-1 block text-sm text-[var(--ink-soft)]">{sample.summary}</span>
              </button>
            ))}
            <div className="rounded-xl border border-[var(--rule)] p-4 text-sm text-[var(--ink-soft)]">
              Findings are heuristics. A clean report is not proof that a patch is safe. Read the hunks.
            </div>
          </aside>
        </main>
      ) : (
        <main className="mx-auto grid max-w-[1400px] gap-4 px-4 py-4 sm:px-6 lg:grid-cols-[280px_minmax(0,1fr)_300px]">
          {error ? (
            <p className="lg:col-span-3 text-sm text-[var(--critical)]" role="alert">
              {error}
            </p>
          ) : null}
          <FileRail
            files={report.files}
            activePath={activeFile?.file.displayPath ?? null}
            checked={checked}
            onSelect={setActivePath}
            onToggle={(path) => persistChecked({ ...checked, [path]: !checked[path] })}
          />
          <DiffPane analysis={activeFile} warnings={report.parseWarnings} />
          <FindingsPane report={report} />
        </main>
      )}
    </div>
  );
}

function FileRail({
  files,
  activePath,
  checked,
  onSelect,
  onToggle,
}: {
  files: FileAnalysis[];
  activePath: string | null;
  checked: Record<string, boolean>;
  onSelect: (path: string) => void;
  onToggle: (path: string) => void;
}) {
  return (
    <nav aria-label="Changed files" className="rounded-xl border border-[var(--rule)] bg-[var(--paper-raised)] p-3">
      <p className="px-2 pb-2 text-sm text-[var(--ink-soft)]">{files.length} files, highest risk first</p>
      <ul className="space-y-1">
        {files.map((item) => {
          const path = item.file.displayPath;
          const active = path === activePath;
          return (
            <li key={item.file.id}>
              <div
                className={`flex items-start gap-2 rounded-md px-2 py-2 ${
                  active ? "bg-[var(--paper)]" : ""
                }`}
              >
                <input
                  type="checkbox"
                  checked={Boolean(checked[path])}
                  onChange={() => onToggle(path)}
                  aria-label={`Mark ${path} reviewed`}
                  className="mt-1"
                />
                <button type="button" onClick={() => onSelect(path)} className="min-w-0 flex-1 text-left">
                  <span className="block truncate font-mono text-xs">{path}</span>
                  <span className="mt-1 block text-xs text-[var(--ink-soft)]">
                    {item.file.kind}, {item.file.change}, +{item.file.additions} −{item.file.deletions}, risk {item.riskScore}
                  </span>
                </button>
              </div>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

function DiffPane({
  analysis,
  warnings,
}: {
  analysis: FileAnalysis | null;
  warnings: string[];
}) {
  if (!analysis) {
    return (
      <section className="rounded-xl border border-[var(--rule)] bg-[var(--paper-raised)] p-5">
        Select a file to read its hunks.
      </section>
    );
  }

  const { file } = analysis;

  return (
    <section className="min-w-0 rounded-xl border border-[var(--rule)] bg-[var(--paper-raised)]">
      <div className="border-b border-[var(--rule)] px-4 py-3">
        <h2 className="truncate font-mono text-sm">{file.displayPath}</h2>
        <p className="text-sm text-[var(--ink-soft)]">
          {file.change} {file.kind} file
          {file.oldPath !== file.newPath ? `, ${file.oldPath} to ${file.newPath}` : ""}
        </p>
      </div>
      {warnings.length > 0 ? (
        <p className="border-b border-[var(--rule)] px-4 py-2 text-sm text-[var(--high)]">{warnings[0]}</p>
      ) : null}
      {file.binary ? (
        <p className="p-4 text-sm text-[var(--ink-soft)]">This file is binary, so there is no textual hunk to show.</p>
      ) : file.hunks.length === 0 ? (
        <p className="p-4 text-sm text-[var(--ink-soft)]">No textual hunks were recorded for this file.</p>
      ) : (
        <div className="overflow-auto">
          {file.hunks.map((hunk) => (
            <div key={hunk.header} className="border-b border-[var(--rule)] last:border-b-0">
              <p className="bg-[var(--paper)] px-4 py-2 font-mono text-xs text-[var(--ink-soft)]">{hunk.header}</p>
              <table className="w-full border-collapse font-mono text-xs">
                <tbody>
                  {hunk.lines.map((line, index) => (
                    <tr
                      key={`${hunk.header}-${index}`}
                      className={
                        line.kind === "add"
                          ? "bg-[var(--add-bg)]"
                          : line.kind === "del"
                            ? "bg-[var(--del-bg)]"
                            : ""
                      }
                    >
                      <td className="w-12 select-none px-2 py-0.5 text-right text-[var(--ink-soft)]">
                        {line.oldLine ?? ""}
                      </td>
                      <td className="w-12 select-none px-2 py-0.5 text-right text-[var(--ink-soft)]">
                        {line.newLine ?? ""}
                      </td>
                      <td className="w-6 px-1 py-0.5">
                        {line.kind === "add" ? "+" : line.kind === "del" ? "−" : line.kind === "meta" ? "\\" : " "}
                      </td>
                      <td className="whitespace-pre-wrap px-2 py-0.5">{line.text}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

function FindingsPane({ report }: { report: ReviewReport }) {
  return (
    <aside className="rounded-xl border border-[var(--rule)] bg-[var(--paper-raised)] p-4">
      <h2 className="font-serif text-2xl">Findings</h2>
      <p className="mt-1 text-sm text-[var(--ink-soft)]">
        {report.totals.files} files, +{report.totals.additions} −{report.totals.deletions}, {report.totals.findings} findings
      </p>
      {report.findings.length === 0 ? (
        <p className="mt-4 text-sm text-[var(--ink-soft)]">No deterministic findings. Still read the patch.</p>
      ) : (
        <ul className="mt-4 space-y-3">
          {report.findings.map((finding) => (
            <li key={finding.id} className="border-t border-[var(--rule)] pt-3 first:border-t-0 first:pt-0">
              <p className={`text-xs font-medium ${severityClass(finding.severity)}`}>
                {finding.severity}
              </p>
              <p className="mt-1 text-sm font-medium">{finding.title}</p>
              <p className="mt-1 font-mono text-xs text-[var(--ink-soft)]">
                {finding.path}
                {finding.line ? `:${finding.line}` : ""}
              </p>
              <p className="mt-1 text-sm text-[var(--ink-soft)]">{finding.detail}</p>
            </li>
          ))}
        </ul>
      )}
    </aside>
  );
}
