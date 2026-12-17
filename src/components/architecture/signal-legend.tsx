"use client";

import { getSignalLineStyle } from "@/lib/signal-style.mjs";
import { useI18n } from "@/i18n/provider";
import type { MessageKey } from "@/i18n/messages";

import type { ArchitectureSignal, ArchitectureSignalType } from "./architecture-types";

const items: { kind: ArchitectureSignalType; label: MessageKey }[] = [
  { kind: "content", label: "content flow" },
  { kind: "control", label: "control flow" },
  { kind: "assertion", label: "assertion proof" },
  { kind: "policy", label: "policy decision" },
  { kind: "delivery", label: "delivery flow" },
  { kind: "payment", label: "payment signal" },
  { kind: "entitlement", label: "entitlement proof" },
  { kind: "key", label: "key session" },
  { kind: "relay", label: "relay object fetch" },
  { kind: "forbidden", label: "forbidden path" },
];

export function SignalLegend({ visibleSignals, showScenarioMarker = false }: { visibleSignals: ArchitectureSignal[]; showScenarioMarker?: boolean }) {
  const { t } = useI18n();
  const kinds = new Set(visibleSignals.map(signal => signal.allowed ? signal.type : "forbidden"));
  const visibleItems = items.filter(item => kinds.has(item.kind));
  return (
    <section data-slot="signal-legend" aria-label={t("Legend")} className="space-y-2 text-xs text-ui-body-soft">
      <div className="flex flex-wrap items-center justify-between gap-2 text-ui-muted">
        <span>{t("Legend")} · {t("{count} visible", { count: visibleSignals.length })}</span>
        <details className="w-full">
          <summary className="cursor-pointer rounded py-1 text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ui-accent/70">{t("All signal types")}</summary>
          <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-2">
            {items.map(item => <LegendItem key={item.kind} kind={item.kind} label={t(item.label)} />)}
          </ul>
        </details>
      </div>
      <ul data-slot="visible-signal-types" className="flex flex-wrap gap-x-4 gap-y-2">
        {visibleItems.map(item => <LegendItem key={item.kind} kind={item.kind} label={t(shortLabels[item.kind])} />)}
      </ul>
      {!visibleSignals.length ? <p className="text-ui-muted">{t("No visible signals")}</p> : null}
      {showScenarioMarker ? <p className="text-ui-muted"><span className="mr-1 text-ui-danger-soft">*</span>{t("selected run scenario coverage")}</p> : null}
    </section>
  );
}

const shortLabels: Record<ArchitectureSignalType, MessageKey> = {
  content: "Content", control: "Control", assertion: "Assertion", policy: "Policy", delivery: "Delivery",
  payment: "Payment", entitlement: "Entitlement", key: "Key", relay: "Relay", forbidden: "Forbidden",
};

function LegendItem({ kind, label }: { kind: ArchitectureSignalType; label: string }) {
  return (
    <li className="flex items-center gap-2">
      <svg width="24" height="10" viewBox="0 0 24 10" aria-hidden="true" focusable="false">
        <line x1="0" y1="5" x2="24" y2="5" style={getSignalLineStyle(kind)} />
      </svg>
      <span>{label}</span>
    </li>
  );
}
