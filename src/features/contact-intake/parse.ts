import { z } from "zod";
import { normalizeName } from "../../lib/lead";

export const areas = ["Đức Trọng", "Đà Lạt", "Lâm Hà", "Đơn Dương", "Di Linh", "Bảo Lộc", "Lạc Dương"] as const;
export const categories = ["Nông nghiệp", "Vật tư nông nghiệp", "Thu mua nông sản", "Hợp tác xã", "F&B / Nhà hàng", "Cafe", "Trà sữa / Đồ uống", "Nha khoa", "Tạp hóa / Bán lẻ", "Cửa hàng thời trang", "Đặc sản", "Dịch vụ", "Homestay", "Khách sạn", "Khác"] as const;
const url = z.string().max(300).refine(s => {
  if (!s) return true;
  try { const u = new URL(s); return ["https:", "http:"].includes(u.protocol) && !u.username && !u.password; } catch { return false; }
});
const rowSchema = z.object({
  businessName: z.string().min(2).max(200),
  locationText: z.string().min(2).max(250),
  industry: z.string().min(2).max(100),
  phone: z.string().max(32).regex(/^$|^[+\d][\d ().-]{5,30}$/),
  websiteUrl: url,
});
export type IntakeRow = z.infer<typeof rowSchema>;
export function identity(row: Pick<IntakeRow, "businessName" | "locationText">) {
  return JSON.stringify([normalizeName(row.businessName), normalizeName(row.locationText)]);
}
export function parseIntake(text: string): { rows: IntakeRow[]; errors: string[] } {
  if (text.length > 40000) return { rows: [], errors: ["Danh sách vượt quá 40.000 ký tự."] };
  const lines = text.replace(/^\uFEFF/, "").split(/\r?\n/).filter(l => l.trim());
  if (!lines.length || lines.length > 100) return { rows: [], errors: ["Nhập từ 1 đến 100 dòng."] };
  const rows: IntakeRow[] = [], errors: string[] = [];
  for (const [i, line] of lines.entries()) {
    const parts = line.split("\t").map(s => s.trim());
    if (parts.length < 3 || parts.length > 5) { errors.push(`Dòng ${i + 1}: cần 3–5 cột, phân cách bằng tab.`); continue; }
    const [businessName, locationText, industry, phone = "", websiteUrl = ""] = parts;
    const result = rowSchema.safeParse({ businessName, locationText, industry, phone, websiteUrl });
    if (result.success) rows.push(result.data);
    else errors.push(`Dòng ${i + 1}: tên, khu vực, ngành, số hoặc website không hợp lệ.`);
  }
  return { rows, errors };
}
