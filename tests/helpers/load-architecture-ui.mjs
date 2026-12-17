import { loadTypeScript } from "./load-project-pack.mjs";
import { i18nImports } from "./load-i18n.mjs";

const source = file => new URL(`../../src/${file}`, import.meta.url);
export const uiPackages = Object.fromEntries([
  "react", "react/jsx-runtime", "@xyflow/react", "lucide-react", "radix-ui", "class-variance-authority", "clsx", "tailwind-merge",
].map(name => [name, import.meta.resolve(name)]));
const utils = await loadTypeScript(source("lib/utils.ts"), uiPackages);
const base = { ...uiPackages, ...i18nImports, "@/lib/utils": utils };
const badge = await loadTypeScript(source("components/ui/badge.tsx"), base);
const status = await loadTypeScript(source("components/architecture/assertion-status.tsx"), { ...base, "@/components/ui/badge": badge });
const dropdown = await loadTypeScript(source("components/ui/dropdown-menu.tsx"), base);
export const uiImports = { ...base, "@/components/ui/badge": badge, "./assertion-status": status, "@/components/ui/dropdown-menu": dropdown };

const files = ["architecture-inspector", "architecture-node", "architecture-controls", "signal-legend"];
const modules = [];
for (const file of files) {
  const url = await loadTypeScript(source(`components/architecture/${file}.tsx`), {
    ...uiImports, "@/lib/signal-style.mjs": source("lib/signal-style.mjs").href,
  });
  modules.push(await import(url));
}
export const architectureUi = Object.assign({}, ...modules);
