# Project Pack Generator

Generate a draft architecture pack from Node-RED assertion-report exports.
Nodes follow assertion stages; roles, visibility lists, and connections need
review against the actual flow.

## Run It

```powershell
npm.cmd run generate:pack -- --id my-project --name "My Project" --exports ..\node-red-exports
```

To use tab and group names from a Node-RED flow as lane definitions, add `--flow`:

```powershell
npm.cmd run generate:pack -- --id my-project --name "My Project" --flow ..\flows.json --exports ..\node-red-exports
```

The generator writes `index.ts`, `architecture-model.ts`, `assertion-map.ts`, and
`scenarios.ts` under `src/project-packs/<project-id>/`.
Keep private reports and flows outside the repository where possible, or use the
Git-ignored `local-data/` directory. Generated packs can contain information
derived from those inputs; review them before committing or sharing them.

## Safe Regeneration

Ids must use lowercase letters, numbers, and hyphens, starting with a letter or
number. `types`, `registry`, and names that collide with sibling module files
are rejected, even with `--force`.

Existing pack directories are not overwritten by default. Prefer a new `--id`
when comparing alternatives. To replace a pack:

```bash
npm run generate:pack -- --id my-project --name "My Project" --exports ../node-red-exports --force
```

`--force` moves the entire old directory, including custom files, to
`.project-pack-backups/<id>-<timestamp>-<unique-id>`. This Git-ignored backup is
not merged into the new pack or deleted automatically. Review hand edits before
using the replacement.

The generator prepares files before installation and uses a temporary registry
file for replacement. A registry-write failure rolls the pack back. Unsupported
registry layouts are left unchanged; follow the printed manual steps instead.

Interrupted runs may leave ignored `src/project-packs/tmp-*` files or
`tmp-generation.lock`. Confirm that no generator is running before removing a
stale lock.

## What It Reads

Every regular `.json` file in `--exports` is passed to the same
`src/lib/node-red-normalizer.mjs` used by the runtime loader. Unsupported JSON
stops generation before an existing pack is replaced. Accepted report shapes,
nested assertions, and duplicate-stage rules are described in the
[Export Schema](./NODE_RED_EXPORT_SCHEMA.md#normalized-run-summary).

## Nodes And Lanes

A leading `Assert` is removed from each assertion stage name. The remaining name
becomes the node title and a snake_case id: `Assert Payment Adapter` becomes
`payment_adapter`.

Colliding ids receive numeric suffixes checked against all allocated ids,
including natural numeric suffixes. Allocation is deterministic for identical
inputs and order. Flow-derived lane ids use the same rule; display-only lane
header ids are allocated separately from real nodes.

Existing packs are not changed by this rule. If an older pack has duplicate
ids, back it up, regenerate deliberately, and review hand edits and snapshots
that used the ambiguous ids.

Without usable `--flow` tab or group names, the generator uses four lanes:

| Lane | Matching keywords |
| --- | --- |
| Source Boundary | source, input, package, upload |
| Processing Boundary | gateway, processor, receipt, payment, bridge |
| Trust / Policy Boundary | entitlement, key, policy, auth, rule |
| Delivery / Client Boundary | store, relay, client, viewer, runtime, output |

Node ids are matched to lane keywords. Unmatched nodes are assigned by their
index across the available lanes. With `--flow`, keywords come from the lane names.

## Signals And Scenarios

Allowed signals connect neighboring generated nodes as placeholders. Their types
cycle through `content`, `control`, `assertion`, `policy`, and `delivery`; the
generator does not reconstruct actual Node-RED wiring.

A run is treated as negative when it has `isNegativeTest: true`, a report status
of `FAIL_EXPECTED`, or a separated `NEG` / `negative` marker in its scenario,
flow, run id, filename, or inspection stage. Ordinary FAIL is not enough.

The first failing assertion supplies the scenario node. A placeholder forbidden
signal connects it to a likely neighbor. Repeated named scenarios share a mapping,
and exact run ids are retained so generic flow names remain selectable.

Run labels and forbidden-path selection use the same matching order:

1. Exact run ids.
2. Explicit full scenario codes.
3. Bounded full-code occurrences in run metadata.
4. Short codes.

A level must identify one scenario. Ambiguous matches remain unspecified rather
than selecting the first entry; for example, a shared `NEG_TOKEN` prefix cannot
choose between `NEG_TOKEN_REUSE` and `NEG_TOKEN_LEAK`.

## Register The Pack

Automatic registration requires development dependencies and an explicit
`Record<string, ProjectPack>` registry. The TypeScript parser preserves runtime
import aliases and ignores text inside comments.

Type-only imports of the pack or conflicting bindings require manual registration.
Registry types that are narrow, aliased, inferred, or intersections are also left
unchanged. The pack is still generated; the terminal explains why registration
was skipped. The generator does not widen user-defined types.

Add the suggested import and entry, checking for existing names:

```ts
import { myProjectProjectPack } from "./my-project";

export const projectPackRegistry: Record<string, ProjectPack> = {
  "my-project": myProjectProjectPack,
  template: templateProjectPack,
};
```

Use a unique alias if the suggested name is taken.

## Select The Pack

```powershell
$env:NEXT_PUBLIC_PROJECT_PACK_ID = "my-project"
npm.cmd run dev
```

For later sessions, save the setting in `.env.local`; do not commit that file.
Review the generated model using the [Project Pack Guide](./PROJECT_PACK_GUIDE.md)
and run the [verification commands](../README.md#build-and-verify).
