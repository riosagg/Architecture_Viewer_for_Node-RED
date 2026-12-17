"use client";

import type { CSSProperties } from "react";
import type { Node, NodeProps } from "@xyflow/react";

import { cn } from "@/lib/utils";
import { useI18n } from "@/i18n/provider";

import type {
  ArchitectureSystemDefinition,
  CanvasFocusTone,
} from "./architecture-types";

export type SystemLaneHeaderData = {
  system: ArchitectureSystemDefinition;
  nodeCount: number;
  coveredCount: number;
  failureCount: number;
  tone: CanvasFocusTone;
  opacity: number;
  backdropHeight: number;
  backdropWidth: number;
};

type SystemLaneHeaderNode = Node<SystemLaneHeaderData, "system_lane_header">;

export function SystemLaneHeaderNode({
  data,
}: NodeProps<SystemLaneHeaderNode>) {
  const { t } = useI18n();
  const {
    system,
    nodeCount,
    coveredCount,
    failureCount,
    tone,
    opacity,
    backdropHeight,
    backdropWidth,
  } = data;
  const laneAccent = laneAccentColor(system.accentClass);

  return (
    <div
      className="pointer-events-none relative"
      style={{ opacity, width: backdropWidth, "--lane-accent": laneAccent ?? "var(--theme-outline)" } as CSSProperties}
    >
      <div
        data-slot="system-lane-backdrop"
        className={cn(
          "pointer-events-none absolute inset-x-0 top-0 rounded-lane border",
          "border-lane-accent/10 bg-lane-accent/[0.035]",
          tone === "dimmed" ? "opacity-45" : "opacity-100",
        )}
        style={{ height: backdropHeight }}
      />

      <div className="relative px-4 pt-4">
        <div
          className={cn(
            "max-w-[308px] rounded-2xl border bg-ui-lane/94 px-4 py-3 shadow-lane backdrop-blur",
            "border-ui-outline/10",
            tone === "primary" &&
              "border-ui-outline/18 ring-1 ring-ui-outline/14 shadow-lane-selected",
            tone === "related" && "border-ui-outline/14",
          )}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <span
                className={cn("mb-2 block h-1.5 w-14 rounded-full", laneAccent ? "bg-lane-accent" : system.accentClass)}
              />
              <h2 className="text-sm font-semibold text-ui-heading">{system.title}</h2>
              <p className="mt-1 text-xs leading-5 text-ui-muted">
                {system.subtitle}
              </p>
            </div>
            <div className="flex shrink-0 flex-col items-end gap-1 text-caption uppercase tracking-wide text-ui-subtle">
              <span>{t("{count} nodes", { count: nodeCount })}</span>
              <span>{t("{count} covered", { count: coveredCount })}</span>
              {failureCount > 0 ? (
                <span className="rounded-full border border-ui-danger/30 bg-ui-danger-fill/10 px-1.5 py-0.5 text-ui-danger-text">
                  {t("{count} fail", { count: failureCount })}
                </span>
              ) : null}
            </div>
          </div>
          {nodeCount === 0 ? (
            <p className="mt-3 text-detail text-ui-subtle">
              {t("No generated nodes yet.")}
            </p>
          ) : null}
        </div>
      </div>
    </div>
  );
}

function laneAccentColor(accentClass: string) {
  const roles: Record<string, string> = {
    "bg-cyan-300": "content",
    "bg-sky-300": "control",
    "bg-indigo-300": "assertion",
    "bg-emerald-300": "policy",
    "bg-violet-300": "payment",
    "bg-amber-300": "key",
    "bg-signal-content": "content",
    "bg-signal-control": "control",
    "bg-signal-assertion": "assertion",
    "bg-signal-policy": "policy",
    "bg-signal-payment": "payment",
    "bg-signal-key": "key",
    "bg-signal-delivery": "delivery",
    "bg-signal-entitlement": "entitlement",
    "bg-signal-relay": "relay",
    "bg-signal-forbidden": "forbidden",
  };

  const role = roles[accentClass];
  return role ? `var(--signal-${role})` : undefined;
}
