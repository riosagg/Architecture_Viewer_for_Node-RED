import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import ts from "typescript";
import { sourceFiles } from "./lint/files.mjs";
import { analyzeSource } from "./lint/compat.mjs";

export function compatibilityDiagnostics(root, files = sourceFiles(root)) {
  const configs = ts.sys.readDirectory(root, undefined, ["node_modules", "test-results", ".next"],
    ["package.json", ".oxlintrc.json", ".babelrc", ".babelrc.*", "babel.config.*", "next.config.*", "oxlint.config.*"])
    .map(file => path.relative(root, file).replaceAll("\\", "/"));
  return [...new Set([...files, ...configs])].flatMap(file => analyzeSource(fs.readFileSync(path.join(root, file), "utf8"), file));
}

export function nativeLint(root, files, cli = path.join(path.dirname(createRequire(import.meta.url).resolve("oxlint")), "cli.js")) {
  if (!files.length) throw new Error("No source files selected for linting.");
  const result = spawnSync(process.execPath, [cli, "--config", path.join(root, ".oxlintrc.json"), "--format", "json", "--", ...files], {
    cwd: root, encoding: "utf8", windowsHide: true, maxBuffer: 10 * 1024 * 1024, timeout: 120000,
  });
  if (result.error) throw result.error;
  if (result.signal || ![0, 1].includes(result.status)) throw new Error(`Oxlint did not complete: ${result.stderr || result.stdout}`);
  let report;
  try { report = JSON.parse(result.stdout); } catch { throw new Error(`Invalid Oxlint response: ${result.stderr || result.stdout}`); }
  if (!report.number_of_files) throw new Error("Oxlint did not inspect any source files.");
  return { ...report, exitCode: result.status };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const root = path.resolve(fileURLToPath(new URL("../", import.meta.url)));
    const files = sourceFiles(root);
    const native = nativeLint(root, files);
    for (const diagnostic of native.diagnostics ?? []) console.log(JSON.stringify(diagnostic));
    const compatibility = compatibilityDiagnostics(root, files);
    for (const diagnostic of compatibility) console.log(`${diagnostic.file}:${diagnostic.line}:${diagnostic.column} ${diagnostic.severity === 2 ? "error" : "warning"} ${diagnostic.ruleId}: ${diagnostic.message}`);
    console.log(`Checked ${native.number_of_files} files with Oxlint and ${files.length} files with compatibility checks.`);
    process.exitCode = native.exitCode || (compatibility.some(item => item.severity === 2) ? 1 : 0);
  } catch (error) { console.error(error.message); process.exitCode = 1; }
}
