import type { NodeRedRunSummary } from "./node-red-normalizer.mjs";
type ScenarioCode = { code: string; runIds?: readonly string[] };
type ScenarioRun = Pick<NodeRedRunSummary, "id" | "fileName" | "flow" | "scenario">;
export function findScenarioForRun<T extends ScenarioCode>(scenarios: readonly T[], run: ScenarioRun | null): T | null;
