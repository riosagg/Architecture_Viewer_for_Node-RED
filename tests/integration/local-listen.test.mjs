import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { readFile } from "node:fs/promises";
import http from "node:http";
import { fileURLToPath } from "node:url";
import test from "node:test";

const root = fileURLToPath(new URL("../../", import.meta.url));
const cli = fileURLToPath(new URL("../../node_modules/next/dist/bin/next", import.meta.url));
const manifest = JSON.parse(await readFile(new URL("../../package.json", import.meta.url), "utf8"));

function request(host, port) {
  return new Promise((resolve, reject) => {
    const req = http.get({ host, port, path: "/api/runs" }, (res) => {
      res.resume();
      res.on("end", () => resolve(res.statusCode));
    });
    req.on("error", reject);
    req.setTimeout(2000, () => req.destroy(new Error("Request timed out")));
  });
}

async function freePort() {
  const server = http.createServer();
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const port = server.address().port;
  await new Promise((resolve) => server.close(resolve));
  return port;
}

test("development script defaults to loopback", () => {
  assert.equal(manifest.scripts.dev, "next dev --hostname 127.0.0.1");
});

{
  const mode = "start";
  test(`${mode} listens on loopback by default and accepts a port option`, { timeout: 90000 }, async () => {
    const parts = manifest.scripts[mode].split(/\s+/);
    assert.deepEqual(parts, ["next", mode, "--hostname", "127.0.0.1"]);
    const port = await freePort();
    const child = spawn(process.execPath, [cli, ...parts.slice(1), "--port", String(port)], {
      cwd: root, windowsHide: true, stdio: ["ignore", "pipe", "pipe"],
      env: { ...process.env, NEXT_TELEMETRY_DISABLED: "1", NODE_RED_EXPORT_DIR: "", NODE_RED_SAMPLE_EXPORT_DIR: "", NEXT_PUBLIC_PROJECT_PACK_ID: "template" },
    });
    let output = "";
    child.stdout.on("data", (chunk) => { output += chunk; });
    child.stderr.on("data", (chunk) => { output += chunk; });
    try {
      let status;
      for (let i = 0; i < 300; i += 1) {
        if (child.exitCode !== null) throw new Error(`Next exited: ${output}`);
        try { status = await request("127.0.0.1", port); } catch {}
        if (status === 200) break;
        await new Promise((resolve) => setTimeout(resolve, 100));
      }
      assert.equal(status, 200, output);
      await assert.rejects(request("127.0.0.2", port));
    } finally {
      if (child.exitCode === null) { child.kill(); await once(child, "exit"); }
    }
  });
}

test("an explicitly supplied hostname overrides the script default", { timeout: 60000 }, async () => {
  const parts = manifest.scripts.start.split(/\s+/);
  const port = await freePort();
  const child = spawn(process.execPath, [cli, ...parts.slice(1), "--hostname", "127.0.0.2", "--port", String(port)], {
    cwd: root, windowsHide: true, stdio: ["ignore", "pipe", "pipe"],
    env: { ...process.env, NEXT_TELEMETRY_DISABLED: "1", NODE_RED_EXPORT_DIR: "", NODE_RED_SAMPLE_EXPORT_DIR: "", NEXT_PUBLIC_PROJECT_PACK_ID: "template" },
  });
  let output = "";
  child.stdout.on("data", (chunk) => { output += chunk; });
  child.stderr.on("data", (chunk) => { output += chunk; });
  try {
    let status;
    for (let i = 0; i < 150; i += 1) {
      if (child.exitCode !== null) throw new Error(`Next exited: ${output}`);
      try { status = await request("127.0.0.2", port); } catch {}
      if (status === 200) break;
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
    assert.equal(status, 200, output);
    await assert.rejects(request("127.0.0.1", port));
  } finally {
    if (child.exitCode === null) { child.kill(); await once(child, "exit"); }
  }
});
