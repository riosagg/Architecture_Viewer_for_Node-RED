import type {
  NodeRedAssertionStage,
  NodeRedRunSummary,
} from "@/lib/node-red-export-loader";
import type {
  ArchitectureNodeDefinition,
  ArchitecturePrinciple,
  ArchitectureRunOption,
  ArchitectureSignal,
  ArchitectureSystemDefinition,
  NodeAssertionState,
  ScenarioMapping,
} from "@/components/architecture/architecture-types";
import type { Locale } from "@/i18n/locale-store.mjs";

export type ProjectPack = {
  id: string;
  translations?: Partial<Record<Locale, Record<string, string>>>;
  badgeLabel: string;
  canvasTitle: string;
  canvasDescription: string;
  principles: ArchitecturePrinciple[];
  systems: ArchitectureSystemDefinition[];
  nodes: ArchitectureNodeDefinition[];
  allowedSignals: ArchitectureSignal[];
  forbiddenSignals: ArchitectureSignal[];
  scenarios: ScenarioMapping[];
  defaultSelectedNodeId?: string;
  buildRunOptions: (runs: NodeRedRunSummary[]) => ArchitectureRunOption[];
  getDefaultRun: (runs: NodeRedRunSummary[]) => NodeRedRunSummary | null;
  getAssertionState: (nodeId: string, run: NodeRedRunSummary | null) => NodeAssertionState;
  getScenarioForRun: (run: NodeRedRunSummary | null) => ScenarioMapping | null;
  getScenarioByCode: (code: string | null | undefined) => ScenarioMapping | null;
  matchAssertion: (
    assertions: NodeRedAssertionStage[],
    directStage: string,
  ) => NodeRedAssertionStage | null;
};
