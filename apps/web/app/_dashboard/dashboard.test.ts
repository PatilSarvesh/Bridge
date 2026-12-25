import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ActiveView } from "./active-view";
import { administrationNavigation, primaryNavigation, viewTitle } from "./navigation";
import { useDashboard } from "./use-dashboard";
import { inboxFilterUrl, readInboxFilters } from "./use-inbox-filters";

describe("dashboard navigation", () => {
  it("links every view exactly once across the sidebar and notification shortcut", () => {
    const destinations = [...primaryNavigation, ...administrationNavigation].map((item) => item.view);
    expect([...destinations, "notifications"].sort()).toEqual(Object.keys(viewTitle).sort());
  });

  it("round-trips inbox filters without dropping project or record links", () => {
    const href = "http://localhost/?projectId=p1&questionId=q1&inboxRisk=low#review";
    const filters = { status: "open", risk: "high", category: "API & UI", role: "owner", due: "none" };
    const url = inboxFilterUrl(href, filters);
    expect(readInboxFilters(url)).toEqual(filters);
    expect(url.searchParams.getAll("inboxRisk")).toEqual(["high"]);
    expect(inboxFilterUrl(url.href, {}).href).toBe("http://localhost/?projectId=p1&questionId=q1#review");
  });

  it.each([
    ["inbox", "Needs your attention"],
    ["questions", "All project questions"],
    ["decisions", "Accepted project decisions"],
    ["specifications", "Specification reviews"],
    ["assumptions", "Visible project assumptions"],
    ["runs", "Agent runs and durable handoffs"],
    ["guide", "Connect Bridge to your project"],
    ["notifications", "Notifications for this project"],
    ["support", "Pilot support signals"],
    ["audit", "Audit events"],
    ["policy", "Project policy"],
    ["organization", "Organization members"],
    ["repositories", "Project repositories"],
    ["ownership", "Project ownership"],
    ["analytics", "Privacy-conscious pilot analytics"],
  ] as const)("renders the %s tab before data arrives", (view, heading) => {
    function Preview() {
      const dashboard = useDashboard();
      return createElement(ActiveView, {
        dashboard: {
          ...dashboard,
          shell: { ...dashboard.shell, view },
          questions: { ...dashboard.questions, view },
        },
      });
    }
    const html = renderToStaticMarkup(createElement(Preview));
    expect(html).toContain(`>${heading}</h1>`);
    if (view === "questions" || view === "inbox") expect(html).toContain("Loading Bridge questions");
  });
});
