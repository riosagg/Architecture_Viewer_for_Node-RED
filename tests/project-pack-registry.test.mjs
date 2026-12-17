import assert from "node:assert/strict";
import test from "node:test";
import { planRegistryUpdate } from "../scripts/project-pack-registry.mjs";

const header = 'import type { ProjectPack } from "./types";\n';
const registry = (imports = "", entries = "") =>
  header + imports + "export const projectPackRegistry: Record<string, ProjectPack> = {\n" + entries + "};\n";

test("runtime aliases are reused without importing the same export again", () => {
  const source = registry('import { demoProjectPack as LocalDemo } from "./demo";\n');
  const result = planRegistryUpdate(source, "demo", "demoProjectPack");
  assert.equal(result.updated, true);
  assert.match(result.source, /"demo": LocalDemo/);
  assert.equal((result.source.match(/from "\.\/demo"/g) ?? []).length, 1);
  assert.equal(planRegistryUpdate(result.source, "demo", "demoProjectPack").source, result.source);
});

test("type-only imports, duplicate keys and conflicting bindings cannot produce invalid updates", () => {
  for (const source of [
    registry('import type { demoProjectPack } from "./demo";\n'),
    registry('import { otherProjectPack as demoProjectPack } from "./other";\n'),
    registry('const demoProjectPack = {};\n'),
    registry('import { demoProjectPack } from "./demo";\n', '  demo: demoProjectPack,\n  "demo": demoProjectPack,\n'),
    registry('import { otherProjectPack } from "./other";\n', '  demo: otherProjectPack,\n'),
  ]) {
    const result = planRegistryUpdate(source, "demo", "demoProjectPack");
    assert.equal(result.updated, false);
    assert.equal(result.source, undefined);
    assert.ok(result.reason);
  }
});

test("comments and string literals are not imports or registry entries", () => {
  const source = registry('// import { demoProjectPack } from "./demo";\nconst example = \'"demo": demoProjectPack\';\n');
  const result = planRegistryUpdate(source, "demo", "demoProjectPack");
  assert.equal(result.updated, true);
  assert.match(result.source, /\nimport \{ demoProjectPack \} from "\.\/demo";/);
  assert.match(result.source, /\n  "demo": demoProjectPack,/);
});

test("single quotes and CRLF are supported while unsupported registry shapes stay unchanged", () => {
  const source = registry().replaceAll('"', "'").replaceAll("\n", "\r\n");
  const result = planRegistryUpdate(source, "my-project", "myProjectProjectPack");
  assert.equal(result.updated, true);
  assert.match(result.source, /\r\nimport \{ myProjectProjectPack \}/);
  assert.match(result.source, /"my-project": myProjectProjectPack/);
  for (const unsupported of [
    "invalid {", registry("", "  ...anotherRegistry,\n"), registry("", "  demo: createPack(),\n"),
  ]) assert.equal(planRegistryUpdate(unsupported, "demo", "demoProjectPack").updated, false);
});

test("narrow, aliased, inferred and otherwise unsupported registry types require manual registration", () => {
  const typed = type => header + 'declare const templateProjectPack: ProjectPack;\n'
    + 'export const projectPackRegistry: ' + type + ' = {\n  template: templateProjectPack,\n};\n';
  for (const source of [
    typed('Record<"template", ProjectPack>'),
    typed('Record<"template" | "other", ProjectPack>'),
    typed('{ template: ProjectPack }'),
    typed('Readonly<Record<string, ProjectPack>>'),
    typed('Record<string, ProjectPack> & { template: ProjectPack }'),
    'type Registry = Record<string, ProjectPack>;\n' + typed('Registry'),
    registry().replace(': Record<string, ProjectPack>', ''),
    'type Record<K, V> = { template: V };\n' + registry(),
  ]) {
    const result = planRegistryUpdate(source, "demo", "demoProjectPack");
    assert.equal(result.updated, false, source);
    assert.equal(result.source, undefined);
    assert.match(result.reason, /manual|Record<string, ProjectPack>/);
  }
});
