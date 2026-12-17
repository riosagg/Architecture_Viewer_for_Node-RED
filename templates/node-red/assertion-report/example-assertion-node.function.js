const payload = msg.payload;
if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
  node.error("Expected an object payload.", msg);
  return null;
}
const pass = payload.mockLeak !== true;
payload.assertions = Array.isArray(payload.assertions) ? payload.assertions : [];
payload.assertions.push({
  stage: "Assert Client Runtime",
  pass,
  rule: "Synthetic client telemetry must not contain the forbidden marker.",
  failures: pass ? [] : ["Synthetic forbidden telemetry marker was detected."],
});
return msg;
