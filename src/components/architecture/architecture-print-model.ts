import type { Locale } from "@/i18n/locale-store.mjs";
import type { NodeRedRunSummary } from "@/lib/node-red-export-loader";
import type { ProjectPack } from "@/project-packs/types";
import { buildArchitecturePackModel } from "./architecture-model";
import { getLaneGeometryForSystem, sanitizeNodeDefinitions } from "./architecture-layout";
import { getRunKind, getVisibleSignals } from "./architecture-selection";

export type PrintPaper = "A4" | "A3";
export type PrintRect = { x: number; y: number; width: number; height: number };
export type PrintFit = { x: number; y: number; scale: number };
export const PRINT_PAPERS = { A4: { width: 297, height: 210 }, A3: { width: 420, height: 297 } } as const;

export function unionPrintBounds(rectangles: PrintRect[], padding = 28): PrintRect {
  if (!rectangles.length || !Number.isFinite(padding) || padding < 0 || rectangles.some(rect =>
    !Object.values(rect).every(Number.isFinite) || rect.width < 0 || rect.height < 0)) throw new Error("Invalid print geometry.");
  const x = Math.min(...rectangles.map(rect => rect.x)) - padding, y = Math.min(...rectangles.map(rect => rect.y)) - padding;
  const right = Math.max(...rectangles.map(rect => rect.x + rect.width)) + padding;
  const bottom = Math.max(...rectangles.map(rect => rect.y + rect.height)) + padding;
  if (![x, y, right, bottom, right - x, bottom - y].every(Number.isFinite) || !(right > x && bottom > y)) throw new Error("Empty print geometry.");
  return { x, y, width: right - x, height: bottom - y };
}

export function fitPrintBounds(bounds: PrintRect, width: number, height: number): PrintFit {
  if (![bounds.x, bounds.y, bounds.width, bounds.height, width, height].every(Number.isFinite)
    || Math.min(bounds.width, bounds.height, width, height) <= 0) throw new Error("Invalid print geometry.");
  const scale = Math.min(width / bounds.width, height / bounds.height);
  const fit = { scale, x: (width - bounds.width * scale) / 2 - bounds.x * scale, y: (height - bounds.height * scale) / 2 - bounds.y * scale };
  if (scale <= 0 || !Object.values(fit).every(Number.isFinite)) throw new Error("Invalid print geometry.");
  return fit;
}

export function buildPrintReport(pack: ProjectPack, run: NodeRedRunSummary, locale: Locale, snapshotOnly = false, generatedAt = new Date().toISOString()) {
  // Project known fields only: extra properties/raw exports must not enter a report.
  const assertions = run.assertionStages.map(item => ({ stage: item.stage, pass: item.pass, rule: item.rule, failures: [...item.failures] }));
  const result: NodeRedRunSummary = {
    id: run.id, fileName: run.fileName, flow: run.flow, scenario: run.scenario, mode: run.mode,
    exportedAt: run.exportedAt, status: run.status, isNegativeTest: run.isNegativeTest,
    totalAssertions: run.totalAssertions, passedAssertions: run.passedAssertions, failedAssertions: run.failedAssertions,
    failureCount: run.failureCount, stageCount: run.stageCount, assertionStages: assertions,
  };
  const model = buildArchitecturePackModel(pack);
  const definitions = sanitizeNodeDefinitions(pack.nodes, pack.systems);
  const nodes = definitions.map(definition => {
    const state = pack.getAssertionState(definition.id, result);
    return {
      node: { ...definition, position: { ...definition.position }, badges: [...definition.badges], canSee: [...definition.canSee], mustNotSee: [...definition.mustNotSee], derivedFrom: definition.derivedFrom ? [...definition.derivedFrom] : undefined },
      state: { ...state, failures: [...state.failures], assertion: state.assertion ? { ...state.assertion, failures: [...state.assertion.failures] } : null },
    };
  });
  const scenario = pack.getScenarioForRun(result);
  const signals = getVisibleSignals("all", { type: "node", id: "" }, scenario, getRunKind(result, scenario), pack.allowedSignals, pack.forbiddenSignals).map(signal => ({ ...signal }));
  const lanes = pack.systems.map((system, index) => ({
    id: model.laneHeaderIdBySystem[system.id], system: { ...system }, geometry: getLaneGeometryForSystem(system.id, index, definitions),
    nodeCount: nodes.filter(item => item.node.systemId === system.id).length,
    coveredCount: nodes.filter(item => item.node.systemId === system.id && item.state.status !== "UNKNOWN").length,
    failureCount: nodes.filter(item => item.node.systemId === system.id && item.state.status === "FAIL").length,
  }));
  return { title: pack.canvasTitle, packId: pack.id, locale, generatedAt, snapshotOnly, run: result,
    scenario: scenario ? { code: scenario.code, label: scenario.label } : null, nodes, signals, lanes };
}

export type PrintReport = ReturnType<typeof buildPrintReport>;
