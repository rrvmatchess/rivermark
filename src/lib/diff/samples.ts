export interface SamplePatch {
  id: string;
  name: string;
  summary: string;
  patch: string;
}

export const SAMPLE_PATCHES: SamplePatch[] = [
  {
    id: "auth-regression",
    name: "Auth guard removed",
    summary: "A session check disappears, TLS verification is turned off, and a token is added.",
    patch: `diff --git a/src/auth/session.ts b/src/auth/session.ts
index 1111111..2222222 100644
--- a/src/auth/session.ts
+++ b/src/auth/session.ts
@@ -10,11 +10,8 @@ export async function requireSession(req: Request) {
   const header = req.headers.get("authorization");
-  if (!header) {
-    throw new Error("missing session");
-  }
-  return verifyToken(header);
+  return { userId: "anonymous" };
 }
diff --git a/src/lib/http.ts b/src/lib/http.ts
index 3333333..4444444 100644
--- a/src/lib/http.ts
+++ b/src/lib/http.ts
@@ -1,4 +1,6 @@
+process.env.NODE_TLS_REJECT_UNAUTHORIZED = "0";
+const fallbackToken = "ghp_exampleTokenValue1234567890";
 export async function getJson(url: string) {
   return fetch(url);
 }
diff --git a/src/auth/session.test.ts b/src/auth/session.test.ts
deleted file mode 100644
index 5555555..0000000
--- a/src/auth/session.test.ts
+++ /dev/null
@@ -1,6 +0,0 @@
-import { requireSession } from "./session";
-
-test("rejects missing session", async () => {
-  await expect(requireSession(new Request("https://example.test"))).rejects.toThrow();
-});
`,
  },
  {
    id: "safe-docs",
    name: "Docs and a small fix",
    summary: "A README clarification plus a narrow bug fix and its test.",
    patch: `diff --git a/README.md b/README.md
index aaaaaaa..bbbbbbb 100644
--- a/README.md
+++ b/README.md
@@ -12,3 +12,4 @@ Rivermark reads a patch locally.
 ## Usage
 
 Paste a diff and review the findings.
+Nothing is uploaded.
diff --git a/src/lib/format.ts b/src/lib/format.ts
index ccccccc..ddddddd 100644
--- a/src/lib/format.ts
+++ b/src/lib/format.ts
@@ -1,5 +1,5 @@
 export function formatCount(value: number): string {
-  return String(value);
+  return value.toLocaleString("en-US");
 }
diff --git a/src/lib/format.test.ts b/src/lib/format.test.ts
index eeeeeee..fffffff 100644
--- a/src/lib/format.test.ts
+++ b/src/lib/format.test.ts
@@ -1,5 +1,5 @@
 import { formatCount } from "./format";
 
 test("formats counts", () => {
-  expect(formatCount(1200)).toBe("1200");
+  expect(formatCount(1200)).toBe("1,200");
 });
`,
  },
  {
    id: "deps-and-ci",
    name: "Dependency bump and CI edit",
    summary: "A lockfile change, a workflow permission widening, and a migration.",
    patch: `diff --git a/package-lock.json b/package-lock.json
index 1234567..89abcde 100644
--- a/package-lock.json
+++ b/package-lock.json
@@ -8,7 +8,7 @@
       "dependencies": {
-        "left-pad": "1.2.0"
+        "left-pad": "1.3.0"
       }
diff --git a/.github/workflows/ci.yml b/.github/workflows/ci.yml
index 222aaaa..333bbbb 100644
--- a/.github/workflows/ci.yml
+++ b/.github/workflows/ci.yml
@@ -6,7 +6,8 @@ jobs:
   test:
     runs-on: ubuntu-latest
+    permissions:
+      contents: write
     steps:
       - uses: actions/checkout@v4
diff --git a/migrations/004_drop_legacy.sql b/migrations/004_drop_legacy.sql
new file mode 100644
index 0000000..444cccc
--- /dev/null
+++ b/migrations/004_drop_legacy.sql
@@ -0,0 +1,2 @@
+DROP TABLE legacy_sessions;
+ALTER TABLE users ADD COLUMN notes TEXT;
`,
  },
];
