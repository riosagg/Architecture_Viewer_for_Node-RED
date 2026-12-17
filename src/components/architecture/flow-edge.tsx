"use client";

import {
  BaseEdge,
  EdgeLabelRenderer,
  getSmoothStepPath,
  type EdgeProps,
} from "@xyflow/react";
import { useState } from "react";

import { cn } from "@/lib/utils";
import { getSignalLineStyle } from "@/lib/signal-style.mjs";

import type { ArchitectureSignal, CanvasFocusTone } from "./architecture-types";

export type ArchitectureFlowEdgeData = {
  signal: ArchitectureSignal;
  tone: CanvasFocusTone;
  opacity: number;
  visible: boolean;
  hasScenarioMarker: boolean;
  showLabel: boolean;
  onSelectSignal: (signalId: string, trigger?: HTMLElement) => void;
};

export function ArchitectureFlowEdge({
  id,
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  markerEnd,
  data,
}: EdgeProps) {
  const edgeData = data as ArchitectureFlowEdgeData | undefined;
  const [hovered, setHovered] = useState(false);

  if (!edgeData || !edgeData.visible) {
    return null;
  }

  const [path, labelX, labelY] = getSmoothStepPath({
    sourceX,
    sourceY,
    targetX,
    targetY,
    sourcePosition,
    targetPosition,
    borderRadius: 18,
    offset: 22,
  });

  const subtle = edgeData.tone !== "primary";
  const isForbidden = !edgeData.signal.allowed;
  const opacity = edgeData.opacity;

  const shouldShowLabel = edgeData.showLabel || hovered;

  return (
    <>
      <BaseEdge
        id={id}
        path={path}
        markerEnd={markerEnd}
        style={{
          ...getSignalLineStyle(isForbidden ? "forbidden" : edgeData.signal.type, edgeData.tone),
          opacity,
        }}
      />
      <path
        d={path}
        fill="none"
        stroke="transparent"
        strokeWidth={12}
        className="cursor-pointer"
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        onClick={() => edgeData.onSelectSignal(edgeData.signal.id)}
      />
      {shouldShowLabel ? (
        <EdgeLabelRenderer>
          <button
            type="button"
            data-slot="architecture-signal"
            onClick={(event) => edgeData.onSelectSignal(edgeData.signal.id, event.currentTarget)}
            onMouseEnter={() => setHovered(true)}
            onMouseLeave={() => setHovered(false)}
            className={cn(
              "nodrag nopan pointer-events-auto absolute -translate-x-1/2 -translate-y-1/2 whitespace-nowrap rounded-full border px-2 py-[3px] text-detail font-medium shadow-lg backdrop-blur transition",
              subtle
                ? "border-ui-neutral-fill/25 bg-ui-edge-label/92 text-ui-body hover:text-ui-heading"
                : "border-ui-accent/35 bg-ui-edge-label/96 text-ui-heading",
              isForbidden && "border-ui-danger/35 bg-ui-danger-surface/85 text-ui-danger-text",
            )}
            style={{
              zIndex: 20,
              transform: `translate(-50%, -50%) translate(${labelX}px, ${labelY - 12}px)`,
            }}
          >
            <span>{edgeData.signal.label}</span>
            {edgeData.signal.relatedScenario ? (
              <span className="ml-1 rounded border border-ui-danger/30 bg-ui-danger-surface/50 px-1 text-caption text-ui-danger-text">
                {shortScenarioCode(edgeData.signal.relatedScenario)}
              </span>
            ) : null}
            {edgeData.hasScenarioMarker ? <span className="ml-1 text-ui-danger-soft">*</span> : null}
          </button>
        </EdgeLabelRenderer>
      ) : null}
    </>
  );
}

function shortScenarioCode(code: string) {
  return code.split("_")[0] ?? code;
}
