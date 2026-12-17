import type { ProjectPack } from "@/project-packs/types";
import { createIdAllocator } from "@/lib/unique-id.mjs";

import type {
  ArchitectureNodeDefinition,
  ArchitectureSignal,
  ArchitectureSystemDefinition,
  InspectorSelection,
  ScenarioMapping,
} from "./architecture-types";

export type ArchitecturePackModel = {
  projectPack: ProjectPack;
  nodes: ArchitectureNodeDefinition[];
  systems: ArchitectureSystemDefinition[];
  allowedSignals: ArchitectureSignal[];
  forbiddenSignals: ArchitectureSignal[];
  allSignals: ArchitectureSignal[];
  nodeById: Record<string, ArchitectureNodeDefinition>;
  systemById: Record<string, ArchitectureSystemDefinition>;
  scenarioByCode: Record<string, ScenarioMapping>;
  laneHeaderIdBySystem: Record<string, string>;
  defaultSelection: InspectorSelection;
};

export function buildArchitecturePackModel(projectPack: ProjectPack): ArchitecturePackModel {
  const nodeById = Object.fromEntries(
    projectPack.nodes.map((node) => [node.id, node]),
  ) as Record<string, ArchitectureNodeDefinition>;
  const systemById = Object.fromEntries(
    projectPack.systems.map((system) => [system.id, system]),
  ) as Record<string, ArchitectureSystemDefinition>;
  const scenarioByCode = Object.fromEntries(
    projectPack.scenarios.map((scenario) => [scenario.code, scenario]),
  ) as Record<string, ScenarioMapping>;
  const defaultNodeId =
    projectPack.defaultSelectedNodeId ?? projectPack.nodes[0]?.id ?? "";
  const allocateHeaderId = createIdAllocator(projectPack.nodes.map((node) => node.id));
  const laneHeaderIdBySystem = Object.fromEntries(
    projectPack.systems.map((system) => [
      system.id,
      allocateHeaderId(`lane_${system.id.replace(/[^a-zA-Z0-9_-]+/g, "_")}`),
    ]),
  );

  return {
    projectPack,
    nodes: projectPack.nodes,
    systems: projectPack.systems,
    allowedSignals: projectPack.allowedSignals,
    forbiddenSignals: projectPack.forbiddenSignals,
    allSignals: [...projectPack.allowedSignals, ...projectPack.forbiddenSignals],
    nodeById,
    systemById,
    scenarioByCode,
    laneHeaderIdBySystem,
    defaultSelection: { type: "node", id: defaultNodeId },
  };
}

export function getArchitectureNode(
  model: Pick<ArchitecturePackModel, "nodeById">,
  nodeId: unknown,
): ArchitectureNodeDefinition | null {
  return typeof nodeId === "string" && Object.hasOwn(model.nodeById, nodeId)
    ? model.nodeById[nodeId]
    : null;
}
