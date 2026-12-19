import { createLead, updateLead } from "../app/actions";
import { areas, categories } from "../features/contact-intake/parse";

type LeadInput = { id?: string; businessName?: string; industry?: string | null; locationText?: string | null; phone?: string | null; email?: string | null; websiteUrl?: string | null; notes?: string | null };
export function LeadForm({ lead }: { lead?: LeadInput }) {
  return <form action={lead ? updateLead : createLead} className="card p-5 grid md:grid-cols-2 gap-4">
    {lead?.id && <input type="hidden" name="id" value={lead.id}/>}
    <div><label htmlFor="businessName" className="label">Tên doanh nghiệp *</label><input id="businessName" name="businessName" required minLength={2} maxLength={200} defaultValue={lead?.businessName}/></div>
    <div><label htmlFor="industry" className="label">Ngành</label><input id="industry" name="industry" list="lead-industries" maxLength={100} defaultValue={lead?.industry || ""}/><datalist id="lead-industries">{categories.map(c => <option value={c} key={c}/>)}</datalist></div>
    <div><label htmlFor="locationText" className="label">Địa điểm</label><input id="locationText" name="locationText" list="lead-areas" maxLength={250} defaultValue={lead?.locationText || ""}/><datalist id="lead-areas">{areas.map(a => <option key={a} value={a}/>)}</datalist></div>
    <div><label htmlFor="phone" className="label">Điện thoại doanh nghiệp</label><input id="phone" name="phone" type="tel" maxLength={32} defaultValue={lead?.phone || ""}/></div>
    <div><label htmlFor="email" className="label">Email</label><input id="email" name="email" type="email" maxLength={300} defaultValue={lead?.email || ""}/></div>
    <div><label htmlFor="websiteUrl" className="label">Website</label><input id="websiteUrl" name="websiteUrl" type="url" maxLength={300} defaultValue={lead?.websiteUrl || ""}/></div>
    <div className="md:col-span-2"><label htmlFor="notes" className="label">Ghi chú / nguồn</label><textarea id="notes" name="notes" rows={4} maxLength={lead ? 5000 : 4000} defaultValue={lead?.notes || ""}/></div>
    {!lead && <><div className="md:col-span-2"><label htmlFor="source" className="label">Nguồn dữ liệu *</label><input id="source" name="source" required minLength={5} maxLength={300} placeholder="Website chính thức, danh sách có quyền sử dụng…"/></div><label className="md:col-span-2 text-sm flex gap-2 items-start"><input type="checkbox" name="permission" required className="!w-auto mt-1"/>Tôi có quyền lưu và sử dụng thông tin doanh nghiệp này.</label></>}
    <div><button className="btn">{lead ? "Lưu thay đổi" : "Lưu khách hàng"}</button></div>
  </form>;
}
