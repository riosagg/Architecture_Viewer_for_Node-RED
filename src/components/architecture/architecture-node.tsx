"use client";

import { Handle, Position, type Node, type NodeProps } from "@xyflow/react";
import { AlertTriangle } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { useI18n } from "@/i18n/provider";
import { AssertionStatus } from "./assertion-status";

import type {
  ArchitectureBadge,
  ArchitectureNodeDefinition,
  CanvasFocusTone,
  NodeAssertionState,
} from "./architecture-types";

export type ArchitectureFlowNodeData = {
  node: ArchitectureNodeDefinition;
  state: NodeAssertionState;
  selectedNode: boolean;
  tone: CanvasFocusTone;
  opacity: number;
  hasScenarioMarker: boolean;
  onSelectNode: (nodeId: ArchitectureNodeDefinition["id"], trigger?: HTMLElement) => void;
};

type ArchitectureCanvasNode = Node<ArchitectureFlowNodeData, "architecture">;

const badgeClass: Record<ArchitectureBadge, string> = {
  LOCAL_ONLY: "border-ui-accent/35 bg-ui-accent-fill/10 text-ui-accent-text",
  COMMITMENT: "border-ui-proof/35 bg-ui-proof-fill/10 text-ui-proof-text",
  ENCRYPTED: "border-ui-success/35 bg-ui-success-fill/10 text-ui-success-text",
  OPAQUE: "border-ui-neutral/35 bg-ui-neutral-fill/10 text-ui-body-strong",
  SHORT_LIVED: "border-ui-warning/35 bg-ui-warning-fill/10 text-ui-warning-text",
};

export function ArchitectureFlowNode({ data, selected }: NodeProps<ArchitectureCanvasNode>) {
  const { t } = useI18n();
  const { node, state, selectedNode, tone, opacity, hasScenarioMarker, onSelectNode } = data;
  const Icon = node.icon;

  return (
    <div className="relative w-[238px]" style={{ opacity }}>
      <Handle type="target" position={Position.Left} id="left" className="!h-2 !w-2 !border-0 !bg-ui-accent-soft/40" />
      <Handle type="source" position={Position.Left} id="left-source" className="!h-2 !w-2 !border-0 !bg-ui-accent-soft/40" />
      <Handle type="target" position={Position.Right} id="right" className="!h-2 !w-2 !border-0 !bg-ui-accent-soft/40" />
      <Handle type="source" position={Position.Right} id="right-source" className="!h-2 !w-2 !border-0 !bg-ui-accent-soft/40" />
      <Handle type="target" position={Position.Top} id="top" className="!h-2 !w-2 !border-0 !bg-ui-accent-soft/40" />
      <Handle type="source" position={Position.Top} id="top-source" className="!h-2 !w-2 !border-0 !bg-ui-accent-soft/40" />
      <Handle type="target" position={Position.Bottom} id="bottom" className="!h-2 !w-2 !border-0 !bg-ui-accent-soft/40" />
      <Handle type="source" position={Position.Bottom} id="bottom-source" className="!h-2 !w-2 !border-0 !bg-ui-accent-soft/40" />

      <div
        role="button"
        data-slot="architecture-node"
        tabIndex={0}
        onClick={(event) => onSelectNode(node.id, event.currentTarget)}
        onKeyDown={(event) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            onSelectNode(node.id, event.currentTarget);
          }
        }}
        className={cn(
          "relative w-full cursor-pointer rounded-xl border bg-ui-node/96 p-3 text-left shadow-node transition",
          "border-ui-outline/10 hover:border-ui-accent/35 hover:bg-ui-node-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ui-accent/70",
          tone === "related" && "border-ui-outline/18 shadow-node-related",
          tone === "primary" && "border-ui-outline/22",
          tone === "dimmed" && "border-ui-outline/6",
          (selected || selectedNode || tone === "primary") &&
            "border-ui-accent/65 ring-2 ring-ui-accent/35 shadow-node-selected",
          state.status === "FAIL" && "border-ui-danger/45",
        )}
      >
        {hasScenarioMarker ? (
          <span className="absolute right-2 top-2 flex size-5 items-center justify-center rounded-full border border-ui-danger/50 bg-ui-danger-fill/20">
            <AlertTriangle aria-hidden="true" className="size-3 text-ui-danger-soft" />
          </span>
        ) : null}

        <div className="flex items-start gap-3">
          <div className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg border border-ui-outline/10 bg-ui-highlight/[0.05] text-ui-accent-text">
            <Icon aria-hidden="true" className="size-4" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="line-clamp-2 break-words text-node-title font-medium leading-5 text-ui-heading">{node.title}</p>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap gap-1">
          {node.badges.map((badge, index) => (
            <Badge key={`${node.id}-${badge}-${index}`} variant="outline" className={cn("h-4 rounded px-1.5 text-micro", badgeClass[badge])}>
              {t(badge)}
            </Badge>
          ))}
          <span className="px-1 text-micro leading-5 text-ui-muted">{t(state.derived ? "Derived" : "Direct")}</span>
          <span className="ml-auto"><AssertionStatus status={state.status} /></span>
        </div>

      </div>
    </div>
  );
}
