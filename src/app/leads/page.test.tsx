import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

vi.mock("../../lib/auth", () => ({ requireActor: async () => ({ workspaceId: "workspace-1" }) }));
vi.mock("../../lib/db", () => ({ db: { lead: { count: async () => 2, findMany: async () => [
  { id: "low", businessName: "Low Lead", industry: "Cafe", locationText: "Đà Lạt", stage: "NEW", updatedAt: new Date("2026-09-19T10:00:00Z"), phone: null, websiteUrl: "https://example.com", email: null, facebookUrl: null, instagramUrl: null, zaloUrl: null, tasks: [], websiteScans: [] },
  { id: "high", businessName: "High Lead", industry: "Homestay", locationText: "Đà Lạt", stage: "QUALIFIED", updatedAt: new Date("2026-09-18T10:00:00Z"), phone: "0912345678", websiteUrl: null, email: null, facebookUrl: null, instagramUrl: null, zaloUrl: null, tasks: [], websiteScans: [] },
] } } }));

import Leads from "./page";

describe("Contact-first lead list", () => {
  it("shows saved contacts and no one-click outreach link", async () => {
    const html = renderToStaticMarkup(await Leads({ searchParams: Promise.resolve({}) }));
    expect(html).toContain("Khách hàng đã lưu");
    expect(html).toContain("0912345678");
    expect(html).toContain("Sao chép");
    expect(html).not.toContain("/outreach");
    expect(html).not.toContain("zalo.me");
  });
});
