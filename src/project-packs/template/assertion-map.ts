import type {
  NodeRedAssertionStage,
  NodeRedRunSummary,
} from "@/lib/node-red-export-loader";
import type {
  ArchitectureRunOption,
  NodeAssertionState,
} from "@/components/architecture/architecture-types";

import { getNodeAssertionState } from "@/lib/assertion-state.mjs";

import { templateNodes } from "./architecture-model";
import { getTemplateScenarioForRun } from "./scenarios";

const templateDirectAssertionStages = templateNodes
  .map((node) => node.directAssertionStage)
  .filter((stage): stage is string => typeof stage === "string");

export function buildTemplateRunOptions(
  runs: NodeRedRunSummary[],
): ArchitectureRunOption[] {
  return runs.map((run) => ({
    id: run.id,
    label: describeTemplateRun(run),
    run,
  }));
}

export function getTemplateDefaultRun(
  runs: NodeRedRunSummary[],
): NodeRedRunSummary | null {
  return (
    runs.find(
      (run) =>
        hasTemplateCoverage(run) &&
        run.status === "PASS" &&
        !run.isNegativeTest &&
        `${run.fileName} ${run.flow} ${run.id} ${run.scenario ?? ""}`.toUpperCase().includes("STANDARD_PASS"),
    ) ??
    runs.find(
      (run) => hasTemplateCoverage(run) && run.status === "PASS" && !run.isNegativeTest,
    ) ??
    runs.find((run) => hasTemplateCoverage(run)) ??
    null
  );
}

export function getTemplateAssertionState(
  nodeId: string,
  run: NodeRedRunSummary | null,
): NodeAssertionState {
  return getNodeAssertionState(templateNodes, nodeId, run);
}

export function matchTemplateAssertion(
  assertions: NodeRedAssertionStage[],
  directStage: string,
): NodeRedAssertionStage | null {
  const expected = directStage.toLowerCase();
  return assertions.find((assertion) => assertion.stage.toLowerCase() === expected) ?? null;
}

export function hasTemplateCoverage(run: NodeRedRunSummary) {
  return templateDirectAssertionStages.some(
    (stage) => matchTemplateAssertion(run.assertionStages, stage) !== null,
  );
}

function describeTemplateRun(run: NodeRedRunSummary): string {
  const unmappedSuffix = hasTemplateCoverage(run) ? "" : " [unmapped]";
  const normalized = `${run.fileName} ${run.flow} ${run.id} ${run.scenario ?? ""}`.toUpperCase();

  if (
    hasTemplateCoverage(run) &&
    run.status === "PASS" &&
    !run.isNegativeTest &&
    normalized.includes("STANDARD_PASS")
  ) {
    return `Template Standard PASS (${run.id})${unmappedSuffix}`;
  }

  const scenario = getTemplateScenarioForRun(run);

  if (scenario) {
    return `${scenario.label} (${run.id})${unmappedSuffix}`;
  }

  if (run.isNegativeTest) {
    return `Negative scenario (${run.id})${unmappedSuffix}`;
  }

  return `${run.flow} (${run.id})${unmappedSuffix}`;
}
