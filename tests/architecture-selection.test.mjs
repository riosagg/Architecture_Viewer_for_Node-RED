import assert from "node:assert/strict";
import test from "node:test";
import { loadArchitecture } from "./helpers/load-architecture.mjs";
import { loadTypeScript } from "./helpers/load-project-pack.mjs";
import { normalizeNodeRedExport } from "../src/lib/node-red-normalizer.mjs";

const { buildArchitecturePackModel, getArchitectureNode, getSelectionForImportedSnapshot, getRunKind, getVisibleSignals } = await loadArchitecture();
const { parseVisualSnapshot, resolveSnapshotRun, VISUAL_SNAPSHOT_SCHEMA_VERSION } = await import(
  await loadTypeScript(new URL("../src/components/architecture/architecture-snapshot.ts", import.meta.url)),
);
const scenario = { code: "NEG_INPUT", nodeId: "input", signalId: "denied", expectedAssertionStage: "Assert Input" };
const allowed = { id: "allowed", source: "input", target: "detail", allowed: true };
const denied = { id: "denied", source: "input", target: "detail", allowed: false };

function pack(overrides = {}) {
  return {
    id: "template", nodes: [{ id: "input" }, { id: "detail" }], systems: [{ id: "source" }],
    scenarios: [scenario], allowedSignals: [allowed], forbiddenSignals: [denied], defaultSelectedNodeId: "input",
    getScenarioForRun: run => run?.isNegativeTest ? scenario : null,
    ...overrides,
  };
}

function snapshot(overrides = {}) {
  return {
    schemaVersion: VISUAL_SNAPSHOT_SCHEMA_VERSION, exportedAt: "2026-11-02T00:00:00Z",
    sourceRunId: "synthetic", selectedRunId: "synthetic", projectPackId: "template",
    selectedNodeId: "detail", selectedSignalId: null, signalVisibility: "all", focusSelectedRun: false,
    viewport: { x: 12, y: 34, zoom: 0.85 },
    architectureState: { nodes: [], signals: [], assertionStates: {}, focusedNodeIds: [], focusedEdgeIds: [] },
    normalizedRun: normalizeNodeRedExport("synthetic.json", {
      runId: "synthetic", assertions: [{ stage: "Assert Input", pass: true, failures: [] }],
    }),
    ...overrides,
  };
}

test("lane headers avoid real nodes, other headers, and sanitized system-id collisions", () => {
  const project = pack({
    nodes: ["lane_source", "lane_source_2", "lane_source_", "lane_source__2"].map(id => ({ id })),
    systems: ["source", "source!", "source?", "source_2", "__proto__"].map(id => ({ id })),
  });
  const before = structuredClone(project.nodes);
  const model = buildArchitecturePackModel(project);
  const ids = [...project.nodes.map(node => node.id), ...Object.values(model.laneHeaderIdBySystem)];
  assert.equal(new Set(ids).size, ids.length);
  assert.deepEqual(project.nodes, before);
  assert.deepEqual(buildArchitecturePackModel(project).laneHeaderIdBySystem, model.laneHeaderIdBySystem);
});

test("ordinary header ids stay unchanged when there is no collision", () => {
  const model = buildArchitecturePackModel(pack({ systems: [{ id: "source" }, { id: "policy" }] }));
  assert.deepEqual(model.laneHeaderIdBySystem, { source: "lane_source", policy: "lane_policy" });
});

test("node lookup rejects inherited properties but allows explicitly defined special ids", () => {
  const ordinary = buildArchitecturePackModel(pack());
  for (const id of ["constructor", "__proto__", "toString", "hasOwnProperty", "missing", "", null, 3]) {
    assert.equal(getArchitectureNode(ordinary, id), null);
  }
  const explicit = pack({ nodes: ["constructor", "__proto__", "toString"].map(id => ({ id })) });
  const model = buildArchitecturePackModel(explicit);
  for (const node of explicit.nodes) assert.equal(getArchitectureNode(model, node.id), node);
});

test("invalid saved node ids fall back without changing restored data, filters, or viewport", () => {
  const project = pack();
  const model = buildArchitecturePackModel(project);
  for (const id of ["constructor", "__proto__", "toString", "hasOwnProperty", "missing", "", null, 3]) {
    const parsed = parseVisualSnapshot(JSON.stringify(snapshot({ selectedNodeId: id })));
    assert.equal(parsed.error, null);
    const before = structuredClone(parsed.snapshot);
    for (const available of [[], [parsed.snapshot.normalizedRun]]) {
      const restored = resolveSnapshotRun(parsed.snapshot, available);
      const selection = getSelectionForImportedSnapshot(parsed.snapshot, restored.run, model, project);
      assert.deepEqual(selection, { type: "node", id: "input" });
      assert.ok(getArchitectureNode(model, selection.id));
      assert.equal(restored.isSnapshotOnly, available.length === 0);
      assert.equal(restored.run.id, "synthetic");
    }
    assert.deepEqual(parsed.snapshot, before);
  }
});

test("valid saved nodes and explicitly defined prototype-like ids are retained", () => {
  const project = pack({ nodes: ["input", "constructor", "__proto__", "toString"].map(id => ({ id })) });
  const model = buildArchitecturePackModel(project);
  for (const node of project.nodes) {
    const saved = snapshot({ selectedNodeId: node.id });
    assert.deepEqual(getSelectionForImportedSnapshot(saved, saved.normalizedRun, model, project), { type: "node", id: node.id });
  }
});

test("visible saved signals retain precedence while hidden or invalid signals fall back safely", () => {
  const project = pack();
  const model = buildArchitecturePackModel(project);
  for (const id of ["allowed", "denied"]) {
    const saved = snapshot({ selectedNodeId: "constructor", selectedSignalId: id, signalVisibility: "selected" });
    const run = { ...saved.normalizedRun, isNegativeTest: true };
    assert.deepEqual(getSelectionForImportedSnapshot(saved, run, model, project), { type: "signal", id });
  }
  const hidden = snapshot({ selectedNodeId: "detail", selectedSignalId: "allowed", signalVisibility: "forbidden" });
  assert.deepEqual(getSelectionForImportedSnapshot(hidden, hidden.normalizedRun, model, project), { type: "node", id: "detail" });
  const invalid = snapshot({ selectedNodeId: "constructor", selectedSignalId: "constructor" });
  assert.deepEqual(getSelectionForImportedSnapshot(invalid, invalid.normalizedRun, model, project), { type: "node", id: "input" });
});

test("stale scenario and default node ids cannot become an unsafe fallback", () => {
  const saved = snapshot({ selectedNodeId: "missing" });
  const run = { ...saved.normalizedRun, isNegativeTest: true };
  const project = pack({ defaultSelectedNodeId: "detail", getScenarioForRun: () => ({ ...scenario, nodeId: "constructor" }) });
  assert.deepEqual(getSelectionForImportedSnapshot(saved, run, buildArchitecturePackModel(project), project), { type: "node", id: "detail" });
  const stale = { ...project, defaultSelectedNodeId: "__proto__" };
  assert.deepEqual(getSelectionForImportedSnapshot(saved, run, buildArchitecturePackModel(stale), stale), { type: "node", id: "input" });
  const empty = { ...stale, nodes: [] };
  const model = buildArchitecturePackModel(empty);
  const selection = getSelectionForImportedSnapshot(saved, run, model, empty);
  assert.equal(getArchitectureNode(model, selection.id), null);
});

test("extracted signal filtering retains standard, unit-negative, and full-negative behavior", () => {
  const other = { ...denied, id: "other-denied" };
  const selected = { type: "signal", id: "denied" };
  for (const [run, mapping, expected] of [
    [{ isNegativeTest: false }, null, []],
    [{ isNegativeTest: true }, scenario, ["denied"]],
    [{ isNegativeTest: true }, null, ["denied", "other-denied"]],
  ]) {
    const kind = getRunKind(run, mapping);
    for (const mode of ["normal", "all"]) {
      assert.deepEqual(getVisibleSignals(mode, selected, mapping, kind, [allowed], [denied, other]).map(s => s.id), ["allowed", ...expected]);
    }
    assert.deepEqual(getVisibleSignals("forbidden", selected, mapping, kind, [allowed], [denied, other]).map(s => s.id), expected);
    assert.deepEqual(getVisibleSignals("selected", selected, mapping, kind, [allowed], [denied, other]).map(s => s.id), expected.includes("denied") ? ["denied"] : []);
  }
});
