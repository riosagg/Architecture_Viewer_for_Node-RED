import path from "node:path";
import ts from "typescript";

export function sourceFiles(root) {
  return ts.sys.readDirectory(root, [".ts", ".tsx", ".mts", ".cts", ".js", ".jsx", ".mjs", ".cjs"],
    ["node_modules", ".git", ".next", "out", "build", ".agents", ".codex", ".vercel", ".turbo", "test-results", "coverage", "playwright-report", "next-env.d.ts", "templates/node-red/assertion-report/*.function.js"],
    ["**/*"])
    .map(file => path.relative(root, file).replaceAll("\\", "/")).sort();
}
