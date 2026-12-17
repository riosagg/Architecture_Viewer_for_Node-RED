import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import ts from "typescript";
import { normalizeNodeRedExport } from "../src/lib/node-red-normalizer.mjs";

const source = await readFile(new URL("../src/components/architecture/architecture-snapshot.ts", import.meta.url), "utf8");
const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
const { parseVisualSnapshot, resolveSnapshotRun, VISUAL_SNAPSHOT_SCHEMA_VERSION } = await import(`data:text/javascript,${encodeURIComponent(compiled)}`);

test("snapshot-only round trips retain scenario metadata, failures, selection and viewport", () => {
  const run = normalizeNodeRedExport("generic.json", {
    runId: "failure", flow: "Generic", scenario: "NEG_SECRET_TOKEN_LEAK",
    finalInspect: { assertionReport: { status: "FAIL_EXPECTED" } },
    assertions: [{ stage: "Assert Relay Mesh", pass: false, failures: ["Synthetic failure"] }],
  });
  const snapshot = {
    schemaVersion: VISUAL_SNAPSHOT_SCHEMA_VERSION, exportedAt: "2026-06-13T12:00:00Z",
    sourceRunId: run.id, selectedRunId: run.id, projectPackId: "template",
    selectedNodeId: "relay_mesh", selectedSignalId: null,
    signalVisibility: "forbidden", focusSelectedRun: true, viewport: { x: 1, y: 2, zoom: 0.7 },
    architectureState: { nodes: [], signals: [], assertionStates: {}, focusedNodeIds: ["relay_mesh"], focusedEdgeIds: [] },
    normalizedRun: run,
  };
  const result = parseVisualSnapshot(JSON.stringify(snapshot));
  assert.equal(result.error, null);
  assert.deepEqual(result.snapshot.normalizedRun, run);
  assert.deepEqual(result.snapshot.viewport, snapshot.viewport);
  assert.equal(result.snapshot.selectedNodeId, "relay_mesh");
  const restored = resolveSnapshotRun(result.snapshot, []);
  assert.equal(restored.isSnapshotOnly, true);
  assert.equal(restored.run.isNegativeTest, true);
  assert.equal(restored.run.scenario, "NEG_SECRET_TOKEN_LEAK");
  assert.equal(resolveSnapshotRun(result.snapshot, [run]).isSnapshotOnly, false);
});

test("malformed snapshots fail without throwing", () => {
  for (const value of ["{", "null", "{}", '{"schemaVersion":"unknown"}']) {
    assert.equal(parseVisualSnapshot(value).snapshot, null);
  }
});
