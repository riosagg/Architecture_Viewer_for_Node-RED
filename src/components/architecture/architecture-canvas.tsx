"use client";

import "@xyflow/react/dist/style.css";
import dynamic from "next/dynamic";
import { chooseSourceHandle, chooseTargetHandle, getLaneGeometryForSystem, isFiniteLaneGeometry, isFinitePosition, sanitizeNodeDefinitions, type LaneGeometry } from "./architecture-layout";
import { buildPrintReport, type PrintReport } from "./architecture-print-model";

import {
  Background,
  MarkerType,
  ReactFlow,
  type ReactFlowInstance,
  type Edge,
  type EdgeTypes,
  type Node,
  type NodeTypes,
  type Viewport,
} from "@xyflow/react";
import { type ChangeEvent, useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { handleCanvasKey, isolateCanvas, restoreFocus } from "@/lib/focus-return.mjs";
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type {
  NodeRedRunSummary,
  NodeRedRunsResponse,
} from "@/lib/node-red-export-loader";
import { getProjectPackById, resolveProjectPackId } from "@/project-packs/registry";
import type { ProjectPack } from "@/project-packs/types";
import { useI18n } from "@/i18n/provider";
import type { MessageKey, MessageValues } from "@/i18n/messages";
import { formatDate, localizeProjectPack, runOptionLabel, sourceMessage, sourceNote, translateKnown } from "@/i18n/presentation";

import {
  buildArchitecturePackModel,
  getArchitectureNode,
} from "./architecture-model";
import {
  getFallbackSelection,
  getRunKind,
  getSelectionForImportedSnapshot,
  getVisibleSignals,
} from "./architecture-selection";
import {
  downloadVisualSnapshot,
  parseVisualSnapshot,
  resolveSnapshotRun,
  serializeAssertionState,
  VISUAL_SNAPSHOT_SCHEMA_VERSION,
} from "./architecture-snapshot";
import { ArchitectureInspector } from "./architecture-inspector";
import { ArchitectureToolbar, CanvasActions, CanvasShell } from "./architecture-controls";
import { DESKTOP_INSPECTOR_QUERY, useDesktopLayout } from "./use-desktop-layout";
import { ArchitectureFlowEdge, type ArchitectureFlowEdgeData } from "./flow-edge";
import { ArchitectureFlowNode, type ArchitectureFlowNodeData } from "./architecture-node";
import { PrivacyBoundaryStrip } from "./privacy-boundary-strip";
import { SignalLegend } from "./signal-legend";
import {
  SystemLaneHeaderNode,
  type SystemLaneHeaderData,
} from "./system-lane-header";
import type {
  CanvasFocusTone,
  ArchitectureSignal,
  InspectorSelection,
  NodeAssertionState,
  ScenarioMapping,
  SerializedNodeAssertionState,
  SignalMode,
  VisualSnapshot,
} from "./architecture-types";

type ArchitectureCanvasProps = {
  runs: NodeRedRunSummary[];
  sourceLabel: string;
  source: NodeRedRunsResponse["source"];
  errors: string[];
  projectPackId?: string | null;
};

type SnapshotState = {
  mode: "snapshot-only";
  run: NodeRedRunSummary;
  snapshot: VisualSnapshot;
};

type SnapshotNotice = {
  tone: "success" | "error";
  message: MessageKey;
  values?: MessageValues;
};


const nodeTypes: NodeTypes = {
  architecture: ArchitectureFlowNode,
  system_lane_header: SystemLaneHeaderNode,
};

const edgeTypes: EdgeTypes = {
  architecture: ArchitectureFlowEdge,
};

const CANVAS_MIN_WIDTH = 1664;
const DEFAULT_CANVAS_HEIGHT = 840;
const SAFE_DEFAULT_VIEWPORT: Viewport = { x: 0, y: 0, zoom: 0.85 };
const ArchitecturePrintReport = dynamic(() => import("./architecture-print-report").then(module => module.ArchitecturePrintReport), { ssr: false });


export function ArchitectureCanvas({
  runs,
  sourceLabel,
  source,
  errors,
  projectPackId,
}: ArchitectureCanvasProps) {
  const { locale, t } = useI18n();
  const resolvedProjectPackId = resolveProjectPackId(projectPackId);
  const projectPack = getProjectPackById(resolvedProjectPackId);
  const architecturePack = useMemo(
    () => buildArchitecturePackModel(projectPack),
    [projectPack],
  );
  const displayPack = useMemo(() => localizeProjectPack(projectPack, locale), [projectPack, locale]);
  const displayModel = useMemo(() => buildArchitecturePackModel(displayPack), [displayPack]);
  const displaySignals = useMemo(() => new Map(displayModel.allSignals.map(signal => [signal.id, signal])), [displayModel]);
  const canvasNodes = useMemo(
    () => sanitizeNodeDefinitions(architecturePack.nodes, architecturePack.systems),
    [architecturePack.nodes, architecturePack.systems],
  );
  const layoutPositions = useMemo(
    () =>
      Object.fromEntries(
        canvasNodes.map((node) => [node.id, node.position]),
      ) as Record<string, { x: number; y: number }>,
    [canvasNodes],
  );
  const laneGeometryBySystem = useMemo(
    () =>
      Object.fromEntries(
        architecturePack.systems.map((system, laneIndex) => {
          return [
            system.id,
            getLaneGeometryForSystem(system.id, laneIndex, canvasNodes),
          ];
        }),
      ) as Record<string, LaneGeometry>,
    [architecturePack.systems, canvasNodes],
  );
  const [selection, setSelection] = useState<InspectorSelection>(
    architecturePack.defaultSelection,
  );
  const [signalMode, setSignalMode] = useState<SignalMode>("normal");
  const [focusMode, setFocusMode] = useState<boolean>(() =>
    shouldDefaultFocus(projectPack.getDefaultRun(runs), projectPack),
  );
  const [reactFlowInstance, setReactFlowInstance] =
    useState<ReactFlowInstance<Node, Edge> | null>(null);
  const [isCanvasExpandedFallback, setIsCanvasExpandedFallback] = useState(false);
  const [isBrowserFullscreen, setIsBrowserFullscreen] = useState(false);
  const isDesktop = useDesktopLayout();
  const [detailsOpen, setDetailsOpen] = useState(false);
  const detailsId = useId();
  const detailsButtonRef = useRef<HTMLButtonElement | null>(null);
  const detailsReturnFocusRef = useRef<HTMLElement | null>(null);
  const inspectorPanelRef = useRef<HTMLElement | null>(null);
  const [snapshotState, setSnapshotState] = useState<SnapshotState | null>(null);
  const [snapshotNotice, setSnapshotNotice] = useState<SnapshotNotice | null>(null);
  const [printReport, setPrintReport] = useState<PrintReport | null>(null);
  const printViewportRef = useRef<Viewport | null>(null);
  const importInputRef = useRef<HTMLInputElement | null>(null);
  const pendingViewportRef = useRef<Viewport | null>(null);
  const [selectedRunId, setSelectedRunId] = useState<string | null>(() =>
    projectPack.getDefaultRun(runs)?.id ?? null,
  );
  const [canvasShell, setCanvasShell] = useState<HTMLDivElement | null>(null);
  const availableRuns = useMemo(
    () =>
      snapshotState && !runs.some((run) => run.id === snapshotState.run.id)
        ? [snapshotState.run, ...runs]
        : runs,
    [runs, snapshotState],
  );
  const defaultRunId = projectPack.getDefaultRun(availableRuns)?.id ?? null;

  const runOptions = useMemo(
    () => projectPack.buildRunOptions(availableRuns).map(option =>
      locale === "en" ? option : { ...option, label: runOptionLabel(option, projectPack, displayPack, t) }),
    [availableRuns, displayPack, locale, projectPack, t],
  );
  const activeRunId =
    selectedRunId && availableRuns.some((run) => run.id === selectedRunId)
      ? selectedRunId
      : defaultRunId;
  const selectedRun =
    availableRuns.find((run) => run.id === activeRunId) ??
    projectPack.getDefaultRun(availableRuns);
  const selectedRunMappedStageCount = selectedRun
    ? getMappedStageCount(projectPack, selectedRun)
    : 0;
  const selectedScenario = projectPack.getScenarioForRun(selectedRun);
  const runKind = getRunKind(selectedRun, selectedScenario);
  const isSnapshotOnlyMode =
    snapshotState?.mode === "snapshot-only" &&
    selectedRun?.id === snapshotState.run.id &&
    !runs.some((run) => run.id === snapshotState.run.id);
  const assertionStateByNode = useMemo(
    () =>
      Object.fromEntries(
        architecturePack.nodes.map((node) => [
          node.id,
          projectPack.getAssertionState(node.id, selectedRun),
        ]),
      ) as Record<string, NodeAssertionState>,
    [architecturePack.nodes, projectPack, selectedRun],
  );

  const visibleSignals = useMemo(
    () =>
      getVisibleSignals(
        signalMode,
        selection,
        selectedScenario,
        runKind,
        architecturePack.allowedSignals,
        architecturePack.forbiddenSignals,
      ),
    [
      architecturePack.allowedSignals,
      architecturePack.forbiddenSignals,
      selection,
      selectedScenario,
      signalMode,
      runKind,
    ],
  );
  const focusState = useMemo(
    () =>
      buildFocusState({
        focusMode,
        selection,
        selectedScenario,
        visibleSignals,
        nodes: architecturePack.nodes,
        systems: architecturePack.systems,
      }),
    [
      architecturePack.nodes,
      architecturePack.systems,
      focusMode,
      selection,
      selectedScenario,
      visibleSignals,
    ],
  );
  const labelVisibility = getLabelVisibility(signalMode, selection, focusState.hasFocus);
  const canFitView = useMemo(
    () =>
      canvasNodes.length > 0 &&
      canvasNodes.every((node) => isFinitePosition(node.position)) &&
      Object.values(laneGeometryBySystem).every(isFiniteLaneGeometry),
    [canvasNodes, laneGeometryBySystem],
  );

  const selectedNode =
    selection.type === "node" ? getArchitectureNode(architecturePack, selection.id) : null;
  const selectedSignal =
    selection.type === "signal"
      ? visibleSignals.find((signal) => signal.id === selection.id) ?? null
      : null;
  const selectedSignalSource = selectedSignal?.source ?? null;
  const selectedSignalTarget = selectedSignal?.target ?? null;
  const isCanvasFullscreen = isBrowserFullscreen || isCanvasExpandedFallback;
  const useDetailsSheet = !isDesktop || isCanvasFullscreen;

  const inspectSelection = useCallback((next: InspectorSelection, trigger?: HTMLElement) => {
    setSelection(next);
    if (!isDesktop || isCanvasFullscreen) {
      detailsReturnFocusRef.current = trigger ?? (document.activeElement instanceof HTMLElement ? document.activeElement : null);
      setDetailsOpen(true);
    }
  }, [isDesktop, isCanvasFullscreen]);

  useEffect(() => {
    const media = window.matchMedia(DESKTOP_INSPECTOR_QUERY);
    const closeDetails = () => setDetailsOpen(false);
    media.addEventListener("change", closeDetails);
    return () => media.removeEventListener("change", closeDetails);
  }, []);

  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsBrowserFullscreen(document.fullscreenElement === canvasShell);
      setDetailsOpen(false);
    };

    document.addEventListener("fullscreenchange", handleFullscreenChange);
    return () => {
      document.removeEventListener("fullscreenchange", handleFullscreenChange);
    };
  }, [canvasShell]);

  useLayoutEffect(() => {
    if (!isCanvasExpandedFallback || !canvasShell) return;
    const release = isolateCanvas(canvasShell);
    const toggle = canvasShell.querySelector<HTMLButtonElement>("[data-slot=fullscreen-toggle]");
    toggle?.focus({ preventScroll: true });
    return () => {
      release();
      restoreFocus([toggle]);
    };
  }, [canvasShell, isCanvasExpandedFallback]);

  useEffect(() => {
    if (!isCanvasExpandedFallback || !canvasShell) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      handleCanvasKey(event, canvasShell, detailsOpen || !!printReport, () => setIsCanvasExpandedFallback(false));
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [canvasShell, detailsOpen, isCanvasExpandedFallback, printReport]);

  useEffect(() => {
    if (!reactFlowInstance) {
      return;
    }

    const timeoutId = window.setTimeout(() => {
      if (printViewportRef.current) return;
      if (canFitView) {
        reactFlowInstance.fitView({ padding: 0.18, duration: 400 });
        return;
      }

      reactFlowInstance.setViewport(SAFE_DEFAULT_VIEWPORT, { duration: 0 });
    }, 140);

    return () => {
      window.clearTimeout(timeoutId);
    };
  }, [canFitView, isCanvasFullscreen, reactFlowInstance]);

  useEffect(() => {
    if (!reactFlowInstance || !pendingViewportRef.current) {
      return;
    }

    reactFlowInstance.setViewport(pendingViewportRef.current, { duration: 400 });
    pendingViewportRef.current = null;
  }, [reactFlowInstance]);

  const graphNodes = useMemo(
    () => {
      const systemHeaders = architecturePack.systems.map(
        (system): Node<SystemLaneHeaderData> => {
          const geometry = laneGeometryBySystem[system.id];

          return {
            id: architecturePack.laneHeaderIdBySystem[system.id],
            type: "system_lane_header",
            position: { x: geometry.x, y: geometry.y },
            draggable: false,
            selectable: false,
            zIndex: 0,
            data: {
              system: displayModel.systemById[system.id],
              nodeCount: canvasNodes.filter((node) => node.systemId === system.id).length,
              coveredCount: canvasNodes.filter(
                (node) =>
                  node.systemId === system.id &&
                  assertionStateByNode[node.id].status !== "UNKNOWN",
              ).length,
              failureCount: canvasNodes.filter(
                (node) =>
                  node.systemId === system.id &&
                  assertionStateByNode[node.id].status === "FAIL",
              ).length,
              tone: focusState.laneTones.get(system.id) ?? "normal",
              opacity: focusState.laneOpacity.get(system.id) ?? 1,
              backdropWidth: geometry.width,
              backdropHeight: geometry.height,
            },
          };
        },
      );

      const architectureGraphNodes = canvasNodes.map(
        (node): Node<ArchitectureFlowNodeData> => ({
          id: node.id,
          ariaLabel: displayModel.nodeById[node.id].title,
          type: "architecture",
          position: layoutPositions[node.id],
          draggable: false,
          zIndex: 10,
          hidden:
            signalMode === "selected" &&
            selectedSignal !== null &&
            selection.type === "signal" &&
            selectedSignalSource !== node.id &&
            selectedSignalTarget !== node.id,
          selectable: true,
          data: {
            node: displayModel.nodeById[node.id],
            state: assertionStateByNode[node.id],
            selectedNode: selection.type === "node" && selection.id === node.id,
            tone: focusState.nodeTones.get(node.id) ?? "normal",
            opacity: focusState.nodeOpacity.get(node.id) ?? 1,
            hasScenarioMarker: selectedScenario?.nodeId === node.id,
            onSelectNode: (nodeId, trigger) => inspectSelection({ type: "node", id: nodeId }, trigger),
          },
        }),
      );

      return [...systemHeaders, ...architectureGraphNodes];
    },
    [
      architecturePack,
      inspectSelection,
      displayModel,
      assertionStateByNode,
      canvasNodes,
      focusState,
      laneGeometryBySystem,
      layoutPositions,
      selectedSignal,
      selectedScenario,
      selectedSignalSource,
      selectedSignalTarget,
      selection,
      signalMode,
    ],
  );

  const graphEdges = useMemo(
    () =>
      visibleSignals.map(
        (signal): Edge<ArchitectureFlowEdgeData> => ({
          id: signal.id,
          ariaLabel: (displaySignals.get(signal.id) ?? signal).label,
          type: "architecture",
          source: signal.source,
          target: signal.target,
          sourceHandle: chooseSourceHandle(signal, layoutPositions),
          targetHandle: chooseTargetHandle(signal, layoutPositions),
          markerEnd: {
            type: MarkerType.ArrowClosed,
            width: 11,
            height: 11,
            color: signal.allowed ? "var(--theme-edge-marker)" : "var(--signal-forbidden)",
          },
          style: {
            zIndex: 1,
          },
          data: {
            signal: displaySignals.get(signal.id) ?? signal,
            tone: focusState.edgeTones.get(signal.id) ?? "normal",
            opacity: focusState.edgeOpacity.get(signal.id) ?? 1,
            visible: true,
            hasScenarioMarker: selectedScenario?.signalId === signal.id,
            showLabel:
              (labelVisibility === "all" && !focusState.hasFocus) ||
              (labelVisibility === "selected" &&
                (focusState.edgeTones.get(signal.id) === "primary" ||
                  focusState.edgeTones.get(signal.id) === "related")) ||
              (labelVisibility === "scenario" && selectedScenario?.signalId === signal.id),
            onSelectSignal: (signalId, trigger) => inspectSelection({ type: "signal", id: signalId }, trigger),
          },
        }),
      ),
    [displaySignals, focusState, inspectSelection, labelVisibility, layoutPositions, selectedScenario, visibleSignals],
  );

  const handleSelectRun = (runId: string) => {
    if (snapshotState?.mode === "snapshot-only" && runId !== snapshotState.run.id) {
      setSnapshotState(null);
    }

    setSelectedRunId(runId);
    const nextRun = availableRuns.find((run) => run.id === runId) ?? null;
    setFocusMode(shouldDefaultFocus(nextRun, projectPack));
    setSelection((currentSelection) =>
      getSelectionForRun(
        nextRun,
        currentSelection,
        projectPack,
        architecturePack.defaultSelection,
        architecturePack.allSignals,
      ),
    );
    setSnapshotNotice(null);
  };

  const handleSignalModeChange = (mode: SignalMode) => {
    setSignalMode(mode);

    if (selection.type !== "signal") {
      return;
    }

    const nextVisibleSignals = getVisibleSignals(
      mode,
      selection,
      selectedScenario,
      runKind,
      architecturePack.allowedSignals,
      architecturePack.forbiddenSignals,
    );

    if (!nextVisibleSignals.some((signal) => signal.id === selection.id)) {
      setSelection(
        getFallbackSelection(
          selectedRun,
          selectedScenario,
          projectPack,
          architecturePack.defaultSelection,
        ),
      );
    }
  };

  const handleFitView = () => {
    if (!reactFlowInstance) {
      return;
    }

    if (canFitView) {
      reactFlowInstance.fitView({ padding: 0.18, duration: 400 });
      return;
    }

    reactFlowInstance.setViewport(SAFE_DEFAULT_VIEWPORT, { duration: 0 });
  };

  const handleToggleCanvasFullscreen = async () => {
    setDetailsOpen(false);
    if (isBrowserFullscreen && document.fullscreenElement) {
      await document.exitFullscreen();
      return;
    }

    if (isCanvasExpandedFallback) {
      setIsCanvasExpandedFallback(false);
      return;
    }

    const shell = canvasShell;
    if (shell?.requestFullscreen) {
      try {
        await shell.requestFullscreen();
        return;
      } catch {
        // Fall back to an in-app fixed overlay when Fullscreen API is blocked.
      }
    }

    setIsCanvasExpandedFallback(true);
  };

  const handleExportSnapshot = () => {
    if (!selectedRun) {
      setSnapshotNotice({
        tone: "error",
        message: "No architecture state is available to export.",
      });
      return;
    }

    const exportedAt = new Date().toISOString();
    const viewport = sanitizeViewport(reactFlowInstance?.getViewport()) ?? SAFE_DEFAULT_VIEWPORT;

    const snapshot: VisualSnapshot = {
      schemaVersion: VISUAL_SNAPSHOT_SCHEMA_VERSION,
      exportedAt,
      sourceRunId: selectedRun.id,
      sourceFlow: selectedRun.flow,
      sourceLabel,
      projectPackId: projectPack.id,
      selectedRunId: selectedRun.id,
      selectedNodeId: selection.type === "node" ? selection.id : null,
      selectedSignalId: selection.type === "signal" ? selection.id : null,
      signalVisibility: signalMode,
      focusSelectedRun: focusMode,
      viewport,
      architectureState: buildSnapshotArchitectureState({
        nodes: architecturePack.nodes,
        allSignals: architecturePack.allSignals,
        assertionStateByNode,
        focusState,
        selection,
        selectedScenario,
        visibleSignals,
      }),
      normalizedRun: selectedRun,
    };

    downloadVisualSnapshot(snapshot);
    setSnapshotNotice({
      tone: "success",
      message: "Exported visual snapshot for {runId}.",
      values: { runId: selectedRun.id },
    });
  };

  const handleOpenImport = () => {
    importInputRef.current?.click();
  };

  const handleImportSnapshot = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];

    if (!file) {
      return;
    }

    let text: string;
    try { text = await file.text(); } catch {
      event.target.value = "";
      setSnapshotNotice({ tone: "error", message: "Unable to read the snapshot file. Please choose it again." });
      return;
    }
    const { snapshot, error } = parseVisualSnapshot(text);
    event.target.value = "";

    if (!snapshot) {
      setSnapshotNotice({
        tone: "error",
        message: error === "Invalid visual snapshot schema." || error === "Snapshot file is not valid JSON."
          ? error : "Unable to import the visual snapshot.",
      });
      return;
    }

    if (snapshot.projectPackId && snapshot.projectPackId !== projectPack.id) {
      setSnapshotNotice({
        tone: "error",
        message: "Snapshot pack mismatch. Active pack: {active}. Snapshot pack: {snapshot}.",
        values: { active: projectPack.id, snapshot: snapshot.projectPackId },
      });
      return;
    }

    const importedRunResult = resolveSnapshotRun(snapshot, runs);
    const importedRun = importedRunResult.run;
    const importedSelection = getSelectionForImportedSnapshot(
      snapshot,
      importedRun,
      architecturePack,
      projectPack,
    );

    setSnapshotState(
      importedRunResult.isSnapshotOnly
        ? {
            mode: "snapshot-only",
            run: importedRun,
            snapshot,
          }
        : null,
    );
    setSelectedRunId(importedRun.id);
    setSignalMode(snapshot.signalVisibility);
    setFocusMode(snapshot.focusSelectedRun);
    setSelection(importedSelection);
    pendingViewportRef.current = sanitizeViewport(snapshot.viewport);
    if (reactFlowInstance && pendingViewportRef.current) {
      reactFlowInstance.setViewport(pendingViewportRef.current, { duration: 400 });
      pendingViewportRef.current = null;
    }
    setSnapshotNotice({
      tone: "success",
      message: importedRunResult.isSnapshotOnly
        ? "Imported visual snapshot in snapshot-only mode for {runId}."
        : "Imported visual snapshot and restored run {runId}.",
      values: { runId: importedRun.id },
    });
  };

  const inspector = (
    <ArchitectureInspector
      key={`${selection.type}:${selection.id}`}
      projectPack={displayPack}
      nodeById={displayModel.nodeById}
      node={selectedNode ? displayModel.nodeById[selectedNode.id] : null}
      flow={selectedSignal ? displaySignals.get(selectedSignal.id) ?? selectedSignal : null}
      systemLayer={selectedNode ? getSystemTitle(selectedNode.systemId, displayModel.systems) : null}
      selectedRun={selectedRun ?? null}
      assertionState={selectedNode ? assertionStateByNode[selectedNode.id] : null}
      negativeScenario={selectedScenario ? displayPack.getScenarioByCode(selectedScenario.code) : null}
      focusMode={focusMode}
      focusedScenario={focusState.focusedScenario ? displayPack.getScenarioByCode(focusState.focusedScenario.code) : null}
      focusedSignal={focusState.focusedSignal ? displaySignals.get(focusState.focusedSignal.id) ?? null : null}
    />
  );
  const selectionTitle = selectedNode ? displayModel.nodeById[selectedNode.id].title : selectedSignal ? displaySignals.get(selectedSignal.id)?.label : null;

  return (
    <>
    <Sheet open={useDetailsSheet && detailsOpen} onOpenChange={setDetailsOpen}>
    <section data-slot="architecture-dashboard" className="rounded-xl border border-ui-outline/10 bg-ui-panel p-3 text-ui-heading sm:p-4">
      <header className="mb-3 space-y-2">
        <h1 className="break-words text-lg font-semibold leading-snug text-ui-heading sm:text-xl">{displayPack.canvasTitle}</h1>
        <details data-slot="pack-information" className="text-xs text-ui-muted">
          <summary className="w-fit cursor-pointer rounded py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ui-accent/70">{t("About this pack")}</summary>
          <div className="space-y-3 py-3">
            <p className="text-ui-body-soft">{displayPack.badgeLabel}</p>
            <p className="max-w-4xl text-sm leading-6 text-ui-body-soft">{displayPack.canvasDescription}</p>
            <PrivacyBoundaryStrip principles={displayPack.principles} />
            <div className="flex flex-wrap gap-x-4 gap-y-1">
              <span>{t("All runs")}: {runs.length}</span>
              <span>PASS: {runs.filter(run => run.status === "PASS").length}</span>
              <span>{t("negative test")}: {runs.filter(run => run.isNegativeTest).length}</span>
            </div>
          </div>
        </details>
      </header>

      <ArchitectureToolbar
        runOptions={runOptions} selectedRunId={selectedRun?.id ?? ""} status={selectedRun?.status}
        signalMode={signalMode} focusMode={focusMode} onSelectRun={handleSelectRun}
        onSelectSignalMode={handleSignalModeChange} onToggleFocus={() => setFocusMode(current => !current)}
      />
      <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-ui-muted">
        {selectedRun?.isNegativeTest ? <Badge variant="outline" className="border-ui-warning/30 text-ui-warning-text">{t("negative test")}</Badge> : null}
        {selectedRun && selectedRunMappedStageCount === 0 ? <Badge variant="outline" className="border-ui-warning/30 text-ui-warning-text">{t("unmapped")}</Badge> : null}
        {isSnapshotOnlyMode ? <Badge variant="outline" className="border-ui-warning/30 text-ui-warning-text">{t("snapshot-only")}</Badge> : null}
        <details className="w-full">
          <summary className="w-fit cursor-pointer rounded py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ui-accent/70">{t("Run information")}</summary>
          <dl className="grid gap-1.5 py-2 sm:grid-cols-[auto_1fr] sm:gap-x-4">
            <dt>{t("Run ID")}</dt><dd translate="no" className="break-all font-mono text-ui-body-soft">{selectedRun?.id ?? t("No run selected")}</dd>
            <dt>{t("Export source")}</dt><dd>{translateKnown(t, sourceLabel)}</dd>
          </dl>
        </details>
      </div>

      {snapshotNotice ? (
        <div
          role="status"
          className={`mt-4 rounded-lg border px-3 py-2 text-sm ${
            snapshotNotice.tone === "success"
              ? "border-ui-accent/20 bg-ui-accent-fill/10 text-ui-accent-faint"
              : "border-ui-danger/20 bg-ui-danger-fill/10 text-ui-danger-text"
          }`}
        >
          {t(snapshotNotice.message, snapshotNotice.values)}
        </div>
      ) : null}

      <div data-slot="architecture-layout" className="mt-4 grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_var(--theme-inspector-width)]">
        <div className="min-w-0">
          {runKind === "full-negative" ? (
            <div className="mt-3 rounded-lg border border-ui-danger/15 bg-ui-danger-fill/8 px-3 py-2 text-sm text-ui-danger-text">
              {t("Full negative test coverage. Multiple forbidden paths and failing assertions are expected.")}
            </div>
          ) : null}

          <CanvasShell ref={setCanvasShell} fullscreen={isCanvasFullscreen}>
            <input
              ref={importInputRef}
              type="file"
              accept="application/json,.json"
              aria-label={t("Import snapshot")}
              className="hidden"
              onChange={event => { void handleImportSnapshot(event); }}
            />
            <CanvasActions
              onPrint={() => {
                if (selectedRun) {
                  printViewportRef.current = reactFlowInstance?.getViewport() ?? null;
                  setPrintReport(buildPrintReport(displayPack, selectedRun, locale, isSnapshotOnlyMode));
                }
              }}
              onFit={handleFitView} onExport={handleExportSnapshot} onImport={handleOpenImport}
              onToggleFullscreen={() => { void handleToggleCanvasFullscreen(); }}
              onDetails={trigger => { detailsReturnFocusRef.current = trigger; setDetailsOpen(true); }}
              fullscreen={isCanvasFullscreen} hasRun={Boolean(selectedRun)} showDetails={useDetailsSheet}
              detailsOpen={detailsOpen} detailsId={detailsId} detailsButtonRef={detailsButtonRef}
              portalContainer={isCanvasFullscreen ? canvasShell : undefined}
            />
            <div className={`min-w-0 overflow-auto rounded-xl border border-ui-outline/8 bg-ui-viewport/50 ${isCanvasFullscreen ? "min-h-0 flex-1" : ""}`}>
              <div
                className="relative"
                style={{
                  minWidth: CANVAS_MIN_WIDTH,
                  height: isCanvasFullscreen ? "100%" : DEFAULT_CANVAS_HEIGHT,
                  minHeight: isCanvasFullscreen ? 320 : DEFAULT_CANVAS_HEIGHT,
                }}
              >
                <ReactFlow
                  nodes={graphNodes}
                  edges={graphEdges}
                  nodeTypes={nodeTypes}
                  edgeTypes={edgeTypes}
                  defaultViewport={SAFE_DEFAULT_VIEWPORT}
                  minZoom={0.75}
                  maxZoom={1.2}
                  nodesDraggable={false}
                  nodesConnectable={false}
                  elementsSelectable
                  colorMode="dark"
                  ariaLabelConfig={{
                    "node.a11yDescription.default": t("Press enter or space to select a node. Press escape to cancel."),
                    "node.a11yDescription.keyboardDisabled": t("Press enter or space to select a node. Press escape to cancel."),
                    "edge.a11yDescription.default": t("Press enter or space to select an edge. Press escape to cancel."),
                  }}
                  defaultEdgeOptions={{ zIndex: 1 }}
                  onInit={setReactFlowInstance}
                  onNodeClick={(_, node) => {
                    if (node.type === "architecture") inspectSelection({ type: "node", id: node.id });
                  }}
                  onEdgeClick={(_, edge) => {
                    inspectSelection({ type: "signal", id: edge.id });
                  }}
                >
                  <Background gap={24} size={1} color="var(--theme-grid)" />
                </ReactFlow>
              </div>
            </div>
          </CanvasShell>

          <div className="mt-4">
            <SignalLegend visibleSignals={visibleSignals} showScenarioMarker={Boolean(selectedScenario)} />
          </div>

          {signalMode === "selected" && selection.type !== "signal" ? (
            <div className="mt-3 rounded-lg border border-ui-outline/10 bg-ui-low/20 px-3 py-2 text-sm text-ui-muted">
              {t("Select a signal edge to isolate it.")}
            </div>
          ) : null}
          {signalMode === "selected" && selection.type === "signal" && !selectedSignal ? (
            <div className="mt-3 rounded-lg border border-ui-outline/10 bg-ui-low/20 px-3 py-2 text-sm text-ui-muted">
              {t("Select a signal edge to isolate it.")}
            </div>
          ) : null}
          {signalMode === "forbidden" && runKind === "standard" ? (
            <div className="mt-3 rounded-lg border border-ui-outline/10 bg-ui-low/20 px-3 py-2 text-sm text-ui-muted">
              {t("No forbidden path is selected for this run. Select a negative run to inspect forbidden coverage.")}
            </div>
          ) : null}

          <SecondaryExports
            projectPack={projectPack}
            runs={runs}
            source={source}
            errors={errors}
            selectedRunId={selectedRun?.id ?? null}
            onSelectRun={handleSelectRun}
          />
        </div>

        {!useDetailsSheet ? (
          <aside
            ref={inspectorPanelRef} tabIndex={-1} data-slot="inspector-panel" aria-label={t("Details")}
            className="sticky top-4 self-start rounded-xl border border-ui-outline/10 bg-ui-inspector/95 p-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ui-accent/70"
          >{inspector}</aside>
        ) : null}
      </div>
    </section>
    <SheetContent
      data-panel="architecture-details"
      id={detailsId} side="bottom" showCloseButton={false} portalContainer={isCanvasFullscreen ? canvasShell : undefined}
      className="max-h-[90dvh] gap-0 rounded-t-xl border-ui-outline/15 bg-ui-inspector p-0 text-ui-body motion-reduce:animate-none motion-reduce:transition-none"
      onCloseAutoFocus={event => {
        event.preventDefault();
        restoreFocus([detailsReturnFocusRef.current, detailsButtonRef.current, inspectorPanelRef.current]);
      }}
    >
      <div className="flex shrink-0 items-center justify-between gap-3 border-b border-ui-outline/10 px-4 py-2">
        <SheetTitle asChild className="sr-only"><span>{t("Details")}{selectionTitle ? ` · ${selectionTitle}` : ""}</span></SheetTitle>
        <p aria-hidden="true" className="text-sm font-medium text-ui-heading">{t("Details")}</p>
        <SheetClose asChild><button type="button" className="shrink-0 rounded px-2 py-1.5 text-xs text-ui-body-soft hover:text-ui-heading focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ui-accent/70">{t("Close details")}</button></SheetClose>
      </div>
      <SheetDescription className="sr-only">{t("Selection details")}</SheetDescription>
      <div className="min-h-0 overflow-y-auto overscroll-contain p-4">{inspector}</div>
    </SheetContent>
    </Sheet>
    {printReport ? <ArchitecturePrintReport report={printReport} onClose={() => {
      const viewport = printViewportRef.current;
      printViewportRef.current = null;
      setPrintReport(null);
      if (viewport) void reactFlowInstance?.setViewport(viewport, { duration: 0 });
    }} /> : null}
    </>
  );
}

function SecondaryExports({
  projectPack,
  runs,
  source,
  errors,
  selectedRunId,
  onSelectRun,
}: {
  projectPack: ProjectPack;
  runs: NodeRedRunSummary[];
  source: NodeRedRunsResponse["source"];
  errors: string[];
  selectedRunId: string | null;
  onSelectRun: (runId: string) => void;
}) {
  const { locale, t } = useI18n();
  return (
    <section className="mt-5 rounded-xl border border-ui-outline/10 bg-ui-highlight/[0.03] p-2 text-ui-body-strong">
      <details className="group rounded-lg">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 rounded-lg px-3 py-2 text-sm font-medium hover:bg-ui-highlight/[0.04]">
          <span>{t("Run Results")}</span>
          <Badge variant="outline" className="rounded-md border-ui-outline/15 bg-ui-low/20 text-ui-body">
            {t("{count} exports", { count: runs.length })}
          </Badge>
        </summary>
        <div className="px-2 pb-2 pt-1">
          <Card className="rounded-xl border-ui-outline/10 bg-ui-low/20 text-ui-body-strong shadow-none">
            <CardHeader>
              <CardTitle>{t("Run Results")}</CardTitle>
              <CardDescription className="text-ui-muted">
                {t("Clicking a row updates the architecture state source and canvas assertions.")}
              </CardDescription>
            </CardHeader>
            <CardContent>
              {runs.length === 0 ? (
                <div className="rounded-lg border border-dashed border-ui-outline/15 p-8 text-center text-sm text-ui-muted">
                  {t("No run result exports were found in the configured directories.")}
                </div>
              ) : (
                <div className="overflow-x-auto rounded-lg border border-ui-outline/10">
                  <table className="w-full min-w-[880px] border-collapse text-left text-sm">
                    <thead className="bg-ui-highlight/[0.05] text-xs uppercase text-ui-muted">
                      <tr>
                        <th className="px-3 py-3 font-medium">{t("Run")}</th>
                        <th className="px-3 py-3 font-medium">{t("Status")}</th>
                        <th className="px-3 py-3 font-medium">{t("Assertions")}</th>
                        <th className="px-3 py-3 font-medium">{t("Mode")}</th>
                        <th className="px-3 py-3 font-medium">{t("Exported")}</th>
                        <th className="px-3 py-3 font-medium text-right">{t("Action")}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-ui-outline/10">
                      {runs.map((run) => {
                        const isSelected = selectedRunId === run.id;
                        const mappedStageCount = getMappedStageCount(projectPack, run);
                        const isUnmapped = mappedStageCount === 0;
                        return (
                          <tr key={`${run.fileName}-${run.id}`} className={isSelected ? "bg-ui-accent-fill/[0.06]" : ""}>
                            <td className="px-3 py-3">
                              <button
                                type="button"
                                onClick={() => onSelectRun(run.id)}
                                className="min-w-0 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ui-accent/70"
                              >
                                <div className="font-medium text-ui-body-strong">{run.flow}</div>
                                <div className="mt-1 flex flex-wrap gap-1 text-xs text-ui-subtle">
                                  <span>{run.id}</span>
                                  {isUnmapped ? (
                                    <Badge
                                      variant="outline"
                                      className="rounded-md border-ui-warning/35 bg-ui-warning-fill/10 text-ui-warning-text"
                                    >
                                      {t("unmapped")}
                                    </Badge>
                                  ) : null}
                                  {run.isNegativeTest ? (
                                    <Badge variant="outline" className="rounded-md border-ui-warning/40 bg-ui-warning-fill/10 text-ui-warning-text">
                                      {t("negative test")}
                                    </Badge>
                                  ) : null}
                                </div>
                              </button>
                            </td>
                            <td className="px-3 py-3">
                              <Badge
                                variant="outline"
                                className={
                                  run.status === "PASS"
                                    ? "rounded-md border-ui-success/35 bg-ui-success-fill/10 text-ui-success-text"
                                    : run.status === "FAIL"
                                      ? "rounded-md border-ui-danger/35 bg-ui-danger-fill/10 text-ui-danger-text"
                                      : "rounded-md border-ui-neutral/25 bg-ui-neutral-fill/10 text-ui-body"
                                }
                              >
                                {run.status}
                              </Badge>
                            </td>
                            <td className="px-3 py-3 text-ui-body-soft">
                              <div>
                                {t("{passed}/{total} passed", { passed: run.passedAssertions, total: run.totalAssertions })}
                              </div>
                              <div className="text-xs text-ui-subtle">
                                {t("{count} failure markers", { count: run.failureCount })}
                                {", "}{isUnmapped ? t("0 mapped stages for {pack}", { pack: projectPack.id }) : t("{count} mapped stages", { count: mappedStageCount })}
                              </div>
                            </td>
                            <td className="max-w-[190px] px-3 py-3 text-ui-body-soft">{run.mode}</td>
                            <td className="px-3 py-3 text-ui-body-soft">{formatDate(run.exportedAt, locale, t)}</td>
                            <td className="px-3 py-3 text-right">
                              <Button size="sm" variant={isSelected ? "secondary" : "outline"} onClick={() => onSelectRun(run.id)}>
                                {t("View on canvas")}
                              </Button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </details>

      <details className="group rounded-lg">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 rounded-lg px-3 py-2 text-sm font-medium hover:bg-ui-highlight/[0.04]">
          <span>{t("Raw Exports")}</span>
          <Badge variant="outline" className="rounded-md border-ui-outline/15 bg-ui-low/20 text-ui-body">
            {t(sourceMessage(source))}
          </Badge>
        </summary>
        <div className="grid gap-3 px-2 pb-2 pt-1 lg:grid-cols-[320px_1fr]">
          <Card className="rounded-xl border-ui-outline/10 bg-ui-low/20 text-ui-body-strong shadow-none">
            <CardHeader>
              <CardTitle>{t("Export source")}</CardTitle>
              <CardDescription className="text-ui-muted">
                {t("File access stays server-side behind /api/runs.")}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <SourceOrder activeSource={source} />
              {errors.length ? (
                <div className="space-y-2">
                  <p className="text-xs font-medium uppercase text-ui-subtle">{t("Fallback notes")}</p>
                  <ul className="space-y-2 text-sm text-ui-body-soft">
                    {errors.map((error, index) => (
                      <li key={`${index}-${error}`} className="rounded-md border border-ui-outline/10 bg-ui-low/20 px-3 py-2">
                        {sourceNote(error, t)}
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </CardContent>
          </Card>
          <Card className="rounded-xl border-ui-outline/10 bg-ui-low/20 text-ui-body-strong shadow-none">
            <CardHeader>
              <CardTitle>{t("Export files")}</CardTitle>
              <CardDescription className="text-ui-muted">{t("Export file names only; no local paths are exposed.")}</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
                {runs.map((run) => (
                  <div key={`${run.fileName}-${run.id}`} className="rounded-md border border-ui-outline/10 bg-ui-highlight/[0.03] px-3 py-2 text-xs text-ui-body-soft">
                    {run.fileName}
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      </details>
    </section>
  );
}

function SourceOrder({ activeSource }: { activeSource: NodeRedRunsResponse["source"] }) {
  const { t } = useI18n();
  const sources: NodeRedRunsResponse["source"][] = [
    "NODE_RED_EXPORT_DIR",
    "NODE_RED_SAMPLE_EXPORT_DIR",
    "PACK_SAMPLE_EXPORT_DIR",
    "samples/template/node-red-exports",
  ];

  return (
    <ol className="space-y-2 text-sm">
      {sources.map((source) => (
        <li
          key={source}
          className="flex items-center justify-between rounded-md border border-ui-outline/10 bg-ui-low/20 px-3 py-2"
        >
          <span>{t(sourceMessage(source))}</span>
          {source === activeSource ? <Badge className="rounded-md bg-ui-accent text-ui-on-accent">{t("active")}</Badge> : null}
        </li>
      ))}
    </ol>
  );
}

function getLabelVisibility(
  signalMode: SignalMode,
  selection: InspectorSelection,
  hasFocus: boolean,
) {
  if (signalMode === "all") {
    return hasFocus ? ("selected" as const) : ("all" as const);
  }

  if (signalMode === "forbidden") {
    return hasFocus ? ("selected" as const) : ("all" as const);
  }

  if (selection.type === "signal" || selection.type === "node") {
    return "selected" as const;
  }

  return "scenario" as const;
}

function getSelectionForRun(
  run: NodeRedRunSummary | null,
  currentSelection: InspectorSelection,
  projectPack: ReturnType<typeof getProjectPackById>,
  defaultSelection: InspectorSelection,
  allSignals: ArchitectureSignal[],
): InspectorSelection {
  const scenario = projectPack.getScenarioForRun(run);

  if (scenario) {
    return { type: "node", id: scenario.nodeId };
  }

  if (
    currentSelection.type === "signal" &&
    allSignals.some((signal) => signal.id === currentSelection.id)
  ) {
    return defaultSelection;
  }

  return currentSelection;
}

function buildSnapshotArchitectureState({
  nodes,
  allSignals,
  assertionStateByNode,
  focusState,
  selection,
  selectedScenario,
  visibleSignals,
}: {
  nodes: ReturnType<typeof buildArchitecturePackModel>["nodes"];
  allSignals: ArchitectureSignal[];
  assertionStateByNode: Record<string, NodeAssertionState>;
  focusState: ReturnType<typeof buildFocusState>;
  selection: InspectorSelection;
  selectedScenario: ScenarioMapping | null;
  visibleSignals: ArchitectureSignal[];
}) {
  const visibleSignalIds = new Set(visibleSignals.map((signal) => signal.id));
  const focusedNodeIds = Array.from(focusState.nodeTones.entries())
    .filter(([, tone]) => tone === "primary" || tone === "related")
    .map(([nodeId]) => nodeId);
  const focusedEdgeIds = Array.from(focusState.edgeTones.entries())
    .filter(([, tone]) => tone === "primary" || tone === "related")
    .map(([signalId]) => signalId);

  const assertionStates = Object.fromEntries(
    nodes.map((node) => [
      node.id,
      serializeAssertionState(assertionStateByNode[node.id]),
    ]),
  ) as Record<string, SerializedNodeAssertionState>;

  return {
    nodes: nodes.map((node) => ({
      id: node.id,
      title: node.title,
      systemId: node.systemId,
      status: assertionStateByNode[node.id].status,
      coveredBy: assertionStateByNode[node.id].coveredBy,
      selected: selection.type === "node" && selection.id === node.id,
      tone: focusState.nodeTones.get(node.id) ?? "normal",
      opacity: focusState.nodeOpacity.get(node.id) ?? 1,
      hasScenarioMarker: selectedScenario?.nodeId === node.id,
    })),
    signals: allSignals.map((signal) => ({
      id: signal.id,
      source: signal.source,
      target: signal.target,
      type: signal.type,
      label: signal.label,
      allowed: signal.allowed,
      description: signal.description,
      relatedScenario: signal.relatedScenario,
      visible: visibleSignalIds.has(signal.id),
      tone: focusState.edgeTones.get(signal.id) ?? "normal",
      opacity: visibleSignalIds.has(signal.id)
        ? focusState.edgeOpacity.get(signal.id) ?? 1
        : 0,
      hasScenarioMarker: selectedScenario?.signalId === signal.id,
    })),
    assertionStates,
    focusedNodeIds,
    focusedEdgeIds,
  };
}

function buildFocusState({
  focusMode,
  selection,
  selectedScenario,
  visibleSignals,
  nodes,
  systems,
}: {
  focusMode: boolean;
  selection: InspectorSelection;
  selectedScenario: ScenarioMapping | null;
  visibleSignals: ArchitectureSignal[];
  nodes: ReturnType<typeof buildArchitecturePackModel>["nodes"];
  systems: ReturnType<typeof buildArchitecturePackModel>["systems"];
}) {
  const defaultNodeTones = new Map<string, CanvasFocusTone>(
    nodes.map((node) => [node.id, "normal"]),
  );
  const defaultNodeOpacity = new Map<string, number>(
    nodes.map((node) => [node.id, 1]),
  );
  const defaultEdgeTones = new Map<string, CanvasFocusTone>(
    visibleSignals.map((signal) => [signal.id, "normal"]),
  );
  const defaultEdgeOpacity = new Map<string, number>(
    visibleSignals.map((signal) => [signal.id, 1]),
  );
  const defaultLaneTones = new Map<string, CanvasFocusTone>(
    systems.map((system) => [system.id, "normal"]),
  );
  const defaultLaneOpacity = new Map<string, number>(
    systems.map((system) => [system.id, 1]),
  );

  if (!focusMode) {
    return {
      hasFocus: false,
      nodeTones: defaultNodeTones,
      nodeOpacity: defaultNodeOpacity,
      edgeTones: defaultEdgeTones,
      edgeOpacity: defaultEdgeOpacity,
      laneTones: defaultLaneTones,
      laneOpacity: defaultLaneOpacity,
      focusedScenario: null,
      focusedSignal: null,
    };
  }

  const visibleSignalById = new Map(visibleSignals.map((signal) => [signal.id, signal]));
  const primaryNodeIds = new Set<string>();
  const relatedNodeIds = new Set<string>();
  const primaryEdgeIds = new Set<string>();
  const relatedEdgeIds = new Set<string>();

  let focusedScenario: ScenarioMapping | null = null;
  let focusedSignal: ArchitectureSignal | null = null;

  if (selection.type === "signal") {
    const signal = visibleSignalById.get(selection.id);
    if (signal) {
      primaryNodeIds.add(signal.source);
      primaryNodeIds.add(signal.target);
      primaryEdgeIds.add(signal.id);
      focusedSignal = signal;
      focusedScenario =
        selectedScenario?.signalId === signal.id ? selectedScenario : null;
    }
  } else if (selection.type === "node" && selectedScenario && selection.id === selectedScenario.nodeId) {
    const scenarioSignal = visibleSignalById.get(selectedScenario.signalId);
    if (scenarioSignal) {
      focusedScenario = selectedScenario;
      focusedSignal = scenarioSignal;
      primaryNodeIds.add(selectedScenario.nodeId);
      primaryNodeIds.add(scenarioSignal.source);
      primaryNodeIds.add(scenarioSignal.target);
      primaryEdgeIds.add(scenarioSignal.id);

      visibleSignals.forEach((signal) => {
        if (
          signal.allowed &&
          (signal.source === selectedScenario.nodeId || signal.target === selectedScenario.nodeId)
        ) {
          relatedEdgeIds.add(signal.id);
          relatedNodeIds.add(signal.source);
          relatedNodeIds.add(signal.target);
        }
      });
    }
  } else if (selection.type === "node") {
    primaryNodeIds.add(selection.id);
    visibleSignals.forEach((signal) => {
      if (signal.source === selection.id || signal.target === selection.id) {
        relatedEdgeIds.add(signal.id);
        relatedNodeIds.add(signal.source);
        relatedNodeIds.add(signal.target);
      }
    });
  }

  relatedNodeIds.forEach((nodeId) => {
    if (primaryNodeIds.has(nodeId)) {
      relatedNodeIds.delete(nodeId);
    }
  });
  relatedEdgeIds.forEach((edgeId) => {
    if (primaryEdgeIds.has(edgeId)) {
      relatedEdgeIds.delete(edgeId);
    }
  });

  const hasFocus = primaryNodeIds.size > 0 || primaryEdgeIds.size > 0;
  if (!hasFocus) {
    return {
      hasFocus: false,
      nodeTones: defaultNodeTones,
      nodeOpacity: defaultNodeOpacity,
      edgeTones: defaultEdgeTones,
      edgeOpacity: defaultEdgeOpacity,
      laneTones: defaultLaneTones,
      laneOpacity: defaultLaneOpacity,
      focusedScenario: null,
      focusedSignal: null,
    };
  }

  const nodeTones = new Map<string, CanvasFocusTone>();
  const nodeOpacity = new Map<string, number>();

  nodes.forEach((node) => {
    if (primaryNodeIds.has(node.id)) {
      nodeTones.set(node.id, "primary");
      nodeOpacity.set(node.id, 1);
      return;
    }

    if (relatedNodeIds.has(node.id)) {
      nodeTones.set(node.id, "related");
      nodeOpacity.set(node.id, 0.85);
      return;
    }

    nodeTones.set(node.id, "dimmed");
    nodeOpacity.set(node.id, focusedScenario ? 0.3 : 0.34);
  });

  const edgeTones = new Map<string, CanvasFocusTone>();
  const edgeOpacity = new Map<string, number>();

  visibleSignals.forEach((signal) => {
    if (primaryEdgeIds.has(signal.id)) {
      edgeTones.set(signal.id, "primary");
      edgeOpacity.set(signal.id, 1);
      return;
    }

    if (relatedEdgeIds.has(signal.id)) {
      edgeTones.set(signal.id, "related");
      edgeOpacity.set(signal.id, focusedScenario ? 0.82 : 0.78);
      return;
    }

    edgeTones.set(signal.id, "dimmed");
    edgeOpacity.set(signal.id, focusedScenario ? 0.08 : 0.12);
  });

  const laneTones = new Map<string, CanvasFocusTone>();
  const laneOpacity = new Map<string, number>();

  systems.forEach((system) => {
    const nodesInSystem = nodes.filter((node) => node.systemId === system.id);
    if (nodesInSystem.some((node) => primaryNodeIds.has(node.id))) {
      laneTones.set(system.id, "primary");
      laneOpacity.set(system.id, 1);
      return;
    }

    if (nodesInSystem.some((node) => relatedNodeIds.has(node.id))) {
      laneTones.set(system.id, "related");
      laneOpacity.set(system.id, 0.9);
      return;
    }

    laneTones.set(system.id, "dimmed");
    laneOpacity.set(system.id, focusedScenario ? 0.34 : 0.42);
  });

  return {
    hasFocus: true,
    nodeTones,
    nodeOpacity,
    edgeTones,
    edgeOpacity,
    laneTones,
    laneOpacity,
    focusedScenario,
    focusedSignal,
  };
}


function sanitizeViewport(viewport: Viewport | null | undefined): Viewport | null {
  if (!viewport) {
    return null;
  }

  return Number.isFinite(viewport.x) &&
    Number.isFinite(viewport.y) &&
    Number.isFinite(viewport.zoom)
    ? viewport
    : null;
}


function shouldDefaultFocus(
  run: NodeRedRunSummary | null,
  projectPack: ReturnType<typeof getProjectPackById>,
) {
  return Boolean(run?.isNegativeTest && projectPack.getScenarioForRun(run));
}

function getSystemTitle(
  systemId: string,
  systems: ReturnType<typeof buildArchitecturePackModel>["systems"],
) {
  return systems.find((system) => system.id === systemId)?.title ?? systemId;
}

function getMappedStageCount(projectPack: ProjectPack, run: NodeRedRunSummary) {
  const directStages = projectPack.nodes
    .map((node) => node.directAssertionStage)
    .filter((stage): stage is string => typeof stage === "string");

  return directStages.reduce((count, stage) => {
    return count + (projectPack.matchAssertion(run.assertionStages, stage) ? 1 : 0);
  }, 0);
}
