import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { normalizeNodeRedExport as normalize } from "../src/lib/node-red-normalizer.mjs";
import { loadProjectPack } from "./helpers/load-project-pack.mjs";

const assertion = { stage: "Assert Input", pass: true, failures: [] };

test("top-level, payload, and report assertion shapes use the same normalization", () => {
  for (const raw of [
    { assertions: [assertion] },
    { payload: { assertions: [assertion] } },
    { finalInspect: { assertionReport: { results: [assertion] } } },
  ]) {
    const run = normalize("test.json", raw);
    assert.equal(run.status, "PASS");
    assert.equal(run.assertionStages.length, 1);
  }
});

test("expected failures and explicit negative metadata are recognized without a negative flow name", () => {
  for (const metadata of [
    { runId: "NEG_TOKEN_LEAK" }, { scenario: "negative test" }, { isNegativeTest: true },
    { finalInspect: { assertionReport: { status: "FAIL_EXPECTED", failed: 1 } } },
  ]) {
    const run = normalize("result.json", { flow: "Architecture validation", assertions: [assertion], ...metadata });
    assert.equal(run.isNegativeTest, true);
  }
  assert.equal(normalize("NEG_TOKEN_LEAK.json", { assertions: [assertion] }).isNegativeTest, true);
});

test("an ordinary failure and words containing neg are not expected negative tests", () => {
  const run = normalize("result.json", { flow: "Renegotiation", assertions: [{ ...assertion, pass: false }] });
  assert.equal(run.status, "FAIL");
  assert.equal(run.isNegativeTest, false);
});

test("duplicate assertions preserve failures, deduplicate messages, and never turn FAIL into PASS", () => {
  const run = normalize("test.json", {
    assertions: [assertion],
    payload: { assertions: [{ ...assertion, stage: "assert input", pass: false, failures: ["failed", "failed"] }] },
    finalInspect: { assertionReport: { status: "PASS", failed: 0 } },
  });
  assert.equal(run.status, "FAIL");
  assert.equal(run.assertionStages.length, 1);
  assert.deepEqual(run.assertionStages[0].failures, ["failed"]);
});

test("unsupported JSON is rejected and invalid dates become null", () => {
  for (const value of [null, [], {}, 3, "invalid"]) assert.equal(normalize("test.json", value), null);
  assert.equal(normalize("test.json", { exportedAt: "invalid date", assertions: [assertion] }).exportedAt, null);
});

test("named report containers never hide failing child assertions", () => {
  const failure = { stage: "Assert Input", pass: false, failures: ["Detected forbidden marker"] };
  for (const field of ["stage", "name", "title", "label", "assertion"]) {
    for (const collection of ["assertions", "stages", "results", "items", "failures"]) {
      for (const parent of [{ status: "PASS" }, { pass: true, status: "PASS" }]) {
        const run = normalize("nested.json", {
          finalInspect: { assertionReport: { [field]: "Validation report", ...parent, [collection]: [failure] } },
        });
        assert.equal(run.status, "FAIL", `${field}/${collection}`);
        assert.equal(run.failedAssertions, 1);
        assert.deepEqual(run.assertionStages, [{ ...failure, rule: null }]);
        assert.equal(run.failureCount, 1);
      }
    }
  }
});

test("empty named collections do not create synthetic assertion coverage", () => {
  const run = normalize("empty.json", {
    finalInspect: { assertionReport: { name: "Report", status: "UNKNOWN", results: [] } },
  });
  assert.equal(run.status, "UNKNOWN");
  assert.deepEqual(run.assertionStages, []);
});

test("leaf assertion aliases retain their own failure messages and FAIL priority", () => {
  for (const field of ["stage", "name", "title", "label", "assertion"]) {
    for (const result of [{ pass: true }, { status: "FAIL" }]) {
      const run = normalize("leaf.json", {
        assertions: [{ [field]: "Assert Input", ...result, rule: "Keep the marker private.",
          failures: [{ stage: "Detail", message: "Detected forbidden marker" }] }],
      });
      assert.equal(run.status, "FAIL");
      assert.deepEqual(run.assertionStages, [{
        stage: "Assert Input", pass: false, rule: "Keep the marker private.", failures: ["Detected forbidden marker"],
      }]);
    }
  }
});

test("named failure collections are traversed at every supported nesting level", () => {
  const failure = { stage: "Assert Input", pass: false, failures: ["Nested failure"] };
  const group = { name: "Named group", pass: true, status: "PASS", failures: [failure] };
  for (const input of [
    { assertions: [group] },
    { payload: { assertions: { title: "Outer group", items: [group] } } },
    { finalInspect: { assertionReport: { label: "Report", status: "PASS", results: [group] } } },
  ]) {
    const run = normalize("nested.json", input);
    assert.equal(run.status, "FAIL");
    assert.deepEqual(run.assertionStages, [{ ...failure, rule: null }]);
  }
});

test("stage-bearing report failures retain their message field", () => {
  const run = normalize("failure.json", {
    finalInspect: { assertionReport: { name: "Report", status: "FAIL",
      failures: [{ stage: "Assert Input", message: "Failure detail" }] } },
  });
  assert.deepEqual(run.assertionStages, [{
    stage: "Assert Input", pass: false, rule: null, failures: ["Failure detail"],
  }]);
});

test("an assertion retains its own FAIL and messages while its children pass", () => {
  const child = { stage: "Assert Detail", pass: true, failures: [] };
  for (const collection of ["assertions", "stages", "results", "items"]) {
    for (const result of [{ pass: false }, { status: "FAIL" }, { pass: true }]) {
      const run = normalize("parent.json", {
        assertions: [{
          stage: "Assert Input", ...result, rule: "Input must be present.",
          failures: ["Input is missing."], [collection]: [child],
        }],
      });
      assert.equal(run.status, "FAIL", collection);
      assert.equal(run.failedAssertions, 1);
      assert.equal(run.failureCount, 1);
      assert.deepEqual(run.assertionStages, [
        { stage: "Assert Input", pass: false, rule: "Input must be present.", failures: ["Input is missing."] },
        { ...child, rule: null },
      ]);
    }
  }
});

test("empty child collections do not erase a real assertion", () => {
  for (const collection of ["assertions", "stages", "results", "items"]) {
    const run = normalize("empty-children.json", {
      assertions: [{ stage: "Assert Input", pass: false, rule: "Check input.", failures: ["Missing"], [collection]: [] }],
    });
    assert.ok(run);
    assert.equal(run.status, "FAIL");
    assert.deepEqual(run.assertionStages, [
      { stage: "Assert Input", pass: false, rule: "Check input.", failures: ["Missing"] },
    ]);
  }
});

test("actual parent and child assertions are retained independently without hiding child failures", () => {
  for (const field of ["stage", "name", "title", "label", "assertion"]) {
    const run = normalize("child-failure.json", {
      assertions: [{
        [field]: "Assert Parent", pass: true, rule: "Check the parent.", failures: [],
        results: [{ stage: "Assert Child", pass: false, failures: ["Child failed"] }],
      }],
    });
    assert.equal(run.status, "FAIL");
    assert.equal(run.assertionStages.find(stage => stage.stage === "Assert Parent")?.pass, true);
    assert.deepEqual(run.assertionStages.find(stage => stage.stage === "Assert Child")?.failures, ["Child failed"]);
  }
});

test("an aggregate failure without an assertion identity never becomes a synthetic covered node", () => {
  const run = normalize("aggregate.json", {
    finalInspect: { assertionReport: {
      name: "Report label", pass: false, failures: ["Aggregate rule failed"],
      results: [{ stage: "Assert Detail", pass: true, failures: [] }],
    } },
  });
  assert.equal(run.status, "FAIL");
  assert.equal(run.failedAssertions, 1);
  assert.equal(run.failureCount, 1);
  assert.deepEqual(run.assertionStages, [
    { stage: "Assert Detail", pass: true, rule: null, failures: [] },
  ]);
});

test("a retained parent failure reaches real template nodes and derived policy coverage", async () => {
  const run = normalize("parent-failure.json", {
    finalInspect: { assertionReport: { status: "PASS" } },
    payload: { assertions: [{
      stage: "Assert Entitlement Service", pass: false, rule: "Require scoped entitlement.",
      failures: ["Entitlement is missing."],
      results: [{ stage: "Assert Key Broker", pass: true, failures: [] }],
    }] },
  });
  const pack = await loadProjectPack(path.resolve("src/project-packs/template"));
  assert.equal(run.status, "FAIL");
  assert.equal(pack.assertions.getTemplateAssertionState("entitlement_service", run).status, "FAIL");
  const policy = pack.assertions.getTemplateAssertionState("policy_check", run);
  assert.equal(policy.status, "FAIL");
  assert.deepEqual(policy.failures, ["Entitlement is missing."]);
  assert.equal(pack.assertions.getTemplateAssertionState("key_broker", run).status, "PASS");
});

test("summary labels and passing named groups never add synthetic covered stages", () => {
  const child = { stage: "Assert Detail", pass: true, failures: [] };
  for (const field of ["stage", "name", "title", "label", "assertion"]) {
    const summary = normalize("summary.json", {
      finalInspect: { assertionReport: { [field]: "Report label", pass: true, status: "PASS",
        total: 1, passed: 1, failed: 0, results: [child] } },
    });
    assert.equal(summary.status, "PASS");
    assert.deepEqual(summary.assertionStages, [{ ...child, rule: null }]);
  }
  const group = normalize("group.json", { assertions: [{ name: "Group label", pass: true, results: [child] }] });
  assert.deepEqual(group.assertionStages, [{ ...child, rule: null }]);
});
