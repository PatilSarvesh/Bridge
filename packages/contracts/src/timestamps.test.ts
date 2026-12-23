import { expect, it } from "vitest";
import { projectAnalyticsQuerySchema } from "./index.js";

it.each(["12:30Z", "12:30+05:30", "12:30:00Z", "12:30:00.123-03:00"])("preserves timestamp %s", (time) => {
  const startedFrom = "2026-01-01T" + time;
  expect(projectAnalyticsQuerySchema.parse({ startedFrom })).toEqual({ startedFrom });
});

it.each(["12:30", "12:60Z", "24:30Z", "12:30:72Z"])("rejects invalid or unqualified time %s", (time) => {
  expect(projectAnalyticsQuerySchema.safeParse({ startedFrom: "2026-01-01T" + time }).success).toBe(false);
});
