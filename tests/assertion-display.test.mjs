import assert from "node:assert/strict";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { readFile } from "node:fs/promises";
import { ReactFlowProvider } from "@xyflow/react";
import { Box } from "lucide-react";
import { getNodeAssertionState } from "../src/lib/assertion-state.mjs";
import { normalizeNodeRedExport } from "../src/lib/node-red-normalizer.mjs";
import { loadTypeScript } from "./helpers/load-project-pack.mjs";
import { loadArchitecture } from "./helpers/load-architecture.mjs";
import { architectureUi } from "./helpers/load-architecture-ui.mjs";

const source = file => new URL(`../src/${file}`, import.meta.url);
const { ArchitectureFlowNode, ArchitectureInspector } = architectureUi;
const { parseVisualSnapshot, resolveSnapshotRun, serializeAssertionState, VISUAL_SNAPSHOT_SCHEMA_VERSION } =
  await import(await loadTypeScript(source("components/architecture/architecture-snapshot.ts")));
const { buildArchitecturePackModel, getArchitectureNode, getSelectionForImportedSnapshot } = await loadArchitecture();

test("the live diagram does not opt out of React Flow attribution", async () => {
  const canvas = await readFile(source("components/architecture/architecture-canvas.tsx"), "utf8");
  assert.doesNotMatch(canvas, /hideAttribution\s*:/);
});

test("the app uses the original node icon rather than the old favicon", async () => {
  const icon = await readFile(source("app/icon.svg"), "utf8");
  assert.match(icon, /<svg\b/);
  assert.match(icon, /<rect\b/);
  await assert.rejects(readFile(source("app/favicon.ico")), { code: "ENOENT" });
});

const input = {
  id: "input", title: "Input", systemId: "source", role: "Synthetic input boundary", icon: Box,
  badges: ["LOCAL_ONLY"], canSee: ["synthetic input"], mustNotSee: ["synthetic marker"],
  position: { x: 0, y: 0 }, directAssertionStage: "Assert Input",
};
const policy = { ...input, id: "policy", title: "Policy", directAssertionStage: undefined, derivedFrom: ["input"] };
const detail = { ...input, id: "detail", title: "Detail", directAssertionStage: "Assert Detail" };
const nodes = [input, policy, detail];
const nodeById = Object.fromEntries(nodes.map(node => [node.id, node]));
const scenario = {
  code: "NEG_INPUT_LEAK", label: "Synthetic input leak", nodeId: input.id,
  signalId: "synthetic-forbidden", expectedAssertionStage: input.directAssertionStage,
};
const signal = {
  id: scenario.signalId, source: input.id, target: detail.id, allowed: false,
  label: "Synthetic forbidden path", type: "forbidden", relatedScenario: scenario.code,
};

function run(pass, negative = false, extra = []) {
  return normalizeNodeRedExport("synthetic.json", {
    runId: negative ? "negative-input" : "ordinary-input", flow: "Synthetic validation",
    scenario: negative ? scenario.code : "ORDINARY_INPUT", isNegativeTest: negative,
    assertions: [{ stage: input.directAssertionStage, pass, failures: pass === false ? ["Synthetic input failure"] : [] }, ...extra],
    ...(negative ? { finalInspect: { assertionReport: { status: "FAIL_EXPECTED" } } } : {}),
  });
}

function inspectorProps(node, selectedRun, assertionState, mapping = null) {
  return {
    projectPack: {}, nodeById, node, flow: null, systemLayer: "Source", selectedRun, assertionState,
    negativeScenario: mapping, focusMode: Boolean(mapping), focusedScenario: mapping,
    focusedSignal: mapping ? signal : null,
  };
}

function renderViews(node, selectedRun, mapping = null) {
  const state = getNodeAssertionState(nodes, node.id, selectedRun);
  return {
    node: renderToStaticMarkup(createElement(ReactFlowProvider, null, createElement(ArchitectureFlowNode, {
      id: node.id, selected: false,
      data: { node, state, selectedNode: false, tone: "normal", opacity: 1,
        hasScenarioMarker: mapping?.nodeId === node.id, onSelectNode: () => {} },
    }))),
    inspector: renderToStaticMarkup(createElement(ArchitectureInspector, inspectorProps(node, selectedRun, state, mapping))),
  };
}

function assertStatus(views, status) {
  const expected = new RegExp(`data-slot="badge"[^>]*>${status}</span>`);
  for (const [name, html] of Object.entries(views)) {
    assert.match(html, expected, `${name} must display ${status}`);
    assert.doesNotMatch(html, />FAIL_EXPECTED<\//, `${name} must not reclassify a failure as expected`);
  }
}

test("ordinary direct and derived failures display FAIL in both components", () => {
  const selectedRun = run(false);
  assert.equal(selectedRun.isNegativeTest, false);
  for (const node of [input, policy]) {
    const views = renderViews(node, selectedRun);
    assertStatus(views, "FAIL");
    assert.match(views.inspector, /Synthetic input failure/);
  }
});

test("negative-run failures remain FAIL while scenario context is preserved separately", () => {
  const selectedRun = run(false, true, [{ stage: "Assert Detail", pass: false, failures: ["Unexpected detail failure"] }]);
  assert.equal(selectedRun.isNegativeTest, true);
  for (const mapping of [scenario, null]) {
    for (const node of nodes) assertStatus(renderViews(node, selectedRun, mapping), "FAIL");
    if (mapping) {
      const html = renderViews(input, selectedRun, mapping).inspector;
      assert.match(html, /NEG_INPUT_LEAK/);
      assert.match(html, /Synthetic input leak/);
      assert.match(html, /Expected failing assertion/);
      assert.match(html, /Assert Input/);
      assert.match(html, /Forbidden signal/);
      assert.match(html, /Synthetic forbidden path/);
    }
  }
  assert.match(renderViews(detail, selectedRun, scenario).inspector, /Unexpected detail failure/);
});

test("PASS and UNKNOWN remain unchanged for direct and derived nodes", () => {
  for (const [pass, expected] of [[true, "PASS"], [null, "UNKNOWN"]]) {
    for (const node of [input, policy]) assertStatus(renderViews(node, run(pass)), expected);
  }
  assertStatus(renderViews(detail, run(true)), "UNKNOWN");
});

test("missing run or assertion state keeps UNKNOWN and the empty-selection guidance", () => {
  assertStatus(renderViews(input, null), "UNKNOWN");
  const withoutState = renderToStaticMarkup(createElement(ArchitectureInspector, inspectorProps(input, null, null)));
  assert.match(withoutState, /data-slot="badge"[^>]*>UNKNOWN<\/span>/);
  assert.match(withoutState, /No direct assertion available/);
  const withoutNode = renderToStaticMarkup(createElement(ArchitectureInspector, inspectorProps(null, null, null)));
  assert.match(withoutNode, /Select a node or signal to inspect boundary coverage/);
});

test("invalid snapshot node selections render safe inspector content instead of throwing", () => {
  const project = {
    nodes, systems: [{ id: "source" }], allowedSignals: [], forbiddenSignals: [], scenarios: [],
    defaultSelectedNodeId: "input", getScenarioForRun: () => null,
  };
  const model = buildArchitecturePackModel(project);
  const selectedRun = run(false);
  for (const id of ["constructor", "__proto__", "toString", "missing"]) {
    const selection = getSelectionForImportedSnapshot({ selectedNodeId: id, selectedSignalId: null, signalVisibility: "all" }, selectedRun, model, project);
    const node = getArchitectureNode(model, selection.id);
    assert.equal(node, input);
    assertStatus(renderViews(node, selectedRun), "FAIL");
    const html = renderToStaticMarkup(createElement(ArchitectureInspector, inspectorProps(getArchitectureNode(model, id), selectedRun, null)));
    assert.match(html, /Select a node or signal to inspect boundary coverage/);
  }
});

test("snapshot-only and matched-run restoration preserve FAIL display and negative metadata", () => {
  for (const negative of [false, true]) {
    const selectedRun = run(false, negative);
    const state = getNodeAssertionState(nodes, input.id, selectedRun);
    const snapshot = {
      schemaVersion: VISUAL_SNAPSHOT_SCHEMA_VERSION, exportedAt: "2026-11-02T00:00:00Z",
      sourceRunId: selectedRun.id, selectedRunId: selectedRun.id, projectPackId: "template",
      selectedNodeId: input.id, selectedSignalId: null, signalVisibility: "all", focusSelectedRun: negative,
      viewport: { x: 0, y: 0, zoom: 0.85 }, normalizedRun: selectedRun,
      architectureState: { nodes: [], signals: [], assertionStates: { input: serializeAssertionState(state) },
        focusedNodeIds: [], focusedEdgeIds: [] },
    };
    const parsed = parseVisualSnapshot(JSON.stringify(snapshot));
    assert.equal(parsed.error, null);
    assert.equal(parsed.snapshot.architectureState.assertionStates.input.status, "FAIL");
    for (const available of [[], [selectedRun]]) {
      const restored = resolveSnapshotRun(parsed.snapshot, available);
      assert.equal(restored.isSnapshotOnly, available.length === 0);
      assert.equal(restored.run.isNegativeTest, negative);
      assertStatus(renderViews(nodeById[parsed.snapshot.selectedNodeId], restored.run, negative ? scenario : null), "FAIL");
    }
  }
});
