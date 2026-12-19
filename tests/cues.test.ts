import { test } from "node:test";
import assert from "node:assert/strict";
import { cueTimes, keywords } from "../src/lib/cues";
import type { Word } from "../src/schema";

const words = (text: string): Word[] => text.split(" ").map((t, i) => ({ text: t, start: i, end: i + 0.9 }));

test("cues: items appear when the narration names them, in order", () => {
  const w = words("High oil prices and a weaker yen pushed up costs, and firms raised wages.");
  assert.deepEqual(cueTimes(["High crude oil prices", "A weaker yen", "Firms raising wages"], w), [0, 5, 11]);
});

test("cues: unmatched items return null (caller falls back to a stagger)", () => {
  assert.deepEqual(cueTimes(["Totally unrelated"], words("Nothing in common here.")), [null]);
});

test("cues: a later item is only searched after the previous match", () => {
  // "rates" appears first, but item 2 must come after item 1's match ("Japan").
  const w = words("Rates rose in Japan and then rates rose again.");
  assert.deepEqual(cueTimes(["Japan", "rates"], w), [3, 6]);
});

test("cues: months and small digits map to their spoken forms; accents ignored", () => {
  assert.deepEqual(keywords("4 Feb 2027"), ["four", "february"]);
  assert.ok(keywords("Pablo Hernández de Cos").includes("hernandez"));
  assert.deepEqual(cueTimes(["Feb 2027"], words("On February fourth the Bank decides.")), [1]);
});

test("cues: simple plurals and possessives match", () => {
  assert.deepEqual(cueTimes(["Japan's rate"], words("Why does Japan matter?")), [2]);
  assert.deepEqual(cueTimes(["Companies raise price"], words("Firms raise prices again")), [1]);
});

test("cues: unordered items (chart bars) match independently", () => {
  const w = words("Inflation started low. By November it was high, far above the target.");
  // Ordered: "Target" (bar 1) is said last, so "November" (bar 2) can't be found after it.
  assert.deepEqual(cueTimes(["Target", "November"], w), [11, null]);
  assert.deepEqual(cueTimes(["Target", "November"], w, false), [11, 4]);
});
