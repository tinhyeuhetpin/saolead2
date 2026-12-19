import Link from "next/link";
import { requireActor } from "../../lib/auth";
import { SearchHistory } from "../../features/discovery/search-history";
import { getRecentSearchSessions, restoreSearchSession } from "../../features/discovery/actions";
import { IntakeForm } from "../../features/contact-intake/form";
import { DirectorySearch } from "../../features/open-directory/search";
import { parseDirectoryFilters, searchOpenDirectory } from "../../features/open-directory/repository";
import { areas, categories } from "../../features/contact-intake/parse";

export default async function Discover({ searchParams }: { searchParams: Promise<Record<string,string | string[] | undefined>> }) {
  const actor = await requireActor();
  const p = await searchParams;
  const session = typeof p.session === "string" ? p.session : undefined;
  const filters = parseDirectoryFilters(p);
  const [history, archived, result] = await Promise.all([getRecentSearchSessions(10), session ? restoreSearchSession(session) : Promise.resolve(null), searchOpenDirectory(filters, actor.workspaceId)]);
  return <div className="space-y-5">
    <header className="flex flex-wrap justify-between gap-3"><div><h1 className="text-3xl font-bold tracking-tight">Tìm khách hàng</h1><p className="mt-2 text-sm text-slate-500">Tập trung doanh nghiệp địa phương, lưu thông tin có quyền sử dụng và liên hệ thủ công.</p></div><Link href="/leads/new" className="btn">+ Nhập một khách hàng</Link></header>
    <DirectorySearch filters={filters} result={result} saveError={typeof p.saveError==="string"?p.saveError:undefined}/>
    <section className="card p-5 space-y-4"><h2 className="font-semibold">Tìm trong danh bạ hiện có</h2><form method="get" action="/leads" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-[1fr_1fr_1fr_auto] items-end">
      <div><label className="label" htmlFor="area">Khu vực</label><select id="area" name="area"><option value="">Tất cả</option>{areas.map(a => <option key={a}>{a}</option>)}</select></div>
      <div><label className="label" htmlFor="industry">Ngành</label><input id="industry" name="industry" list="discover-industries" placeholder="Chọn hoặc nhập ngành"/><datalist id="discover-industries">{categories.map(c => <option key={c} value={c}/>)}</datalist></div>
      <div><label className="label" htmlFor="q">Tên/SĐT</label><input id="q" name="q" placeholder="Tên doanh nghiệp"/></div><button className="btn">Tìm trong danh bạ</button>
    </form></section>
    <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900"><strong>Quét nguồn Places tạm dừng.</strong> Google/RapidAPI: chưa xác nhận quyền lưu dữ liệu và hạn mức nhà cung cấp. Có thể nhập danh sách có quyền sử dụng ngay; không phát sinh request Places.</div>
    <IntakeForm/>
    <SearchHistory sessions={history} currentSessionId={session}/>
    {archived && <section className="card p-5"><h2 className="font-semibold">Kết quả lịch sử (chỉ đọc)</h2><p className="text-xs text-slate-500 mt-1">Nguồn Google Maps · dữ liệu cũ, chưa xác minh. Không gọi lại API.</p><div className="divide-y mt-3">{archived.results.map(r => <div key={r.externalId} className="py-3"><p className="font-medium">{r.name}</p><p className="text-sm text-slate-500">{r.address || "—"}</p></div>)}{!archived.results.length && <p className="text-sm text-slate-500">Không có kết quả lưu.</p>}</div></section>}
    <Link href="/lead-inbox" className="text-sm text-blue-700">Xem kho dữ liệu khám phá cũ</Link>
  </div>;
}
