import assert from "node:assert/strict";
import test from "node:test";
import { createIdAllocator } from "../src/lib/unique-id.mjs";

test("allocated ids cannot collide with natural numeric suffixes in either order", () => {
  for (const names of [
    ["input", "input", "input_2", "input_2", "input_2_2"],
    ["input", "input_2", "input", "input_3", "input"],
    ["constructor", "constructor", "constructor_2", "__proto__", "__proto__"],
  ]) {
    const allocate = createIdAllocator();
    const result = names.map(allocate);
    assert.equal(new Set(result).size, names.length);
    assert.deepEqual(names.map(createIdAllocator()), result);
  }
});

test("uncontested ids and ordinary duplicate suffixes remain backward compatible", () => {
  const allocate = createIdAllocator();
  assert.deepEqual(["input", "policy", "input", "input"].map(allocate), ["input", "policy", "input_2", "input_3"]);
});

test("reserved ids are never allocated or mutated, including prototype-like names", () => {
  const reserved = ["input", "input_2", "constructor"];
  const allocate = createIdAllocator(reserved);
  assert.equal(allocate("input"), "input_3");
  assert.equal(allocate("constructor"), "constructor_2");
  assert.deepEqual(reserved, ["input", "input_2", "constructor"]);
});

test("long collision sequences remain unique", () => {
  const allocate = createIdAllocator();
  const names = Array.from({ length: 1000 }, (_, index) => index % 2 ? "input" : `input_${index / 2 + 1}`);
  assert.equal(new Set(names.map(allocate)).size, names.length);
});
