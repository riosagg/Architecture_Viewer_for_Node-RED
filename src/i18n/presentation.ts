import type { ProjectPack } from "@/project-packs/types";
import type { NodeRedRunsSource } from "@/lib/node-red-export-loader";
import type { ArchitectureNodeDefinition, ArchitectureRunOption, NodeAssertionState } from "@/components/architecture/architecture-types";
import type { Locale } from "./locale-store.mjs";
import { ja, type MessageKey, type Translate } from "./messages";

export function sourceMessage(source: NodeRedRunsSource): MessageKey {
  if (source === "NODE_RED_EXPORT_DIR") return "Node-RED export directory";
  if (source === "NODE_RED_SAMPLE_EXPORT_DIR") return "Configured sample export directory";
  if (source === "PACK_SAMPLE_EXPORT_DIR") return "Active project pack sample exports";
  return "Template sample exports";
}

export function translateKnown(t: Translate, message: string) {
  return Object.hasOwn(ja, message) ? t(message as MessageKey) : message;
}

// Only authored display fields are localized. Identity, mappings and export data stay canonical.
export function localizeProjectPack(pack: ProjectPack, locale: Locale): ProjectPack {
  const dictionary = pack.translations?.[locale];
  if (!dictionary) return pack;
  const text = (value: string) => Object.hasOwn(dictionary, value) ? dictionary[value] : value;
  const scenarios = pack.scenarios.map(scenario => ({ ...scenario, label: text(scenario.label) }));
  const scenarioView = (scenario: ReturnType<ProjectPack["getScenarioForRun"]>) =>
    scenario ? scenarios.find(candidate => candidate.code === scenario.code) ?? scenario : null;
  const signalView = (signal: ProjectPack["allowedSignals"][number]) =>
    ({ ...signal, label: text(signal.label), description: text(signal.description) });
  return {
    ...pack,
    badgeLabel: text(pack.badgeLabel), canvasTitle: text(pack.canvasTitle), canvasDescription: text(pack.canvasDescription),
    principles: pack.principles.map(principle => ({ ...principle, label: text(principle.label) })),
    systems: pack.systems.map(system => ({ ...system, title: text(system.title), subtitle: text(system.subtitle) })),
    nodes: pack.nodes.map(node => ({
      ...node, title: text(node.title), role: text(node.role), canSee: node.canSee.map(text), mustNotSee: node.mustNotSee.map(text),
    })),
    allowedSignals: pack.allowedSignals.map(signalView), forbiddenSignals: pack.forbiddenSignals.map(signalView), scenarios,
    getScenarioForRun: run => scenarioView(pack.getScenarioForRun(run)),
    getScenarioByCode: code => scenarioView(pack.getScenarioByCode(code)),
  };
}

export function coverageLabel(
  state: NodeAssertionState | null, node: ArchitectureNodeDefinition,
  nodes: ArchitectureNodeDefinition[], t: Translate,
) {
  if (!state) return t("No assertion mapping available");
  if (state.assertion) return state.coveredBy;
  if (state.derived && state.coveredBy.startsWith("Derived from ") && node.derivedFrom?.length) {
    return t("Derived from {nodes}", {
      nodes: node.derivedFrom.map(id => nodes.find(candidate => candidate.id === id)?.title ?? id).join(" + "),
    });
  }
  return translateKnown(t, state.coveredBy);
}

export function runOptionLabel(option: ArchitectureRunOption, pack: ProjectPack, view: ProjectPack, t: Translate) {
  const scenario = pack.getScenarioForRun(option.run);
  const suffix = option.label.endsWith(" [unmapped]") ? " [unmapped]" : "";
  const base = suffix ? option.label.slice(0, -suffix.length) : option.label;
  let label = base;
  if (base === `Template Standard PASS (${option.id})`) label = `${t("Template Standard PASS")} (${option.id})`;
  else if (base === `Negative scenario (${option.id})`) label = `${t("Negative scenario")} (${option.id})`;
  else if (scenario && base === `${scenario.label} (${option.id})`) {
    label = `${view.getScenarioByCode(scenario.code)?.label ?? scenario.label} (${option.id})`;
  }
  return label + (suffix ? ` [${t("unmapped")}]` : "");
}

export function sourceNote(message: string, t: Translate) {
  const source = /^(NODE_RED_EXPORT_DIR|NODE_RED_SAMPLE_EXPORT_DIR|PACK_SAMPLE_EXPORT_DIR|samples\/template\/node-red-exports) (is not configured\.|is inaccessible\.|has no JSON exports\.|has no readable run results\.)$/.exec(message);
  if (source) return t(`{source} ${source[2]}` as MessageKey, { source: source[1] });
  const file = /^Skipped (unsupported|unreadable) export file: ([\s\S]*)$/.exec(message);
  if (file) return t(file[1] === "unsupported" ? "Skipped unsupported export file: {file}" : "Skipped unreadable export file: {file}", { file: file[2] });
  return translateKnown(t, message);
}

export function formatDate(value: string | null, locale: Locale, t: Translate): string {
  if (!value || !Number.isFinite(Date.parse(value))) return t("Unknown");
  return new Intl.DateTimeFormat(locale, {
    month: "short", day: "2-digit", hour: "2-digit", minute: "2-digit",
  }).format(new Date(value));
}
