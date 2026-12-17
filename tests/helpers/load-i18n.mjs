import { loadTypeScript } from "./load-project-pack.mjs";

const source = file => new URL(`../../src/i18n/${file}`, import.meta.url);
const messages = await loadTypeScript(source("messages.ts"));
const presentation = await loadTypeScript(source("presentation.ts"), { "./messages": messages });
const provider = await loadTypeScript(source("provider.tsx"), {
  "react": import.meta.resolve("react"), "react/jsx-runtime": import.meta.resolve("react/jsx-runtime"),
  "./locale-store.mjs": source("locale-store.mjs").href, "./messages": messages,
});

export const i18nImports = { "@/i18n/provider": provider, "@/i18n/presentation": presentation };
export const i18n = { ...await import(messages), ...await import(presentation), ...await import(provider) };
