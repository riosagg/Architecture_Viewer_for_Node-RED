import type { NodeRedRunSummary } from "@/lib/node-red-export-loader";
import type { ProjectPack } from "@/project-packs/types";
import { getArchitectureNode, type ArchitecturePackModel } from "./architecture-model";
import type { ArchitectureSignal, InspectorSelection, ScenarioMapping, SignalMode, VisualSnapshot } from "./architecture-types";

export function getVisibleSignals(
  signalMode: SignalMode,
  selection: InspectorSelection,
  selectedScenario: ScenarioMapping | null,
  runKind: "standard" | "unit-negative" | "full-negative",
  allowedSignals: ArchitectureSignal[],
  forbiddenSignals: ArchitectureSignal[],
) {
  const selectedScenarioSignal = selectedScenario
    ? forbiddenSignals.find((signal) => signal.id === selectedScenario.signalId) ?? null
    : null;
  const relevantSelectedSignal = selection.type === "signal"
    ? forbiddenSignals.find((signal) => signal.id === selection.id) ?? null
    : null;
  const relevantForbiddenSignals = runKind === "full-negative"
    ? forbiddenSignals
    : runKind === "unit-negative"
      ? [selectedScenarioSignal ?? relevantSelectedSignal].filter(
          (signal): signal is ArchitectureSignal => signal !== null,
        )
      : [];

  if (signalMode === "forbidden") return relevantForbiddenSignals;
  const available = [...allowedSignals, ...relevantForbiddenSignals];
  if (signalMode === "selected") {
    return selection.type === "signal" ? available.filter((signal) => signal.id === selection.id) : [];
  }
  return available;
}

export function getRunKind(run: NodeRedRunSummary | null, selectedScenario: ScenarioMapping | null) {
  if (run?.isNegativeTest && selectedScenario) return "unit-negative" as const;
  if (run?.isNegativeTest) return "full-negative" as const;
  return "standard" as const;
}

export function getFallbackSelection(
  run: NodeRedRunSummary | null,
  selectedScenario: ScenarioMapping | null,
  projectPack: ProjectPack,
  defaultSelection: InspectorSelection,
): InspectorSelection {
  if (selectedScenario) return { type: "node", id: selectedScenario.nodeId };
  if (!run) return defaultSelection;
  const scenario = projectPack.getScenarioForRun(run);
  return scenario ? { type: "node", id: scenario.nodeId } : defaultSelection;
}

export function getSelectionForImportedSnapshot(
  snapshot: VisualSnapshot,
  run: NodeRedRunSummary | null,
  architecturePack: ArchitecturePackModel,
  projectPack: ProjectPack,
): InspectorSelection {
  const selectedScenario = projectPack.getScenarioForRun(run);
  const savedNode = getArchitectureNode(architecturePack, snapshot.selectedNodeId);
  const fallback = getFallbackSelection(run, selectedScenario, projectPack, architecturePack.defaultSelection);
  const fallbackNode = fallback.type === "node" ? getArchitectureNode(architecturePack, fallback.id) : null;
  const defaultNode = architecturePack.defaultSelection.type === "node"
    ? getArchitectureNode(architecturePack, architecturePack.defaultSelection.id)
    : null;
  const safeFallback: InspectorSelection = {
    type: "node", id: fallbackNode?.id ?? defaultNode?.id ?? architecturePack.nodes[0]?.id ?? "",
  };
  const savedSignal = architecturePack.allSignals.find((signal) => signal.id === snapshot.selectedSignalId);
  const nodeSelection: InspectorSelection = savedNode ? { type: "node", id: savedNode.id } : safeFallback;
  const candidate: InspectorSelection = savedSignal ? { type: "signal", id: savedSignal.id } : nodeSelection;
  const visible = getVisibleSignals(
    snapshot.signalVisibility, candidate, selectedScenario, getRunKind(run, selectedScenario),
    architecturePack.allowedSignals, architecturePack.forbiddenSignals,
  );
  return candidate.type === "signal" && !visible.some((signal) => signal.id === candidate.id)
    ? nodeSelection
    : candidate;
}
