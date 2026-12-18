"use server";

import { Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "../../lib/db";
import { requireActor } from "../../lib/auth";
import { normalizeName } from "../../lib/lead";
import { identity, parseIntake } from "./parse";

export type IntakeState = { error?: string; imported?: number; skipped?: number };
export async function importAuthorizedContacts(_previous: IntakeState, form: FormData): Promise<IntakeState> {
  const actor = await requireActor();
  if (form.get("permission") !== "on") return { error: "Cần xác nhận quyền sử dụng dữ liệu." };
  const source = z.string().trim().min(5).max(300).safeParse(form.get("source"));
  if (!source.success) return { error: "Ghi nguồn cụ thể (ít nhất 5 ký tự)." };
  const parsed = parseIntake(String(form.get("rows") ?? ""));
  if (parsed.errors.length) return { error: parsed.errors.join(" ") };
  // Serializable transaction catches concurrent inserts against the same
  // workspace/name predicate. Never match another workspace or merge by phone.
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const result = await db.$transaction(async tx => {
        const names = [...new Set(parsed.rows.map(r => normalizeName(r.businessName)))];
        const existing = await tx.lead.findMany({
          where: { workspaceId: actor.workspaceId, businessNameNormalized: { in: names } },
          select: { businessName: true, locationText: true },
        });
        const keys = new Set(existing.map(r => identity({ businessName: r.businessName, locationText: r.locationText ?? "" })));
        const data: Prisma.LeadCreateManyInput[] = [];
        for (const row of parsed.rows) {
          const key = identity(row);
          if (keys.has(key)) continue;
          keys.add(key);
          data.push({
            workspaceId: actor.workspaceId, ownerUserId: actor.user.id,
            businessName: row.businessName, businessNameNormalized: normalizeName(row.businessName),
            industry: row.industry, locationText: row.locationText, phone: row.phone || null,
            websiteUrl: row.websiteUrl || null, sourceType: "authorized_manual_batch",
            notes: `Nguồn do người dùng khai báo: ${source.data}\nNgày nhập: ${new Date().toISOString().slice(0, 10)}\nThông tin liên hệ chưa được xác minh tự động.`,
          });
        }
        if (data.length) await tx.lead.createMany({ data });
        return { imported: data.length, skipped: parsed.rows.length - data.length };
      }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
      revalidatePath("/leads"); revalidatePath("/");
      return result;
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2034" && attempt < 2) continue;
      return { error: "Không thể lưu danh sách. Không có dữ liệu nào từ lượt nhập lỗi được ghi. Hãy thử lại." };
    }
  }
  return { error: "Dữ liệu đang được cập nhật. Hãy thử lại." };
}
