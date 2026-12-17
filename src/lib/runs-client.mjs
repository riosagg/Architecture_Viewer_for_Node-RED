const SOURCES = new Set(["NODE_RED_EXPORT_DIR", "NODE_RED_SAMPLE_EXPORT_DIR", "PACK_SAMPLE_EXPORT_DIR", "samples/template/node-red-exports"]);
const STATUSES = new Set(["PASS", "FAIL", "UNKNOWN"]);

export async function fetchRunSummaries(signal, fetchImpl = globalThis.fetch) {
  const response = await fetchImpl("/api/runs", {
    signal,
    cache: "no-store",
    credentials: "same-origin",
    redirect: "error",
  });
  if (!response.ok) throw new Error("Run results could not be loaded.");
  const data = await response.json();
  if (!isRunsResponse(data)) throw new Error("Run results have an unsupported format.");
  return data;
}

function isRunsResponse(value) {
  return record(value) && SOURCES.has(value.source) && strings(value.errors)
    && (value.loadIssue === undefined || value.loadIssue === "limit" || value.loadIssue === "busy")
    && Array.isArray(value.runs) && value.runs.every((run) =>
      record(run) && ["id", "fileName", "flow", "mode"].every((key) => typeof run[key] === "string")
      && (run.scenario === undefined || typeof run.scenario === "string")
      && (run.exportedAt === null || (typeof run.exportedAt === "string" && Number.isFinite(Date.parse(run.exportedAt))))
      && STATUSES.has(run.status) && typeof run.isNegativeTest === "boolean"
      && ["totalAssertions", "passedAssertions", "failedAssertions", "failureCount", "stageCount"]
        .every((key) => Number.isFinite(run[key]) && run[key] >= 0)
      && Array.isArray(run.assertionStages) && run.assertionStages.every((stage) =>
        record(stage) && typeof stage.stage === "string" && [true, false, null].includes(stage.pass)
        && (stage.rule === null || typeof stage.rule === "string") && strings(stage.failures)));
}

function record(value) { return value !== null && typeof value === "object" && !Array.isArray(value); }
function strings(value) { return Array.isArray(value) && value.every((item) => typeof item === "string"); }
