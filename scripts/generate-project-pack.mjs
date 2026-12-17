import { promises as fs } from "node:fs";
import path from "node:path";
import process from "node:process";
import { randomUUID } from "node:crypto";

import { normalizeNodeRedExport } from "../src/lib/node-red-normalizer.mjs";
import { createIdAllocator } from "../src/lib/unique-id.mjs";

const GENERIC_LANES = [
  {
    id: "source",
    title: "Source Boundary",
    subtitle: "Generated lane for source, input, package, and upload assertions.",
    accentClass: "bg-cyan-300",
    x: 0,
    keywords: ["source", "input", "package", "upload"],
  },
  {
    id: "processing",
    title: "Processing Boundary",
    subtitle: "Generated lane for gateway, processor, receipt, payment, and bridge assertions.",
    accentClass: "bg-violet-300",
    x: 430,
    keywords: ["gateway", "processor", "receipt", "payment", "bridge"],
  },
  {
    id: "policy",
    title: "Trust / Policy Boundary",
    subtitle: "Generated lane for entitlement, key, policy, auth, and rule assertions.",
    accentClass: "bg-emerald-300",
    x: 860,
    keywords: ["entitlement", "key", "policy", "auth", "rule"],
  },
  {
    id: "delivery",
    title: "Delivery / Client Boundary",
    subtitle: "Generated lane for store, relay, client, viewer, runtime, and output assertions.",
    accentClass: "bg-amber-300",
    x: 1290,
    keywords: ["store", "relay", "client", "viewer", "runtime", "output"],
  },
];

const ROW_GAP = 190;
const ICONS = ["Package", "Waypoints", "ScanSearch", "Database", "ShieldCheck", "KeyRound", "Cloud", "Network", "Smartphone"];
const GENERIC_SIGNAL_TYPES = ["content", "control", "assertion", "policy", "delivery"];

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const projectId = requireProjectId(args.id);
  const projectName = requireText(args.name, "--name is required.");
  const exportsDir = requireText(args.exports, "--exports is required.");
  const workspaceRoot = process.cwd();
  const resolvedExportsDir = path.resolve(workspaceRoot, exportsDir);
  const packDir = path.join(workspaceRoot, "src", "project-packs", projectId);
  if (args.force !== undefined && args.force !== "true") throw new Error("--force is a boolean flag.");
  await assertPackNameAvailable(workspaceRoot, projectId);

  await assertDirectory(resolvedExportsDir, "--exports");

  if (args.flow) {
    await assertFile(path.resolve(workspaceRoot, args.flow), "--flow");
  }

  const exportRuns = await readExports(resolvedExportsDir);
  const lanes = args.flow
    ? await readFlowLanes(path.resolve(workspaceRoot, args.flow))
    : GENERIC_LANES;
  const nodes = buildNodes(exportRuns, lanes);
  const allowedSignals = buildAllowedSignals(nodes, projectId);
  const forbiddenSignals = buildForbiddenSignals(exportRuns, nodes, projectId);
  const scenarios = buildScenarios(exportRuns, nodes, forbiddenSignals);
  const names = buildNames(projectId);

  const files = {
    "architecture-model.ts": renderArchitectureModel(projectName, projectId, names, lanes, nodes, allowedSignals, forbiddenSignals),
    "assertion-map.ts": renderAssertionMap(projectName, names),
    "scenarios.ts": renderScenarios(names, scenarios),
    "index.ts": renderIndex(projectName, projectId, names, nodes),
  };
  const registryResult = await installPack(workspaceRoot, packDir, files, args.force === "true", projectId, names);

  console.log(`Generated project pack: src/project-packs/${projectId}`);
  console.log(`Nodes: ${nodes.length}`);
  console.log(`Lanes: ${lanes.length}`);
  console.log(`Allowed signals: ${allowedSignals.length}`);
  console.log(`Negative scenarios: ${scenarios.length}`);
  if (registryResult.updated) {
    console.log("Registry auto-updated: src/project-packs/registry.ts");
  } else {
    console.log("Registry was not changed.");
    console.log(`Add this import to src/project-packs/registry.ts:`);
    console.log(`import { ${names.packExport} } from "./${projectId}";`);
    console.log("Add this registry entry:");
    console.log(`${JSON.stringify(projectId)}: ${names.packExport},`);
    if (registryResult.reason) {
      console.log(`Reason: ${registryResult.reason}`);
    }
  }
  console.log(`Run with this pack: NEXT_PUBLIC_PROJECT_PACK_ID=${projectId}`);
}

function parseArgs(argv) {
  const args = {};

  for (let index = 0; index < argv.length; index += 1) {
    const item = argv[index];
    if (!item.startsWith("--")) {
      continue;
    }

    const key = item.slice(2);
    const next = argv[index + 1];
    if (!next || next.startsWith("--")) {
      args[key] = "true";
      continue;
    }

    args[key] = next;
    index += 1;
  }

  return args;
}

function requireProjectId(value) {
  const text = requireText(value, "--id is required.");
  if (!/^[a-z0-9][a-z0-9-]*$/.test(text)) {
    throw new Error("--id must use lowercase letters, numbers, and hyphens only.");
  }

  return text;
}

async function assertPackNameAvailable(workspaceRoot, projectId) {
  if (["types", "registry"].includes(projectId)) {
    throw new Error("--id conflicts with a reserved project-pack module name.");
  }
  const packRoot = path.join(workspaceRoot, "src", "project-packs");
  const entries = await fs.readdir(packRoot).catch(error => {
    if (error.code === "ENOENT") return [];
    throw error;
  });
  const moduleName = new RegExp("^" + projectId + "(?:\\.d)?\\.(?:[cm]?[jt]sx?|json)$", "i");
  if (entries.some(name => moduleName.test(name))) {
    throw new Error("--id conflicts with an existing project-pack module.");
  }
}

function requireText(value, message) {
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new Error(message);
  }

  return value.trim();
}

async function assertDirectory(dir, label) {
  const stat = await fs.stat(dir).catch(() => null);
  if (!stat?.isDirectory()) {
    throw new Error(`${label} must point to a readable directory: ${dir}`);
  }
}

async function assertFile(file, label) {
  const stat = await fs.stat(file).catch(() => null);
  if (!stat?.isFile()) {
    throw new Error(`${label} must point to a readable JSON file: ${file}`);
  }
}

async function readExports(exportsDir) {
  const entries = await fs.readdir(exportsDir, { withFileTypes: true });
  const jsonFiles = entries
    .filter((entry) => entry.isFile() && entry.name.toLowerCase().endsWith(".json"))
    .map((entry) => entry.name)
    .sort((a, b) => a.localeCompare(b));

  if (jsonFiles.length === 0) {
    throw new Error(`No .json files found in ${exportsDir}`);
  }

  return Promise.all(
    jsonFiles.map(async (fileName) => {
      const filePath = path.join(exportsDir, fileName);
      const raw = JSON.parse(await fs.readFile(filePath, "utf8"));
      return normalizeRun(fileName, raw);
    }),
  );
}

async function readFlowLanes(flowPath) {
  const raw = JSON.parse(await fs.readFile(flowPath, "utf8"));
  const entries = Array.isArray(raw) ? raw : Array.isArray(raw.flows) ? raw.flows : [];
  const laneCandidates = entries
    .filter((entry) => entry && typeof entry === "object" && (entry.type === "tab" || entry.type === "group"))
    .map((entry) => textValue(entry.label, textValue(entry.name, "")))
    .filter(Boolean);
  const uniqueNames = [...new Set(laneCandidates)];

  if (uniqueNames.length === 0) {
    return GENERIC_LANES;
  }

  const allocateId = createIdAllocator();
  const accentClasses = ["bg-cyan-300", "bg-violet-300", "bg-emerald-300", "bg-amber-300", "bg-sky-300", "bg-indigo-300"];

  return uniqueNames.map((title, index) => {
    const id = allocateId(snakeCase(title) || `flow_lane_${index + 1}`);
    return {
      id,
      title,
      subtitle: "Generated from Node-RED flow tab or group metadata.",
      accentClass: accentClasses[index % accentClasses.length],
      x: index * 430,
      keywords: snakeCase(title).split("_").filter(Boolean),
    };
  });
}

function normalizeRun(fileName, raw) {
  const run = normalizeNodeRedExport(fileName, raw);
  if (!run) throw new Error(`Unsupported assertion export: ${fileName}`);
  return {
    fileName: run.fileName,
    runId: run.id,
    scenario: run.scenario || run.flow,
    status: run.status,
    failed: run.failedAssertions,
    assertions: run.assertionStages,
    isNegative: run.isNegativeTest,
  };
}

function buildNodes(runs, lanes) {
  const stages = [...new Map(runs.flatMap((run) => run.assertions).map((assertion) => [assertion.stage.toLowerCase(), assertion.stage])).values()];
  const normalizedStages = stages.length > 0 ? stages : ["Assert Generated Stage"];
  const laneCounts = Object.fromEntries(lanes.map((lane) => [lane.id, 0]));
  const allocateId = createIdAllocator();

  return normalizedStages.map((stage, index) => {
    const title = titleFromStage(stage);
    const baseId = snakeCase(title) || `node_${index + 1}`;
    const id = allocateId(baseId);
    const lane = chooseLane(id, index, lanes);
    const row = laneCounts[lane.id];
    laneCounts[lane.id] += 1;

    return {
      id,
      title,
      systemId: lane.id,
      role: `Generated placeholder for the "${stage}" assertion stage. Refine this role after reviewing the Node-RED flow.`,
      icon: ICONS[index % ICONS.length],
      badges: ["COMMITMENT"],
      canSee: ["generated placeholder inputs", "assertion status"],
      mustNotSee: ["generated placeholder forbidden data"],
      position: { x: lane.x, y: row * ROW_GAP },
      directAssertionStage: stage,
    };
  });
}

function titleFromStage(stage) {
  return stage.replace(/^assert\s+/i, "").trim() || stage;
}

function chooseLane(nodeId, index, lanes) {
  const keywordLane = lanes.find((lane) =>
    lane.keywords.some((keyword) => nodeId.includes(keyword)),
  );

  return keywordLane ?? lanes[index % lanes.length];
}

function buildAllowedSignals(nodes, projectId) {
  return nodes.slice(0, -1).map((node, index) => {
    const target = nodes[index + 1];
    const type = GENERIC_SIGNAL_TYPES[index % GENERIC_SIGNAL_TYPES.length];

    return {
      id: `${snakeCase(projectId)}_generated_${node.id}_to_${target.id}`,
      source: node.id,
      target: target.id,
      type,
      label: `generated ${type}`,
      allowed: true,
      description: `Generated placeholder signal from ${node.title} to ${target.title}. Refine this after reviewing the Node-RED flow.`,
    };
  });
}

function buildForbiddenSignals(runs, nodes, projectId) {
  return negativeScenarioGroups(runs)
    .map(({ run, code: scenarioCode }, index) => {
      const failedAssertion = findFailedAssertion(run);
      const source = nodeForAssertion(nodes, failedAssertion) ?? nodes[index % nodes.length];
      const target = likelyNeighbor(nodes, source);

      return {
        id: `${snakeCase(projectId)}_forbidden_${snakeCase(scenarioCode)}`,
        source: source.id,
        target: target.id,
        type: "forbidden",
        label: "generated forbidden",
        allowed: false,
        description: `Generated placeholder forbidden signal for ${scenarioCode}. Refine the source, target, and meaning after reviewing the negative export.`,
        relatedScenario: scenarioCode,
      };
    });
}

function buildScenarios(runs, nodes, forbiddenSignals) {
  return negativeScenarioGroups(runs)
    .map(({ run, code, runIds }, index) => {
      const failedAssertion = findFailedAssertion(run);
      const node = nodeForAssertion(nodes, failedAssertion) ?? nodes[index % nodes.length];

      return {
        code,
        runIds,
        label: labelFromCode(code),
        signalId: forbiddenSignals[index]?.id ?? "",
        nodeId: node.id,
        expectedAssertionStage: failedAssertion?.stage ?? node.directAssertionStage,
      };
    });
}

function negativeScenarioGroups(runs) {
  const groups = new Map();
  runs.filter((run) => run.isNegative).forEach((run, index) => {
    const code = scenarioCodeForRun(run, index);
    const group = groups.get(code);
    if (group) group.runIds.push(run.runId);
    else groups.set(code, { run, code, runIds: [run.runId] });
  });
  return [...groups.values()];
}

function findFailedAssertion(run) {
  return run.assertions.find((assertion) => assertion.pass === false || assertion.failures.length > 0) ?? run.assertions[0] ?? null;
}

function nodeForAssertion(nodes, assertion) {
  if (!assertion) {
    return null;
  }

  const expected = assertion.stage.toLowerCase();
  return nodes.find((node) => node.directAssertionStage.toLowerCase() === expected) ?? null;
}

function likelyNeighbor(nodes, source) {
  if (nodes.length === 1) {
    return source;
  }

  const index = nodes.findIndex((node) => node.id === source.id);
  return nodes[index + 1] ?? nodes[index - 1] ?? nodes[0];
}

function scenarioCodeForRun(run, index) {
  const candidate = textValue(run.scenario, run.runId || run.fileName.replace(/\.json$/i, ""));
  const code = snakeCase(candidate).toUpperCase();
  return code.includes("NEG") || code.includes("NEGATIVE") ? code : `NEG_GENERATED_${index + 1}`;
}

function labelFromCode(code) {
  return code
    .toLowerCase()
    .split("_")
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function buildNames(projectId) {
  const camel = camelIdentifier(projectId);
  const pascal = camel.charAt(0).toUpperCase() + camel.slice(1);

  return {
    camel,
    pascal,
    packExport: `${camel}ProjectPack`,
    systems: `${camel}Systems`,
    nodes: `${camel}Nodes`,
    allowedSignals: `${camel}AllowedSignals`,
    forbiddenSignals: `${camel}ForbiddenSignals`,
    scenarios: `${camel}Scenarios`,
  };
}

function renderArchitectureModel(projectName, projectId, names, lanes, nodes, allowedSignals, forbiddenSignals) {
  const icons = [...new Set(nodes.map((node) => node.icon))].sort();

  return `${renderGeneratedBanner(projectName)}
import {
${icons.map((icon) => `  ${icon},`).join("\n")}
} from "lucide-react";

import type {
  ArchitectureNodeDefinition,
  ArchitectureSignal,
  ArchitectureSystemDefinition,
} from "@/components/architecture/architecture-types";

export const ${names.systems}: ArchitectureSystemDefinition[] = ${literal(lanes.map(({ id, title, subtitle, accentClass }) => ({ id, title, subtitle, accentClass })))};

export const ${names.nodes}: ArchitectureNodeDefinition[] = [
${nodes.map((node) => renderNode(node)).join(",\n")}
];

export const ${names.allowedSignals}: ArchitectureSignal[] = ${literal(allowedSignals)};

export const ${names.forbiddenSignals}: ArchitectureSignal[] = ${literal(forbiddenSignals)};
`;

  function renderNode(node) {
    return `  {
    id: ${quote(node.id)},
    title: ${quote(node.title)},
    systemId: ${quote(node.systemId)},
    role: ${quote(node.role)},
    icon: ${node.icon},
    badges: ${literal(node.badges)},
    canSee: ${literal(node.canSee)},
    mustNotSee: ${literal(node.mustNotSee)},
    position: ${literal(node.position)},
    directAssertionStage: ${quote(node.directAssertionStage)},
  }`;
  }
}

function renderAssertionMap(projectName, names) {
  return `${renderGeneratedBanner(projectName)}
import type {
  NodeRedAssertionStage,
  NodeRedRunSummary,
} from "@/lib/node-red-export-loader";
import type {
  ArchitectureRunOption,
  NodeAssertionState,
} from "@/components/architecture/architecture-types";

import { getNodeAssertionState } from "@/lib/assertion-state.mjs";

import { ${names.nodes} } from "./architecture-model";
import { get${names.pascal}ScenarioForRun } from "./scenarios";

const ${names.camel}DirectAssertionStages = ${names.nodes}
  .map((node) => node.directAssertionStage)
  .filter((stage): stage is string => typeof stage === "string");

export function build${names.pascal}RunOptions(
  runs: NodeRedRunSummary[],
): ArchitectureRunOption[] {
  return runs.map((run) => ({
    id: run.id,
    label: describe${names.pascal}Run(run),
    run,
  }));
}

export function get${names.pascal}DefaultRun(
  runs: NodeRedRunSummary[],
): NodeRedRunSummary | null {
  return (
    runs.find((run) => has${names.pascal}Coverage(run) && run.status === "PASS" && !run.isNegativeTest) ??
    runs.find((run) => has${names.pascal}Coverage(run)) ??
    null
  );
}

export function get${names.pascal}AssertionState(
  nodeId: string,
  run: NodeRedRunSummary | null,
): NodeAssertionState {
  return getNodeAssertionState(${names.nodes}, nodeId, run);
}

export function match${names.pascal}Assertion(
  assertions: NodeRedAssertionStage[],
  directStage: string,
): NodeRedAssertionStage | null {
  const expected = directStage.toLowerCase();
  return assertions.find((assertion) => assertion.stage.toLowerCase() === expected) ?? null;
}

export function has${names.pascal}Coverage(run: NodeRedRunSummary) {
  return ${names.camel}DirectAssertionStages.some(
    (stage) => match${names.pascal}Assertion(run.assertionStages, stage) !== null,
  );
}

function describe${names.pascal}Run(run: NodeRedRunSummary): string {
  const unmappedSuffix = has${names.pascal}Coverage(run) ? "" : " [unmapped]";
  const scenario = get${names.pascal}ScenarioForRun(run);

  if (scenario) {
    return \`\${scenario.label} (\${run.id})\${unmappedSuffix}\`;
  }

  if (run.isNegativeTest) {
    return \`Negative scenario (\${run.id})\${unmappedSuffix}\`;
  }

  return \`\${run.flow} (\${run.id})\${unmappedSuffix}\`;
}
`;
}

function renderScenarios(names, scenarios) {
  return `${renderGeneratedBanner("scenario mappings")}
import type { NodeRedRunSummary } from "@/lib/node-red-export-loader";
import type { ScenarioMapping } from "@/components/architecture/architecture-types";
import { findScenarioForRun } from "@/lib/scenario-match.mjs";

export const ${names.scenarios}: ScenarioMapping[] = ${literal(scenarios)};

const ${names.camel}ScenarioByCode = Object.fromEntries(
  ${names.scenarios}.map((scenario) => [scenario.code, scenario]),
) as Record<string, ScenarioMapping>;

export function get${names.pascal}ScenarioForRun(
  run: NodeRedRunSummary | null,
): ScenarioMapping | null {
  return findScenarioForRun(${names.scenarios}, run);
}

export function get${names.pascal}ScenarioByCode(code: string | null | undefined): ScenarioMapping | null {
  if (!code) {
    return null;
  }

  return ${names.camel}ScenarioByCode[code] ?? null;
}

export function short${names.pascal}ScenarioCode(code: string) {
  const parts = code.split("_");
  return parts.slice(0, 2).join("_");
}
`;
}

function renderIndex(projectName, projectId, names, nodes) {
  return `${renderGeneratedBanner(projectName)}
import { Box, Route, ShieldCheck } from "lucide-react";

import type { ProjectPack } from "@/project-packs/types";

import {
  build${names.pascal}RunOptions,
  get${names.pascal}AssertionState,
  get${names.pascal}DefaultRun,
  match${names.pascal}Assertion,
} from "./assertion-map";
import {
  ${names.allowedSignals},
  ${names.forbiddenSignals},
  ${names.nodes},
  ${names.systems},
} from "./architecture-model";
import {
  get${names.pascal}ScenarioByCode,
  get${names.pascal}ScenarioForRun,
  ${names.scenarios},
} from "./scenarios";

export const ${names.packExport}: ProjectPack = {
  id: ${quote(projectId)},
  badgeLabel: ${quote(`${projectName} project pack`)},
  canvasTitle: ${quote(projectName)},
  canvasDescription:
    "Generated starter project pack from Node-RED assertion-report exports. Refine lanes, nodes, signals, and scenario meanings before treating it as authoritative.",
  principles: [
    {
      icon: Box,
      label: "Generated from assertion stages; confirm node roles against the real Node-RED flow.",
    },
    {
      icon: Route,
      label: "Allowed signals are generated placeholders between neighboring nodes.",
    },
    {
      icon: ShieldCheck,
      label: "Negative scenarios require explicit negative metadata or expected-fail status.",
    },
  ],
  systems: ${names.systems},
  nodes: ${names.nodes},
  allowedSignals: ${names.allowedSignals},
  forbiddenSignals: ${names.forbiddenSignals},
  scenarios: ${names.scenarios},
  defaultSelectedNodeId: ${quote(nodes[0]?.id ?? "generated_stage")},
  buildRunOptions: build${names.pascal}RunOptions,
  getDefaultRun: get${names.pascal}DefaultRun,
  getAssertionState: get${names.pascal}AssertionState,
  getScenarioForRun: get${names.pascal}ScenarioForRun,
  getScenarioByCode: get${names.pascal}ScenarioByCode,
  matchAssertion: match${names.pascal}Assertion,
};
`;
}

async function installPack(workspaceRoot, packDir, files, force, projectId, names) {
  const packRoot = path.dirname(packDir);
  await fs.mkdir(packRoot, { recursive: true });
  const root = await fs.realpath(workspaceRoot);
  assertInside(root, await fs.realpath(packRoot));
  assertInside(packRoot, packDir);
  const lockPath = path.join(packRoot, "tmp-generation.lock");
  const lock = await fs.open(lockPath, "wx").catch(() => {
    throw new Error("Another generation may be active (src/project-packs/tmp-generation.lock).");
  });
  let stage;
  let backup;
  let installed = false;
  try {
    await assertPackNameAvailable(workspaceRoot, projectId);
    const existing = await fs.lstat(packDir).catch((error) => {
      if (error.code === "ENOENT") return null;
      throw error;
    });
    if (existing && (!existing.isDirectory() || existing.isSymbolicLink())) {
      throw new Error("The target pack must be a regular directory, not a file or symbolic link.");
    }
    if (existing && !force) throw new Error("Project pack already exists. Use a new --id, or --force to back it up before replacement.");
    stage = await fs.mkdtemp(path.join(packRoot, `tmp-${projectId}-`));
    assertInside(packRoot, stage);
    await Promise.all(Object.entries(files).map(([name, body]) => fs.writeFile(path.join(stage, name), body, "utf8")));
    if (existing) {
      const backupRoot = path.join(workspaceRoot, ".project-pack-backups");
      await fs.mkdir(backupRoot, { recursive: true });
      assertInside(root, await fs.realpath(backupRoot));
      backup = path.join(backupRoot, `${projectId}-${Date.now()}-${randomUUID()}`);
      assertInside(backupRoot, backup);
      // Both resolved destinations were checked before moving any directory.
      await fs.rename(packDir, backup);
      console.log(`Previous pack backed up: ${path.relative(workspaceRoot, backup)}`);
    }
    try {
      await fs.rename(stage, packDir);
      installed = true;
      return await tryUpdateRegistry(workspaceRoot, projectId, names);
    } catch (error) {
      if (installed) await fs.rename(packDir, stage);
      if (backup) await fs.rename(backup, packDir);
      throw error;
    }
  } finally {
    await lock.close();
    await fs.unlink(lockPath);
    // Keep unsuccessful staged output for inspection; never delete user-owned directories.
  }
}

function assertInside(root, target) {
  const relative = path.relative(path.resolve(root), path.resolve(target));
  if (!relative || relative === ".." || relative.startsWith(`..${path.sep}`) || path.isAbsolute(relative)) {
    throw new Error("Generation destination must stay inside the workspace.");
  }
}

async function tryUpdateRegistry(workspaceRoot, projectId, names) {
  const registryPath = path.join(workspaceRoot, "src", "project-packs", "registry.ts");
  const source = await fs.readFile(registryPath, "utf8").catch(() => null);
  if (!source) return { updated: false, reason: "registry.ts could not be read." };
  let plan;
  try {
    const { planRegistryUpdate } = await import("./project-pack-registry.mjs");
    plan = planRegistryUpdate(source, projectId, names.packExport);
  } catch (error) {
    if (error.code !== "ERR_MODULE_NOT_FOUND") throw error;
    return { updated: false, reason: "Install development dependencies for safe automatic registry updates." };
  }
  if (!plan.updated) return plan;
  const updated = plan.source;
  if (updated === source) return { updated: true };
  const temporary = path.join(path.dirname(registryPath), `tmp-registry-${randomUUID()}.ts`);
  await fs.writeFile(temporary, updated, { encoding: "utf8", flag: "wx" });
  if (await fs.readFile(registryPath, "utf8") !== source) {
    throw new Error("registry.ts changed during generation; retry after reviewing it.");
  }
  await fs.rename(temporary, registryPath);
  return { updated: true };
}

function renderGeneratedBanner(source) {
  return `// Generated by scripts/generate-project-pack.mjs from ${String(source).replace(/[\r\n\u2028\u2029]/g, " ")} exports.\n// Refine this starter pack before using it as the final architecture model.\n\n`;
}

function textValue(value, fallback) {
  return typeof value === "string" && value.trim().length > 0 ? value.trim() : fallback;
}

function snakeCase(value) {
  return String(value)
    .replace(/^assert\s+/i, "")
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/[^a-zA-Z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .toLowerCase();
}

function camelIdentifier(value) {
  const parts = snakeCase(value).split("_").filter(Boolean);
  const fallback = parts.length > 0 ? parts : ["project"];
  const camel = fallback
    .map((part, index) => (index === 0 ? part : part.charAt(0).toUpperCase() + part.slice(1)))
    .join("");

  return /^[a-zA-Z_$]/.test(camel) ? camel : `project${camel.charAt(0).toUpperCase()}${camel.slice(1)}`;
}

function quote(value) {
  return JSON.stringify(value);
}

function literal(value) {
  return JSON.stringify(value, null, 2).replace(/"type": "([^"]+)"/g, '"type": "$1"');
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
