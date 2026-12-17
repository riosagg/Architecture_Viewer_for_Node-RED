import { promises as fs } from "node:fs";
import path from "node:path";
import { normalizeNodeRedExport } from "./node-red-normalizer.mjs";

const MAX_RUNS = 100;
const READ_CONCURRENCY = 8;
const MAX_ERRORS = 20;
const MAX_ACTIVE_LOADS = 2;
const LIMITS = { maxEntries: 1000, maxFileBytes: 5 * 1024 * 1024, maxTotalBytes: 32 * 1024 * 1024 };
const activeLoads = new Map();

export function loadNodeRedRuns(projectPackId, options = {}) {
  const env = options.env ?? process.env;
  const root = path.resolve(options.rootDirectory ?? process.cwd());
  const requestedPack = projectPackId ?? env.NEXT_PUBLIC_PROJECT_PACK_ID;
  const pack = typeof requestedPack === "string" && /^[a-z0-9][a-z0-9-]*$/.test(requestedPack)
    ? requestedPack : "template";
  const limits = Object.fromEntries(Object.entries(LIMITS).map(([key, maximum]) => {
    const requested = options.limits?.[key];
    return [key, Number.isSafeInteger(requested) && requested > 0 ? Math.min(requested, maximum) : maximum];
  }));
  const candidates = [
    { source: "NODE_RED_EXPORT_DIR", dir: env.NODE_RED_EXPORT_DIR },
    { source: "NODE_RED_SAMPLE_EXPORT_DIR", dir: env.NODE_RED_SAMPLE_EXPORT_DIR },
    { source: "PACK_SAMPLE_EXPORT_DIR", dir: path.join(root, "samples", pack, "node-red-exports") },
    { source: "samples/template/node-red-exports", dir: path.join(root, "samples", "template", "node-red-exports") },
  ];
  const key = JSON.stringify([root, pack, candidates, limits]);
  const existing = activeLoads.get(key);
  if (existing) return existing;
  if (activeLoads.size >= MAX_ACTIVE_LOADS) {
    return Promise.resolve({ source: candidates.find(candidate => candidate.dir).source, runs: [],
      errors: ["Run result loading is busy. Try again."], loadIssue: "busy" });
  }
  const pending = scanCandidates(root, candidates, limits).finally(() => activeLoads.delete(key));
  activeLoads.set(key, pending);
  return pending;
}

async function scanCandidates(root, candidates, limits) {
  const errors = [];
  const visited = new Set();
  const addError = message => { if (errors.length < MAX_ERRORS) errors.push(message); };

  for (const candidate of candidates) {
    if (!candidate.dir) {
      addError(`${candidate.source} is not configured.`);
      continue;
    }
    const directory = path.resolve(root, candidate.dir);
    if (visited.has(directory)) continue;
    visited.add(directory);
    const files = [];
    let entries = 0;
    try {
      const dir = await fs.opendir(directory);
      for await (const entry of dir) {
        if (++entries > limits.maxEntries) return limited(candidate.source, errors, "entry");
        if (entry.isFile() && entry.name.toLowerCase().endsWith(".json")) files.push(entry.name);
      }
    } catch { addError(`${candidate.source} is inaccessible.`); continue; }
    if (!files.length) { addError(`${candidate.source} has no JSON exports.`); continue; }

    const runs = [];
    const budget = { bytes: 0, exceeded: null };
    let cursor = 0;
    await Promise.all(Array.from({ length: Math.min(READ_CONCURRENCY, files.length) }, async () => {
      while (cursor < files.length && !budget.exceeded) {
        const name = files[cursor++];
        try {
          const raw = JSON.parse(await readBounded(path.join(directory, name), limits, budget));
          const run = normalizeNodeRedExport(name, raw);
          if (!run) { addError(`Skipped unsupported export file: ${name}`); continue; }
          runs.push(run);
          runs.sort(compareRuns);
          if (runs.length > MAX_RUNS) runs.pop();
        } catch {
          if (!budget.exceeded) addError(`Skipped unreadable export file: ${name}`);
        }
      }
    }));
    if (budget.exceeded) return limited(candidate.source, errors, budget.exceeded);
    if (runs.length) return { source: candidate.source, runs, errors };
    addError(`${candidate.source} has no readable run results.`);
  }
  return { source: "samples/template/node-red-exports", runs: [], errors };
}

async function readBounded(file, limits, budget) {
  const handle = await fs.open(file, "r");
  try {
    const stat = await handle.stat();
    if (!stat.isFile()) throw new Error("Not a regular file");
    if (stat.size > limits.maxFileBytes) { budget.exceeded = "file"; throw new Error("File limit"); }
    const chunks = [];
    let size = 0;
    while (!budget.exceeded) {
      const buffer = Buffer.allocUnsafe(Math.min(65536, limits.maxFileBytes + 1 - size));
      const { bytesRead } = await handle.read(buffer, 0, buffer.length, null);
      if (!bytesRead) return Buffer.concat(chunks, size).toString("utf8");
      size += bytesRead;
      budget.bytes += bytesRead;
      if (size > limits.maxFileBytes) budget.exceeded = "file";
      else if (budget.bytes > limits.maxTotalBytes) budget.exceeded = "total";
      if (budget.exceeded) break;
      chunks.push(buffer.subarray(0, bytesRead));
    }
    throw new Error("Read limit");
  } finally { await handle.close(); }
}

function limited(source, errors, reason) {
  const messages = {
    entry: "Directory contains too many entries. Reduce the number of entries and retry.",
    file: "An export file exceeds the size limit. Reduce its size and retry.",
    total: "Exports exceed the total size limit. Reduce their total size and retry.",
  };
  return { source, runs: [], errors: [...errors.slice(0, MAX_ERRORS - 1), messages[reason]], loadIssue: "limit" };
}

function compareRuns(a, b) {
  return (b.exportedAt ? Date.parse(b.exportedAt) : 0) - (a.exportedAt ? Date.parse(a.exportedAt) : 0)
    || a.fileName.localeCompare(b.fileName);
}
