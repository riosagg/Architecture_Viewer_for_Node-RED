import type { LucideIcon } from "lucide-react";

import type {
  NodeRedAssertionStage,
  NodeRedRunSummary,
} from "@/lib/node-red-export-loader";

export type ArchitectureBadge =
  | "LOCAL_ONLY"
  | "COMMITMENT"
  | "ENCRYPTED"
  | "OPAQUE"
  | "SHORT_LIVED";

export type ArchitecturePrinciple = {
  icon: LucideIcon;
  label: string;
};

export type ArchitectureNodeId = string;

export type ArchitectureSignalType =
  | "content"
  | "control"
  | "assertion"
  | "policy"
  | "delivery"
  | "payment"
  | "entitlement"
  | "key"
  | "relay"
  | "forbidden";

export type SignalMode = "normal" | "all" | "forbidden" | "selected";

export type CanvasFocusTone = "primary" | "related" | "normal" | "dimmed";

export type InspectorSelection =
  | { type: "node"; id: ArchitectureNodeId }
  | { type: "signal"; id: string };

export type ArchitectureNodeDefinition = {
  id: ArchitectureNodeId;
  title: string;
  systemId: ArchitectureSystemId;
  role: string;
  icon: LucideIcon;
  badges: ArchitectureBadge[];
  canSee: string[];
  mustNotSee: string[];
  position: {
    x: number;
    y: number;
  };
  derivedFrom?: ArchitectureNodeId[];
  directAssertionStage?: string;
};

export type ArchitectureSystemId = string;

export type ArchitectureSystemDefinition = {
  id: ArchitectureSystemId;
  title: string;
  subtitle: string;
  accentClass: string;
};

export type ArchitectureSignal = {
  id: string;
  label: string;
  type: ArchitectureSignalType;
  source: ArchitectureNodeId;
  target: ArchitectureNodeId;
  allowed: boolean;
  description: string;
  relatedScenario?: string;
};

export type NodeAssertionState = {
  status: "PASS" | "FAIL" | "UNKNOWN";
  derived: boolean;
  coveredBy: string;
  assertion: NodeRedAssertionStage | null;
  failures: string[];
};

export type ScenarioMapping = {
  code: string;
  runIds?: string[];
  label: string;
  signalId: string;
  nodeId: ArchitectureNodeId;
  expectedAssertionStage: string;
};

export type ArchitectureRunOption = {
  id: string;
  label: string;
  run: NodeRedRunSummary;
};

export type SerializedNodeAssertionState = {
  status: NodeAssertionState["status"];
  derived: boolean;
  coveredBy: string;
  assertionStage: string | null;
  assertionRule: string | null;
  failures: string[];
};

export type VisualSnapshotSchemaVersion = "node-red-architecture-snapshot-v0.1";

export type VisualSnapshotViewport = {
  x: number;
  y: number;
  zoom: number;
};

export type VisualSnapshotNodeState = {
  id: ArchitectureNodeId;
  title: string;
  systemId: ArchitectureSystemId;
  status: NodeAssertionState["status"];
  coveredBy: string;
  selected: boolean;
  tone: CanvasFocusTone;
  opacity: number;
  hasScenarioMarker: boolean;
};

export type VisualSnapshotSignalState = {
  id: string;
  source: ArchitectureNodeId;
  target: ArchitectureNodeId;
  type: ArchitectureSignalType;
  label: string;
  allowed: boolean;
  description: string;
  relatedScenario?: string;
  visible: boolean;
  tone: CanvasFocusTone;
  opacity: number;
  hasScenarioMarker: boolean;
};

export type VisualSnapshotArchitectureState = {
  nodes: VisualSnapshotNodeState[];
  signals: VisualSnapshotSignalState[];
  assertionStates: Record<string, SerializedNodeAssertionState>;
  focusedNodeIds: string[];
  focusedEdgeIds: string[];
};

export type VisualSnapshot = {
  schemaVersion: VisualSnapshotSchemaVersion;
  exportedAt: string;
  sourceRunId: string;
  sourceFlow?: string;
  sourceLabel?: string;
  projectPackId?: string;
  selectedRunId: string;
  selectedNodeId?: ArchitectureNodeId | null;
  selectedSignalId?: string | null;
  signalVisibility: SignalMode;
  focusSelectedRun: boolean;
  viewport?: VisualSnapshotViewport;
  architectureState: VisualSnapshotArchitectureState;
  normalizedRun: NodeRedRunSummary;
  rawExport?: unknown;
};
