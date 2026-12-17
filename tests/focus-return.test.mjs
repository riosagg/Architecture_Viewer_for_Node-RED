import assert from "node:assert/strict";
import test from "node:test";
import { handleCanvasKey, isolateCanvas, restoreFocus } from "../src/lib/focus-return.mjs";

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

test("fallback isolates siblings at every level and restores only the elements it changed", () => {
  const body = {};
  const language = { inert: false }, run = { inert: false }, hidden = { inert: true };
  const page = { parentElement: body, inert: false };
  const canvas = { ownerDocument: { body }, parentElement: page, inert: false };
  page.children = [run, canvas, hidden];
  body.children = [language, page];
  const release = isolateCanvas(canvas);
  assert.deepEqual([language, run, hidden, page, canvas].map(el => el.inert), [true, true, true, false, false]);
  release();
  assert.deepEqual([language, run, hidden, page, canvas].map(el => el.inert), [false, false, true, false, false]);
});

test("Tab wraps in both directions only at the fallback canvas boundaries", () => {
  const { element, document } = fixture();
  const controls = ["first", "middle", "last", "disabled"].map((name, i) => ({
    ...element(name, { disabled: i === 3 }), tabIndex: 0, closest: () => null,
  }));
  const canvas = { ownerDocument: document, querySelectorAll: () => controls };
  for (const [start, shiftKey, overlay, end] of [[0, true, false, 2], [2, false, false, 0], [1, false, false, 1], [0, true, true, 0]]) {
    document.activeElement = controls[start];
    let prevented = false;
    handleCanvasKey({ key: "Tab", shiftKey, preventDefault() { prevented = true; } }, canvas, overlay, assert.fail);
    assert.equal(prevented, start !== end);
    assert.equal(document.activeElement, controls[end]);
  }
});

test("Escape belongs to print or details before the fallback canvas", () => {
  let exits = 0;
  const exit = () => { exits++; };
  const escape = { key: "Escape" };
  handleCanvasKey(escape, {}, true, exit);
  handleCanvasKey({ ...escape, defaultPrevented: true }, {}, false, exit);
  handleCanvasKey({ ...escape, repeat: true }, {}, false, exit);
  handleCanvasKey({ ...escape, isComposing: true }, {}, false, exit);
  assert.equal(exits, 0);
  handleCanvasKey(escape, {}, false, exit);
  assert.equal(exits, 1);
});
