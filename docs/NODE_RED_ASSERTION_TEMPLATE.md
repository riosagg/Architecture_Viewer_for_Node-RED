# Node-RED Assertion Template

Use the [starter README](../templates/node-red/assertion-report/README.md) to import
and run a synthetic-data flow in a trusted local Node-RED instance. It emits JSON
the wrapper can read without loader changes.

## Included Files

Files are in `templates/node-red/assertion-report/`:

- `minimal-assertion-flow.json`: importable Inject / Function / Debug flow.
- `example-assertion-node.function.js`, `final-assertion-report.function.js`, and `export-json.function.js`: assertion, summary, and export snippets.
- `example-pass-export.json`, `example-fail-export.json`: expected outputs.

The flow has no HTTP endpoint and does not write files by default.

## Export Fields

A run should include `exportedAt`, `flow`, `runId`,
`finalInspect.assertionReport`, `payload.mode`, `payload.events`, and
`payload.assertions`. Each assertion uses `stage`, `pass`, `rule`, and
`failures`. See the [Export Schema](./NODE_RED_EXPORT_SCHEMA.md) for accepted
variants and normalization.

## Coverage And Tests

The starter asserts only Client Runtime; other default-template nodes remain
UNKNOWN until assertions are added or a matching pack is generated.

`npm test` executes the Function-node bodies, checks that the imported flow
matches the snippets, and verifies normalized PASS / FAIL results. Deploy and
test customized flows in Node-RED as well; these tests do not run a live instance.
