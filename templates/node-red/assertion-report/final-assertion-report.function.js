const assertions = Array.isArray(msg.payload?.assertions) ? msg.payload.assertions : [];
const isFailure = (item) => item.pass === false || (Array.isArray(item.failures) && item.failures.length > 0);
const failures = assertions.filter(isFailure);
const passed = assertions.filter((item) => item.pass === true && !isFailure(item)).length;
const status = failures.length > 0
  ? (msg.isNegativeTest === true ? "FAIL_EXPECTED" : "FAIL")
  : assertions.length > 0 && passed === assertions.length ? "PASS" : "UNKNOWN";
msg.finalInspect = {
  stage: "Final Assertion Report",
  assertionReport: { total: assertions.length, passed, failed: failures.length, status, failures },
};
return msg;
