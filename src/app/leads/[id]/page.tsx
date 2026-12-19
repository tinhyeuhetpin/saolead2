import Link from "next/link";
import { notFound } from "next/navigation";
import { requireActor } from "../../../lib/auth";
import { db } from "../../../lib/db";
import { stageLabel, stages } from "../../../lib/lead";
import { LeadForm } from "../../../components/lead-form";
import { ContactPhone } from "../../../components/contact-phone";
import { addActivity, archiveLead, changeStage, createTask, updateTask } from "../../actions";
import { revokePublicAuditReport } from "../../../features/public-audit/actions";
import { archiveLeadDemo } from "../../../features/demo-generator/actions";

const date = (value: Date) => value.toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" });

export default async function LeadDetail({ params }: { params: Promise<{ id: string }> }) {
  const { workspaceId } = await requireActor();
  const { id } = await params;
  const lead = await db.lead.findFirst({ where: { id, workspaceId, archivedAt: null }, select: {
    id: true, businessName: true, industry: true, locationText: true, phone: true, email: true, websiteUrl: true, notes: true, stage: true, sourceType: true,
    activities: { orderBy: { occurredAt: "desc" }, take: 30, select: { id: true, summary: true, type: true, occurredAt: true, user: { select: { name: true } } } },
    tasks: { orderBy: { dueAt: "asc" }, take: 50, select: { id: true, title: true, status: true, dueAt: true } },
    publicAuditReports: { where: { status: "ACTIVE" }, orderBy: { createdAt: "desc" }, select: { id: true, publicToken: true } },
    leadDemos: { where: { status: "PUBLISHED" }, orderBy: { createdAt: "desc" }, select: { id: true, publicSlug: true } },
  } });
  if (!lead) notFound();
  return <div className="space-y-5">
    <Link href="/leads" className="text-sm text-blue-700">← Khách hàng đã lưu</Link>
    <header className="flex flex-wrap justify-between gap-3"><div><h1 className="text-3xl font-bold tracking-tight">{lead.businessName}</h1><p className="text-sm text-slate-500 mt-2">{lead.industry || "Chưa phân ngành"} · {lead.locationText || "Chưa có khu vực"} · {stageLabel[lead.stage]}</p></div><form action={archiveLead}><input type="hidden" name="id" value={id}/><button className="btn-secondary text-red-700">Lưu trữ</button></form></header>
    <section className="card p-5 flex flex-wrap items-start gap-8"><div><h2 className="label">Điện thoại</h2><ContactPhone phone={lead.phone}/></div><div><h2 className="label">Nguồn</h2><p className="text-sm">{lead.sourceType==="authorized_overture" ? "Overture Maps · dữ liệu mở" : lead.sourceType?.startsWith("authorized_") ? "Nguồn do người dùng khai báo" : "Dữ liệu cũ hoặc chưa ghi nhận nguồn"}</p><p className="text-xs text-slate-500 mt-1">Kiểm tra lại số trước khi liên hệ.</p></div></section>
    <div className="grid xl:grid-cols-[2fr_1fr] gap-5">
      <div className="space-y-5"><section><h2 className="font-semibold mb-3">Thông tin khách hàng</h2><LeadForm lead={lead}/></section>
        <section className="card p-5"><h2 className="font-semibold mb-3">Nhật ký liên hệ</h2><form action={addActivity} className="grid gap-2 sm:grid-cols-[130px_1fr_auto]"><input type="hidden" name="leadId" value={id}/><select name="type" aria-label="Loại hoạt động"><option value="NOTE">Ghi chú</option><option value="CALL">Cuộc gọi</option><option value="EMAIL">Email</option><option value="MEETING">Gặp mặt</option><option value="FACEBOOK">Facebook</option></select><input name="summary" aria-label="Nội dung hoạt động" placeholder="Ghi lại kết quả liên hệ" required maxLength={2000}/><button className="btn">Lưu</button></form><div className="divide-y mt-4">{lead.activities.map(a => <div key={a.id} className="py-3"><p className="break-words">{a.summary}</p><p className="text-xs text-slate-500 mt-1">{a.type} · {a.user.name} · {date(a.occurredAt)}</p></div>)}{!lead.activities.length && <p className="text-sm text-slate-500">Chưa có hoạt động.</p>}</div></section>
      </div>
      <div className="space-y-5"><section className="card p-5"><h2 className="font-semibold mb-3">Trạng thái</h2><form className="flex gap-2" action={changeStage}><input type="hidden" name="id" value={id}/><select name="stage" aria-label="Trạng thái khách hàng" defaultValue={lead.stage}>{stages.map(s => <option key={s} value={s}>{stageLabel[s]}</option>)}</select><button className="btn">Lưu</button></form></section>
        <section className="card p-5"><h2 className="font-semibold mb-3">Nhắc liên hệ</h2><form action={createTask} className="space-y-2"><input type="hidden" name="leadId" value={id}/><input name="title" aria-label="Việc cần làm" placeholder="Việc cần làm" required maxLength={200}/><label htmlFor="dueAt" className="label">Thời hạn (giờ Việt Nam)</label><input id="dueAt" name="dueAt" type="datetime-local" required/><select name="priority" aria-label="Mức ưu tiên"><option value="MEDIUM">Trung bình</option><option value="HIGH">Cao</option><option value="LOW">Thấp</option></select><button className="btn">Tạo nhắc việc</button></form><div className="divide-y mt-4">{lead.tasks.map(t => <div key={t.id} className="py-3 text-sm"><p className="font-medium">{t.title}</p><p className="text-xs text-slate-500">{date(t.dueAt)} · {t.status === "DONE" ? "Đã hoàn tất" : t.status}</p>{t.status === "OPEN" && <form action={updateTask}><input type="hidden" name="id" value={t.id}/><input type="hidden" name="status" value="DONE"/><button className="mt-2 text-blue-700 underline">Hoàn tất</button></form>}</div>)}</div></section>
      </div>
    </div>
    {!!(lead.publicAuditReports.length || lead.leadDemos.length) && <details className="card p-5"><summary className="cursor-pointer font-semibold">Liên kết công khai trước đây</summary><div className="space-y-2 mt-3 text-sm">
      {lead.publicAuditReports.map(r => <div key={r.id} className="flex flex-wrap gap-3"><a href={`/r/${r.publicToken}`} target="_blank" rel="noreferrer" className="text-blue-700">Mở báo cáo cũ</a><form action={revokePublicAuditReport}><input type="hidden" name="leadId" value={id}/><input type="hidden" name="reportId" value={r.id}/><button className="text-red-700">Thu hồi</button></form></div>)}
      {lead.leadDemos.map(d => <div key={d.id} className="flex flex-wrap gap-3">{d.publicSlug && <a href={`/demo/${d.publicSlug}`} target="_blank" rel="noreferrer" className="text-blue-700">Mở demo cũ</a>}<form action={archiveLeadDemo}><input type="hidden" name="leadId" value={id}/><input type="hidden" name="demoId" value={d.id}/><button className="text-red-700">Thu hồi</button></form></div>)}
    </div></details>}
  </div>;
}
