# Project Pack Guide

A project pack defines the architecture shown by the wrapper: lanes, nodes,
positions, signals, assertion mappings, scenarios, and display text. The wrapper
handles server-side loading, validation-state display, diagram controls, and snapshots.

## Required Files

Copy `src/project-packs/template`, or use the
[generator](./PROJECT_PACK_GENERATOR.md), to create:

```text
src/project-packs/<pack-id>/
  architecture-model.ts
  assertion-map.ts
  scenarios.ts
  index.ts
```

Register the pack in `src/project-packs/registry.ts` and put its sample exports in
`samples/<pack-id>/node-red-exports`.

## Pack Contract

The TypeScript contract is [ProjectPack](../src/project-packs/types.ts).

| Fields | Contents |
| --- | --- |
| `id`, `badgeLabel`, `canvasTitle`, `canvasDescription` | Pack identity and introductory text |
| `principles`, `systems`, `nodes` | Boundary descriptions, lanes, and nodes |
| `allowedSignals`, `forbiddenSignals`, `scenarios` | Connections and negative scenarios |
| `buildRunOptions`, `getDefaultRun` | Run labels and initial selection |
| `getAssertionState`, `matchAssertion` | Assertion-to-node matching and coverage |
| `getScenarioForRun`, `getScenarioByCode` | Scenario lookup |
| Optional `defaultSelectedNodeId`, `translations` | Initial node and [localized display text](./I18N.md#project-pack-copy) |

## Adapt A Pack

1. Rename lane and node ids, labels, roles, and descriptions.
2. Replace example signals with the actual connections.
3. Map assertion stage names in `assertion-map.ts` and negative scenarios in `scenarios.ts`.
4. Review `canSee` and `mustNotSee` against the data each node handles.
5. Add matching sample exports and register the pack.
6. Set `NEXT_PUBLIC_PROJECT_PACK_ID=<pack-id>` in `.env.local`.
7. Run the [verification commands](../README.md#build-and-verify).

Roles and visibility lists describe the model; they do not enforce access
controls. Node-RED assertions supply the validation results.

## Assertion And Scenario Semantics

Use `getNodeAssertionState` from `src/lib/assertion-state.mjs` for derived coverage:

| Source results | Derived node |
| --- | --- |
| Any source fails | FAIL, retaining source failure messages |
| Every source passes | PASS |
| Missing assertions, missing references, cycles, or other incomplete coverage | UNKNOWN |

Direct assertions retain PASS / FAIL / UNKNOWN. Do not replace missing coverage
with PASS.

Use explicit negative metadata or a report status of `FAIL_EXPECTED` for expected
failures. Ordinary FAIL is not automatically a negative test. Match scenarios
using `run.id` and optional `run.scenario`; generated mappings also retain exact
`runIds`. See [Signals And Scenarios](./PROJECT_PACK_GENERATOR.md#signals-and-scenarios)
for matching precedence and ambiguity handling.

## Security Boundaries

Keep file loading server-side, `fs` / `path` out of client components, and
machine-specific paths out of display text. Do not expose the Node-RED admin UI
or admin API. See [SECURITY.md](../SECURITY.md).
