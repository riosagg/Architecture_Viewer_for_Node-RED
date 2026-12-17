"use client";

import { Badge } from "@/components/ui/badge";
import type { NodeAssertionState } from "./architecture-types";

export function AssertionStatus({ status }: { status: NodeAssertionState["status"] }) {
  return (
    <Badge
      variant="outline"
      className={status === "PASS"
        ? "rounded-md border-ui-success/35 bg-ui-success-fill/10 text-ui-success-text"
        : status === "FAIL"
          ? "rounded-md border-ui-danger/35 bg-ui-danger-fill/10 text-ui-danger-text"
          : "rounded-md border-ui-neutral/25 bg-ui-neutral-fill/10 text-ui-body"}
    >
      {status}
    </Badge>
  );
}
