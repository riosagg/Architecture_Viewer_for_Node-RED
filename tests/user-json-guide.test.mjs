import assert from "node:assert/strict";
import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { loadNodeRedRuns } from "../src/lib/node-red-export-store.mjs";
import { loadProjectPack } from "./helpers/load-project-pack.mjs";

test("the documented JSON loads and maps to the expected template node", async () => {
  const guide = await fs.readFile(new URL("../docs/YOUR_VALIDATION_JSON.md", import.meta.url), "utf8");
  const example = /```json\s*([\s\S]*?)```/.exec(guide)?.[1];
  assert.ok(example, "JSON example is missing");
  const root = await fs.mkdtemp(path.join(os.tmpdir(), "wrapper-guide-"));
  const directory = path.join(root, "local-data", "my-runs");
  await fs.mkdir(directory, { recursive: true });
  await fs.writeFile(path.join(directory, "my-run.json"), example);
  const result = await loadNodeRedRuns("template", { rootDirectory: root, env: { NODE_RED_EXPORT_DIR: "./local-data/my-runs" } });
  assert.equal(result.source, "NODE_RED_EXPORT_DIR");
  assert.equal(result.runs.length, 1);
  assert.equal(result.runs[0].id, "my-run-001");
  const pack = await loadProjectPack(path.resolve("src/project-packs/template"));
  const state = pack.assertions.getTemplateAssertionState("source_packager", result.runs[0]);
  assert.equal(state.status, "PASS");
  assert.equal(state.assertion.rule, "The package is ready.");
  assert.equal(pack.assertions.getTemplateAssertionState("input_gateway", result.runs[0]).status, "UNKNOWN");
});
