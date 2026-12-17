# Source Release Contents

Distribute this repository as a GitHub source template, not an npm package.
Keep `private: true` in `package.json`.

## Include

| Files | Purpose |
| --- | --- |
| `LICENSE`, `THIRD_PARTY_NOTICES.md`, `SECURITY.md` | License, dependency notices, and security guidance |
| `README.md`, `README.ja.md`, `docs/` | Setup, usage, customization, and maintenance |
| `package.json`, `package-lock.json` | Scripts and dependency resolution |
| `.env.example` | Configuration example without credentials or personal paths |
| `.gitattributes`, `.gitignore`, public `AGENTS.md` | Repository conventions and contributor instructions |
| `components.json`, `.oxlintrc.json`, `next.config.ts`, `postcss.config.mjs`, `tsconfig.json`, `next-env.d.ts` | UI, lint, build, and type configuration |
| `src/app/`, `src/components/`, `src/lib/` | Application, UI, server-side loading, and shared helpers |
| `src/i18n/`, `src/project-packs/template/locales/` | Interface and pack translations |
| `src/styles/` | Theme defaults, overrides, and the light palette |
| `src/project-packs/template/`, `src/project-packs/generator-demo/`, registry and types | Included packs and their integration |
| `samples/template/`, `samples/generator-demo/` | Synthetic exports for both packs |
| `templates/node-red/assertion-report/` | Starter flow, snippets, and example exports |
| `scripts/`, `tests/` | Generator, registry helper, regression tests, and test helpers |

Include `.mjs` helpers with their `.d.mts` declarations, plus all test helpers and
fixtures. Keep `next-env.d.ts`, but exclude the `.next/` types it references;
Next.js generates those files.

The public `AGENTS.md` must retain the project stack and security boundaries
without requiring locally installed skills. The development repository may
keep its own local skill instructions; they are not part of the public source.

### Print/PDF And Screenshot Files

Include all eleven files below. Being present in the working directory does
not include an untracked file in a Git-based release.

```text
docs/images/sample-dark-en.png
docs/images/sample-dark-ja.png
src/components/architecture/architecture-layout.ts
src/components/architecture/architecture-print-dom.ts
src/components/architecture/architecture-print-model.ts
src/components/architecture/architecture-print-pages.tsx
src/components/architecture/architecture-print-report.tsx
src/components/architecture/architecture-print-scene.tsx
src/styles/architecture-print.css
tests/helpers/load-print.mjs
tests/print-report.test.mjs
```

Include the matching changes to `architecture-canvas.tsx`,
`architecture-controls.tsx`, `system-lane-header.tsx`, `src/app/globals.css`,
`src/i18n/messages.ts`, both READMEs and the print usage, theming and language
guides. Keep capture scripts, browser profiles and PDF proofs under ignored
`test-results/`; they are verification artifacts, not release files.

## Exclude

- Dependencies and generated output: `node_modules/`, `.next/`, `out/`, `.vercel/`, `.turbo/`, `coverage/`, `test-results/`, and `playwright-report/`.
- Environment files: exclude `.env` and `.env.*` except for the root `.env.example`.
- Logs and local snapshots: exclude `*.log`, `*.local.snapshot.json`, and `node_red_architecture_snapshot_*.json`. Check for renamed snapshots before sharing a ZIP.
- Local agent skills, their import record, skill-bundle tools, dependency licenses, and `skills-lock.json`.
- Generated license reports: `license-report.json` and the root `THIRD_PARTY_LICENSES.json`. Keep them local; they can contain installation paths.
- Temporary generated packs, locks, and backups covered by `.gitignore`.
- Empty duplicate license files and unused starter assets. The project license is `LICENSE`.

For distributions bundling dependencies, review and include applicable license
texts separately. See [Third-Party Notices](../THIRD_PARTY_NOTICES.md).

## Transfer To A New Public Repository

Prepare a fresh folder containing only the reviewed files above. Copy hidden
files such as `.env.example` and `.gitignore` too.
Keep the file inventory, checksums and verification records outside that folder.
Do not copy the original repository directory wholesale.

The transfer folder and any source ZIP must contain no `.git` directory, Git
history, local settings, installed dependencies or verification artifacts.
Check the actual ZIP contents, including hidden files, and verify an extracted
copy with the [Build And Verify](../README.md#build-and-verify) commands. Review
any intentionally failing samples as test data, not installation failures.

When the destination repository is ready, import only this clean source folder
and start a new history. Use a GitHub account name and GitHub noreply address
for both author and committer. Do not push the old branch, tags or history, and
do not make the existing private repository public as a shortcut. If the new
repository already has files, reconcile them rather than force-pushing.

Before publishing, review the destination's file list and first commit identity,
then check that both README screenshots render. A history-free copy does not
remove personal information from the original repository's history. Keep the
original repository private unless that history is reviewed separately.

## Before Committing

Review tracked changes and new files:

```bash
git status --short --untracked-files=all
git ls-files --others --exclude-standard
git diff --stat
```

Stage reviewed files explicitly, then check the proposed commit:

```bash
git diff --cached --name-status
git diff --cached --check
```

Untracked files are not included in a GitHub template; ignored files that are
already tracked remain in Git. Run [Build And Verify](../README.md#build-and-verify)
on the selected source. Complete the security, dependency, and Git-history
checks separately before publishing.

## Lint Compatibility

The lint command runs Oxlint and `scripts/lint/compat.mjs`, using the existing
TypeScript parser. No ESLint runtime or shadcn CLI is needed. Application runtime
dependencies and Node-RED access boundaries are unchanged.

The migration baseline enabled 86 rules for TSX and 82 for MJS. Oxlint covers
80 named TSX rules; the four TS-only core rules stay in a file override. Explicit
rules preserve severity/options without enabling unrelated default categories.
Source enumeration includes declarations, scripts, tests and root configuration;
generated/local artifacts and Node-RED Function-node bodies are excluded.

| Former rule | Replacement |
| --- | --- |
| `react/jsx-uses-react` | Native JSX usage tracking; fixtures check React imports are not falsely unused. |
| `react/jsx-uses-vars` | Native usage tracking; JSX-only component usage and truly unused variables are tested. |
| `react/no-deprecated` | AST check for the baseline deprecated React/ReactDOM APIs, imports, require bindings and lifecycle methods. Alias handling also catches names the old rule missed; unrelated shadowed objects are not React APIs. |
| `react-hooks/config` | Fixed valid native compiler options. Configuration guards reject custom React Compiler/Babel settings pending review. |
| `react-hooks/gating` | The current profile does not use gating. A gating configuration fails the guard instead of being silently ignored. |
| `@next/next/no-location-assign-relative-destination` | AST check for global location assign/href, static prefixes and preceding writes; external URLs and shadowed globals remain allowed. |

This is a fixed lint profile, not support for arbitrary React Compiler options.
Custom compiler settings or gating require a compatibility review and new tests.
Do not disable the guards or retain old JS plugins solely to silence diagnostics;
their peer/transitive dependencies can reintroduce the removed tools.

`tests/lint-compat.test.mjs` covers the six differences, representative native
rules, syntax/namespace distinctions and CSS state variants. Code fixtures are
JSON data, copied to a separate temporary workspace for native linting. Tests
assert files were actually inspected and distinguish warning-only exit 0 from
error exit 1. Run them through `npm test`; keep `npm run typecheck` separate.

When updating Oxlint, React, Next.js or compiler configuration, rerun the fixtures
and review rule options as well as names. Before release, run both audits and
license summaries, the full [Build And Verify](../README.md#build-and-verify)
commands, and production-only startup/API checks. Browser checks cover menus,
detail sheets, focus return, tabs/orientation, snapshots, English/Japanese,
desktop/narrow layouts and both bundled palettes.

Rollback is per change: restore CSS with its matching import/dependency, or
restore the lint command/configuration with its matching manifest and lockfile.
Do not reset unrelated worktree changes. This replaces dependency paths rather
than claiming an upstream vulnerability was patched.

### Migration Verification (2026-11-03)

Verified from an isolated source copy without local environment files, on
Windows with Node.js 22.21.0 and npm 10.9.4:

| Check | Result |
| --- | --- |
| Clean install, unit tests, lint, types, production build | Passed; 136 tests, including 48 lint/CSS checks; 95 linted files |
| Full and production-only npm audits | 0 affected packages in both |
| Installed license inventories | No unknown licenses; third-party notices updated |
| Compiled state/orientation CSS | All 53 baseline rules retained |
| Browser smoke | Both palettes, English/Japanese, desktop/narrow layouts, menus, detail sheets, focus return, snapshots, scrolling and vertical-tab keyboard operation passed |
| Production-only install and startup | Page, CSS and API passed; security integration passed; no development packages auto-installed; temporary UI probe absent |

The first production-only integration attempt exceeded its startup readiness
window. Explicit startup and an unchanged rerun passed. Cold-start timing and
Linux execution remain unverified; this record is not a release-wide guarantee.

## README First-Run Check (2026-11-03)

An agent walkthrough used Windows PowerShell 5.1, with Node.js 22.21.0 and npm
10.9.4 already installed. A ZIP-equivalent archive of the reviewed public source
was extracted outside the repository, into a path containing spaces. No Git
metadata, installed dependencies, build output or local environment files were
copied. Only the revised README startup steps were needed to display samples.

| Check | Result |
| --- | --- |
| `node --version`, `npm.cmd --version`, normal `npm.cmd install` | Passed; 147 packages added, 0 audit findings, lockfile unchanged |
| `npm.cmd run dev -- --hostname 127.0.0.1` | Passed with Turbopack, without Node-RED, Docker or `.env.local` |
| Browser completion | Diagram and three runs visible; PASS and intentional FAIL, English/Japanese switching worked; no console errors |
| Recovery and restart | `npm.cmd` worked under a process-local Restricted execution policy; a reserved port 3000 caused fallback to 3001 and its Local URL worked; Ctrl+C plus Windows confirmation stopped the server; restart needed no reinstall |

The walkthrough added source-download and terminal instructions, OS-specific
commands, success criteria, stopping/restarting, and common failure recovery to
both READMEs. Runtime code and dependencies were not changed.

At the time of this walkthrough, the development console reported React Flow's
attribution warning because `hideAttribution` was enabled. The walkthrough did
not change that setting; the current version displays the attribution. See the upstream
[ProOptions documentation](https://reactflow.dev/api-reference/types/pro-options).

Limits: the Node.js installer, a live GitHub download, macOS/Linux execution,
and an independent first-time user's comprehension were not tested. This is a
reproducible command/browser check, not a novice usability study.

## Print/PDF Verification (2026-11-04)

Print / PDF is a Level 3 client-side report change. It reuses the installed
React Flow components with a separate provider and freezes the selected run,
localized pack and language. JSON snapshots, runtime APIs and server-side file
access are unchanged. No package was added; the manifest, lockfile and
`private: true` were preserved.

The diagram uses measured node, lane, route and label bounds with one uniform
scale. A tiny scene host prevents Chromium's automatic whole-document shrinking;
layout containment prevents unscaled coordinates from adding blank pages.
Details flow independently after page 1, with repeating table headers and full
failure text. These layout boundaries are covered by unit and PDF checks.

Verification used an isolated source copy without local environment files,
Windows, Node.js 22.21.0 and npm 10.9.4. Chrome 156.0.8078.80 and Edge
156.0.4314.58 used fresh headless profiles and synthetic exports only. The user
approved headless printing after native browser automation was unavailable.

| Check | Result |
| --- | --- |
| Unit tests, lint, typecheck, production build | Passed: 152 tests and 103 linted files |
| Production security integration | Passed; legitimate sample loading and no header-directed server requests |
| Production PDF output | Chrome: English/Japanese, A4/A3, 1400px/390px, long failures and snapshot-only; Edge: A4/A3 |
| Window-independent geometry | All 11 nodes, lane backdrops, paths and labels fit page 1; desktop/narrow placement matched |
| Pagination | A4 samples: 5 pages; A3 samples: 4; long Japanese/unbroken text with 28 additional assertions: 20; complete message end markers retained |
| Large-coordinate proof | Wide/tall diagrams with negative coordinates fit page 1 without extra blank pages in the isolated development fixture |
| Lifecycle and accessibility | Early Escape, timeout/retry, thrown print error, repeated requests, title/focus restoration, fullscreen and both bundled palettes passed |
| Live state | Run, route filters and viewport preserved after closing; zoomed live view did not affect report geometry |

All generated PDFs were rendered page by page and checked for missing content,
blank pages and text outside the printable margins. Verification artifacts stay
under ignored `test-results/print-pdf/`; the fixture route is not in the source
or final production build.

Limits: PDF layout was verified through real headless browser output. Native
print/save dialogs and actual user cancellation were not automated; completion
events were simulated for lifecycle tests. Other browsers, OSes and physical
printers remain unverified. Browser settings can override paper CSS. Very large
graphs retain their layout but may have small text; use A3 and inspect the preview.
See [Print / PDF usage](./TEMPLATE_USAGE.md#print--pdf).

Rollback can remove the print action, report components and scoped styles while
retaining the shared layout helpers. No snapshot or server-data migration is needed.
