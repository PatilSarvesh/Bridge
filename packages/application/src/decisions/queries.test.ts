import { expect, it, vi } from "vitest";
import { listDecisions } from "./queries.js";

it("uses only the requested project's search when a search term is present", async () => {
  const repository = {
    listDecisions: vi.fn(async () => []),
    searchDecisions: vi.fn(async () => []),
  };
  const query = { includeHistory: false, scope: {} };
  await listDecisions(repository, "project-a", { ...query, search: "retry" });
  expect(repository.searchDecisions).toHaveBeenCalledWith("project-a", "retry");
  expect(repository.listDecisions).not.toHaveBeenCalled();

  await listDecisions(repository, "project-b", query);
  expect(repository.listDecisions).toHaveBeenCalledWith("project-b");
  expect(repository.searchDecisions).toHaveBeenCalledTimes(1);
});
