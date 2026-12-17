"use client";

import type {
  NodeRedAssertionStage,
  NodeRedRunStatus,
  NodeRedRunSummary,
} from "@/lib/node-red-export-loader";

import type {
  SerializedNodeAssertionState,
  SignalMode,
  VisualSnapshot,
} from "./architecture-types";

export const VISUAL_SNAPSHOT_SCHEMA_VERSION = "node-red-architecture-snapshot-v0.1" as const;

const SIGNAL_MODES: SignalMode[] = ["normal", "all", "forbidden", "selected"];
const RUN_STATUSES: NodeRedRunStatus[] = ["PASS", "FAIL", "UNKNOWN"];
const SNAPSHOT_SCHEMA_VERSIONS = [VISUAL_SNAPSHOT_SCHEMA_VERSION] as const;

export function createSnapshotDownloadName(runId: string, exportedAt: string) {
  const safeRunId = runId.replace(/[^a-zA-Z0-9_-]+/g, "_");
  const safeTimestamp = exportedAt.replace(/[:.]/g, "-");

  return `node_red_architecture_snapshot_${safeRunId}_${safeTimestamp}.json`;
}

export function downloadVisualSnapshot(snapshot: VisualSnapshot) {
  const payload = JSON.stringify(snapshot, null, 2);
  const blob = new Blob([payload], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");

  anchor.href = url;
  anchor.download = createSnapshotDownloadName(snapshot.selectedRunId, snapshot.exportedAt);
  anchor.click();

  window.setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 0);
}

export function parseVisualSnapshot(text: string) {
  try {
    const parsed = JSON.parse(text) as unknown;
    const snapshot = coerceVisualSnapshot(parsed);

    if (!snapshot) {
      return {
        snapshot: null,
        error: "Invalid visual snapshot schema.",
      };
    }

    return {
      snapshot,
      error: null,
    };
  } catch {
    return {
      snapshot: null,
      error: "Snapshot file is not valid JSON.",
    };
  }
}

export function serializeAssertionState(
  state:
    | SerializedNodeAssertionState
    | {
        status: SerializedNodeAssertionState["status"];
        derived: boolean;
        coveredBy: string;
        assertion: NodeRedAssertionStage | null;
        failures: string[];
      },
): SerializedNodeAssertionState {
  if ("assertionStage" in state) {
    return state;
  }

  return {
    status: state.status,
    derived: state.derived,
    coveredBy: state.coveredBy,
    assertionStage: state.assertion?.stage ?? null,
    assertionRule: state.assertion?.rule ?? null,
    failures: state.failures,
  };
}

export function resolveSnapshotRun(snapshot: VisualSnapshot, runs: NodeRedRunSummary[]) {
  const matchedRun =
    runs.find((run) => run.id === snapshot.selectedRunId) ??
    runs.find((run) => run.id === snapshot.sourceRunId) ??
    null;

  return {
    run: matchedRun ?? snapshot.normalizedRun,
    isSnapshotOnly: matchedRun === null,
  };
}

export function isArchitectureNodeId(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function coerceVisualSnapshot(value: unknown): VisualSnapshot | null {
  if (!isRecord(value)) {
    return null;
  }

  if (!isSnapshotSchemaVersion(value.schemaVersion)) {
    return null;
  }

  if (
    typeof value.exportedAt !== "string" ||
    typeof value.sourceRunId !== "string" ||
    typeof value.selectedRunId !== "string" ||
    !isSignalMode(value.signalVisibility) ||
    typeof value.focusSelectedRun !== "boolean"
  ) {
    return null;
  }

  const normalizedRun = coerceRunSummary(value.normalizedRun);
  if (!normalizedRun) {
    return null;
  }

  const viewport = coerceViewport(value.viewport);
  const architectureState = coerceArchitectureState(value.architectureState);

  if (!architectureState) {
    return null;
  }

  return {
    schemaVersion: VISUAL_SNAPSHOT_SCHEMA_VERSION,
    exportedAt: value.exportedAt,
    sourceRunId: value.sourceRunId,
    sourceFlow: typeof value.sourceFlow === "string" ? value.sourceFlow : undefined,
    sourceLabel: typeof value.sourceLabel === "string" ? value.sourceLabel : undefined,
    projectPackId: typeof value.projectPackId === "string" ? value.projectPackId : undefined,
    selectedRunId: value.selectedRunId,
    selectedNodeId:
      value.selectedNodeId == null
        ? null
        : isArchitectureNodeId(value.selectedNodeId)
          ? value.selectedNodeId
          : null,
    selectedSignalId:
      value.selectedSignalId == null
        ? null
        : typeof value.selectedSignalId === "string"
          ? value.selectedSignalId
          : null,
    signalVisibility: value.signalVisibility,
    focusSelectedRun: value.focusSelectedRun,
    viewport: viewport ?? undefined,
    architectureState,
    normalizedRun,
    rawExport: value.rawExport,
  };
}

function coerceViewport(value: unknown) {
  if (!isRecord(value)) {
    return null;
  }

  if (
    typeof value.x !== "number" ||
    !Number.isFinite(value.x) ||
    typeof value.y !== "number" ||
    !Number.isFinite(value.y) ||
    typeof value.zoom !== "number" ||
    !Number.isFinite(value.zoom)
  ) {
    return null;
  }

  return {
    x: value.x,
    y: value.y,
    zoom: value.zoom,
  };
}

function coerceArchitectureState(value: unknown) {
  if (!isRecord(value)) {
    return null;
  }

  if (
    !Array.isArray(value.nodes) ||
    !Array.isArray(value.signals) ||
    !isRecord(value.assertionStates) ||
    !Array.isArray(value.focusedNodeIds) ||
    !Array.isArray(value.focusedEdgeIds)
  ) {
    return null;
  }

  return {
    nodes: value.nodes,
    signals: value.signals,
    assertionStates: value.assertionStates as Record<string, SerializedNodeAssertionState>,
    focusedNodeIds: value.focusedNodeIds.filter(
      (item): item is string => typeof item === "string",
    ),
    focusedEdgeIds: value.focusedEdgeIds.filter(
      (item): item is string => typeof item === "string",
    ),
  };
}

function coerceRunSummary(value: unknown): NodeRedRunSummary | null {
  if (!isRecord(value)) {
    return null;
  }

  if (
    typeof value.id !== "string" ||
    typeof value.fileName !== "string" ||
    typeof value.flow !== "string" ||
    typeof value.mode !== "string" ||
    !isRunStatus(value.status)
  ) {
    return null;
  }

  const assertionStages = coerceAssertionStages(value.assertionStages);
  if (!assertionStages) {
    return null;
  }

  return {
    id: value.id,
    fileName: value.fileName,
    flow: value.flow,
    scenario: typeof value.scenario === "string" ? value.scenario : undefined,
    mode: value.mode,
    exportedAt:
      typeof value.exportedAt === "string" || value.exportedAt === null
        ? value.exportedAt
        : null,
    status: value.status,
    totalAssertions: toFiniteNumber(value.totalAssertions),
    passedAssertions: toFiniteNumber(value.passedAssertions),
    failedAssertions: toFiniteNumber(value.failedAssertions),
    failureCount: toFiniteNumber(value.failureCount),
    stageCount: toFiniteNumber(value.stageCount),
    isNegativeTest: Boolean(value.isNegativeTest),
    assertionStages,
  };
}

function coerceAssertionStages(value: unknown): NodeRedAssertionStage[] | null {
  if (!Array.isArray(value)) {
    return null;
  }

  const stages = value.map((item) => {
    if (!isRecord(item) || typeof item.stage !== "string") {
      return null;
    }

    return {
      stage: item.stage,
      pass:
        typeof item.pass === "boolean" || item.pass === null ? item.pass : null,
      rule: typeof item.rule === "string" || item.rule === null ? item.rule : null,
      failures: Array.isArray(item.failures)
        ? item.failures.filter((failure): failure is string => typeof failure === "string")
        : [],
    };
  });

  if (stages.some((stage) => stage === null)) {
    return null;
  }

  return stages as NodeRedAssertionStage[];
}

function isSignalMode(value: unknown): value is SignalMode {
  return typeof value === "string" && SIGNAL_MODES.includes(value as SignalMode);
}

function isRunStatus(value: unknown): value is NodeRedRunStatus {
  return typeof value === "string" && RUN_STATUSES.includes(value as NodeRedRunStatus);
}

function isSnapshotSchemaVersion(value: unknown): value is VisualSnapshot["schemaVersion"] {
  return (
    typeof value === "string" &&
    SNAPSHOT_SCHEMA_VERSIONS.includes(
      value as (typeof SNAPSHOT_SCHEMA_VERSIONS)[number],
    )
  );
}

function toFiniteNumber(value: unknown) {
  return typeof value === "number" && Number.isFinite(value) ? value : 0;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}
