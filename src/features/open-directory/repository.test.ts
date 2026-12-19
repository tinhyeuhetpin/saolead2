import { describe, expect, it, vi } from "vitest";
const mock = vi.hoisted(()=>({count:vi.fn(),findMany:vi.fn(),saved:vi.fn()}));
vi.mock("../../lib/db",()=>({db:{openDirectoryPlace:{count:mock.count,findMany:mock.findMany},lead:{findMany:mock.saved}}}));
import {parseDirectoryFilters, searchOpenDirectory} from "./repository";
describe("Open directory search",()=>{
  it("normalizes search, restricts region/category and scopes saved status to workspace",async()=>{
    mock.count.mockResolvedValue(26);mock.findMany.mockResolvedValue([{id:"fixture"}]);mock.saved.mockResolvedValue([]);
    const result=await searchOpenDirectory(parseDirectoryFilters({area:"Đức Trọng",industry:"Cafe",q:"CÀ PHÊ",phone:"yes",page:"9"}),"workspace-1");
    expect(result.page).toBe(2);
    expect(mock.findMany).toHaveBeenCalledWith(expect.objectContaining({skip:25,take:25,where:expect.objectContaining({area:"Đức Trọng",industry:"Cafe",hasPhone:true,OR:[{nameNormalized:{contains:"ca phe"}}]})}));
    expect(mock.saved).toHaveBeenCalledWith(expect.objectContaining({where:expect.objectContaining({workspaceId:"workspace-1"})}));
  });
  it("distinguishes a database error from an empty search",async()=>{
    mock.count.mockRejectedValueOnce(new Error("fixture"));
    const result=await searchOpenDirectory(parseDirectoryFilters({}),"workspace-1");
    expect(result.available).toBe(false);
  });
});
