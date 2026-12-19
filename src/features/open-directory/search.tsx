import Link from "next/link";
import { ContactPhone } from "../../components/contact-phone";
import { directoryAreas, directoryCategories, pageSize, type DirectoryFilters, type searchOpenDirectory } from "./repository";
import { saveDirectoryPlace } from "./actions";

export function DirectorySearch({filters,result,saveError}:{filters:DirectoryFilters;result:Awaited<ReturnType<typeof searchOpenDirectory>>;saveError?:string}) {
  const href = (page:number) => "/discover?" + new URLSearchParams({source:"open",...filters,page:String(page)}).toString();
  const pages = Math.max(1, Math.ceil(result.total/pageSize));
  const number = (n:number) => n.toLocaleString("vi-VN");
  return <section className="card p-5 space-y-4" id="open-directory">
    <div className="flex flex-wrap items-start justify-between gap-2">
      <div><h2 className="text-lg font-semibold">Tìm khách hàng mới</h2><p className="text-sm text-slate-500 mt-1">Danh mục doanh nghiệp từ dữ liệu mở · Đức Trọng và Đà Lạt</p></div>
      {result.available && result.catalogueTotal>0 && <span className="rounded-full bg-emerald-50 text-emerald-800 px-3 py-1 text-sm">{number(result.catalogueTotal)} địa điểm trong kho</span>}
    </div>
    <form method="get" action="/discover" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-[1fr_1fr_1fr_auto] items-end">
      <input type="hidden" name="source" value="open"/><div><label className="label" htmlFor="dir-area">Khu vực</label><select id="dir-area" name="area" defaultValue={filters.area}><option value="">Đức Trọng và Đà Lạt</option>{directoryAreas.map(a=><option key={a}>{a}</option>)}</select></div>
      <div><label className="label" htmlFor="dir-industry">Ngành</label><select id="dir-industry" name="industry" defaultValue={filters.industry}><option value="">Tất cả ngành</option>{directoryCategories.map(c=><option key={c}>{c}</option>)}</select></div>
      <div><label className="label" htmlFor="dir-q">Tên / SĐT</label><input id="dir-q" name="q" defaultValue={filters.q} placeholder="Ví dụ: phân bón, cafe..." maxLength={120}/></div>
      <button className="btn">Tìm khách hàng</button>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="phone" value="yes" defaultChecked={filters.phone==="yes"}/> Chỉ hiện địa điểm có số</label>
      <Link href="/discover?source=open" className="text-blue-700 text-sm self-center">Xóa bộ lọc</Link>
    </form>
    {saveError && <p role="alert" className="bg-amber-50 text-amber-900 rounded-lg p-3 text-sm">{saveError==="archived" ? "Khách này đã được lưu và lưu trữ trước đó." : "Chưa lưu được khách hàng. Vui lòng thử lại."}</p>}
    {!result.available ? <p role="alert" className="bg-amber-50 text-amber-900 rounded-lg p-4 text-sm">Kho doanh nghiệp chưa kết nối được. Vui lòng thử lại sau.</p> :
      result.catalogueTotal===0 ? <p className="bg-amber-50 text-amber-900 rounded-lg p-4 text-sm">Kho doanh nghiệp đang chờ nhập dữ liệu. Không phải kết quả tìm kiếm bằng 0.</p> :
      !result.total ? <p className="rounded-lg bg-slate-50 p-4 text-sm">Không có địa điểm khớp bộ lọc này. Hãy đổi ngành, khu vực hoặc bỏ từ khóa.</p> :
      <>
        <p className="text-sm font-medium">{number(result.total)} kết quả · Trang {result.page}/{pages}</p>
        <div className="overflow-x-auto"><table className="w-full min-w-[760px] text-left text-sm">
          <thead className="bg-slate-50 text-slate-600"><tr><th className="p-3">Doanh nghiệp / ngành</th><th className="p-3">Khu vực / địa chỉ</th><th className="p-3">Điện thoại</th><th className="p-3">Website</th><th className="p-3">Thao tác</th></tr></thead>
          <tbody className="divide-y">{result.rows.map(r=>{
            const saved=result.saved.find(s=>s.sourceExternalId===r.id);
            return <tr key={r.id} className="align-top"><td className="p-3"><p className="font-semibold">{r.businessName}</p><p className="text-slate-500 text-xs mt-1">{r.industry}</p></td><td className="p-3 max-w-64"><p>{r.area}{r.areaMatch==="proximity"?" (ước tính)":""}</p><p className="text-xs text-slate-500 break-words mt-1">{r.address||"Chưa có địa chỉ chi tiết"}</p></td><td className="p-3"><ContactPhone phone={r.phone}/></td><td className="p-3">{r.websiteUrl?<a className="text-blue-700 underline" href={r.websiteUrl} target="_blank" rel="noopener noreferrer">Mở website</a>:<span className="text-slate-400">—</span>}</td><td className="p-3 whitespace-nowrap">{saved ? saved.archivedAt ? <span className="text-slate-500">Đã lưu trữ</span>:<Link href={"/leads/"+saved.id} className="text-blue-700 font-medium">Đã lưu · Mở</Link>:<form action={saveDirectoryPlace}><input type="hidden" name="placeId" value={r.id}/><button className="btn">+ Lưu khách</button></form>}</td></tr>;
          })}</tbody>
        </table></div>
        <nav className="flex items-center gap-4 text-sm" aria-label="Phân trang">{result.page>1&&<Link className="text-blue-700 underline" href={href(result.page-1)}>Trang trước</Link>}<span>Trang {result.page} / {pages}</span>{result.page<pages&&<Link className="text-blue-700 underline" href={href(result.page+1)}>Trang sau</Link>}</nav>
      </>}
      <p className="text-xs text-slate-500 leading-relaxed">Nguồn: <a href="https://docs.overturemaps.org/attribution/" className="underline" target="_blank" rel="noreferrer">Overture Maps Foundation · Places</a>, bản 16/12/2026, <a href="https://cdla.dev/permissive-2-0/" className="underline" target="_blank" rel="noreferrer">CDLA-Permissive-2.0</a>. Dữ liệu theo bản phát hành, không quét Google trực tiếp. Phân vùng theo địa chỉ hoặc khoảng cách (không phải ranh giới hành chính); số và tình trạng hoạt động chưa được xác minh. Chỉ lưu vào danh bạ những khách bạn chọn.</p>
  </section>;
}
