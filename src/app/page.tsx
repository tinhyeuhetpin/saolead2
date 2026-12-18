import Link from "next/link";
import { requireActor } from "../lib/auth";
import { db } from "../lib/db";
import { stageLabel } from "../lib/lead";

export default async function Dashboard() {
  const { workspaceId } = await requireActor();
  const where = { workspaceId, archivedAt: null };
  const now = new Date();
  const [total, withPhone, notContacted, due, tasks, recent] = await Promise.all([
    db.lead.count({ where }),
    db.lead.count({ where: { ...where, phone: { not: null }, NOT: { phone: "" } } }),
    db.lead.count({ where: { ...where, stage: { in: ["NEW", "QUALIFIED"] } } }),
    db.task.count({ where: { lead: where, status: "OPEN", dueAt: { lte: now } } }),
    db.task.findMany({ where: { lead: where, status: "OPEN" }, select: { id: true, title: true, dueAt: true, leadId: true, lead: { select: { businessName: true } } }, orderBy: { dueAt: "asc" }, take: 5 }),
    db.lead.findMany({ where, select: { id: true, businessName: true, stage: true, phone: true, locationText: true }, orderBy: { updatedAt: "desc" }, take: 6 }),
  ]);
  const cards = [["Khách hàng đã lưu", total, "/leads"], ["Có số điện thoại", withPhone, "/leads?contact=with"], ["Chưa liên hệ", notContacted, "/leads?stage=uncontacted"], ["Việc đã đến hạn", due, "/tasks"]] as const;
  return <div className="space-y-6">
    <header className="flex flex-wrap justify-between items-start gap-4">
      <div><h1 className="text-3xl font-bold tracking-tight">Tổng quan</h1><p className="text-sm text-slate-500 mt-2">Theo dõi khách hàng và công việc liên hệ.</p></div>
      <div className="flex flex-wrap gap-2"><Link href="/leads/new" className="btn-secondary">Thêm khách hàng</Link><Link href="/discover" className="btn">Tìm khách hàng</Link></div>
    </header>
    <div className="grid grid-cols-2 xl:grid-cols-4 gap-3">{cards.map(([label, value, href]) => <Link href={href} className="card p-4 md:p-5 hover:border-blue-400 focus-visible:ring-2" key={label}><p className="text-sm text-slate-500">{label}</p><p className="text-3xl font-bold mt-3 tabular-nums">{value}</p></Link>)}</div>
    <div className="grid xl:grid-cols-2 gap-5">
      <section className="card p-5"><div className="flex justify-between gap-3"><h2 className="font-bold">Công việc sắp tới</h2><Link href="/tasks" className="text-blue-700 text-sm">Xem tất cả</Link></div><div className="mt-4 divide-y">{tasks.map(t => <div key={t.id} className="py-3"><Link href={`/leads/${t.leadId}`} className="font-medium hover:underline">{t.title}</Link><p className="text-sm text-slate-500">{t.lead.businessName} · {t.dueAt.toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" })}</p></div>)}{!tasks.length && <p className="py-4 text-slate-500 text-sm">Không có công việc đang mở.</p>}</div></section>
      <section className="card p-5"><div className="flex justify-between gap-3"><h2 className="font-bold">Cập nhật gần đây</h2><Link href="/leads" className="text-blue-700 text-sm">Xem tất cả</Link></div><div className="mt-4 divide-y">{recent.map(l => <Link key={l.id} href={`/leads/${l.id}`} className="py-3 flex justify-between gap-4 hover:text-blue-700"><div className="min-w-0"><p className="font-medium truncate">{l.businessName}</p><p className="text-sm text-slate-500 truncate">{l.phone || "Chưa có số"} · {l.locationText || "Chưa có khu vực"}</p></div><span className="text-xs text-slate-500 shrink-0">{stageLabel[l.stage]}</span></Link>)}{!recent.length && <p className="py-4 text-slate-500 text-sm">Chưa lưu khách hàng.</p>}</div></section>
    </div>
  </div>;
}
