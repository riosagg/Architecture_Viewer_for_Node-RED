import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Box } from "lucide-react";
import { printHelpers, printModelUrl } from "./helpers/load-print.mjs";
import { getNodeAssertionState } from "../src/lib/assertion-state.mjs";
import { normalizeNodeRedExport } from "../src/lib/node-red-normalizer.mjs";
import { i18n, i18nImports } from "./helpers/load-i18n.mjs";
import { uiPackages, architectureUi } from "./helpers/load-architecture-ui.mjs";
import { loadTypeScript } from "./helpers/load-project-pack.mjs";

const { buildPrintReport, unionPrintBounds, fitPrintBounds, waitForPrintBounds, sanitizeNodeDefinitions, getLaneGeometryForSystem, chooseSourceHandle, chooseTargetHandle } = printHelpers;
const node = { id: "input", title: "Input", systemId: "source", role: "Input role", icon: Box, badges: [], canSee: [], mustNotSee: [], position: { x: -600, y: -240 }, directAssertionStage: "Assert Input" };
const nodes = [node, { ...node, id: "policy", title: "Policy", directAssertionStage: undefined, derivedFrom: ["input"], position: { x: 1200, y: 190 } }, { ...node, id: "unknown", title: "Unknown", directAssertionStage: "Missing", position: { x: 2400, y: 1400 } }];
const forbidden = { id: "forbidden", type: "forbidden", source: "input", target: "policy", allowed: false, label: "Synthetic leak" };
const scenario = { code: "NEG_INPUT", signalId: forbidden.id, nodeId: node.id, label: "Synthetic negative", expectedAssertionStage: "Assert Input" };
const pack = {
  id: "synthetic", canvasTitle: "Synthetic architecture", nodes,
  systems: [{ id: "source", title: "Source", subtitle: "Boundary", accentClass: "bg-signal-content" }],
  allowedSignals: [{ ...forbidden, id: "allowed", allowed: true }], forbiddenSignals: [forbidden], scenarios: [scenario],
  getAssertionState: (id, run) => getNodeAssertionState(nodes, id, run),
  getScenarioForRun: run => run.scenario === scenario.code ? scenario : null,
};
const run = (pass = false, negative = false) => normalizeNodeRedExport("synthetic.json", {
  runId: "synthetic-run", scenario: negative ? scenario.code : "ordinary", isNegativeTest: negative,
  assertions: [{ stage: "Assert Input", pass, failures: pass === false ? ["Synthetic failure"] : [] }, { stage: "Unmapped assertion", pass: null }],
});

for (const [label, pass, negative, status] of [["PASS", true, false, "PASS"], ["ordinary FAIL", false, false, "FAIL"], ["negative FAIL", false, true, "FAIL"], ["UNKNOWN", null, false, "UNKNOWN"]]) {
  test(`print report preserves ${label}, derived coverage and unmatched assertions`, () => {
    const selected = run(pass, negative), before = structuredClone(selected);
    const report = buildPrintReport(pack, selected, "en", true, "2026-11-04T00:00:00Z");
    assert.equal(report.nodes[0].state.status, status);
    assert.equal(report.nodes[1].state.status, status);
    assert.equal(report.nodes[1].state.derived, true);
    assert.equal(report.nodes[2].state.status, "UNKNOWN");
    assert.equal(report.run.isNegativeTest, negative);
    assert.equal(report.run.assertionStages.length, 2);
    assert.equal(report.snapshotOnly, true);
    assert.deepEqual(selected, before);
    assert.equal(report.signals.length, negative ? 2 : 1);
  });
}

test("print preparation copies mutable data and does not forward raw exports or infrastructure properties", () => {
  const selected = { ...run(), rawExport: { secret: "not-for-print" }, directory: "not-for-print" };
  const report = buildPrintReport(pack, selected, "ja");
  selected.assertionStages[0].failures.push("later change");
  assert.deepEqual(report.run.assertionStages[0].failures, ["Synthetic failure"]);
  assert.ok(!JSON.stringify(report).includes("not-for-print"));
  assert.notEqual(report.nodes[0].node.position, node.position);
  assert.deepEqual(report.nodes.map(item => item.node.position), nodes.map(item => item.position));
});

test("full-negative reports include all forbidden routes and preserve empty assertion data", () => {
  const selected = { ...run(), scenario: "Unmapped negative", isNegativeTest: true, assertionStages: [] };
  const report = buildPrintReport(pack, selected, "en");
  assert.equal(report.signals.length, 2);
  assert.ok(report.nodes.every(item => item.state.status === "UNKNOWN"));
});

test("shared layout retains coordinate fallbacks, lane geometry, and edge handles", () => {
  const sanitized = sanitizeNodeDefinitions([{ ...node, position: { x: NaN, y: 0 } }, { ...node, id: "next", position: { x: NaN, y: 1 } }], pack.systems);
  assert.deepEqual(sanitized.map(item => item.position), [{ x: 0, y: 0 }, { x: 0, y: 190 }]);
  assert.deepEqual(getLaneGeometryForSystem("source", 0, [node]), { x: -632, y: -170, width: 374, height: 948 });
  const positions = { input: { x: 0, y: 0 }, policy: { x: 430, y: 0 } };
  assert.equal(chooseSourceHandle(forbidden, positions), "right-source");
  assert.equal(chooseTargetHandle(forbidden, positions), "left");
  positions.policy = { x: 0, y: 200 };
  assert.equal(chooseSourceHandle(forbidden, positions), "bottom-source");
  assert.equal(chooseTargetHandle(forbidden, positions), "top");
});

for (const [label, rectangles] of [["wide", [{ x: -900, y: -200, width: 6000, height: 200 }]], ["tall", [{ x: 0, y: -400, width: 300, height: 8000 }]], ["lanes and labels", [{ x: -32, y: -170, width: 374, height: 948 }, { x: -1000, y: 600, width: 4000, height: 50 }]]]) {
  test(`print fitting keeps the entire ${label} graph inside the page without distorting it`, () => {
    const bounds = unionPrintBounds(rectangles);
    const before = structuredClone(bounds), fit = fitPrintBounds(bounds, 1032, 550);
    const left = bounds.x * fit.scale + fit.x, top = bounds.y * fit.scale + fit.y;
    assert.ok(left >= -1e-8 && top >= -1e-8);
    assert.ok(left + bounds.width * fit.scale <= 1032 + 1e-8);
    assert.ok(top + bounds.height * fit.scale <= 550 + 1e-8);
    assert.deepEqual(bounds, before);
    assert.deepEqual(fit, fitPrintBounds(bounds, 1032, 550));
  });
}

test("invalid, empty and overflowing geometry fails closed", () => {
  for (const rectangles of [[], [{ x: NaN, y: 0, width: 1, height: 1 }], [{ x: 0, y: 0, width: -1, height: 2 }], [{ x: 1e308, y: 0, width: 1e308, height: 2 }]]) assert.throws(() => unionPrintBounds(rectangles));
  for (const bounds of [{ x: 0, y: 0, width: 0, height: 1 }, { x: 0, y: Infinity, width: 1, height: 1 }]) assert.throws(() => fitPrintBounds(bounds, 100, 100));
});

function frames(t) {
  const old = { request: globalThis.requestAnimationFrame, cancel: globalThis.cancelAnimationFrame };
  globalThis.requestAnimationFrame = callback => setTimeout(callback, 1);
  globalThis.cancelAnimationFrame = id => clearTimeout(id);
  t.after(() => { globalThis.requestAnimationFrame = old.request; globalThis.cancelAnimationFrame = old.cancel; });
}

test("preparation waits for stable geometry and stops scheduling after readiness", async t => {
  frames(t);
  const bounds = { x: 0, y: 0, width: 300, height: 200 };
  let reads = 0;
  const started = performance.now();
  assert.deepEqual(await waitForPrintBounds(() => ++reads < 3 ? null : bounds, new AbortController().signal), bounds);
  assert.ok(performance.now() - started >= 100);
  const count = reads;
  await new Promise(resolve => setTimeout(resolve, 8));
  assert.equal(reads, count);
});

test("preparation supports cancellation, timeout and measurement failure", async t => {
  frames(t);
  const controller = new AbortController();
  const pending = waitForPrintBounds(() => null, controller.signal);
  controller.abort();
  await assert.rejects(pending, { name: "AbortError" });
  await assert.rejects(waitForPrintBounds(() => null, new AbortController().signal, 6), /timed out/);
  await assert.rejects(waitForPrintBounds(() => { throw Error("invalid bounds"); }, new AbortController().signal), /invalid bounds/);
});

// Markup checks use no browser; actual graph fitting/pagination is verified in PDFs separately.
const { PrintResultDetails } = await import(await loadTypeScript(new URL("../src/components/architecture/architecture-print-pages.tsx", import.meta.url), {
  ...uiPackages, ...i18nImports, "./architecture-print-model": printModelUrl,
  "./architecture-print-scene": "data:text/javascript,export function ArchitecturePrintScene(){return null}",
}));
for (const locale of ["en", "ja"]) {
  test(`print details retain complete escaped messages and statuses in ${locale}`, () => {
    const selected = run(false, true);
    const message = '<script>not executed</script>' + "長い検証結果".repeat(1200) + " END_OF_FAILURE";
    selected.assertionStages[0].failures = [message];
    const report = buildPrintReport(pack, selected, locale);
    const html = renderToStaticMarkup(createElement(i18n.I18nContext, { value: { locale, t: key => i18n.translate(locale, key) } }, createElement(PrintResultDetails, { report })));
    assert.ok(html.includes("END_OF_FAILURE") && html.includes("長い検証結果".repeat(1200)));
    assert.ok(html.includes("&lt;script&gt;") && !html.includes("<script>"));
    for (const value of ["FAIL", "UNKNOWN", "Unmapped assertion", i18n.translate(locale, "negative test"), i18n.translate(locale, "Derived")]) assert.ok(html.includes(value), value);
    assert.equal((html.match(/<thead>/g) ?? []).length, 3);
  });
}

test("print action is independent from JSON snapshots and disabled without a run", () => {
  const html = renderToStaticMarkup(createElement(architectureUi.CanvasActions, { onPrint: () => {}, hasRun: false, detailsButtonRef: null }));
  assert.match(html, /disabled=""[^>]*>.*?Print \/ PDF/s);
  assert.ok(html.includes("Snapshot"));
  const css = readFileSync(new URL("../src/styles/architecture-print.css", import.meta.url), "utf8");
  assert.ok(css.includes("break-before: page") && css.includes("table-header-group"));
  assert.ok(css.includes("overflow-wrap: anywhere"));
  assert.ok(css.includes("contain: strict"));
});
