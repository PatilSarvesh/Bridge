import { createHash } from "node:crypto";
import { BridgeError, type Principal } from "@bridge/domain";

// Preserve old retry keys only when the saved resource belongs to the requested project.
export async function projectReplay<T extends { projectId: string }>(
  principal: Principal,
  projectId: string,
  operation: "run" | "question" | "assumption" | "artifact",
  clientKey: string,
  lookup: (key: string) => Promise<T | undefined>,
) {
  const key =
    "v2:" +
    createHash("sha256")
      .update(JSON.stringify([operation, principal.organizationId, principal.id, projectId, clientKey]))
      .digest("hex");
  const current = await lookup(key);
  if (current) {
    if (current.projectId !== projectId) throw new BridgeError("CONFLICT", "Invalid replay scope.", 409);
    return { idempotencyKey: key, existing: current };
  }
  const prefix = operation === "question" ? "" : operation + ":";
  const legacyKey = prefix + [principal.organizationId, principal.id, clientKey].join(":");
  const legacy = await lookup(legacyKey);
  return legacy?.projectId === projectId
    ? { idempotencyKey: legacyKey, existing: legacy }
    : { idempotencyKey: key, existing: undefined };
}
