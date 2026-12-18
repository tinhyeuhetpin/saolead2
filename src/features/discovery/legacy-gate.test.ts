import { expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ find: vi.fn(), redirect: vi.fn((path: string) => { throw new Error(path); }) }));
vi.mock("../../lib/auth", () => ({ requireActor: async () => ({ workspaceId: "workspace-a", user: { id: "actor" } }) }));
vi.mock("../../lib/db", () => ({ db: { searchSession: { findFirst: mocks.find } } }));
vi.mock("next/navigation", () => ({ redirect: mocks.redirect }));
import { searchBusinesses, addToInbox, bulkImportToCrm, createCrmLeadFromInbox } from "./actions";
it("blocks each legacy Places entry point before reading/writing or calling providers", async () => {
  const form = new FormData();
  expect(await searchBusinesses({ results: [] }, form)).toMatchObject({ error: "provider", results: [] });
  await expect(addToInbox(form)).rejects.toThrow("/discover?error=source");
  await expect(createCrmLeadFromInbox(form)).rejects.toThrow("/discover?error=source");
  expect(await bulkImportToCrm({ sessionId: "invalid", externalIds: [] })).toMatchObject({ success: false, importedCount: 0 });
  expect(mocks.find).not.toHaveBeenCalled();
});
