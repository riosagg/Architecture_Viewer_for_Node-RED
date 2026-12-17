import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { normalizeNodeRedExport } from "../src/lib/node-red-normalizer.mjs";

const base = new URL("../templates/node-red/assertion-report/", import.meta.url);
test("the importable flow embeds the documented snippets and emits compatible PASS/expected-FAIL exports", async () => {
  const flow = JSON.parse(await readFile(new URL("minimal-assertion-flow.json", base), "utf8"));
  for (const [id, file] of [["assert", "example-assertion-node.function.js"], ["report", "final-assertion-report.function.js"], ["export", "export-json.function.js"]]) {
    assert.equal(flow.find((node) => node.id === id).func.trim(), (await readFile(new URL(file, base), "utf8")).trim());
  }
  for (const negative of [false, true]) {
    let msg = { payload: { mockLeak: negative } };
    for (const id of ["prepare", "assert", "report", "export"]) {
      const body = flow.find((node) => node.id === id).func;
      msg = new Function("msg", "node", body)(msg, { error: (error) => { throw new Error(error); } });
      assert.ok(msg);
    }
    const normalized = normalizeNodeRedExport("demo.json", JSON.parse(msg.payload));
    const example = normalizeNodeRedExport("demo.json", JSON.parse(await readFile(new URL(negative ? "example-fail-export.json" : "example-pass-export.json", base), "utf8")));
    assert.equal(normalized.status, negative ? "FAIL" : "PASS");
    assert.equal(normalized.isNegativeTest, negative);
    assert.equal(normalized.scenario, example.scenario);
    assert.deepEqual(normalized.assertionStages, example.assertionStages);
  }
  assert.ok(!flow.some((node) => node.type === "http in" || node.type === "file"));
});
