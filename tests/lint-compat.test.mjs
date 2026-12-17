import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { analyzeSource } from "../scripts/lint/compat.mjs";
import { nativeLint, compatibilityDiagnostics } from "../scripts/lint.mjs";
import { sourceFiles } from "../scripts/lint/files.mjs";

const root = fileURLToPath(new URL("../", import.meta.url));
const cases = JSON.parse(fs.readFileSync(new URL("./fixtures/lint-cases.json", import.meta.url), "utf8"));
const compatible = new Set(["react/no-deprecated", "@next/next/no-location-assign-relative-destination", "react-hooks/config", "react-hooks/gating", "lint/parse-error"]);

for (const fixture of cases) {
  test(`lint compatibility: ${fixture.id}`, () => {
    const diagnostics = analyzeSource(fixture.code, fixture.file ?? "src/fixture.tsx");
    assert.deepEqual([...new Set(diagnostics.map(item => item.ruleId))].sort(), fixture.rules.filter(rule => compatible.has(rule)).sort());
    for (const diagnostic of diagnostics) assert.equal(diagnostic.severity, diagnostic.ruleId.startsWith("@next/") ? 1 : 2);
  });
}

test("native lint inspects positive and negative fixtures rather than silently ignoring them", { timeout: 120000 }, () => {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), "wrapper-lint-fixtures-"));
  try {
    fs.copyFileSync(path.join(root, ".oxlintrc.json"), path.join(temp, ".oxlintrc.json"));
    fs.mkdirSync(path.join(temp, "src"));
    const nativeCases = cases.filter(fixture => !fixture.file && !fixture.rules.some(rule => compatible.has(rule)) && !fixture.newOnly);
    const files = nativeCases.map(fixture => `src/${fixture.id}.tsx`);
    nativeCases.forEach((fixture, i) => fs.writeFileSync(path.join(temp, files[i]), fixture.code));
    const result = nativeLint(temp, files);
    assert.equal(result.number_of_files, files.length);
    for (let i = 0; i < nativeCases.length; i++) {
      const diagnostics = result.diagnostics.filter(item => item.filename?.replaceAll("\\", "/").endsWith(files[i]));
      const codes = diagnostics.map(item => (item.code ?? "").replace(/^([^()]+)\(([^()]+)\)$/, "$1/$2"));
      for (const rule of nativeCases[i].rules) assert.ok(codes.some(code => code.endsWith(rule) || code.endsWith(rule.split("/").at(-1))), `${nativeCases[i].id}: ${JSON.stringify(diagnostics)}`);
      if (!nativeCases[i].rules.length) assert.equal(diagnostics.length, 0, nativeCases[i].id);
    }
    assert.equal(result.exitCode, 1);
    assert.equal(nativeLint(temp, [files[0]]).exitCode, 0);
    assert.equal(nativeLint(temp, ["src/unused-component.tsx"]).exitCode, 0);
    assert.throws(() => nativeLint(temp, []), /No source files/);
  } finally { fs.rmSync(temp, { recursive: true, force: true }); }
});

test("lint scope includes declarations and helpers but excludes local artifacts and Function-node bodies", () => {
  const files = sourceFiles(root);
  assert.ok(files.length > 80);
  assert.ok(files.includes("src/lib/unique-id.d.mts"));
  assert.ok(files.includes("scripts/generate-project-pack.mjs"));
  assert.ok(!files.some(file => file.startsWith("test-results/") || file.endsWith(".function.js") || file === "next-env.d.ts"));
  assert.deepEqual(compatibilityDiagnostics(root, []), []);
});

test("UI state variants retain Radix and boolean-attribute selectors without a CLI import", () => {
  const css = fs.readFileSync(path.join(root, "src/styles/ui-variants.css"), "utf8");
  const globals = fs.readFileSync(path.join(root, "src/app/globals.css"), "utf8");
  assert.ok(globals.includes('../styles/ui-variants.css'));
  assert.ok(!globals.includes('shadcn/tailwind.css'));
  for (const name of ["open", "closed", "checked", "unchecked", "selected", "disabled", "active", "horizontal", "vertical"]) assert.ok(css.includes(`@custom-variant data-${name}`));
  assert.ok(css.includes('[data-state="open"]'));
  assert.ok(css.includes('[data-open]:not([data-open="false"])'));
  assert.ok(css.includes('[data-orientation="vertical"]'));
  assert.match(fs.readFileSync(path.join(root, "src/components/ui/tabs.tsx"), "utf8"), /orientation=\{orientation\}/);
});
