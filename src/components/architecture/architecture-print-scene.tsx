"use client";
import "@xyflow/react/dist/style.css";

import { MarkerType, ReactFlow, useStore, type Edge, type Node } from "@xyflow/react";
import { useMemo } from "react";
import { ArchitectureFlowNode, type ArchitectureFlowNodeData } from "./architecture-node";
import { ArchitectureFlowEdge, type ArchitectureFlowEdgeData } from "./flow-edge";
import { SystemLaneHeaderNode, type SystemLaneHeaderData } from "./system-lane-header";
import { chooseSourceHandle, chooseTargetHandle } from "./architecture-layout";
import type { PrintReport } from "./architecture-print-model";

const nodeTypes = { architecture: ArchitectureFlowNode, system_lane_header: SystemLaneHeaderNode };
const edgeTypes = { architecture: ArchitectureFlowEdge };
const noop = () => {};

export function ArchitecturePrintScene({ report, instanceId }: { report: PrintReport; instanceId: string }) {
  const initialized = useStore(state => report.nodes.length > 0 && report.nodes.every(({ node }) => {
    const measured = state.nodeLookup.get(node.id);
    return Boolean(measured?.measured.width && measured.measured.height && measured.internals.handleBounds?.source?.length && measured.internals.handleBounds.target?.length);
  }));
  const { nodes, edges } = useMemo(() => buildScene(report), [report]);
  return <ReactFlow id={instanceId} data-print-layout-ready={initialized ? "true" : "false"} nodes={nodes} edges={edges} nodeTypes={nodeTypes} edgeTypes={edgeTypes}
    viewport={{ x: 0, y: 0, zoom: 1 }} minZoom={0.00001} maxZoom={1} onlyRenderVisibleElements={false}
    nodesDraggable={false} nodesConnectable={false} elementsSelectable={false} panOnDrag={false}
    zoomOnScroll={false} zoomOnPinch={false} zoomOnDoubleClick={false} preventScrolling={false}
    disableKeyboardA11y colorMode="light" />;
}

function buildScene(report: PrintReport) {
  const positions = Object.fromEntries(report.nodes.map(item => [item.node.id, item.node.position]));
  const nodes: Node[] = [
    ...report.lanes.map(lane => ({ id: lane.id, type: "system_lane_header", position: { x: lane.geometry.x, y: lane.geometry.y },
      zIndex: 0, data: { system: lane.system, nodeCount: lane.nodeCount, coveredCount: lane.coveredCount, failureCount: lane.failureCount,
        tone: "normal", opacity: 1, backdropWidth: lane.geometry.width, backdropHeight: lane.geometry.height } satisfies SystemLaneHeaderData })),
    ...report.nodes.map(item => ({ id: item.node.id, type: "architecture", position: item.node.position, zIndex: 10,
      data: { node: item.node, state: item.state, selectedNode: false, tone: "normal", opacity: 1,
        hasScenarioMarker: false, onSelectNode: noop } satisfies ArchitectureFlowNodeData })),
  ];
  const edges: Edge[] = report.signals.map(signal => ({ id: signal.id, type: "architecture", source: signal.source, target: signal.target,
    sourceHandle: chooseSourceHandle(signal, positions), targetHandle: chooseTargetHandle(signal, positions),
    markerEnd: { type: MarkerType.ArrowClosed, width: 11, height: 11, color: signal.allowed ? "var(--theme-edge-marker)" : "var(--signal-forbidden)" },
    data: { signal, tone: "normal", opacity: 1, visible: true, showLabel: true, hasScenarioMarker: false, onSelectSignal: noop } satisfies ArchitectureFlowEdgeData,
  }));
  return { nodes, edges };
}
