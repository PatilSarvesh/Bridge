const compiledApiOrigin = "http://127.0.0.1:4000";

export function pilotBrowserRoute(requestUrl, dashboardOrigin, apiOrigin) {
  const url = new URL(requestUrl);
  if (url.origin === dashboardOrigin) return { kind: "dashboard" };
  if (url.origin === compiledApiOrigin && !url.username && !url.password) {
    return { kind: "api", target: `${apiOrigin}${url.pathname}${url.search}` };
  }
  return { kind: "blocked" };
}
