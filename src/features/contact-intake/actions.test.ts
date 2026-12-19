import { beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ transaction: vi.fn(), findMany: vi.fn(), createMany: vi.fn(), revalidate: vi.fn() }));
vi.mock("../../lib/auth", () => ({ requireActor: async () => ({ workspaceId: "workspace-a", user: { id: "actor-a" } }) }));
vi.mock("../../lib/db", () => ({ db: { $transaction: mocks.transaction } }));
vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidate }));
import { importAuthorizedContacts } from "./actions";

function form(rows = "Doanh nghiệp mẫu\tĐức Trọng\tCafe", permission = true) {
  const data = new FormData();
  data.set("rows", rows);
  data.set("source", "Danh sách đối tác được phép");
  if (permission) data.set("permission", "on");
  return data;
}

describe("authorized contact import", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.findMany.mockResolvedValue([]);
    mocks.createMany.mockResolvedValue({ count: 1 });
    mocks.transaction.mockImplementation(async fn => fn({ lead: { findMany: mocks.findMany, createMany: mocks.createMany } }));
  });
  it("denies without attestation before touching the database", async () => {
    expect(await importAuthorizedContacts({}, form(undefined, false))).toHaveProperty("error");
    expect(mocks.transaction).not.toHaveBeenCalled();
  });
  it("deduplicates by normalized name and address across the batch and workspace", async () => {
    mocks.findMany.mockResolvedValue([{ businessName: "Doanh nghiệp mẫu", locationText: "Đức Trọng" }]);
    const result = await importAuthorizedContacts({}, form("Doanh nghiệp mẫu\tĐức Trọng\tCafe\nMẫu khác\tĐà Lạt\tNha khoa\nMẫu khác\tDa Lat\tNha khoa"));
    expect(result).toEqual({ imported: 1, skipped: 2 });
    expect(mocks.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: expect.objectContaining({ workspaceId: "workspace-a" }) }));
    expect(mocks.createMany).toHaveBeenCalledWith({ data: [expect.objectContaining({ workspaceId: "workspace-a", ownerUserId: "actor-a", businessName: "Mẫu khác", sourceType: "authorized_manual_batch", phone: null })] });
    expect(mocks.transaction.mock.calls[0][1]).toHaveProperty("isolationLevel", "Serializable");
  });
  it("invalid batches never partially write", async () => {
    expect(await importAuthorizedContacts({}, form("Doanh nghiệp mẫu\tĐức Trọng\tCafe\nLỗi"))).toHaveProperty("error");
    expect(mocks.transaction).not.toHaveBeenCalled();
  });
  it("returns a failure instead of false success", async () => {
    mocks.transaction.mockRejectedValue(new Error("database unavailable"));
    expect(await importAuthorizedContacts({}, form())).toHaveProperty("error");
    expect(mocks.revalidate).not.toHaveBeenCalled();
  });
});
