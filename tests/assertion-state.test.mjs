import test from "node:test";
import assert from "node:assert/strict";
import { getNodeAssertionState as state } from "../src/lib/assertion-state.mjs";

const nodes = [
  { id: "input", title: "Input", directAssertionStage: "Assert Input" },
  { id: "policy", title: "Policy", derivedFrom: ["input"] },
  { id: "delivery", title: "Delivery", derivedFrom: ["policy"] },
];
const run = pass => ({ assertionStages: [{ stage: "Assert Input", pass, failures: pass === false ? ["failure"] : [] }] });

test("derived FAIL, PASS, and UNKNOWN follow their source through multiple levels", () => {
  for (const [pass, expected] of [[false, "FAIL"], [true, "PASS"], [null, "UNKNOWN"]]) {
    assert.equal(state(nodes, "policy", run(pass)).status, expected);
    assert.equal(state(nodes, "delivery", run(pass)).status, expected);
  }
  assert.deepEqual(state(nodes, "delivery", run(false)).failures, ["failure"]);
});

test("missing references, absent assertions and cycles remain UNKNOWN", () => {
  assert.equal(state(nodes, "policy", { assertionStages: [] }).status, "UNKNOWN");
  assert.equal(state([{ id: "a", derivedFrom: ["missing"] }], "a", run(true)).status, "UNKNOWN");
  assert.equal(state([{ id: "a", derivedFrom: ["b"] }, { id: "b", derivedFrom: ["a"] }], "a", run(true)).status, "UNKNOWN");
});

test("a known failure is not hidden by an unknown dependency", () => {
  assert.equal(state([...nodes, { id: "mixed", derivedFrom: ["input", "missing"] }], "mixed", run(false)).status, "FAIL");
});
