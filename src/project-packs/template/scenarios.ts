import type { NodeRedRunSummary } from "@/lib/node-red-export-loader";
import { findScenarioForRun } from "@/lib/scenario-match.mjs";
import type { ScenarioMapping } from "@/components/architecture/architecture-types";

export const templateScenarios: ScenarioMapping[] = [
  {
    code: "NEG_SECRET_TOKEN_LEAK",
    label: "Secret token leak",
    signalId: "template_forbidden_secret_token_leak",
    nodeId: "relay_mesh",
    expectedAssertionStage: "Assert Relay Mesh",
  },
  {
    code: "NEG_GATEWAY_TOKEN_LEAK",
    label: "Gateway token leak",
    signalId: "template_forbidden_gateway_token_leak",
    nodeId: "input_gateway",
    expectedAssertionStage: "Assert Input Gateway",
  },
  {
    code: "NEG_CLIENT_TELEMETRY_LEAK",
    label: "Client telemetry leak",
    signalId: "template_forbidden_client_telemetry",
    nodeId: "client_runtime",
    expectedAssertionStage: "Assert Client Runtime",
  },
];

const templateScenarioByCode = Object.fromEntries(
  templateScenarios.map((scenario) => [scenario.code, scenario]),
) as Record<string, ScenarioMapping>;

export function getTemplateScenarioForRun(
  run: NodeRedRunSummary | null,
): ScenarioMapping | null {
  return findScenarioForRun(templateScenarios, run);
}

export function getTemplateScenarioByCode(code: string | null | undefined): ScenarioMapping | null {
  if (!code) {
    return null;
  }

  return templateScenarioByCode[code] ?? null;
}

export function shortTemplateScenarioCode(code: string) {
  const parts = code.split("_");
  return parts.slice(0, 2).join("_");
}
