const NEGATIVE_MARKER = /(^|[^a-z])neg(?:ative)?([^a-z]|$)/i;

export function normalizeNodeRedExport(fileName, value) {
  if (!isRecord(value)) return null;

  const payload = isRecord(value.payload) ? value.payload : {};
  const inspect = isRecord(value.finalInspect) ? value.finalInspect : {};
  const rawReport = inspect.assertionReport;
  const report = isRecord(rawReport) ? rawReport : {};
  const evidence = { stages: [], failed: false, messages: new Set() };
  collectAssertions(value.assertions, evidence);
  collectAssertions(payload.assertions, evidence);
  collectAssertions(rawReport, evidence, false, true);
  const stages = mergeAssertions(evidence.stages);
  const reportStatus = text(report.status).toUpperCase();
  const hasReport = ["PASS", "FAIL", "FAIL_EXPECTED", "UNKNOWN"].includes(reportStatus)
    || [report.total, report.passed, report.failed].some(isCount);
  if (!stages.length && !hasReport && !evidence.failed) return null;

  const safeFileName = String(fileName).replaceAll("\\", "/").split("/").pop();
  const id = text(value.runId) || safeFileName.replace(/\.json$/i, "");
  const scenario = text(value.scenario);
  const flow = text(value.flow) || scenario || "Untitled Node-RED run";
  const failed = Math.max(count(report.failed), stages.filter(stage => stage.pass === false).length, evidence.failed ? 1 : 0);
  const passed = isCount(report.passed) ? report.passed : stages.filter(stage => stage.pass === true).length;
  const status = failed > 0 || reportStatus === "FAIL" || reportStatus === "FAIL_EXPECTED"
    ? "FAIL"
    : reportStatus === "PASS" || (stages.length > 0 && stages.every(stage => stage.pass === true))
      ? "PASS"
      : "UNKNOWN";

  return {
    id,
    fileName: safeFileName,
    flow,
    ...(scenario ? { scenario } : {}),
    mode: text(payload.mode) || "Unknown mode",
    exportedAt: validDate(value.exportedAt),
    status,
    totalAssertions: Math.max(count(report.total), passed + failed, stages.length),
    passedAssertions: passed,
    failedAssertions: failed,
    failureCount: Math.max(
      Array.isArray(report.failures) ? report.failures.length : 0,
      stages.reduce((total, stage) => total + stage.failures.length, 0),
      evidence.messages.size,
    ),
    stageCount: Array.isArray(payload.events) ? payload.events.length : 0,
    isNegativeTest: value.isNegativeTest === true || reportStatus === "FAIL_EXPECTED"
      || NEGATIVE_MARKER.test(`${scenario} ${flow} ${id} ${safeFileName} ${text(inspect.stage)}`),
    assertionStages: stages,
  };
}

function collectAssertions(value, evidence, failedFallback = false, isReport = false) {
  if (Array.isArray(value)) {
    value.forEach(item => collectAssertions(item, evidence, failedFallback));
    return;
  }
  if (!isRecord(value)) {
    if (failedFallback && text(value)) {
      evidence.failed = true;
      evidence.messages.add(text(value));
    }
    return;
  }

  const stage = assertionStage(value);
  const rule = text(value.rule);
  const status = text(value.status).toUpperCase();
  const failures = Array.isArray(value.failures)
    ? value.failures.map(failure => text(isRecord(failure) ? failure.message : failure)).filter(Boolean)
    : [];
  if (failedFallback && text(value.message)) failures.push(text(value.message));
  const pass = value.pass === false || status === "FAIL" || status === "FAIL_EXPECTED" || failures.length > 0 || failedFallback
    ? false
    : value.pass === true || status === "PASS" ? true : null;
  if (pass === false) evidence.failed = true;
  failures.forEach(message => evidence.messages.add(message));

  const collections = ["assertions", "stages", "results", "items"]
    .filter(key => Array.isArray(value[key]) || isRecord(value[key]));
  const failureCollection = Array.isArray(value.failures)
    && value.failures.some(item => isRecord(item) && assertionStage(item) && (isReport || !text(item.message)));
  const hasChildren = collections.length > 0 || failureCollection;
  const explicitStage = text(value.stage) || text(value.assertion);
  const hasEvaluation = typeof value.pass === "boolean" || Boolean(rule) || failures.length > 0
    || ["PASS", "FAIL", "FAIL_EXPECTED", "UNKNOWN"].includes(status);
  const reportIsSummary = isReport && [value.total, value.passed, value.failed].some(isCount);
  const isAssertion = Boolean(stage) && (hasChildren
    ? !isReport && hasEvaluation && Boolean(explicitStage || rule)
    : !isReport || (!reportIsSummary && Boolean(explicitStage || rule)
      && (typeof value.pass === "boolean" || Boolean(rule))));

  // A container can fail without representing a covered node. Keep that evidence,
  // and retain real assertions independently of their child collections.
  if (isAssertion) evidence.stages.push({ stage, pass, rule: rule || null, failures });
  collections.forEach(key => collectAssertions(value[key], evidence, failedFallback));
  if (failureCollection || !isAssertion) collectAssertions(value.failures, evidence, true);
}

function assertionStage(value) {
  return [value.stage, value.name, value.assertion, value.title, value.label].map(text).find(Boolean);
}

function mergeAssertions(stages) {
  const merged = new Map();
  for (const stage of stages) {
    const key = stage.stage.toLowerCase();
    const previous = merged.get(key);
    merged.set(key, previous ? {
      ...previous,
      pass: previous.pass === false || stage.pass === false ? false : previous.pass ?? stage.pass,
      rule: previous.rule ?? stage.rule,
      failures: [...new Set([...previous.failures, ...stage.failures])],
    } : stage);
  }
  return [...merged.values()];
}

function validDate(value) {
  return typeof value === "string" && Number.isFinite(Date.parse(value)) ? value : null;
}

function isCount(value) {
  return typeof value === "number" && Number.isFinite(value) && value >= 0;
}

function count(value) { return isCount(value) ? value : 0; }
function text(value) { return typeof value === "string" ? value.trim() : ""; }
function isRecord(value) { return value !== null && typeof value === "object" && !Array.isArray(value); }
