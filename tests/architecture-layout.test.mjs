import assert from "node:assert/strict";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { ReactFlowProvider } from "@xyflow/react";
import { Box } from "lucide-react";
import { architectureUi, uiPackages } from "./helpers/load-architecture-ui.mjs";
import { i18n } from "./helpers/load-i18n.mjs";
import { loadTypeScript } from "./helpers/load-project-pack.mjs";

const { ArchitectureInspector, ArchitectureFlowNode, ArchitectureToolbar, CanvasActions, SignalLegend } = architectureUi;
const { translate, I18nContext } = i18n;
const node = {
  id: "input", systemId: "source", title: "Input", role: "A full authored role description",
  icon: Box, badges: ["LOCAL_ONLY"], canSee: ["public input"], mustNotSee: ["synthetic secret"],
};
const scenario = { code: "NEG_INPUT", label: "Synthetic scenario", nodeId: node.id, expectedAssertionStage: "Assert Input" };
const state = {
  status: "FAIL", derived: false, coveredBy: "Assert Input", failures: ["Synthetic failure", "Synthetic failure"],
  assertion: { stage: "Assert Input", rule: "Original rule", pass: false, failures: ["Synthetic failure"] },
};
const run = { id: "raw-id", status: "FAIL", isNegativeTest: true, assertionStages: [state.assertion] };
const project = { nodes: [node], getScenarioByCode: () => scenario, matchAssertion: () => state.assertion };
const props = {
  projectPack: project, node, nodeById: { input: node }, flow: null, assertionState: state,
  selectedRun: run, systemLayer: "Source", negativeScenario: scenario,
  focusMode: true, focusedScenario: scenario, focusedSignal: { label: "Forbidden route" },
};

function render(component, properties, locale = "en") {
  return renderToStaticMarkup(createElement(I18nContext, {
    value: { locale, t: (key, values) => translate(locale, key, values), setLocale: () => {} },
  }, createElement(component, properties)));
}

test("node status and failures precede secondary information, which is closed by default", () => {
  const html = render(ArchitectureInspector, props);
  const details = html.indexOf("<details");
  assert.ok(html.indexOf(">FAIL</span>") < details);
  assert.ok(html.indexOf('data-slot="assertion-failures"') < details);
  assert.ok(html.indexOf("Synthetic failure") < html.indexOf("Synthetic scenario"));
  assert.equal((html.match(/NEG_INPUT/g) ?? []).length, 1, "scenario context is not repeated");
  assert.ok(!/<details[^>]*\bopen(?:=|>)/.test(html));
  assert.ok(html.includes(node.role) && html.includes("Original rule"), "authored information remains available");
  assert.match(html, /Failures \(2\)/);
  assert.match(html, /×2/);
  assert.ok(html.indexOf("raw-id") > details, "run id is not repeated in the visible inspector header");
});

test("empty and unknown selection states remain explicit without a success icon", () => {
  const html = render(ArchitectureInspector, { ...props, assertionState: null, selectedRun: null, negativeScenario: null, focusMode: false });
  assert.match(html, />UNKNOWN<\/span>/);
  assert.ok(!html.includes("lucide-circle-check") && !html.includes("lucide-shield-check"));
  assert.match(render(ArchitectureInspector, { ...props, node: null }), /Select a node or signal/);
});

test("signal inspection separates policy permission from the actual assertion result", () => {
  const flow = { id: "flow", source: "input", target: "missing", label: "Route", type: "forbidden", allowed: false, relatedScenario: scenario.code, description: "Original route description" };
  const html = render(ArchitectureInspector, { ...props, flow });
  assert.match(html, />forbidden<\/span>/);
  assert.match(html, />FAIL<\/span>/);
  assert.match(html, /Signal route/);
  assert.match(html, /missing/);
  assert.ok(html.indexOf("Synthetic failure") < html.indexOf("Original route description"));
  const unmapped = render(ArchitectureInspector, { ...props, flow, projectPack: { ...project, getScenarioByCode: () => null } });
  assert.ok(!unmapped.includes(">PASS</span>"), "permission is never presented as an assertion pass");
  const named = render(ArchitectureInspector, { ...props, flow: { ...flow, label: scenario.label } });
  assert.equal((named.match(/Synthetic scenario/g) ?? []).length, 1, "signal title and scenario label are not repeated");
});

for (const [locale, sourceLabel, targetLabel] of [["en", "Source", "Target"], ["ja", "送信元", "送信先"]]) {
  test(`signal endpoints retain semantic direction labels in ${locale}`, () => {
    const html = render(ArchitectureInspector, {
      ...props,
      nodeById: { alpha: { ...node, title: "Alpha" }, beta: { ...node, title: "Beta" } },
      flow: { id: "flow", source: "alpha", target: "beta", label: "Route", type: "content", allowed: true, description: "Original route" },
    }, locale);
    const route = /<dl[^>]*aria-label="[^"]*"[^>]*>([\s\S]*?)<\/dl>/.exec(html);
    assert.ok(route, "the route must expose a definition list, not just an unnamed pair of endpoints");
    const pairs = [...route[1].matchAll(/<dt[^>]*>([\s\S]*?)<\/dt><dd[^>]*>([\s\S]*?)<\/dd>/g)]
      .map(([, term, value]) => [term.replace(/<[^>]*>/g, ""), value.replace(/<[^>]*>/g, "")]);
    assert.deepEqual(pairs, [[sourceLabel, "Alpha"], [targetLabel, "Beta"]]);
    assert.match(route[1], /<dt class="sr-only">/);
    assert.match(route[1], /aria-hidden="true"/, "the arrow is decorative once direction is represented by labels");
  });
}

test("compact node cards keep identity, status and direct/derived meaning without repeated paragraphs", () => {
  for (const derived of [false, true]) {
    const html = renderToStaticMarkup(createElement(ReactFlowProvider, null, createElement(ArchitectureFlowNode, {
      id: node.id, data: { node, state: { ...state, derived }, onSelectNode: () => {} },
    })));
    for (const text of ["Input", "FAIL", "LOCAL_ONLY", derived ? "Derived" : "Direct"]) assert.ok(html.includes(text));
    assert.ok(!html.includes(node.role) && !html.includes("Assert Input"));
    assert.match(html, /role="button"/);
    assert.match(html, /tabindex="0"/);
  }
});

test("visible legend types follow the graph while the complete reference remains available", () => {
  const signals = [
    { id: "a", type: "content", allowed: true }, { id: "b", type: "content", allowed: true },
    { id: "c", type: "payment", allowed: true }, { id: "d", type: "relay", allowed: false },
  ];
  const before = structuredClone(signals);
  const html = render(SignalLegend, { visibleSignals: signals, showScenarioMarker: true });
  const compact = /data-slot="visible-signal-types"[^>]*>([\s\S]*?)<\/ul>/.exec(html)[1];
  assert.equal((compact.match(/<li(?:\s|>)/g) ?? []).length, 3);
  for (const kind of ["Content", "Payment", "Forbidden"]) assert.ok(compact.includes(kind));
  assert.ok(!compact.includes("Relay") && !compact.includes("Control"));
  assert.match(html, /control flow/);
  assert.match(html, /All signal types/);
  assert.deepEqual(signals, before);
  const empty = render(SignalLegend, { visibleSignals: [] });
  assert.match(empty, /No visible signals/);
});

test("toolbar uses short translated labels with descriptive accessible names and unchanged mode values", () => {
  const html = render(ArchitectureToolbar, {
    runOptions: [{ id: run.id, label: "Custom run label", run }], selectedRunId: run.id, status: "FAIL",
    signalMode: "forbidden", focusMode: true, onSelectRun: () => {}, onSelectSignalMode: () => {}, onToggleFocus: () => {},
  }, "ja");
  assert.match(html, /aria-label="禁止経路のみ" aria-pressed="true"/);
  assert.match(html, /aria-label="選択した実行にフォーカス"/);
  assert.match(html, />禁止<\/button>/);
  assert.match(html, /value="raw-id" selected/);
  assert.match(html, /Custom run label/);
  assert.match(html, />FAIL<\/span>/);
  const empty = render(ArchitectureToolbar, {
    runOptions: [], selectedRunId: "", signalMode: "normal", focusMode: false,
    onSelectRun: () => {}, onSelectSignalMode: () => {}, onToggleFocus: () => {},
  });
  assert.match(empty, /No run selected/);
  assert.ok(!empty.includes(">PASS</span>"));
});

test("fullscreen fallback anchors the canvas to the viewport without competing position classes", () => {
  for (const fullscreen of [false, true]) {
    const html = render(architectureUi.CanvasShell, { fullscreen, ref: null, children: "Graph" });
    const classes = /class="([^"]+)"/.exec(html)[1].split(/\s+/);
    const positions = classes.filter(token => ["static", "relative", "absolute", "fixed", "sticky"].includes(token));
    assert.deepEqual(positions, [fullscreen ? "fixed" : "relative"]);
    assert.equal(classes.includes("inset-4"), fullscreen);
    assert.equal(html.includes('role="dialog"'), fullscreen);
    assert.equal(html.includes('aria-modal="true"'), fullscreen);
    assert.equal(html.includes('aria-label="Fullscreen canvas"'), fullscreen);
  }
});

test("canvas actions provide a named snapshot menu and a keyboard-accessible details trigger", () => {
  const html = render(CanvasActions, {
    onFit: () => {}, onExport: () => {}, onImport: () => {}, onToggleFullscreen: () => {}, onDetails: () => {},
    fullscreen: false, hasRun: true, showDetails: true, detailsOpen: false, detailsId: "details-panel", detailsButtonRef: null,
  }, "ja");
  assert.match(html, /スナップショット/);
  assert.match(html, /data-slot="fullscreen-toggle"/);
  assert.match(html, /aria-haspopup="dialog" aria-expanded="false" aria-controls="details-panel"/);
  assert.match(html, /詳細/);
});

test("desktop-layout subscription can be server-rendered without accessing browser globals", async () => {
  const { useDesktopLayout } = await import(await loadTypeScript(new URL("../src/components/architecture/use-desktop-layout.ts", import.meta.url), uiPackages));
  function Probe() { return createElement("span", null, String(useDesktopLayout())); }
  assert.equal(renderToStaticMarkup(createElement(Probe)), "<span>false</span>");
});
