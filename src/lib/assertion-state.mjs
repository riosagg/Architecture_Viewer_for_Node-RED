export function getNodeAssertionState(nodes, nodeId, run) {
  const byId = new Map(nodes.map(node => [node.id, node]));

  function evaluate(id, visited) {
    const node = byId.get(id);
    const derived = Boolean(node?.derivedFrom?.length);
    const unknown = reason => ({ status: "UNKNOWN", derived, coveredBy: reason, assertion: null, failures: [] });
    if (!node || !run) return unknown("No selected export or assertion mapping available.");
    if (visited.has(id)) return unknown("Circular derived assertion mapping.");

    if (node.directAssertionStage) {
      const assertion = run.assertionStages.find(stage => stage.stage.toLowerCase() === node.directAssertionStage.toLowerCase());
      if (!assertion) return unknown("Direct assertion not present in selected export.");
      return {
        status: assertion.pass === false || assertion.failures.length > 0 ? "FAIL" : assertion.pass === true ? "PASS" : "UNKNOWN",
        derived: false,
        coveredBy: assertion.stage,
        assertion,
        failures: assertion.failures,
      };
    }

    const references = node.derivedFrom ?? [];
    if (!references.length) return unknown("No direct or derived assertion mapping available.");
    const nextVisited = new Set([...visited, id]);
    const related = references.map(reference => evaluate(reference, nextVisited));
    return {
      status: related.some(state => state.status === "FAIL") ? "FAIL"
        : related.every(state => state.status === "PASS") ? "PASS" : "UNKNOWN",
      derived: true,
      coveredBy: `Derived from ${references.map(reference => byId.get(reference)?.title ?? reference).join(" + ")}`,
      assertion: null,
      failures: [...new Set(related.flatMap(state => state.failures))],
    };
  }

  return evaluate(nodeId, new Set());
}
