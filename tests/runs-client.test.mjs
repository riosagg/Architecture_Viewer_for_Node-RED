import assert from "node:assert/strict";
import test from "node:test";
import { fetchRunSummaries } from "../src/lib/runs-client.mjs";
import { normalizeNodeRedExport } from "../src/lib/node-red-normalizer.mjs";

test("the browser loader uses only a fixed same-origin endpoint and refuses redirects", async () => {
  const controller = new AbortController();
  const data = { source: "PACK_SAMPLE_EXPORT_DIR", runs: [normalizeNodeRedExport("pass.json", { assertions: [{ stage: "Assert Input", pass: true }] })], errors: [] };
  const result = await fetchRunSummaries(controller.signal, async (url, options) => {
    assert.equal(url, "/api/runs");
    assert.equal(options.signal, controller.signal);
    assert.equal(options.cache, "no-store");
    assert.equal(options.credentials, "same-origin");
    assert.equal(options.redirect, "error");
    return { ok: true, json: async () => data };
  });
  assert.deepEqual(result, data);
});

test("HTTP errors, malformed JSON/envelopes and network rejection fail closed", async () => {
  for (const response of [
    { ok: false },
    { ok: true, json: async () => { throw new SyntaxError(); } },
    { ok: true, json: async () => ({ source: "arbitrary", runs: [], errors: [] }) },
    { ok: true, json: async () => ({ source: "PACK_SAMPLE_EXPORT_DIR", runs: [{}], errors: [] }) },
    { ok: true, json: async () => ({ source: "PACK_SAMPLE_EXPORT_DIR", runs: [], errors: [], loadIssue: "unknown" }) },
  ]) await assert.rejects(fetchRunSummaries(undefined, async () => response));
  await assert.rejects(fetchRunSummaries(undefined, async () => { throw new TypeError(); }));
});

test("the browser accepts retryable limit and busy responses", async () => {
  for (const loadIssue of ["limit", "busy"]) {
    const data = { source: "NODE_RED_EXPORT_DIR", runs: [], errors: ["Try again."], loadIssue };
    assert.deepEqual(await fetchRunSummaries(undefined, async () => ({ ok: true, json: async () => data })), data);
  }
});
