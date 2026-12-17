import { EyeOff, Lock, ShieldCheck } from "lucide-react";

import type { ProjectPack } from "@/project-packs/types";
import { templateJapanese } from "./locales/ja";

import {
  buildTemplateRunOptions,
  getTemplateAssertionState,
  getTemplateDefaultRun,
  matchTemplateAssertion,
} from "./assertion-map";
import {
  templateAllowedSignals,
  templateForbiddenSignals,
  templateNodes,
  templateSystems,
} from "./architecture-model";
import {
  getTemplateScenarioByCode,
  getTemplateScenarioForRun,
  templateScenarios,
} from "./scenarios";

export const templateProjectPack: ProjectPack = {
  id: "template",
  translations: { ja: templateJapanese },
  badgeLabel: "Template project pack",
  canvasTitle: "Architecture Viewer for Node-RED",
  canvasDescription:
    "Reusable example project pack for visualizing Node-RED assertion-report exports with reusable lanes, nodes, signals, scenario coverage, and snapshot-aware inspection.",
  principles: [
    {
      icon: ShieldCheck,
      label: "Source artifacts stay inside the source boundary until normalized.",
    },
    {
      icon: Lock,
      label: "Transport layers carry opaque references and validated artifacts.",
    },
    {
      icon: EyeOff,
      label: "Client runtime receives scoped access and avoids leaking telemetry.",
    },
  ],
  systems: templateSystems,
  nodes: templateNodes,
  allowedSignals: templateAllowedSignals,
  forbiddenSignals: templateForbiddenSignals,
  scenarios: templateScenarios,
  defaultSelectedNodeId: "source_packager",
  buildRunOptions: buildTemplateRunOptions,
  getDefaultRun: getTemplateDefaultRun,
  getAssertionState: getTemplateAssertionState,
  getScenarioForRun: getTemplateScenarioForRun,
  getScenarioByCode: getTemplateScenarioByCode,
  matchAssertion: matchTemplateAssertion,
};
