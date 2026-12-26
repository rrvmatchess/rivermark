# Contributing to Rivermark

Thanks for helping improve a local-first review desk.

## Setup

```bash
git clone https://github.com/rrvmatchess/rivermark.git
cd rivermark
npm install
npm run dev
```

## Before you open a pull request

1. Keep analysis in `src/lib/diff`. UI components should not reimplement parser or risk rules.
2. Add or update unit tests for parser, classification, and findings.
3. Run:

```bash
npm run lint
npm run typecheck
npm test
npm run build
```

4. If you change the review desk, run `npm run test:e2e` after installing Playwright browsers with `npx playwright install chromium`.

## Pull request notes

- Describe the user-facing change and the risk rule or parser case it affects.
- Include a sample patch when you add a detector.
- Do not add network calls that upload patch contents.
- Do not print secret values in findings, briefs, or tests.

## Reporting issues

Use the issue templates. Include a minimal patch that reproduces the problem, with secrets replaced by obvious fakes.
