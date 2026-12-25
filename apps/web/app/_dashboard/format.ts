import type { Artifact, ArtifactVersion, Principal } from "./models";

export function displayInitials(value: string | undefined): string {
  const parts = (value ?? "Bridge member").trim().split(/\s+/).filter(Boolean);
  return (
    parts
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase())
      .join("") || "B"
  );
}

export function displayIdentityName(identifier: string, principals: readonly Principal[]): string {
  const principal = principals.find((candidate) => candidate.id === identifier);
  if (principal) return principal.displayName;
  const [prefix, ...parts] = identifier.split("_");
  const readable: readonly string[] = parts.length > 0 ? parts : [prefix ?? identifier];
  const name = readable.map((part) => `${part.charAt(0).toUpperCase()}${part.slice(1)}`).join(" ");
  return prefix === "agt" ? `${name} agent` : name;
}
export function currentVersion(artifact: Artifact | undefined): ArtifactVersion | undefined {
  return artifact?.versions.find((version) => version.id === artifact.currentVersionId);
}

export function displayedArtifactStatus(version: ArtifactVersion | undefined): string {
  return version?.reviews.some((review) => review.status === "changes_requested")
    ? "changes_requested"
    : (version?.status ?? "draft");
}

export function formatPercent(value: number): string {
  return new Intl.NumberFormat(undefined, { style: "percent", maximumFractionDigits: 1 }).format(value);
}

export function formatDuration(value: number | undefined): string {
  if (value === undefined) return "Not available";
  if (value < 1_000) return `${Math.round(value)} ms`;
  if (value < 60_000) return `${(value / 1_000).toFixed(1)} s`;
  return `${(value / 60_000).toFixed(1)} min`;
}

export function sameScope(left: Readonly<Record<string, string>>, right: Readonly<Record<string, string>>): boolean {
  const keys = new Set([...Object.keys(left), ...Object.keys(right)]);
  return [...keys].every((key) => left[key] === right[key]);
}

export function roleList(value: string): readonly string[] {
  return [
    ...new Set(
      value
        .split(",")
        .map((role) => role.trim())
        .filter(Boolean),
    ),
  ];
}

export function normalizedRole(value: string): string {
  return value
    .trim()
    .toLocaleLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}
