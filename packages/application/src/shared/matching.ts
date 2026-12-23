import type { Scope } from "@bridge/contracts";

export function normalizeQuestionText(value: string): string {
  return value
    .normalize("NFKC")
    .toLocaleLowerCase("en")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

export function scopesEqual(left: Scope, right: Scope): boolean {
  return (["repository", "component", "branch", "environment", "workItem"] as const).every(
    (key) => left[key] === right[key],
  );
}

export function scopesOverlap(left: Scope, right: Scope): boolean {
  return (["repository", "component", "branch", "environment", "workItem"] as const).every(
    (key) => !left[key] || !right[key] || left[key] === right[key],
  );
}
