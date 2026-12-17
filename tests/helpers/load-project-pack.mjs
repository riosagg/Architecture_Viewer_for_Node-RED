import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";
import { pathToFileURL } from "node:url";
import ts from "typescript";

const require = createRequire(import.meta.url);
const sharedImports = Object.fromEntries(["assertion-state", "scenario-match"].map((name) => [
  `@/lib/${name}.mjs`, new URL(`../../src/lib/${name}.mjs`, import.meta.url).href,
]));

export async function loadTypeScript(file, imports = {}) {
  const source = await readFile(file, "utf8");
  let compiled = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX },
  }).outputText;
  compiled = compiled.replace(/(from\s+)(["'])([^"']+)\2/g, (match, prefix, quote, specifier) =>
    imports[specifier] ? prefix + JSON.stringify(imports[specifier]) : match);
  return `data:text/javascript,${encodeURIComponent(compiled)}`;
}

export async function loadProjectPack(packDirectory) {
  const model = await loadTypeScript(path.join(packDirectory, "architecture-model.ts"), {
    "lucide-react": pathToFileURL(require.resolve("lucide-react")).href,
  });
  const scenariosUrl = await loadTypeScript(path.join(packDirectory, "scenarios.ts"), sharedImports);
  const assertionMap = await loadTypeScript(path.join(packDirectory, "assertion-map.ts"), {
    ...sharedImports, "./architecture-model": model, "./scenarios": scenariosUrl,
  });
  return { model: await import(model), scenarios: await import(scenariosUrl), assertions: await import(assertionMap) };
}
