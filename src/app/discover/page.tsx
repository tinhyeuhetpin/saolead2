import Link from "next/link";
import { requireActor } from "../../lib/auth";
import { SearchHistory } from "../../features/discovery/search-history";
import { getRecentSearchSessions, restoreSearchSession } from "../../features/discovery/actions";
import { IntakeForm } from "../../features/contact-intake/form";
import { DirectorySearch } from "../../features/open-directory/search";
import { parseDirectoryFilters, searchOpenDirectory } from "../../features/open-directory/repository";
import { LiveSearchForm } from "../../features/discovery/live-search-form";
import { industries,locations } from "../../features/discovery/query";

export const maxDuration = 60;

export default async function Discover({ searchParams }: { searchParams: Promise<Record<string,string | string[] | undefined>> }) {
  const actor=await requireActor();
  const p=await searchParams;
  const session=typeof p.session==="string"?p.session:undefined;
  const tab=p.source==="open"?"open":p.source==="manual"?"manual":"live";
  const filters=parseDirectoryFilters(p);
  const [history,archived,result]=await Promise.all([getRecentSearchSessions(8),session?restoreSearchSession(session):Promise.resolve(null),tab==="open"?searchOpenDirectory(filters,actor.workspaceId):Promise.resolve(null)]);
  const configured=process.env.PLACES_TRANSPORT==="direct-google"?Boolean(process.env.GOOGLE_MAPS_API_KEY):Boolean(process.env.RAPIDAPI_KEY && (!process.env.RAPIDAPI_HOST || process.env.RAPIDAPI_HOST==="google-map-places-new-v2.p.rapidapi.com"));
  const initialLocation=locations.find(l=>l===(archived?.location??p.location));
  const initialIndustry=industries.find(i=>i===(archived?.industry??p.industry));
  return <div className="space-y-5">
    <header className="flex flex-wrap justify-between gap-3"><div><h1 className="text-3xl font-bold tracking-tight">Tìm khách hàng</h1><p className="mt-2 text-sm text-slate-500">Khám phá, kiểm tra thông tin liên hệ và lưu khách tiềm năng vào CRM.</p></div><Link href="/leads" className="btn-secondary">Khách hàng đã lưu</Link></header>
    <nav className="flex gap-1 rounded-lg bg-slate-100 p-1 overflow-x-auto" aria-label="Nguồn tìm kiếm">{[{id:"live",name:"Google Maps trực tiếp",href:"/discover"},{id:"open",name:"Dữ liệu mở (bổ sung)",href:"/discover?source=open"},{id:"manual",name:"Nhập danh sách",href:"/discover?source=manual"}].map(t=><Link key={t.id} href={t.href} aria-current={tab===t.id?"page":undefined} className={"rounded-md px-4 py-2 text-sm font-medium whitespace-nowrap "+(tab===t.id?"bg-white text-blue-700 shadow-sm":"text-slate-600 hover:text-slate-900")}>{t.name}</Link>)}</nav>
    {tab==="live"&&<>
      {session&&<section className="card p-4 text-sm"><h2 className="font-semibold">Lượt tìm kiếm trước</h2><p className="text-slate-500 mt-1">Kết quả trực tiếp không lưu toàn bộ nội dung; dùng lại bộ lọc bên dưới để quét mới. Không tự gọi API.</p>{archived?.results?.length?<details className="mt-2"><summary className="cursor-pointer">Xem kết quả cũ (chỉ đọc)</summary><div className="divide-y mt-2">{archived.results.map(r=><p className="py-2" key={r.externalId}>{r.name} · {r.address}</p>)}</div></details>:null}</section>}
      <LiveSearchForm configured={configured} initialLocation={initialLocation} initialIndustry={initialIndustry}/>
      <SearchHistory sessions={history} currentSessionId={session}/>
    </>}
    {tab==="open"&&result&&<DirectorySearch filters={filters} result={result} saveError={typeof p.saveError==="string"?p.saveError:undefined}/>}
    {tab==="manual"&&<><Link href="/leads/new" className="btn">+ Nhập một khách hàng</Link><IntakeForm/></>}
  </div>;
}
