import type { ArchitectureNodeDefinition, NodeAssertionState } from "../components/architecture/architecture-types";
import type { NodeRedRunSummary } from "./node-red-normalizer.mjs";
export function getNodeAssertionState(nodes: readonly ArchitectureNodeDefinition[], nodeId: string, run: NodeRedRunSummary | null): NodeAssertionState;
