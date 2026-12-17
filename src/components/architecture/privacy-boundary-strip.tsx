"use client";

import type { ArchitecturePrinciple } from "./architecture-types";

export function PrivacyBoundaryStrip({
  principles,
}: {
  principles: ArchitecturePrinciple[];
}) {
  return (
    <div className="grid gap-2 rounded-xl border border-ui-accent-soft/15 bg-ui-accent-fill/[0.06] p-3 text-xs text-ui-accent-faint sm:grid-cols-3">
      {principles.map((principle, index) => {
        const Icon = principle.icon;

        return (
          <div key={`${index}-${principle.label}`} className="flex items-center gap-2">
            <Icon className="size-4 text-ui-accent-soft" />
            <span>{principle.label}</span>
          </div>
        );
      })}
    </div>
  );
}
