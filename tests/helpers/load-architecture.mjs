import { loadTypeScript } from "./load-project-pack.mjs";

export async function loadArchitecture() {
  const model = await loadTypeScript(new URL("../../src/components/architecture/architecture-model.ts", import.meta.url), {
    "@/lib/unique-id.mjs": new URL("../../src/lib/unique-id.mjs", import.meta.url).href,
  });
  const selection = await loadTypeScript(new URL("../../src/components/architecture/architecture-selection.ts", import.meta.url), {
    "./architecture-model": model,
  });
  return { ...await import(model), ...await import(selection) };
}
