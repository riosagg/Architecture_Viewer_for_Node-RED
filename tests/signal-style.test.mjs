import assert from "node:assert/strict";
import test from "node:test";
import { getSignalLineStyle } from "../src/lib/signal-style.mjs";

test("edges and legend share semantic color, dash, and width variables", () => {
  for (const kind of ["content", "control", "assertion", "policy", "delivery", "payment", "entitlement", "key", "relay", "forbidden"]) {
    const style = getSignalLineStyle(kind);
    assert.equal(style.stroke, `var(--signal-${kind})`);
    assert.equal(style.strokeDasharray, kind === "content" ? "none" : `var(--signal-${kind}-dash)`);
    assert.equal(style.strokeWidth, "var(--theme-edge-width)");
  }
  assert.equal(getSignalLineStyle("forbidden", "primary").strokeWidth, "var(--theme-edge-width-selected)");
  assert.equal(getSignalLineStyle("control", "related").strokeWidth, "var(--theme-edge-width-related)");
});
