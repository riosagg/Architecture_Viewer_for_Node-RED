"use client";

import { ArrowRight, FileJson } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { useI18n } from "@/i18n/provider";
import { coverageLabel } from "@/i18n/presentation";
import type { MessageKey } from "@/i18n/messages";
import type { NodeRedRunSummary } from "@/lib/node-red-export-loader";
import type { ProjectPack } from "@/project-packs/types";

import { AssertionStatus } from "./assertion-status";
import type {
  ArchitectureNodeDefinition, ArchitectureSignal, NodeAssertionState, ScenarioMapping,
} from "./architecture-types";

export type ArchitectureInspectorProps = {
  projectPack: ProjectPack;
  nodeById: Record<string, ArchitectureNodeDefinition>;
  node: ArchitectureNodeDefinition | null;
  flow: ArchitectureSignal | null;
  systemLayer: string | null;
  selectedRun: NodeRedRunSummary | null;
  assertionState: NodeAssertionState | null;
  negativeScenario: ScenarioMapping | null;
  focusMode: boolean;
  focusedScenario: ScenarioMapping | null;
  focusedSignal: ArchitectureSignal | null;
};

const disclosureClass = "rounded-lg border border-ui-outline/10 bg-ui-highlight/[0.025]";
const summaryClass = "cursor-pointer rounded-lg px-3 py-2.5 text-xs font-medium text-ui-body-soft hover:text-ui-heading focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ui-accent/70";

export function ArchitectureInspector({
  projectPack, nodeById, node, flow, systemLayer, selectedRun, assertionState,
  negativeScenario, focusMode, focusedScenario, focusedSignal,
}: ArchitectureInspectorProps) {
  const { t } = useI18n();

  if (flow) {
    const scenario = projectPack.getScenarioByCode(flow.relatedScenario);
    const assertion = scenario
      ? projectPack.matchAssertion(selectedRun?.assertionStages ?? [], scenario.expectedAssertionStage)
      : null;
    const status = assertion
      ? assertion.pass === false || assertion.failures.length > 0 ? "FAIL" : assertion.pass === true ? "PASS" : "UNKNOWN"
      : "UNKNOWN";
    const titleFor = (id: string) => Object.hasOwn(nodeById, id) ? nodeById[id].title : id;

    return (
      <section data-slot="architecture-inspector" className="min-w-0 space-y-4 text-ui-body">
        <header>
          <p className="text-xs text-ui-muted">{t("Selected signal")}</p>
          <div className="mt-1.5 flex items-start justify-between gap-3">
            <h2 className="min-w-0 break-words text-lg font-semibold text-ui-heading">{flow.label}</h2>
            <Badge variant="outline" className={flow.allowed ? "shrink-0 border-ui-success/30 text-ui-success-text" : "shrink-0 border-ui-danger/30 text-ui-danger-text"}>
              {t(flow.allowed ? "allowed" : "forbidden")}
            </Badge>
          </div>
          <dl className="mt-3 flex flex-wrap items-center gap-2 text-sm" aria-label={t("Signal route")}>
            <div className="min-w-0">
              <dt className="sr-only">{t("Source")}</dt>
              <dd className="break-words">{titleFor(flow.source)}</dd>
            </div>
            <div className="min-w-0">
              <dt className="sr-only">{t("Target")}</dt>
              <dd className="flex min-w-0 items-center gap-2">
                <ArrowRight aria-hidden="true" className="size-3.5 shrink-0 text-ui-muted" />
                <span className="break-words">{titleFor(flow.target)}</span>
              </dd>
            </div>
          </dl>
        </header>
        {scenario ? (
          <div className="flex items-center justify-between gap-3 text-xs text-ui-muted">
            <span>{t("Assertion status")}</span><AssertionStatus status={status} />
          </div>
        ) : null}
        <FailureList failures={assertion?.failures ?? []} />
        <ScenarioContext scenario={scenario} negative={Boolean(selectedRun?.isNegativeTest)} omitLabel={scenario?.label.toLowerCase() === flow.label.toLowerCase()} />
        <p className="text-sm leading-6 text-ui-body-soft">{flow.description}</p>
        <details className={disclosureClass}>
          <summary className={summaryClass}>{t("Verification details")}</summary>
          <dl className="space-y-3 px-3 pb-3 text-sm">
            <InspectorRow label={t("Signal type")} value={t(signalTypeLabel(flow.type))} />
            {scenario ? <InspectorRow label={t("Expected failing assertion")} value={scenario.expectedAssertionStage} /> : null}
            {assertion?.rule ? <InspectorRow label={t("Rule")} value={assertion.rule} /> : null}
          </dl>
        </details>
      </section>
    );
  }

  if (!node) {
    return <section data-slot="architecture-inspector" className="text-sm leading-6 text-ui-muted">{t("Select a node or signal to inspect boundary coverage.")}</section>;
  }

  const coverage = coverageLabel(assertionState, node, projectPack.nodes ?? [], t);
  const scenario = negativeScenario?.nodeId === node.id
    ? negativeScenario : focusMode ? focusedScenario : null;

  return (
    <section data-slot="architecture-inspector" className="min-w-0 space-y-4 text-ui-body">
      <header>
        <p className="text-xs text-ui-muted">{t("Selected node")}</p>
        <div className="mt-1.5 flex items-start justify-between gap-3">
          <h2 className="min-w-0 break-words text-lg font-semibold text-ui-heading">{node.title}</h2>
          <AssertionStatus status={assertionState?.status ?? "UNKNOWN"} />
        </div>
        <p className="mt-2 text-xs text-ui-muted">{systemLayer ?? node.systemId} · {t(assertionState?.derived ? "Derived" : "Direct")}</p>
      </header>

      <FailureList failures={assertionState?.failures ?? []} />
      {(!assertionState || assertionState.status === "UNKNOWN") ? <p className="text-sm leading-6 text-ui-muted">{coverage}</p> : null}
      <ScenarioContext scenario={scenario} negative={Boolean(selectedRun?.isNegativeTest)} />

      <div className="grid grid-cols-2 gap-3">
        <InspectorList title={t("Can see")} items={node.canSee} tone="pass" />
        <InspectorList title={t("Must not see")} items={node.mustNotSee} tone="warn" />
      </div>

      <details className={disclosureClass}>
        <summary className={summaryClass}>{t("Node information")}</summary>
        <dl className="space-y-3 px-3 pb-3 text-sm">
          <InspectorRow label={t("Role")} value={node.role} />
          <InspectorRow label={t("Coverage")} value={coverage} />
          <InspectorRow label={t("Rule")} value={assertionState?.assertion?.rule ?? t("No direct assertion available in the selected export.")} />
          {scenario ? <InspectorRow label={t("Expected failing assertion")} value={scenario.expectedAssertionStage} /> : null}
          {scenario && focusedSignal ? <InspectorRow label={t("Forbidden signal")} value={focusedSignal.label} /> : null}
        </dl>
      </details>

      <details className={disclosureClass}>
        <summary className={summaryClass}>
          <FileJson aria-hidden="true" className="mr-1.5 inline size-3.5" />{t("Relevant JSON subset")}
        </summary>
        <pre translate="no" className="max-h-72 overflow-auto px-3 pb-3 text-xs leading-5 text-ui-accent-faint">
          {JSON.stringify({
            selectedRunId: selectedRun?.id ?? null,
            assertionStage: assertionState?.assertion?.stage ?? null,
            directOrDerived: assertionState?.derived ? "derived" : "direct",
            failures: assertionState?.failures ?? [],
          }, null, 2)}
        </pre>
      </details>
    </section>
  );
}

function ScenarioContext({ scenario, negative, omitLabel = false }: { scenario: ScenarioMapping | null; negative: boolean; omitLabel?: boolean }) {
  const { t } = useI18n();
  if (!scenario && !negative) return null;
  return (
    <div data-slot="scenario-context" className="rounded-lg border border-ui-warning/20 bg-ui-warning-fill/[0.04] px-3 py-2.5 text-xs text-ui-body-soft">
      <p className="text-ui-warning-text">{t(negative ? "negative test" : "Scenario")}</p>
      {scenario ? <>{!omitLabel ? <p className="mt-1 font-medium">{scenario.label}</p> : null}<p translate="no" className="mt-1 break-all font-mono text-ui-muted">{scenario.code}</p></> : null}
    </div>
  );
}

function FailureList({ failures }: { failures: string[] }) {
  const { t } = useI18n();
  if (!failures.length) return null;
  const grouped = new Map<string, number>();
  for (const failure of failures) grouped.set(failure, (grouped.get(failure) ?? 0) + 1);
  return (
    <div data-slot="assertion-failures" className="rounded-lg border border-ui-danger/25 bg-ui-danger-fill/[0.06] p-3">
      <h3 className="text-xs font-medium text-ui-danger-text">{t("Failures ({count})", { count: failures.length })}</h3>
      <ul className="mt-2 space-y-2 text-sm leading-6 text-ui-danger-text">
        {[...grouped].map(([message, count]) => (
          <li key={message} className="flex items-start justify-between gap-2">
            <span translate="no" className="min-w-0 break-words">{message}</span>
            {count > 1 ? <span className="shrink-0 text-xs">×{count}</span> : null}
          </li>
        ))}
      </ul>
    </div>
  );
}

function InspectorRow({ label, value }: { label: string; value: string }) {
  return <div><dt className="text-xs text-ui-muted">{label}</dt><dd className="mt-1 break-words leading-6 text-ui-body">{value}</dd></div>;
}

function InspectorList({ title, items, tone }: { title: string; items: string[]; tone: "pass" | "warn" }) {
  return (
    <div className="min-w-0 rounded-lg border border-ui-outline/10 p-3">
      <h3 className={tone === "pass" ? "text-xs font-medium text-ui-success-text" : "text-xs font-medium text-ui-warning-text"}>{title}</h3>
      <ul className="mt-2 space-y-1.5 text-xs leading-5 text-ui-body-soft">
        {items.map((item, index) => <li key={`${index}-${item}`} className="break-words">{item}</li>)}
      </ul>
    </div>
  );
}

function signalTypeLabel(type: ArchitectureSignal["type"]): MessageKey {
  const labels: Record<ArchitectureSignal["type"], MessageKey> = {
    content: "content flow", control: "control flow", assertion: "assertion proof", policy: "policy decision",
    delivery: "delivery flow", payment: "payment signal", entitlement: "entitlement proof", key: "key session",
    relay: "relay object fetch", forbidden: "forbidden path",
  };
  return labels[type];
}
