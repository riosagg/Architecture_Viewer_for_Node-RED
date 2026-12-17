const payload = msg.payload;
msg.payload = JSON.stringify({
  exportedAt: new Date().toISOString(),
  flow: msg.flow || "Template Validation",
  runId: msg.runId || ("template_" + Date.now()),
  scenario: msg.scenario,
  isNegativeTest: msg.isNegativeTest === true,
  finalInspect: msg.finalInspect,
  payload: { mode: payload?.mode || "Synthetic demo", events: payload?.events || [], assertions: payload?.assertions || [] },
}, null, 2);
// Send to Debug by default. Add a server-local File node only after choosing a safe destination.
return msg;
