import Link from "next/link";
import { Prisma, Stage } from "@prisma/client";
import { requireActor } from "../../lib/auth";
import { db } from "../../lib/db";
import { stageLabel, stages } from "../../lib/lead";
import { ContactPhone } from "../../components/contact-phone";

type Params = Record<string, string | string[] | undefined>;
const val = (p: Params, k: string) => typeof p[k] === "string" ? p[k].trim().slice(0, 150) : "";
const pageSize = 25;

export default async function Leads({ searchParams }: { searchParams: Promise<Params> }) {
  const { workspaceId } = await requireActor();
  const p = await searchParams;
  const q = val(p, "q"), industry = val(p, "industry"), area = val(p, "area"), contact = val(p, "contact"), stage = val(p, "stage");
  const page = Math.max(1, Math.min(10000, Number.parseInt(val(p, "page"), 10) || 1));
  const where: Prisma.LeadWhereInput = {
    workspaceId, archivedAt: null,
    ...(q && { OR: [{ businessName: { contains: q, mode: "insensitive" } }, { phone: { contains: q } }] }),
    ...(industry && { industry: { contains: industry, mode: "insensitive" } }),
    ...(area && { locationText: { contains: area, mode: "insensitive" } }),
    ...(stage === "uncontacted" ? { stage: { in: ["NEW", "QUALIFIED"] } } : stages.includes(stage as Stage) ? { stage: stage as Stage } : {}),
    ...(contact === "with" ? { phone: { not: null }, NOT: { phone: "" } } : contact === "without" ? { AND: [{ OR: [{ phone: null }, { phone: "" }] }] } : {}),
  };
  const [total, leads] = await Promise.all([
    db.lead.count({ where }),
    db.lead.findMany({ where, orderBy: [{ updatedAt: "desc" }, { id: "desc" }], skip: (page - 1) * pageSize, take: pageSize, select: {
      id: true, businessName: true, industry: true, locationText: true, phone: true, stage: true, sourceType: true,
      tasks: { where: { status: "OPEN" }, orderBy: { dueAt: "asc" }, take: 1, select: { dueAt: true } },
    } }),
  ]);
  const link = (n: number) => {
    const params = new URLSearchParams({ page: String(n) });
    for (const [key, value] of Object.entries({ q, industry, area, contact, stage })) if (value) params.set(key, value);
    return `/leads?${params.toString()}`;
  };
  return <div className="space-y-5">
    <header className="flex flex-wrap justify-between items-start gap-3"><div><h1 className="text-3xl font-bold tracking-tight">Khách hàng đã lưu</h1><p className="mt-2 text-sm text-slate-500">Tìm thông tin liên hệ, cập nhật trạng thái và theo dõi công việc.</p></div><Link href="/leads/new" className="btn">+ Thêm khách hàng</Link></header>
    <form method="get" className="card p-4 grid sm:grid-cols-2 xl:grid-cols-3 gap-3 items-end">
      <div><label htmlFor="q" className="label">Tên hoặc số điện thoại</label><input id="q" name="q" defaultValue={q} placeholder="Tìm khách hàng" /></div>
      <div><label htmlFor="area" className="label">Khu vực</label><input id="area" name="area" defaultValue={area} placeholder="Đức Trọng, Đà Lạt…" /></div>
      <div><label htmlFor="industry" className="label">Ngành</label><input id="industry" name="industry" defaultValue={industry} placeholder="Nông nghiệp, Cafe…" /></div>
      <div><label htmlFor="stage" className="label">Trạng thái</label><select id="stage" name="stage" defaultValue={stage}><option value="">Tất cả</option><option value="uncontacted">Chưa liên hệ</option>{stages.map(s => <option key={s} value={s}>{stageLabel[s]}</option>)}</select></div>
      <div><label htmlFor="contact" className="label">Điện thoại</label><select id="contact" name="contact" defaultValue={contact}><option value="">Tất cả</option><option value="with">Có số điện thoại</option><option value="without">Thiếu số điện thoại</option></select></div>
      <div className="flex gap-2"><button className="btn flex-1">Lọc kết quả</button><Link href="/leads" className="btn-secondary">Xóa lọc</Link></div>
    </form>
    <div className="card overflow-hidden">
      <div className="p-4 flex justify-between items-center gap-2 border-b"><strong>{total} khách hàng</strong><span className="text-xs text-slate-500">Cập nhật gần nhất</span></div>
      <div className="overflow-x-auto"><table className="w-full text-sm min-w-[820px]"><thead className="bg-slate-50 text-slate-600 text-left"><tr>{["Doanh nghiệp", "Điện thoại", "Khu vực", "Trạng thái", "Việc tiếp theo", "Thao tác"].map(label => <th key={label} scope="col" className="px-4 py-3 font-medium">{label}</th>)}</tr></thead><tbody className="divide-y">
        {leads.map(l => <tr key={l.id} className="hover:bg-slate-50">
          <td className="px-4 py-3"><Link href={`/leads/${l.id}`} className="font-semibold hover:underline">{l.businessName}</Link><div className="text-xs text-slate-500 mt-1">{l.industry || "Chưa phân ngành"}</div><div className="text-xs text-slate-500">{l.sourceType==="authorized_overture" ? "Overture · chưa xác minh" : l.sourceType?.startsWith("google_places") ? "Nguồn cũ · chưa xác minh" : l.sourceType?.startsWith("authorized_") ? "Nguồn khai báo" : "Nguồn chưa ghi nhận"}</div></td>
          <td className="px-4 py-3"><ContactPhone phone={l.phone}/></td><td className="px-4 py-3 max-w-52 break-words">{l.locationText || "—"}</td>
          <td className="px-4 py-3"><span className="rounded-full bg-slate-100 px-2.5 py-1 whitespace-nowrap">{stageLabel[l.stage]}</span></td>
          <td className="px-4 py-3">{l.tasks[0]?.dueAt.toLocaleDateString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" }) || "—"}</td><td className="px-4 py-3"><Link className="text-blue-700 font-medium whitespace-nowrap" href={`/leads/${l.id}`}>Chi tiết</Link></td>
        </tr>)}
      </tbody></table></div>
      {!leads.length && <p className="p-8 text-center text-slate-500">Không có khách hàng phù hợp. <Link href="/leads/new" className="text-blue-700 underline">Thêm khách hàng</Link></p>}
      <div className="flex justify-between gap-3 p-4 border-t text-sm"><span className="text-slate-500">Trang {page} / {Math.max(1, Math.ceil(total / pageSize))}</span><div className="flex gap-4">{page > 1 && <Link href={link(page - 1)} className="text-blue-700">Trang trước</Link>}{page * pageSize < total && <Link href={link(page + 1)} className="text-blue-700">Trang sau</Link>}</div></div>
    </div>
  </div>;
}
