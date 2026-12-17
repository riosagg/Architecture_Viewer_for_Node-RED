import { loadTypeScript } from "./load-project-pack.mjs";

const source = file => new URL(`../../src/components/architecture/${file}.ts`, import.meta.url);
const architecture = await loadTypeScript(source("architecture-model"), {
  "@/lib/unique-id.mjs": new URL("../../src/lib/unique-id.mjs", import.meta.url).href,
});
const layout = await loadTypeScript(source("architecture-layout"));
const selection = await loadTypeScript(source("architecture-selection"), { "./architecture-model": architecture });
export const printModelUrl = await loadTypeScript(source("architecture-print-model"), {
  "./architecture-model": architecture, "./architecture-layout": layout, "./architecture-selection": selection,
});
const dom = await loadTypeScript(source("architecture-print-dom"), { "./architecture-print-model": printModelUrl });
export const printHelpers = { ...await import(printModelUrl), ...await import(layout), ...await import(dom) };
