import assert from "node:assert/strict";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createLocaleStore, LOCALE_STORAGE_KEY, resolveLocale } from "../src/i18n/locale-store.mjs";
import { i18n, i18nImports } from "./helpers/load-i18n.mjs";
import { loadProjectPack, loadTypeScript } from "./helpers/load-project-pack.mjs";
import { architectureUi, uiPackages as packages } from "./helpers/load-architecture-ui.mjs";
import { Box } from "lucide-react";
import { ReactFlowProvider } from "@xyflow/react";

const { ja, translate, localizeProjectPack, runOptionLabel, coverageLabel, sourceNote, formatDate, I18nContext, I18nProvider } = i18n;
const source = file => new URL(`../src/${file}`, import.meta.url);
const { ArchitectureInspector, ArchitectureFlowNode } = architectureUi;
const { LanguageSwitcher } = await import(await loadTypeScript(source("i18n/language-switcher.tsx"), {
  ...packages, "./locale-store.mjs": source("i18n/locale-store.mjs").href, "./provider": i18nImports["@/i18n/provider"],
}));

function browser({ saved, languages = ["ja-JP"], blocked = false } = {}) {
  const events = new Map();
  let stored = saved;
  return {
    navigator: { languages },
    localStorage: {
      getItem(key) { assert.equal(key, LOCALE_STORAGE_KEY); if (blocked) throw Error("blocked"); return stored; },
      setItem(key, value) { assert.equal(key, LOCALE_STORAGE_KEY); if (blocked) throw Error("blocked"); stored = value; },
    },
    addEventListener: (name, listener) => events.set(name, listener),
    removeEventListener: (name, listener) => { assert.equal(events.get(name), listener); events.delete(name); },
    emit: (name, event) => events.get(name)?.(event),
    replaceSaved: value => { stored = value; },
    events,
  };
}

test("locale resolution respects saved choices, browser preference order, and the English fallback", () => {
  assert.equal(resolveLocale("en", ["ja-JP"]), "en");
  assert.equal(resolveLocale("ja", ["en-US"]), "ja");
  assert.equal(resolveLocale("invalid", ["fr-FR", "JA-jp", "en-US"]), "ja");
  assert.equal(resolveLocale(null, ["en-US", "ja"]), "en");
  assert.equal(resolveLocale("constructor", ["fr"]), "en");
  assert.equal(resolveLocale(null, []), "en");
});

test("locale store persists changes, syncs other tabs, and cleans up subscriptions", () => {
  const host = browser();
  const store = createLocaleStore(host);
  assert.equal(store.getServerSnapshot(), "en");
  assert.equal(store.getSnapshot(), "ja");
  let calls = 0;
  const unsubscribe = store.subscribe(() => { calls++; });
  assert.equal(host.events.size, 2);
  store.setLocale("en");
  assert.equal(store.getSnapshot(), "en");
  assert.equal(createLocaleStore(host).getSnapshot(), "en");
  host.replaceSaved("ja");
  host.emit("storage", { key: "unrelated" });
  assert.equal(store.getSnapshot(), "en");
  host.emit("storage", { key: LOCALE_STORAGE_KEY });
  assert.equal(store.getSnapshot(), "ja");
  assert.equal(calls, 2);
  unsubscribe();
  assert.equal(host.events.size, 0);
});

test("storage failures and SSR never prevent language selection or rendering", () => {
  const host = browser({ blocked: true });
  const store = createLocaleStore(host);
  assert.equal(store.getSnapshot(), "ja");
  store.setLocale("en");
  assert.equal(store.getSnapshot(), "en");
  store.setLocale("invalid");
  assert.equal(store.getSnapshot(), "en");
  assert.equal(createLocaleStore().getSnapshot(), "en");
  const html = renderToStaticMarkup(createElement(I18nProvider, null, createElement(LanguageSwitcher)));
  assert.match(html, /Language/);
  assert.match(html, /<option[^>]*value="en"[^>]*selected/);
});

test("every Japanese message is nonempty and retains exactly the English interpolation tokens", () => {
  const tokens = text => [...text.matchAll(/\{(\w+)\}/g)].map(match => match[1]).sort();
  for (const [english, japanese] of Object.entries(ja)) {
    assert.ok(japanese.trim(), english);
    assert.deepEqual(tokens(japanese), tokens(english), english);
    assert.equal(translate("en", english), english);
    assert.equal(translate("ja", english), japanese);
  }
  assert.equal(translate("ja", "Exported visual snapshot for {runId}.", { runId: "__proto__" }), "__proto__のスナップショットを出力しました。");
});

test("pack translations affect display fields only, with safe per-field and per-locale fallbacks", async () => {
  const { model, scenarios, assertions } = await loadProjectPack(fileURLToPath(new URL("../src/project-packs/template", import.meta.url)));
  const { templateJapanese } = await import(await loadTypeScript(source("project-packs/template/locales/ja.ts")));
  const pack = {
    id: "template", badgeLabel: "Template project pack", canvasTitle: "Architecture Viewer for Node-RED", canvasDescription: "Custom description",
    nodes: model.templateNodes, systems: model.templateSystems, principles: [], scenarios: scenarios.templateScenarios,
    allowedSignals: model.templateAllowedSignals, forbiddenSignals: model.templateForbiddenSignals,
    translations: { ja: templateJapanese }, getAssertionState: assertions.getTemplateAssertionState,
    getScenarioForRun: () => scenarios.templateScenarios[0], getScenarioByCode: code => scenarios.templateScenarios.find(s => s.code === code) ?? null,
  };
  const before = JSON.stringify(pack);
  const view = localizeProjectPack(pack, "ja");
  assert.equal(view.canvasTitle, "Architecture Viewer for Node-RED");
  assert.equal(view.canvasDescription, "Custom description");
  assert.equal(view.nodes[0].title, "入力パッケージャー");
  assert.equal(view.nodes[0].directAssertionStage, pack.nodes[0].directAssertionStage);
  assert.deepEqual(view.nodes.map(n => [n.id, n.systemId, n.derivedFrom, n.position]), pack.nodes.map(n => [n.id, n.systemId, n.derivedFrom, n.position]));
  assert.deepEqual(view.allowedSignals.map(s => [s.id, s.source, s.target, s.type]), pack.allowedSignals.map(s => [s.id, s.source, s.target, s.type]));
  assert.equal(view.getAssertionState, pack.getAssertionState);
  assert.equal(view.getScenarioByCode("NEG_SECRET_TOKEN_LEAK").label, "秘密トークンの漏えい");
  const t = (key, values) => translate("ja", key, values);
  const option = { id: "sample", run: {}, label: "Secret token leak (sample) [unmapped]" };
  assert.equal(runOptionLabel(option, pack, view, t), "秘密トークンの漏えい (sample) [未対応]");
  assert.equal(runOptionLabel({ ...option, label: "Custom selection label" }, pack, view, t), "Custom selection label");
  assert.equal(runOptionLabel({ ...option, label: "Template Standard PASS (sample)" }, pack, view, t), "テンプレート標準 PASS (sample)");
  assert.equal(JSON.stringify(pack), before);
  assert.equal(localizeProjectPack(pack, "en"), pack);
  assert.equal(localizeProjectPack({ ...pack, translations: undefined }, "ja").nodes, pack.nodes);
});

test("dates and wrapper notes are localized without translating original evidence", () => {
  const t = (key, values) => translate("ja", key, values);
  assert.equal(formatDate(null, "ja", t), "不明");
  assert.equal(formatDate("invalid", "ja", t), "不明");
  const date = "2026-11-02T00:00:00Z";
  assert.equal(formatDate(date, "ja", t), new Intl.DateTimeFormat("ja", { month: "short", day: "2-digit", hour: "2-digit", minute: "2-digit" }).format(new Date(date)));
  assert.equal(sourceNote("NODE_RED_EXPORT_DIR is inaccessible.", t), "NODE_RED_EXPORT_DIRにアクセスできません。");
  assert.equal(sourceNote("Run result loading is busy. Try again.", t), "実行結果を読み込み中です。時間をおいて再試行してください。");
  assert.equal(sourceNote("Directory contains too many entries. Reduce the number of entries and retry.", t), "フォルダー内の項目が多すぎます。項目を減らして再試行してください。");
  assert.equal(sourceNote("Skipped unsupported export file: raw.json", t), "未対応のエクスポートファイルをスキップしました: raw.json");
  assert.equal(sourceNote("Custom diagnostic", t), "Custom diagnostic");
  const state = { derived: false, assertion: { stage: "Assert Input" }, coveredBy: "Assert Input" };
  assert.equal(coverageLabel(state, {}, [], t), "Assert Input");
  assert.equal(coverageLabel({ derived: true, assertion: null, coveredBy: "Derived from Input" }, { derivedFrom: ["input"] }, [{ id: "input", title: "入力" }], t), "導出元: 入力");
});

test("Japanese inspector and node retain raw FAIL status, ids, rules, and failure evidence", () => {
  const node = { id: "input", title: "入力", role: "入力の検証", icon: Box, canSee: [], mustNotSee: [], badges: ["LOCAL_ONLY"] };
  const state = { status: "FAIL", derived: false, coveredBy: "Assert Input", assertion: { stage: "Assert Input", rule: "Original rule" }, failures: ["Original failure"] };
  const value = { locale: "ja", t: (key, values) => translate("ja", key, values), setLocale: () => {} };
  const render = child => renderToStaticMarkup(createElement(I18nContext, { value }, child));
  const html = render(createElement(ArchitectureInspector, { projectPack: { nodes: [node] }, nodeById: { input: node }, node, flow: null, assertionState: state, selectedRun: { id: "raw-run" }, focusMode: false }));
  assert.match(html, /選択中のノード/);
  assert.match(html, /参照禁止/);
  for (const raw of ["FAIL", "Assert Input", "Original rule", "Original failure", "raw-run"]) assert.ok(html.includes(raw), raw);
  const card = render(createElement(ReactFlowProvider, null, createElement(ArchitectureFlowNode, { id: "input", data: { node, state, onSelectNode: () => {} } })));
  assert.match(card, /ローカル限定/);
  assert.match(card, /直接/);
  assert.ok(!card.includes("Assert Input"), "mapping detail belongs in the inspector, not every graph card");
  assert.match(card, /FAIL/);
});
