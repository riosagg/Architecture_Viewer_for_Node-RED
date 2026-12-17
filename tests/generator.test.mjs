import assert from "node:assert/strict";
import { mkdtemp, mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import test from "node:test";
import { loadNodeRedRuns } from "../src/lib/node-red-export-store.mjs";
import { loadProjectPack } from "./helpers/load-project-pack.mjs";

const script = fileURLToPath(new URL("../scripts/generate-project-pack.mjs", import.meta.url));
const registry = 'import type { ProjectPack } from "./types";\nexport const projectPackRegistry: Record<string, ProjectPack> = {\n};\n';

async function workspace() {
  const root = await mkdtemp(path.join(os.tmpdir(), "wrapper-generator-"));
  await mkdir(path.join(root, "src/project-packs"), { recursive: true });
  await mkdir(path.join(root, "exports"));
  await writeFile(path.join(root, "src/project-packs/registry.ts"), registry);
  await writeFile(path.join(root, "exports/pass.json"), JSON.stringify({ runId: "pass", assertions: [{ stage: "Assert Input", pass: true }] }));
  await writeFile(path.join(root, "exports/fail.json"), JSON.stringify({ runId: "ordinary-failure", assertions: [{ stage: "Assert Input", pass: false }] }));
  await writeFile(path.join(root, "exports/negative.json"), JSON.stringify({
    runId: "negative", scenario: "NEG_INPUT_LEAK", flow: "Generic Flow",
    finalInspect: { assertionReport: { status: "FAIL_EXPECTED", results: [{ stage: "Assert Input", pass: false, failures: ["Synthetic failure"] }] } },
  }));
  return root;
}

function generate(root, extra = [], nodeArgs = []) {
  return spawnSync(process.execPath, [...nodeArgs, script, "--id", "demo", "--name", "Demo", "--exports", "exports", ...extra], { cwd: root, encoding: "utf8", windowsHide: true });
}

test("generation shares the runtime normalizer and refuses to overwrite existing work", async () => {
  const root = await workspace();
  const first = generate(root);
  assert.equal(first.status, 0, first.stderr);
  const target = path.join(root, "src/project-packs/demo");
  const model = await readFile(path.join(target, "architecture-model.ts"), "utf8");
  assert.match(model, /Assert Input/);
  const scenarios = await readFile(path.join(target, "scenarios.ts"), "utf8");
  assert.match(scenarios, /NEG_INPUT_LEAK/);
  assert.doesNotMatch(scenarios, /ORDINARY_FAILURE/);
  assert.match(await readFile(path.join(target, "assertion-map.ts"), "utf8"), /getNodeAssertionState/);
  const runs = await loadNodeRedRuns("demo", { rootDirectory: root, env: { NODE_RED_EXPORT_DIR: "exports" } });
  assert.equal(runs.runs.length, 3);
  assert.ok(runs.runs.every((run) => run.assertionStages[0].stage === "Assert Input"));
  await writeFile(path.join(target, "architecture-model.ts"), "// Hand-edited architecture\n");
  await writeFile(path.join(target, "custom.txt"), "Keep this too");
  const beforeRegistry = await readFile(path.join(root, "src/project-packs/registry.ts"), "utf8");
  const refused = generate(root);
  assert.notEqual(refused.status, 0);
  assert.match(refused.stderr, /already exists/);
  assert.equal(await readFile(path.join(target, "architecture-model.ts"), "utf8"), "// Hand-edited architecture\n");
  assert.equal(await readFile(path.join(root, "src/project-packs/registry.ts"), "utf8"), beforeRegistry);
  const forced = generate(root, ["--force"]);
  assert.equal(forced.status, 0, forced.stderr);
  const backups = await readdir(path.join(root, ".project-pack-backups"));
  assert.equal(backups.length, 1);
  const backup = path.join(root, ".project-pack-backups", backups[0]);
  assert.equal(await readFile(path.join(backup, "architecture-model.ts"), "utf8"), "// Hand-edited architecture\n");
  assert.equal(await readFile(path.join(backup, "custom.txt"), "utf8"), "Keep this too");
  assert.equal(await readFile(path.join(target, "architecture-model.ts"), "utf8"), model);
  assert.equal(await readFile(path.join(root, "src/project-packs/registry.ts"), "utf8"), beforeRegistry);
});

test("invalid input leaves an existing pack and registry untouched even with force", async () => {
  const root = await workspace();
  assert.equal(generate(root).status, 0);
  const modelPath = path.join(root, "src/project-packs/demo/architecture-model.ts");
  const before = await readFile(modelPath, "utf8");
  await writeFile(path.join(root, "exports/broken.json"), "{");
  assert.notEqual(generate(root, ["--force"]).status, 0);
  assert.equal(await readFile(modelPath, "utf8"), before);
  assert.deepEqual((await readdir(path.join(root, "src/project-packs"))).sort(), ["demo", "registry.ts"]);
});

test("generated node ids stay unique across punctuation and numeric suffix collisions without hiding FAIL", async () => {
  for (const stages of [
    ["Assert Input", "Assert Input!", "Assert Input 2"],
    ["Assert Input", "Assert Input 2", "Assert Input!"],
  ]) {
    const root = await workspace();
    await mkdir(path.join(root, "collision-exports"));
    await writeFile(path.join(root, "collision-exports/run.json"), JSON.stringify({
      runId: "ordinary-collision", assertions: stages.map(stage => ({
        stage, pass: !stage.endsWith("!"), failures: stage.endsWith("!") ? ["Synthetic collision failure"] : [],
      })),
    }));
    const result = generate(root, ["--exports", "collision-exports"]);
    assert.equal(result.status, 0, result.stderr);
    const target = path.join(root, "src/project-packs/demo");
    const { model, assertions } = await loadProjectPack(target);
    const ids = new Set(model.demoNodes.map(node => node.id));
    assert.equal(ids.size, 3);
    for (const edge of [...model.demoAllowedSignals, ...model.demoForbiddenSignals]) {
      assert.ok(ids.has(edge.source) && ids.has(edge.target));
    }
    const { runs } = await loadNodeRedRuns("demo", { rootDirectory: root, env: { NODE_RED_EXPORT_DIR: "collision-exports" } });
    for (const node of model.demoNodes) {
      const state = assertions.getDemoAssertionState(node.id, runs[0]);
      assert.equal(state.status, node.directAssertionStage.endsWith("!") ? "FAIL" : "PASS");
      assert.equal(state.assertion.stage, node.directAssertionStage);
    }
    const before = await readFile(path.join(target, "architecture-model.ts"), "utf8");
    const regenerated = generate(root, ["--exports", "collision-exports", "--force"]);
    assert.equal(regenerated.status, 0, regenerated.stderr);
    assert.equal(await readFile(path.join(target, "architecture-model.ts"), "utf8"), before);
  }
});

test("flow-derived lane ids remain unique when names collide with generated suffixes", async () => {
  const root = await workspace();
  await writeFile(path.join(root, "flow.json"), JSON.stringify(
    ["Input", "Input!", "Input 2"].map((label, index) => ({ id: `tab-${index}`, type: "tab", label })),
  ));
  const result = generate(root, ["--flow", "flow.json"]);
  assert.equal(result.status, 0, result.stderr);
  const { model } = await loadProjectPack(path.join(root, "src/project-packs/demo"));
  const ids = new Set(model.demoSystems.map(system => system.id));
  assert.equal(ids.size, 3);
  assert.ok(model.demoNodes.every(node => ids.has(node.systemId)));
});

test("registry replacement failure rolls the pack back without losing hand edits", async () => {
  const root = await workspace();
  assert.equal(generate(root).status, 0);
  const modelPath = path.join(root, "src/project-packs/demo/architecture-model.ts");
  await writeFile(modelPath, "// Preserve me");
  const registryPath = path.join(root, "src/project-packs/registry.ts");
  await writeFile(registryPath, registry);
  const preload = 'import fs from "node:fs/promises"; const rename = fs.rename; fs.rename = async (from, to) => { if (to.endsWith("registry.ts")) throw new Error("Injected registry failure"); return rename(from, to); };';
  const result = generate(root, ["--force"], ["--import", `data:text/javascript,${encodeURIComponent(preload)}`]);
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /Injected registry failure/);
  assert.equal(await readFile(modelPath, "utf8"), "// Preserve me");
  assert.equal(await readFile(registryPath, "utf8"), registry);
});

test("generated scenario matching prefers full codes and keeps labels consistent for new runs", async () => {
  const root = await workspace();
  for (const [index, scenario] of ["NEG_TOKEN_LEAK", "NEG_TOKEN_REUSE"].entries()) {
    await writeFile(path.join(root, `exports/token-${index}.json`), JSON.stringify({
      runId: `token-${index}`, scenario, flow: "Generic",
      assertions: [{ stage: "Assert Input", pass: false, failures: ["Synthetic failure"] }],
    }));
  }
  const result = generate(root);
  assert.equal(result.status, 0, result.stderr);
  const { scenarios, assertions } = await loadProjectPack(path.join(root, "src/project-packs/demo"));
  const run = {
    id: "new-run-id", scenario: "NEG_TOKEN_REUSE", flow: "Generic", fileName: "new.json",
    status: "FAIL", isNegativeTest: true, assertionStages: [{ stage: "Assert Input", pass: false, failures: [] }],
  };
  assert.equal(scenarios.getDemoScenarioForRun(run)?.code, "NEG_TOKEN_REUSE");
  assert.equal(assertions.buildDemoRunOptions([run])[0].label, "Neg Token Reuse (new-run-id)");
  const ambiguous = { ...run, scenario: "NEG_TOKEN" };
  assert.equal(scenarios.getDemoScenarioForRun(ambiguous), null);
  assert.equal(assertions.buildDemoRunOptions([ambiguous])[0].label, "Negative scenario (new-run-id)");
});

test("module-name collisions are refused without changing the registry or creating a pack", async () => {
  for (const id of ["types", "registry", "custom-model"]) {
    const root = await workspace();
    if (id !== "registry") await writeFile(path.join(root, `src/project-packs/${id}.ts`), "export {};\n");
    const beforeFiles = (await readdir(path.join(root, "src/project-packs"))).sort();
    const result = generate(root, ["--id", id]);
    assert.notEqual(result.status, 0, id);
    assert.match(result.stderr, /reserved|conflict/i);
    assert.equal(await readFile(path.join(root, "src/project-packs/registry.ts"), "utf8"), registry);
    assert.deepEqual((await readdir(path.join(root, "src/project-packs"))).sort(), beforeFiles);
  }
});

test("force cannot bypass a module-name collision or move the existing pack", async () => {
  const root = await workspace();
  await writeFile(path.join(root, "src/project-packs/types.ts"), "export {};\n");
  await mkdir(path.join(root, "src/project-packs/types"));
  await writeFile(path.join(root, "src/project-packs/types/custom.txt"), "Keep me");
  const result = generate(root, ["--id", "types", "--force"]);
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /reserved|conflict/i);
  assert.equal(await readFile(path.join(root, "src/project-packs/types/custom.txt"), "utf8"), "Keep me");
  assert.equal(await readFile(path.join(root, "src/project-packs/registry.ts"), "utf8"), registry);
  assert.ok(!(await readdir(root)).includes(".project-pack-backups"));
});

test("registry comments mentioning a module path do not replace its runtime import", async () => {
  const root = await workspace();
  await writeFile(path.join(root, "src/project-packs/registry.ts"), `// Example path: "./demo"\n${registry}`);
  const result = generate(root);
  assert.equal(result.status, 0, result.stderr);
  const source = await readFile(path.join(root, "src/project-packs/registry.ts"), "utf8");
  assert.match(source, /import \{ demoProjectPack \} from "\.\/demo";/);
  assert.match(source, /"demo": demoProjectPack/);
});

test("CLI leaves a narrowed registry unchanged and requests manual registration", async () => {
  const root = await workspace();
  const source = 'import type { ProjectPack } from "./types";\n'
    + 'import { templateProjectPack } from "./template";\n'
    + 'export const projectPackRegistry: Record<"template", ProjectPack> = {\n'
    + '  template: templateProjectPack,\n};\n';
  const registryPath = path.join(root, "src/project-packs/registry.ts");
  await writeFile(registryPath, source);
  const result = generate(root);
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /Registry was not changed/);
  assert.match(result.stdout, /manual/i);
  assert.doesNotMatch(result.stdout, /Registry auto-updated/);
  assert.equal(await readFile(registryPath, "utf8"), source);
  assert.match(await readFile(path.join(root, "src/project-packs/demo/index.ts"), "utf8"), /demoProjectPack/);
  assert.deepEqual((await readdir(path.join(root, "src/project-packs"))).sort(), ["demo", "registry.ts"]);
});
