# Architecture Viewer for Node-RED

[English](./README.md) / [日本語](./README.ja.md)

Architecture Viewer is an independent project and is not endorsed by or affiliated with Node-RED or the OpenJS Foundation.
Node-RED is a trademark of the OpenJS Foundation.

Review Node-RED validation results on an architecture diagram. See each node's
PASS / FAIL / UNKNOWN state, then open its details to read the corresponding
checks and failure messages. Node-RED runs the checks; this Next.js app displays
the saved results.

![Dark-mode fullscreen diagram of the bundled sample, with four lanes, eleven nodes, and an intentional FAIL on Relay Mesh.](./docs/images/sample-dark-en.png)

Bundled negative-test sample in dark mode, shown fullscreen. Relay Mesh intentionally shows FAIL.

Sample data is included. [Try the sample](#quick-start) without running Node-RED
or setting up Docker.

## How It Differs From Automatic Code Diagrams

If the goal is to discover function calls or file dependencies from source code,
use a code-analysis diagram tool. This app serves a different purpose: reviewing
validation results against an architecture you define.

Define the diagram yourself, or generate a draft from validation reports and
review it. The app does not analyze an entire codebase or reconstruct actual
Node-RED wiring. You choose which processing roles, data boundaries, and
allowed or forbidden routes belong in the diagram.

## When To Use It

| Task | How the app helps |
| --- | --- |
| Review a design | Show processing roles, data boundaries, and allowed or forbidden routes alongside validation results. |
| Investigate a failed check | Inspect the node's rule and failure messages. PASS means passed, FAIL means failed, and UNKNOWN means the available results or mappings are insufficient to determine its state. |
| Review normal and negative tests | Switch between saved runs on the same diagram without changing its defined layout. This is not an automatic run-diff tool. |
| Explain and share results | Save the whole diagram and validation details through [Print / PDF](./docs/TEMPLATE_USAGE.md#print--pdf), or save the view as a JSON snapshot, without sharing the Node-RED admin UI. |

Route and data-visibility definitions describe the design; they do not enforce
access controls. The displayed results depend on the checks supplied by Node-RED,
not on an independent security assessment by this app.

## Quick Start

### 1. Install Node.js

Install a supported **LTS** release of [Node.js](https://nodejs.org/en/download)
(22.12 or later), including npm. Reopen your terminal after installing it.

### 2. Download And Open The Project

On this repository's GitHub page, choose **Code > Download ZIP**, then extract
the ZIP. Open the extracted folder containing `package.json` and
`package-lock.json`, not the ZIP itself or its parent folder. Git is not required.

On Windows, open that folder in File Explorer, type `powershell` in the address
bar, and press Enter. On macOS/Linux, open Terminal and run `cd "<project-folder>"`,
replacing `<project-folder>` with the path to the extracted project folder.

### 3. Install Dependencies And Start

Run one line at a time. The first two commands check that Node.js and npm are
available; Node.js must meet the requirement above. Installation needs an
internet connection. Wait for `install` to finish and the command prompt to
return before starting the server.

**Windows PowerShell**

```powershell
node --version
npm.cmd --version
npm.cmd install
npm.cmd run dev
```

**macOS / Linux**

```bash
node --version
npm --version
npm install
npm run dev
```

No `.env.local` or Node-RED setup is needed for the included sample.

### 4. Open The Dashboard

Keep the terminal open. When it shows `Ready`, open the **Local** URL printed
there, normally [http://127.0.0.1:3000](http://127.0.0.1:3000). If port 3000 is
in use, the server may choose another port; use the printed URL.
The first page request may take longer while development files are compiled.

Setup is complete when the diagram and three sample runs appear in the run
selector. The default `template` pack includes one PASS run and two intentionally
failing negative tests from `samples/template/node-red-exports`; their FAIL
status is not an installation error.

Use **Language / 言語** to switch between English and Japanese.
See [Template Usage](./docs/TEMPLATE_USAGE.md) for filters, fullscreen, snapshots,
and Print / PDF.

Press **Ctrl+C** in the terminal to stop. If Windows asks `Terminate batch job
(Y/N)?`, enter `Y`. To start again, open a terminal in the same folder and rerun
the `dev` command for your OS; no reinstall is needed.
The `dev` and `start` scripts listen on `127.0.0.1` by default. The API has no
authentication; do not expose it to a network without appropriate access controls.
This is not a public deployment guide.

### Troubleshooting

| Symptom | What to do |
| --- | --- |
| `node` or npm is not recognized | Install Node.js with npm, then reopen your terminal. |
| PowerShell says `npm.ps1` cannot be loaded | Use `npm.cmd` as shown above; do not change the execution policy. |
| `ENOENT` / cannot open `package.json` | Open a terminal in the extracted folder that contains `package.json`. |
| `EBADENGINE` / unsupported Node.js version | Install a supported LTS release meeting the minimum version, reopen the terminal, and retry installation. |
| The browser cannot connect | Keep `dev` running, wait for `Ready`, and use its printed **Local** URL, including the port. |

## Use Your Own Data

Trying the sample needs no configuration. To show your own results, prepare
validation JSON, create the diagram settings, and configure the export source.

### 1. Prepare Validation Results

This app reads validation-report JSON containing checks and their results,
such as `assertionReport`. A flow JSON exported from the Node-RED editor is a
different format and cannot be used as the validation report.

The files have different roles:

| File | Role |
| --- | --- |
| Validation-report JSON | Checks and results produced by a Node-RED flow |
| Diagram settings (project pack) | Lanes (groups of nodes), node positions, routes, and mappings between checks and nodes |
| Visual snapshot JSON | A saved diagram view and its normalized run data |

If your flow does not yet emit compatible JSON, start with the
[Node-RED assertion template](./docs/NODE_RED_ASSERTION_TEMPLATE.md).
For a small JSON example you can save and display, see
[Your Validation JSON](./docs/YOUR_VALIDATION_JSON.md#english).

Create a directory outside this repository, for example `../node-red-exports`,
and put your compatible validation reports there. If you need a directory inside
the repository, `local-data/` is Git-ignored. Ignore rules do not untrack files
already committed; review tracked files and history before publishing.

### 2. Create The Diagram Settings

A project pack defines what the diagram shows and how checks map to nodes.
To generate a draft from the reports above, run this in Windows PowerShell:

```powershell
npm.cmd run generate:pack -- --id my-project --name "My Project" --exports ..\node-red-exports
```

Review the generated lanes, roles, data visibility lists, routes, and negative-test
scenarios against the actual flow. Generated routes are placeholders, not
recovered wiring. See the [generator guide](./docs/PROJECT_PACK_GENERATOR.md) for
registration and regeneration.
Generated pack files can contain names and other information from your reports;
review them before committing or sharing them.

Alternatively, copy `src/project-packs/template` and follow the
[Project Pack Guide](./docs/PROJECT_PACK_GUIDE.md). The included `generator-demo`
pack provides a smaller generated example with its own samples.

### 3. Configure The Export Source

Copy [.env.example](./.env.example) to `.env.local` and set the pack and export
directory for your project. For the `my-project` example above:

```dotenv
NEXT_PUBLIC_PROJECT_PACK_ID=my-project
NODE_RED_EXPORT_DIR=../node-red-exports
NODE_RED_SAMPLE_EXPORT_DIR=
```

Use your generated pack id and report directory, then stop and restart the
development server. File access stays server-side in `/api/runs`. Relative
directories resolve from the repository root. See
[Directory Resolution](./docs/NODE_RED_EXPORT_SCHEMA.md#directory-resolution)
for fallback order and loading limits.

## Guides

| Task | Guide |
| --- | --- |
| Use the diagram, save a view, or print a report | [Template Usage](./docs/TEMPLATE_USAGE.md) |
| Build or adapt a project pack | [Project Pack Guide](./docs/PROJECT_PACK_GUIDE.md) |
| Generate a pack from exports | [Project Pack Generator](./docs/PROJECT_PACK_GENERATOR.md) |
| Write compatible export JSON | [Export Schema](./docs/NODE_RED_EXPORT_SCHEMA.md) |
| Set up a starter Node-RED flow | [Assertion Template](./docs/NODE_RED_ASSERTION_TEMPLATE.md) |
| Add translations | [Interface Languages](./docs/I18N.md) |
| Change colors, fonts, and spacing | [Theming](./docs/THEMING.md) |
| Prepare a source release | [Release Contents](./docs/RELEASE_CONTENTS.md) |

## Build And Verify

In Windows PowerShell, use `npm.cmd` in place of `npm` below.

```bash
npm test
npm run lint
npm run typecheck
npm run build
npm run test:integration
```

Build before running the integration test; it starts its own local production
server. Unit tests use temporary workspaces rather than modifying repository packs.

Lint runs Oxlint plus AST compatibility checks. Rule coverage, the fixed React
Compiler profile, and regression checks are documented in
[Lint Compatibility](./docs/RELEASE_CONTENTS.md#lint-compatibility).

This is a GitHub source template, not an npm package. Keep `private: true` in
`package.json`.

## Security Boundaries

- Do not expose the Node-RED admin UI or admin API publicly.
- Keep local export loading and `fs` / `path` imports server-side.
- Do not commit `.env.local`, credentials, or machine-specific paths.
- Snapshot import/export and Print / PDF run in the browser. Review validation reports, snapshots, and PDFs for sensitive data before sharing them.

See [SECURITY.md](./SECURITY.md).

## License

MIT

## Third-Party Notices

[THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md)
