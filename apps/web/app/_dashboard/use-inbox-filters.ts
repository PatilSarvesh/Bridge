import { useEffect, useState } from "react";
import type { InboxFilterKey, InboxFilters } from "./models";

const parameters = {
  status: "inboxStatus",
  risk: "inboxRisk",
  category: "inboxCategory",
  role: "inboxRole",
  due: "inboxDue",
} satisfies Record<InboxFilterKey, string>;
const keys = Object.keys(parameters) as InboxFilterKey[];

export function readInboxFilters(url: URL): InboxFilters {
  const filters: InboxFilters = {};
  for (const key of keys) {
    const value = url.searchParams.get(parameters[key]);
    if (value) filters[key] = value;
  }
  return filters;
}

export function inboxFilterUrl(href: string, filters: InboxFilters): URL {
  const url = new URL(href);
  for (const key of keys) {
    const value = filters[key];
    if (value) url.searchParams.set(parameters[key], value);
    else url.searchParams.delete(parameters[key]);
  }
  return url;
}

export function useInboxFilters() {
  const [inboxFilters, setInboxFilters] = useState<InboxFilters>({});
  const [inboxFiltersReady, setInboxFiltersReady] = useState(false);
  useEffect(() => {
    setInboxFilters(readInboxFilters(new URL(window.location.href)));
    setInboxFiltersReady(true);
  }, []);
  useEffect(() => {
    if (!inboxFiltersReady) return;
    window.history.replaceState(window.history.state, "", inboxFilterUrl(window.location.href, inboxFilters));
  }, [inboxFilters, inboxFiltersReady]);
  const updateInboxFilter = (key: InboxFilterKey, value: string) => {
    setInboxFilters((current) => ({ ...current, [key]: value || undefined }));
  };
  return { inboxFilters, setInboxFilters, inboxFiltersReady, updateInboxFilter };
}
