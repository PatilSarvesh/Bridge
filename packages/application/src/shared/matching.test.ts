import { expect, it } from "vitest";
import { normalizeQuestionText, scopesEqual, scopesOverlap } from "./matching.js";

it("normalizes compatibility characters and punctuation without stripping non-Latin words", () => {
  expect(normalizeQuestionText("  ＡＰＩ:  支払 / Retry? ")).toBe("api 支払 retry");
});

it.each([
  "repository",
  "component",
  "branch",
  "environment",
  "workItem",
] as const)("distinguishes a missing %s from a conflicting value", (field) => {
  const scoped = { [field]: "one" };
  expect(scopesEqual(scoped, { ...scoped })).toBe(true);
  expect(scopesEqual(scoped, {})).toBe(false);
  expect(scopesOverlap(scoped, {})).toBe(true);
  expect(scopesOverlap({}, scoped)).toBe(true);
  expect(scopesOverlap(scoped, { [field]: "two" })).toBe(false);
});
