import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import http from "node:http";
import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import { once } from "node:events";
import { fileURLToPath } from "node:url";
import test from "node:test";

const root = fileURLToPath(new URL("../../", import.meta.url));
const cli = fileURLToPath(new URL("../../node_modules/next/dist/bin/next", import.meta.url));
const listen = async (server) => { server.listen(0, "127.0.0.1"); await once(server, "listening"); return server.address().port; };
const close = (server) => new Promise((resolve) => server.close(resolve));

function request(port, route = "/", headers = {}) {
  return new Promise((resolve, reject) => {
    const req = http.get({ host: "127.0.0.1", port, path: route, headers }, (res) => {
      let body = "";
      res.setEncoding("utf8").on("data", (chunk) => { body += chunk; }).on("end", () => resolve({ status: res.statusCode, headers: res.headers, body }));
    });
    req.on("error", reject);
    req.setTimeout(5000, () => req.destroy(new Error("Request timed out")));
  });
}

test("production routes never make header-directed server requests; legitimate API loading remains available", { timeout: 60000 }, async () => {
  let sinkCalls = 0;
  const sink = http.createServer((req, res) => { sinkCalls += 1; res.writeHead(200, { "content-type": "application/json" }); res.end('{"runs":[],"errors":[],"source":"PACK_SAMPLE_EXPORT_DIR"}'); });
  const sinkPort = await listen(sink);
  const reservation = http.createServer();
  const port = await listen(reservation);
  await close(reservation);
  const child = spawn(process.execPath, [cli, "start", "--hostname", "127.0.0.1", "--port", String(port)], {
    cwd: root, windowsHide: true, stdio: ["ignore", "pipe", "pipe"],
    env: { ...process.env, NODE_ENV: "production", NEXT_TELEMETRY_DISABLED: "1", NODE_RED_EXPORT_DIR: "", NODE_RED_SAMPLE_EXPORT_DIR: "", NEXT_PUBLIC_PROJECT_PACK_ID: "template" },
  });
  let output = "";
  child.stdout.on("data", (chunk) => { output += chunk; });
  child.stderr.on("data", (chunk) => { output += chunk; });
  try {
    let ready = false;
    for (let i = 0; i < 150; i += 1) {
      if (child.exitCode !== null) throw new Error(`Next exited: ${output}`);
      try { ready = (await request(port)).status === 200; } catch {}
      if (ready) break;
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
    assert.ok(ready, output);
    const legitimate = await request(port, "/api/runs");
    assert.equal(legitimate.status, 200);
    assert.match(legitimate.headers["cache-control"], /no-store/);
    const data = JSON.parse(legitimate.body);
    assert.equal(data.runs.length, 3);
    assert.ok(data.runs.some((run) => run.status === "PASS"));
    assert.ok(data.runs.some((run) => run.status === "FAIL" && run.isNegativeTest));
    assert.ok(!legitimate.body.includes(root.replaceAll("\\", "\\\\")));
    for (const headers of [
      { host: `127.0.0.1:${sinkPort}` },
      { host: `2130706433:${sinkPort}` },
      { host: `[::1]:${sinkPort}` },
      { "x-forwarded-proto": `http://127.0.0.1:${sinkPort}/private?probe=1#` },
      { "x-forwarded-host": `127.0.0.1:${sinkPort}`, "x-forwarded-proto": "https" },
    ]) {
      const response = await request(port, "/", headers);
      assert.equal(response.status, 200);
      assert.match(response.body, /Loading run results/);
    }
    assert.equal(sinkCalls, 0);
  } finally {
    if (child.exitCode === null) { child.kill(); await once(child, "exit"); }
    await close(sink);
  }
});

test("oversized configured exports return a limit error instead of sample data", { timeout: 60000 }, async () => {
  const exportsDir = await fs.mkdtemp(path.join(os.tmpdir(), "wrapper-api-limits-"));
  const file = await fs.open(path.join(exportsDir, "oversized.json"), "w");
  try { await file.truncate(5 * 1024 * 1024 + 1); } finally { await file.close(); }
  const reservation = http.createServer();
  const port = await listen(reservation);
  await close(reservation);
  const child = spawn(process.execPath, [cli, "start", "--hostname", "127.0.0.1", "--port", String(port)], {
    cwd: root, windowsHide: true, stdio: ["ignore", "pipe", "pipe"],
    env: { ...process.env, NODE_ENV: "production", NEXT_TELEMETRY_DISABLED: "1", NODE_RED_EXPORT_DIR: exportsDir, NODE_RED_SAMPLE_EXPORT_DIR: "", NEXT_PUBLIC_PROJECT_PACK_ID: "template" },
  });
  let output = "";
  child.stdout.on("data", (chunk) => { output += chunk; });
  child.stderr.on("data", (chunk) => { output += chunk; });
  try {
    let response;
    for (let i = 0; i < 150; i += 1) {
      if (child.exitCode !== null) throw new Error(`Next exited: ${output}`);
      try { response = await request(port, "/api/runs"); } catch {}
      if (response?.status === 200) break;
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
    assert.equal(response?.status, 200, output);
    const data = JSON.parse(response.body);
    assert.equal(data.source, "NODE_RED_EXPORT_DIR");
    assert.equal(data.loadIssue, "limit");
    assert.deepEqual(data.runs, []);
    assert.match(data.errors.at(-1), /file exceeds the size limit/);
    assert.ok(!response.body.includes(exportsDir.replaceAll("\\", "\\\\")));
  } finally {
    if (child.exitCode === null) { child.kill(); await once(child, "exit"); }
    await fs.unlink(path.join(exportsDir, "oversized.json"));
    await fs.rmdir(exportsDir);
  }
});
