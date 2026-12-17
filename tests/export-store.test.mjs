import test from "node:test";
import assert from "node:assert/strict";
import { promises as fs } from "node:fs";
import path from "node:path";
import os from "node:os";
import { loadNodeRedRuns } from "../src/lib/node-red-export-store.mjs";

test("pack-owned samples resolve from the repository root without environment configuration", async () => {
  const data = await loadNodeRedRuns("generator-demo", { env: {}, rootDirectory: process.cwd() });
  assert.equal(data.source, "PACK_SAMPLE_EXPORT_DIR");
  assert.equal(data.runs.length, 2);
});

test("the latest result is included when more than 100 files exist", async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), "wrapper-exports-"));
  const exports = path.join(root, "exports");
  await fs.mkdir(exports);
  for (let index = 0; index < 105; index++) {
    await fs.writeFile(path.join(exports, `${String(index).padStart(3, "0")}.json`), JSON.stringify({
      runId: `run-${index}`, exportedAt: new Date(Date.UTC(2026, 0, index + 1)).toISOString(),
      assertions: [{ stage: "Assert Test", pass: true, failures: [] }],
    }));
  }
  await fs.writeFile(path.join(exports, "invalid.json"), "not JSON");
  const data = await loadNodeRedRuns("template", { rootDirectory: root, env: { NODE_RED_EXPORT_DIR: "./exports" } });
  assert.equal(data.runs.length, 100);
  assert.equal(data.runs[0].id, "run-104");
  assert.equal(data.runs.at(-1).id, "run-5");
  assert.ok(data.errors.every(error => !error.includes(root)));
});

test("an unusable configured directory falls through to packaged data without leaking its path", async () => {
  const data = await loadNodeRedRuns("generator-demo", { env: { NODE_RED_EXPORT_DIR: "./does-not-exist" } });
  assert.equal(data.runs.length, 2);
  assert.ok(data.errors.includes("NODE_RED_EXPORT_DIR is inaccessible."));
});

const report = JSON.stringify({ runId: "real-run", exportedAt: "2026-01-01T00:00:00Z", assertions: [{ stage: "Assert Test", pass: true, failures: [] }] });

async function fixture() {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), "wrapper-limits-"));
  await fs.mkdir(path.join(root, "exports"));
  await fs.mkdir(path.join(root, "fallback"));
  await fs.writeFile(path.join(root, "fallback", "sample.json"), report.replace("real-run", "fallback-run"));
  return { root, env: { NODE_RED_EXPORT_DIR: "exports", NODE_RED_SAMPLE_EXPORT_DIR: "fallback" } };
}

test("entry limit counts non-JSON entries, accepts the boundary, and never falls back on overflow", async () => {
  const { root, env } = await fixture();
  await fs.writeFile(path.join(root, "exports", "real.json"), report);
  await fs.writeFile(path.join(root, "exports", "other.txt"), "x");
  const options = { rootDirectory: root, env, limits: { maxEntries: 2 } };
  assert.equal((await loadNodeRedRuns("template", options)).runs[0].id, "real-run");
  await fs.mkdir(path.join(root, "exports", "subdirectory"));
  const result = await loadNodeRedRuns("template", options);
  assert.equal(result.source, "NODE_RED_EXPORT_DIR");
  assert.equal(result.loadIssue, "limit");
  assert.deepEqual(result.runs, []);
  assert.match(result.errors.at(-1), /too many entries/);
});

test("file size limit accepts exact bytes and refuses partial results or fallback above it", async () => {
  const { root, env } = await fixture();
  const target = path.join(root, "exports", "real.json");
  await fs.writeFile(target, report);
  const size = Buffer.byteLength(report);
  const options = { rootDirectory: root, env, limits: { maxFileBytes: size } };
  assert.equal((await loadNodeRedRuns("template", options)).runs[0].id, "real-run");
  await fs.writeFile(target, `${report} `);
  const result = await loadNodeRedRuns("template", options);
  assert.equal(result.source, "NODE_RED_EXPORT_DIR");
  assert.equal(result.loadIssue, "limit");
  assert.deepEqual(result.runs, []);
  assert.match(result.errors.at(-1), /file exceeds the size limit/);
});

test("total byte limit includes malformed files and accepts the exact boundary", async () => {
  const { root, env } = await fixture();
  await fs.writeFile(path.join(root, "exports", "real.json"), report);
  await fs.writeFile(path.join(root, "exports", "invalid.json"), "bad");
  const options = { rootDirectory: root, env, limits: { maxTotalBytes: Buffer.byteLength(report) + 3 } };
  const valid = await loadNodeRedRuns("template", options);
  assert.equal(valid.runs[0].id, "real-run");
  assert.ok(valid.errors.some(error => error.includes("Skipped unreadable export file")));
  await fs.writeFile(path.join(root, "exports", "invalid.json"), "bad!");
  const result = await loadNodeRedRuns("template", options);
  assert.equal(result.source, "NODE_RED_EXPORT_DIR");
  assert.equal(result.loadIssue, "limit");
  assert.deepEqual(result.runs, []);
  assert.match(result.errors.at(-1), /total size limit/);
});

test("identical in-flight requests share a scan, distinct scans are bounded, and results are not cached", async () => {
  const { root, env } = await fixture();
  await fs.writeFile(path.join(root, "exports", "real.json"), report);
  const original = fs.opendir;
  let release;
  const gate = new Promise(resolve => { release = resolve; });
  let calls = 0;
  fs.opendir = async (...args) => { calls++; await gate; return original(...args); };
  try {
    const options = { rootDirectory: root, env };
    const first = loadNodeRedRuns("template", options);
    const same = loadNodeRedRuns("template", options);
    assert.strictEqual(first, same);
    const other = loadNodeRedRuns("template", { rootDirectory: root, env: { NODE_RED_EXPORT_DIR: "fallback" } });
    const busy = await loadNodeRedRuns("template", { rootDirectory: root, env: {} });
    assert.equal(busy.loadIssue, "busy");
    assert.deepEqual(busy.runs, []);
    assert.equal(calls, 2);
    release();
    assert.equal((await first).runs[0].id, "real-run");
    assert.equal((await other).runs[0].id, "fallback-run");
    await fs.writeFile(path.join(root, "exports", "real.json"), report.replace("real-run", "new-run"));
    assert.equal((await loadNodeRedRuns("template", options)).runs[0].id, "new-run");
  } finally {
    release();
    fs.opendir = original;
  }
});
