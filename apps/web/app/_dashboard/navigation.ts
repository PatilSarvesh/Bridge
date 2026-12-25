import type { NavigationItem, View } from "./models";

export const primaryNavigation: readonly NavigationItem[] = [
  { view: "inbox", label: "Inbox", icon: "inbox" },
  { view: "questions", label: "Questions", icon: "questions" },
  { view: "decisions", label: "Decisions", icon: "decisions" },
  { view: "specifications", label: "Specifications", icon: "specifications" },
  { view: "assumptions", label: "Assumptions", icon: "assumptions" },
  { view: "runs", label: "Agent runs", icon: "runs" },
  { view: "guide", label: "User guide", icon: "guide" },
];

export const administrationNavigation: readonly NavigationItem[] = [
  { view: "repositories", label: "Repositories", icon: "repositories", access: "project-admin" },
  { view: "ownership", label: "Ownership", icon: "ownership", access: "project-admin" },
  { view: "policy", label: "Policy", icon: "policy", access: "project-admin" },
  { view: "organization", label: "Organization", icon: "organization", access: "organization-admin" },
  { view: "analytics", label: "Analytics", icon: "analytics" },
  { view: "audit", label: "Audit", icon: "audit", access: "project-admin" },
  { view: "support", label: "Support", icon: "support", access: "project-admin" },
];

export const viewTitle: Record<View, string> = {
  inbox: "Inbox",
  questions: "Questions",
  specifications: "Specifications",
  notifications: "Notifications",
  decisions: "Decisions",
  assumptions: "Assumptions",
  runs: "Agent Runs",
  guide: "User Guide",
  repositories: "Repositories",
  ownership: "Ownership",
  policy: "Policy",
  organization: "Organization",
  analytics: "Analytics",
  audit: "Audit",
  support: "Support",
};
