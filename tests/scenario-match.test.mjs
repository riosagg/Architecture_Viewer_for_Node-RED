import assert from "node:assert/strict";
import path from "node:path";
import test from "node:test";
import { findScenarioForRun } from "../src/lib/scenario-match.mjs";
import { loadProjectPack } from "./helpers/load-project-pack.mjs";

const scenarios = [
  { code: "NEG_TOKEN_LEAK", runIds: ["original-leak"] },
  { code: "NEG_TOKEN_REUSE", runIds: ["original-reuse"] },
  { code: "NEG_CLIENT_TELEMETRY" },
];
const run = (overrides = {}) => ({ id: "new-run", scenario: "", fileName: "run.json", flow: "Generic", ...overrides });

test("run id and explicit full-code matches outrank other filename and flow hints", () => {
  assert.equal(findScenarioForRun(scenarios, null), null);
  assert.equal(findScenarioForRun(scenarios, run({ id: "original-reuse", scenario: "NEG_TOKEN_LEAK" })), scenarios[1]);
  assert.equal(findScenarioForRun(scenarios, run({
    scenario: "neg_token_reuse", fileName: "NEG_TOKEN_LEAK.json", flow: "NEG_TOKEN_LEAK",
  })), scenarios[1]);
});

test("legacy metadata full codes beat shared short prefixes and reject partial words", () => {
  for (const field of ["fileName", "flow", "id"]) {
    assert.equal(findScenarioForRun(scenarios, run({ [field]: "export_NEG_TOKEN_REUSE_001.json" })), scenarios[1]);
  }
  assert.equal(findScenarioForRun(scenarios, run({ scenario: "NEG_TOKEN" })), null);
  assert.equal(findScenarioForRun(scenarios, run({ scenario: "NEG_CLIENT" })), scenarios[2]);
  assert.equal(findScenarioForRun(scenarios, run({ scenario: "NEG_TOKEN_REUSE", flow: "NEG_TOKEN_LEAK" })), scenarios[1]);
  assert.equal(findScenarioForRun(scenarios, run({ flow: "NEG_TOKEN_LEAK and NEG_TOKEN_REUSE" })), null);
  assert.equal(findScenarioForRun(scenarios, run({ flow: "XNEG_CLIENT_TELEMETRY" })), null);
  assert.equal(findScenarioForRun(scenarios, run({ flow: "NEG_CLIENTELE" })), null);
});

test("duplicate run-id mappings are ambiguous rather than array-order dependent", () => {
  const ambiguous = scenarios.map(scenario => ({ ...scenario, runIds: ["duplicated"] }));
  assert.equal(findScenarioForRun(ambiguous, run({ id: "duplicated" })), null);
});

test("bundled packs use the same matcher for scenario selection and run labels", async () => {
  for (const [id, prefix, code, label] of [
    ["template", "Template", "NEG_CLIENT_TELEMETRY_LEAK", "Client telemetry leak"],
    ["generator-demo", "GeneratorDemo", "NEG_TOKEN_LEAK", "Neg Token Leak"],
  ]) {
    const pack = await loadProjectPack(path.resolve("src/project-packs", id));
    const input = run({ scenario: code, status: "FAIL", isNegativeTest: true, assertionStages: [] });
    assert.equal(pack.scenarios["get" + prefix + "ScenarioForRun"](input)?.code, code);
    assert.equal(pack.assertions["build" + prefix + "RunOptions"]([input])[0].label, label + " (new-run) [unmapped]");
  }
});
