# Node-RED Export Schema

The wrapper reads saved JSON exports, not the Node-RED admin API. This example
contains one passing assertion; other nodes need their own assertion mappings.

```json
{
  "exportedAt": "2026-06-13T12:00:00.000Z",
  "flow": "Template Validation",
  "runId": "example_pass_001",
  "finalInspect": {
    "stage": "Final Assertion Report",
    "assertionReport": {
      "total": 1,
      "passed": 1,
      "failed": 0,
      "status": "PASS",
      "failures": []
    }
  },
  "payload": {
    "mode": "Standard processing path",
    "events": [],
    "assertions": [
      {
        "stage": "Assert Source Packager",
        "pass": true,
        "rule": "Source artifacts are packaged before entering shared ingress.",
        "failures": []
      }
    ]
  }
}
```

## Normalized Run Summary

The runtime loader and generator share `src/lib/node-red-normalizer.mjs`.

| Fields | Contents |
| --- | --- |
| `id`, `fileName`, `flow`, optional `scenario`, `mode` | Run identity and labels |
| `exportedAt` | Valid timestamp, or null |
| `status`, `isNegativeTest` | PASS / FAIL / UNKNOWN and negative-test context |
| `totalAssertions`, `passedAssertions`, `failedAssertions` | Assertion counts |
| `failureCount`, `stageCount` | Failure count and number of payload events |
| `assertionStages` | Items with `stage`, `pass` (true, false, or null), `rule`, and `failures` |

Assertions can appear in top-level `assertions`, `payload.assertions`, or
`finalInspect.assertionReport`. Nested collections under `assertions`, `stages`,
`results`, `items`, and stage-bearing `failures` are traversed. Stage-name aliases
are `stage`, `name`, `assertion`, `title`, and `label`.

Report or group labels do not create node coverage, and empty collections do not
invent a passing stage. Leaf assertion aliases retain their failure messages.
For an assertion that also contains child collections, use an explicit `stage`
or `assertion`, or a stage-name alias with a `rule`, to distinguish it from a group.

A real assertion's own result and its children are collected independently:
a failing child is not hidden by a passing parent, and a failing parent remains
visible even if all children pass or the child collection is empty.
Aggregate report/group failures also make the run FAIL, without turning a
group label into a covered node.

Duplicate stage names are matched case-insensitively. Explicit failure, FAIL
status, or nonempty failures take precedence over a conflicting PASS. Failure
messages are deduplicated. Unsupported documents are skipped by the runtime and
rejected by the generator. Summary-only reports provide totals, not node coverage.

## Negative Tests And Coverage

A report status of `FAIL_EXPECTED` becomes display status FAIL and marks a negative
test. `isNegativeTest: true`, or a separated `NEG` / `negative` marker in the
scenario, flow, run id, filename, or inspection stage, also marks a negative test.
Ordinary FAIL alone does not.

The UI shows negative-test context separately from PASS / FAIL / UNKNOWN.
A negative run can contain unintended failures; they are not relabeled as success.

Use a specific `scenario` when the flow name is generic. Exact run ids and full
scenario codes take precedence over short prefixes; ambiguous matches do not
select a forbidden path. See [scenario matching](./PROJECT_PACK_GENERATOR.md#signals-and-scenarios).

Node coverage comes from the pack's assertion mappings. Direct assertions retain
their state; derived nodes propagate failures and leave incomplete coverage UNKNOWN.
See [Assertion And Scenario Semantics](./PROJECT_PACK_GUIDE.md#assertion-and-scenario-semantics).

## Directory Resolution

The server uses the first directory with readable, supported runs:

1. `NODE_RED_EXPORT_DIR`
2. `NODE_RED_SAMPLE_EXPORT_DIR`
3. `samples/<activeProjectPackId>/node-red-exports`
4. `samples/template/node-red-exports`

Run the app from the repository root; relative paths resolve there. Missing,
inaccessible, empty, or unsupported directories fall through to the next candidate.

The loader checks every regular `.json` file with at most eight concurrent reads
and keeps the latest 100 supported runs by `exportedAt`, breaking ties by filename.
Each candidate directory is limited to 1,000 entries (including non-JSON files
and directories), 5 MiB per JSON file, and 32 MiB total JSON bytes read. If a
limit is exceeded, loading stops with a visible error and no partial results or
fallback to another directory. Reduce or move older exports, then retry. Invalid
or unsupported files are still skipped; a directory without readable supported
runs falls through as above. Invalid timestamps become null.

Concurrent identical loads share one scan without caching completed results. At
most two different scans run per server process; additional distinct requests
receive a retryable busy message. These are per-process limits, not a substitute
for authentication or network-level rate limiting. Diagnostic filenames omit the
directory path; request headers do not choose directories or fetch destinations.

Regression coverage is in `tests/export-store.test.mjs` and
`tests/integration/security.test.mjs`: it checks limit boundaries, fallback,
concurrent loads, and the production API response.

## Pack Interaction

Packs consume normalized summaries; they do not read files. They map assertion
stages to nodes, scenarios to forbidden signals, and run labels and boundary
descriptions to display text.
