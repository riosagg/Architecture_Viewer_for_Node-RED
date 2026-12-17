import assert from "node:assert/strict";
import test from "node:test";
import { restoreFocus } from "../src/lib/focus-return.mjs";

function fixture() {
  const document = { body: null, activeElement: null };
  const calls = [];
  function element(name, { connected = true, visible = true, disabled = false, focusable = true } = {}) {
    return {
      name, ownerDocument: document, isConnected: connected,
      matches: selector => { assert.equal(selector, ":disabled"); return disabled; },
      getClientRects: () => visible ? [{}] : [],
      focus(options) {
        calls.push({ target: this, options });
        if (focusable) document.activeElement = this;
      },
    };
  }
  document.body = element("body");
  document.activeElement = document.body;
  return { document, calls, element };
}

test("a live invoker is preferred without scrolling or focusing a fallback", () => {
  const { document, calls, element } = fixture();
  const invoker = element("node");
  assert.equal(restoreFocus([invoker, element("details button"), element("panel")]), invoker);
  assert.equal(document.activeElement, invoker);
  assert.deepEqual(calls, [{ target: invoker, options: { preventScroll: true } }]);
});

test("desktop resize falls back to the panel when the mobile details button has unmounted", () => {
  const { document, calls, element } = fixture();
  const oldButton = element("old details button", { connected: false });
  const panel = element("desktop inspector");
  assert.equal(restoreFocus([oldButton, null, panel]), panel);
  assert.equal(document.activeElement, panel);
  assert.equal(calls.length, 1);
});

test("a current details button is preferred over the panel when the invoker is hidden", () => {
  const { calls, element } = fixture();
  const button = element("current details button");
  assert.equal(restoreFocus([element("hidden node", { visible: false }), button, element("panel")]), button);
  assert.equal(calls.length, 1);
});

test("body, disabled, hidden, missing and detached targets are never selected", () => {
  const { document, calls, element } = fixture();
  const panel = element("panel");
  const candidates = [document.body, undefined, null, element("disabled", { disabled: true }),
    element("hidden", { visible: false }), element("detached", { connected: false }), panel];
  assert.equal(restoreFocus(candidates), panel);
  assert.deepEqual(calls, [{ target: panel, options: { preventScroll: true } }]);
});

test("an ineffective focus attempt does not prevent a valid fallback", () => {
  const { document, calls, element } = fixture();
  const panel = element("panel");
  assert.equal(restoreFocus([element("inert", { focusable: false }), panel]), panel);
  assert.equal(document.activeElement, panel);
  assert.equal(calls.length, 2);
});

test("absence of a valid target returns null without focusing body", () => {
  const { document, calls, element } = fixture();
  assert.equal(restoreFocus([document.body, null, element("detached", { connected: false })]), null);
  assert.equal(document.activeElement, document.body);
  assert.deepEqual(calls, []);
});
