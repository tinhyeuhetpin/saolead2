import { Prisma } from "@prisma/client";
import { db } from "../../lib/db";
import { normalizeName } from "../../lib/lead";
import { categories } from "../contact-intake/parse";

export const directoryAreas = ["Đức Trọng", "Đà Lạt"] as const;
export const directoryCategories = categories.filter(c => c !== "Khác");
export const pageSize = 25;
export const release = "2026-12-16.0";
type Params = Record<string, string | string[] | undefined>;
export function parseDirectoryFilters(p: Params) {
  const value = (k: string) => typeof p[k] === "string" ? p[k].trim() : "";
  const area = value("area"), industry = value("industry"), page = Number(value("page"));
  return {
    area: directoryAreas.find(a => a === area) ?? "",
    industry: directoryCategories.find(c => c === industry) ?? "",
    q: value("q").slice(0, 120),
    phone: value("phone") === "yes" ? "yes" : "",
    page: Number.isSafeInteger(page) && page > 0 ? Math.min(page, 1000) : 1,
  };
}
export type DirectoryFilters = ReturnType<typeof parseDirectoryFilters>;
export async function searchOpenDirectory(filters: DirectoryFilters, workspaceId: string) {
  const where: Prisma.OpenDirectoryPlaceWhereInput = {
    sourceRelease: release,
    ...(filters.area ? {area: filters.area} : {}),
    ...(filters.industry ? {industry: filters.industry} : {}),
    ...(filters.phone ? {hasPhone: true} : {}),
  };
  if (filters.q) {
    const digits = filters.q.replace(/\D/g, "");
    where.OR = [{nameNormalized: {contains: normalizeName(filters.q)}}, ...(digits.length >= 3 ? [{phoneSearch: {contains: digits}}] : [])];
  }
  try {
    const [total, catalogueTotal] = await Promise.all([
      db.openDirectoryPlace.count({where}),
      db.openDirectoryPlace.count({where:{sourceRelease:release}}),
    ]);
    const page = Math.max(1, Math.min(filters.page, Math.ceil(total/pageSize)));
    const rows = await db.openDirectoryPlace.findMany({
      where, skip: (page-1)*pageSize, take:pageSize,
      orderBy:[{hasPhone:"desc"},{confidence:{sort:"desc",nulls:"last"}},{businessName:"asc"},{id:"asc"}],
    });
    const saved = rows.length ? await db.lead.findMany({where:{workspaceId,sourceType:"authorized_overture",sourceExternalId:{in:rows.map(r=>r.id)}},select:{id:true,sourceExternalId:true,archivedAt:true}}) : [];
    return {available:true, catalogueTotal,total,page,rows,saved};
  } catch {
    return {available:false,catalogueTotal:0,total:0,page:1,rows:[],saved:[]};
  }
}
