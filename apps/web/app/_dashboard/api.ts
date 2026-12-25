const apiUrl = process.env.NEXT_PUBLIC_BRIDGE_API_URL ?? "http://127.0.0.1:4000";
export const defaultPrincipalId = "usr_architect";

export async function bridgeFetch<T>(
  path: string,
  init?: RequestInit,
  actingPrincipalId = defaultPrincipalId,
): Promise<T> {
  const response = await fetch(`${apiUrl}${path}`, {
    ...init,
    credentials: "include",
    headers: {
      ...(init?.body !== undefined ? { "content-type": "application/json" } : {}),
      "x-bridge-correlation-id": `web_${crypto.randomUUID().replaceAll("-", "")}`,
      "x-bridge-principal-id": actingPrincipalId,
      ...init?.headers,
    },
  });
  const body: unknown = await response.json();
  if (!response.ok) {
    const message =
      typeof body === "object" && body !== null && "message" in body ? String(body.message) : "Bridge request failed.";
    throw new Error(message);
  }
  return body as T;
}

export async function bridgeDownload(path: string, body: unknown, actingPrincipalId: string): Promise<void> {
  const response = await fetch(`${apiUrl}${path}`, {
    method: "POST",
    credentials: "include",
    headers: {
      "content-type": "application/json",
      "x-bridge-correlation-id": `web_${crypto.randomUUID().replaceAll("-", "")}`,
      "x-bridge-principal-id": actingPrincipalId,
    },
    body: JSON.stringify(body),
  });
  if (!response.ok) {
    const errorBody = (await response.json().catch(() => undefined)) as { readonly message?: string } | undefined;
    throw new Error(errorBody?.message ?? "Bridge export failed.");
  }
  const disposition = response.headers.get("content-disposition") ?? "";
  const filename = disposition.match(/filename="([^"]+)"/)?.[1] ?? "bridge-audit-export";
  const href = URL.createObjectURL(await response.blob());
  const anchor = document.createElement("a");
  anchor.href = href;
  anchor.download = filename;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(href);
}
