# Rivermark

**Read the risky hunks first.**

Rivermark is a local-first patch review desk. Paste a git diff, drop a GitHub `.diff` or `.patch` file, and it ranks changed files, flags deterministic risk signals, and writes a review brief. The patch never leaves the browser.

[![CI](https://github.com/rrvmatchess/rivermark/actions/workflows/ci.yml/badge.svg)](https://github.com/rrvmatchess/rivermark/actions/workflows/ci.yml)

[Live app](https://rivermark-pi.vercel.app) · [Report a bug](https://github.com/rrvmatchess/rivermark/issues) · [Roadmap](ROADMAP.md)

## Why this exists

A pull request can change forty files. `git diff` shows every line and still leaves the reviewer to decide where to start. Existing review desks often need a local checkout, a CLI, or an agent session. Rivermark works from the patch itself, on a locked-down machine, a tablet, or a borrowed laptop.

It does not replace human review. It gives the review an order.

## Features

- Parse unified diffs, including GitHub `.diff` and `.patch` files
- Classify files as source, test, docs, config, CI, lockfile, migration, generated, or binary
- Rank files by deterministic risk rules
- Flag credential-shaped additions without printing the secret value
- Catch TLS verification disables, wildcard CORS, CI edits, migrations, deleted tests, and source changes with no test file
- Keep a per-patch review checklist in local storage
- Copy a markdown review brief
- Light and dark themes
- Sample patches for a first run

## Quick start

```bash
git clone https://github.com/rrvmatchess/rivermark.git
cd rivermark
npm install
npm run dev
```

Open [http://localhost:3456](http://localhost:3456).

No environment variables are required. See [`.env.example`](.env.example).

## Usage

1. Copy a diff with `git diff` or download the `.diff` / `.patch` from a GitHub pull request.
2. Paste it into Rivermark, or open the file.
3. Read files in the suggested order. Check them off as you go.
4. Copy the review brief into the pull request or your notes.

You can also start from one of the built-in samples.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the local app |
| `npm run lint` | Run ESLint |
| `npm run typecheck` | Generate Next.js route types and run the TypeScript compiler |
| `npm test` | Run unit tests |
| `npm run test:e2e` | Run Playwright browser tests |
| `npm run build` | Create a production build |

## Architecture

Rivermark is a Next.js App Router application. All analysis runs in the browser.

```
src/lib/diff/parse.ts      unified diff parser
src/lib/diff/classify.ts   path classification
src/lib/diff/secrets.ts    credential-shaped detectors
src/lib/diff/risk.ts       deterministic risk rules
src/lib/diff/analyze.ts    report assembly and review order
src/lib/diff/brief.ts      markdown brief renderer
src/components/            review desk UI
```

The parser, classifier, and risk engine are plain TypeScript modules. They have no network access.

## Privacy

- Patches are read with the File API or from the textarea.
- Rivermark does not upload patch contents.
- Theme and checklist state stay in `localStorage`.
- Review briefs omit secret values. They still contain file paths, so treat a brief as internal unless you have reviewed it.

## Limitations

- Heuristics miss secrets that have no recognizable shape.
- Rivermark does not execute code, run tests, or inspect the rest of the repository.
- Binary files are listed, not rendered.
- Combined diffs and some exotic rename formats may parse incompletely. Warnings appear when that happens.
- A clean report is not a security audit.

## Troubleshooting

**"No unified diff headers were found."**  
The text is not a unified diff. Use `git diff`, or download the patch from the pull request.

**The file list is empty after opening a file.**  
Confirm the file is text and uses `diff --git` or `---` / `+++` headers.

**The brief did not copy.**  
The browser blocked clipboard access. Select the findings and copy them manually, or allow clipboard permission for the site.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). Please follow the [Code of Conduct](CODE_OF_CONDUCT.md).

## Security

See [SECURITY.md](SECURITY.md). Do not paste live production secrets into a shared screenshot of the review desk.

## License

[MIT](LICENSE)
