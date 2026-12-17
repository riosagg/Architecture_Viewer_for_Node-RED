export function findScenarioForRun(scenarios, run) {
  if (!run) return null;

  const byRunId = scenarios.filter(scenario => scenario.runIds?.includes(run.id));
  if (byRunId.length) return unique(byRunId);

  const explicitCode = normalized(run.scenario);
  const byExplicitCode = scenarios.filter(scenario => explicitCode && normalized(scenario.code) === explicitCode);
  if (byExplicitCode.length) return unique(byExplicitCode);

  const fields = [run.scenario, run.fileName, run.flow, run.id].map(normalized);
  const byFullCode = scenarios.filter(scenario =>
    fields.some(field => containsCode(field, normalized(scenario.code))));
  if (byFullCode.length) return unique(byFullCode);

  const byShortCode = scenarios.filter(scenario =>
    fields.some(field => containsCode(field, normalized(scenario.code).split("_").slice(0, 2).join("_"))));
  return unique(byShortCode);
}

function unique(matches) {
  return matches.length === 1 ? matches[0] : null;
}

function normalized(value) {
  return typeof value === "string" ? value.trim().toUpperCase() : "";
}

function containsCode(value, code) {
  if (!code) return false;
  let offset = value.indexOf(code);
  while (offset !== -1) {
    if (boundary(value[offset - 1]) && boundary(value[offset + code.length])) return true;
    offset = value.indexOf(code, offset + 1);
  }
  return false;
}

function boundary(character) {
  return !character || !/[A-Z0-9]/.test(character);
}
