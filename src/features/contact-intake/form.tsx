"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { importAuthorizedContacts, type IntakeState } from "./actions";
import { parseIntake } from "./parse";

export function IntakeForm() {
  const [rows, setRows] = useState("");
  const [source, setSource] = useState("");
  const [permission, setPermission] = useState(false);
  const [preview, setPreview] = useState(false);
  const [result, action, pending] = useActionState(importAuthorizedContacts, {} as IntakeState);
  const parsed = parseIntake(rows);
  return <form action={action} className="card p-5 space-y-4">
    <div><h2 className="font-semibold text-lg">Nhập danh sách doanh nghiệp</h2><p className="text-sm text-slate-500 mt-1">Dán tối đa 100 dòng từ Excel, theo thứ tự cột: tên, khu vực/địa chỉ, ngành, điện thoại, website. Không cần tiêu đề; hai cột cuối có thể để trống.</p></div>
    <div><label htmlFor="rows" className="label">Danh sách (các cột cách bằng tab)</label><textarea id="rows" name="rows" rows={6} required maxLength={40000} value={rows} onChange={e => { setRows(e.target.value); setPreview(false); }} placeholder={"Doanh nghiệp mẫu\tĐức Trọng\tNông nghiệp\t\t"} className="font-mono text-sm"/></div>
    <div><label htmlFor="source" className="label">Nguồn dữ liệu cụ thể</label><input id="source" name="source" value={source} onChange={e => setSource(e.target.value)} required minLength={5} maxLength={300} placeholder="Danh sách do đối tác cung cấp có quyền sử dụng, website chính thức…"/></div>
    <label className="flex items-start gap-2 text-sm"><input type="checkbox" name="permission" checked={permission} onChange={e => setPermission(e.target.checked)} required className="!w-auto mt-1"/><span>Tôi có quyền lưu và sử dụng danh sách này để liên hệ doanh nghiệp; không sao chép hàng loạt từ Google Maps hoặc nhà cung cấp hạn chế.</span></label>
    <div className="flex gap-2 flex-wrap"><button type="button" className="btn-secondary" onClick={() => setPreview(true)} disabled={!rows.trim() || pending}>Xem trước</button><button type="submit" className="btn disabled:opacity-50" disabled={!preview || !!parsed.errors.length || !permission || source.trim().length < 5 || pending}>{pending ? "Đang lưu…" : "Lưu danh sách"}</button></div>
    {preview && <div className="space-y-2" aria-live="polite">{parsed.errors.length ? <ul className="text-sm text-red-700">{parsed.errors.map(e => <li key={e}>{e}</li>)}</ul> : <><p className="text-sm font-medium">{parsed.rows.length} dòng hợp lệ về định dạng; kiểm tra trùng khi lưu.</p><div className="overflow-x-auto max-h-72 border rounded-lg"><table className="w-full text-sm text-left"><thead className="bg-slate-50"><tr>{["Doanh nghiệp", "Khu vực", "Ngành", "Điện thoại"].map(h => <th key={h} className="p-3">{h}</th>)}</tr></thead><tbody>{parsed.rows.map((r, i) => <tr key={i} className="border-t"><td className="p-3">{r.businessName}</td><td className="p-3">{r.locationText}</td><td className="p-3">{r.industry}</td><td className="p-3">{r.phone || "—"}</td></tr>)}</tbody></table></div></>}</div>}
    {result.error && <p role="alert" className="text-sm text-red-700">{result.error}</p>}
    {result.imported !== undefined && <p role="status" className="text-sm text-green-800">Đã lưu {result.imported}, bỏ qua {result.skipped} bản ghi trùng tên và địa chỉ. <Link href="/leads" className="underline">Xem khách hàng</Link></p>}
  </form>;
}
