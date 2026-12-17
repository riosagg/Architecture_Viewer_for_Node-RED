# Security Notes

- Do not expose the Node-RED admin UI or admin API publicly.
- Keep local export loading server-side only.
- Do not commit `.env.local`.
- Do not commit secrets or local filesystem paths.
- Keep real validation reports outside the repository when possible. `local-data/`
  is ignored, but ignore rules do not remove files already tracked by Git.
- Review generated project packs for information derived from private inputs before sharing them.
- The `dev` and `start` scripts bind to `127.0.0.1` by default. The API has no
  authentication. Keep it local or put the viewer and its API behind access controls.
- Report summaries can include identifiers and failure messages. Use a trusted
  export directory and review snapshots and PDFs before sharing them.

## Reporting A Vulnerability

Open the [GitHub security advisories page](https://github.com/riosagg/Architecture_Viewer_for_Node-RED/security/advisories)
and select **Report a vulnerability** to report it privately. Do not report
vulnerabilities in public issues or include credentials or private reports.

## Dependency Audits

Check both the full dependency tree and production dependencies:

```bash
npm audit
npm audit --omit=dev
```

### Lint Toolchain Migration (2026-11-03)

The migration introduced Oxlint plus TypeScript AST compatibility checks. At the
time, full and production-only npm audits both reported 0 affected packages.
The old ESLint/shadcn CLI dependency paths, including minimatch and deepmerge,
are absent; this removes those paths rather than patching the upstream packages.
Recheck on dependency changes and before publishing.

The fixed React Compiler lint profile rejects custom compiler/gating settings
pending compatibility review. See [Lint Compatibility](./docs/RELEASE_CONTENTS.md#lint-compatibility)
for the six rule differences, regression tests, and rollback guidance.

### Previous Review, Before Toolchain Migration (2026-11-03)

The pre-migration lockfile reported 21 affected package entries (19 moderate,
2 low), originating from the two advisories below; production-only reported
none. This historical record describes removed tools, not the current tree.

| Package | Dependency path | Status |
| --- | --- | --- |
| `minimatch` 3.1.5 / 10.2.6 | ESLint and its plugins / TypeScript tooling; `shadcn` -> `ts-morph` | [GHSA-g3hv-75wg-m249](https://github.com/advisories/GHSA-g3hv-75wg-m249). Fixed in 11.0.1+, outside the current parents' declared dependency ranges. |
| `deepmerge` 4.3.1 | `shadcn`, directly and through `@shadcn/registry` | [GHSA-gcqx-w48m-w2h4](https://github.com/advisories/GHSA-gcqx-w48m-w2h4). No published patched version at review time. |

The minimatch advisory describes pattern amplification at `optimizationLevel >= 2`.
The inspected 10.2.6 callers used the default level of 1; the 3.1.5 implementation
has no such optimizer. This narrows the observed exposure, but does not resolve
the audit warning. A blanket override to 11.x would also replace the callable
CommonJS API expected by older consumers and change matching behavior; see the
[upstream API and implementation notes](https://github.com/isaacs/minimatch/blob/v11.0.4/README.md).

These paths were development-only and were not used by the server-side export
loader. If upstream CLI tools are used separately, use reviewed inputs and
trusted registries. Build with development dependencies installed, then omit
them from a production-only installation.

At that review the findings remained unresolved, not accepted as harmless.
The migration subsequently removed their dependency paths. Do not downgrade
packages or force cross-major overrides merely to silence audit output.

The previous lint stack used [end-of-life ESLint 9](https://eslint.org/version-support/).
Several plugins did not declare ESLint 10 support; upgrading ESLint alone still
left the minimatch advisory. That stack has now been removed.
