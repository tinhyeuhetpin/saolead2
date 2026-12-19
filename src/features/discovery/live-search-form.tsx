"use client";
import Link from "next/link";
import { Fragment, useActionState, useState, useTransition } from "react";
import { liveSearch,livePlaceDetails,saveLiveContact } from "./live-search";
import type { LiveState,LiveDetail } from "./live-types";
import { industries,locations } from "./query";
import { diagnosticsMessage,preferredQuota } from "./diagnostics";
import { ContactPhone } from "../../components/contact-phone";

const initial:LiveState={results:[]};
const statusNames = {NEW:"Khách mới",CRM:"Đã lưu CRM",INBOX:"Đã có trong Inbox",REJECTED:"Đã loại",SEEN_BEFORE:"Đã xem"};
export function LiveSearchForm({configured,initialLocation,initialIndustry}:{configured:boolean;initialLocation?:string;initialIndustry?:string}) {
  const [state,action,pending]=useActionState(liveSearch,initial);
  const [location,setLocation]=useState(initialLocation||"Đức Trọng");
  const [industry,setIndustry]=useState(initialIndustry||"Vật tư nông nghiệp");
  const [keyword,setKeyword]=useState("");
  const [maxResults,setMaxResults]=useState("20");
  const [expanded,setExpanded]=useState("");
  const [cache,setCache]=useState<Record<string,LiveDetail>>({});
  const [busy,setBusy]=useState("");
  const [confirmed,setConfirmed]=useState<Record<string,boolean>>({});
  const [saved,setSaved]=useState<Record<string,string>>({});
  const [errors,setErrors]=useState<Record<string,string>>({});
  const [,startTransition]=useTransition();
  const quota=preferredQuota(state.diagnostics?.quota??null);
  const keyFor=(id:string)=>state.sessionId+":"+id;
  const sameSearch=state.location===location&&state.industry===industry&&state.keyword===keyword.trim()&&state.maxResults===Number(maxResults);
  const detail=(id:string)=>{
    const key=keyFor(id);
    if(expanded===key){setExpanded("");return;}
    setExpanded(key);
    if(cache[key]?.details || busy)return;
    if(!state.sessionId)return;
    setBusy(key);
    startTransition(async()=>{
      try {const info=await livePlaceDetails({sessionId:state.sessionId!,externalId:id});setCache(c=>({...c,[key]:info}));}
      catch{setCache(c=>({...c,[key]:{error:"Không lấy được thông tin. Hãy thử lại."}}));}
      finally{setBusy("");}
    });
  };
  const save=(id:string)=>{
    const key=keyFor(id), proof=cache[key]?.proof;
    if(!proof||!confirmed[key]||busy)return;
    setBusy(key);
    startTransition(async()=>{
      try{const result=await saveLiveContact({proof,permission:true});if(result.id)setSaved(s=>({...s,[id]:result.id!}));else setErrors(e=>({...e,[key]:result.error||"Chưa lưu được."}));}
      catch{setErrors(e=>({...e,[key]:"Chưa lưu được. Hãy thử lại."}));}
      finally{setBusy("");}
    });
  };
  return <div className="space-y-4">
    <section className="card p-5 space-y-4">
      <div className="flex items-start justify-between gap-3 flex-wrap"><div><h2 className="text-xl font-semibold">Tìm khách hàng mới</h2><p className="text-sm text-slate-500 mt-1">Quét trực tiếp Google Maps qua RapidAPI theo khu vực và ngành nghề, không tìm trong danh bạ đã lưu.</p></div><span className={configured?"rounded-full bg-emerald-50 text-emerald-800 px-3 py-1 text-xs":"rounded-full bg-amber-50 text-amber-900 px-3 py-1 text-xs"}>{configured?"API đã cấu hình":"Chưa cấu hình API"}</span></div>
      {!configured&&<p className="rounded-lg border border-amber-200 bg-amber-50 text-amber-900 text-sm p-3" role="alert">Cần thêm RAPIDAPI_KEY trong Environment Variables của Vercel và triển khai lại. Không có dữ liệu trực tiếp khi chưa có khóa.</p>}
      <form action={action} className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-[1fr_1.3fr_1.5fr_110px]">
          <div><label className="label" htmlFor="live-location">Khu vực</label><select id="live-location" name="location" value={location} onChange={e=>setLocation(e.target.value)}>{locations.map(a=><option key={a}>{a}</option>)}</select></div>
          <div><label className="label" htmlFor="live-industry">Ngành nghề</label><select id="live-industry" name="industry" value={industry} onChange={e=>setIndustry(e.target.value)}>{industries.map(a=><option key={a}>{a}</option>)}</select></div>
          <div><label className="label" htmlFor="live-keyword">Từ khóa bổ sung (tùy chọn)</label><input id="live-keyword" name="keyword" placeholder="Ví dụ: Liên Nghĩa, phân bón..." value={keyword} onChange={e=>setKeyword(e.target.value)} maxLength={80}/></div>
          <div><label className="label" htmlFor="live-limit">Số kết quả</label><select id="live-limit" name="maxResults" value={maxResults} onChange={e=>setMaxResults(e.target.value)}><option value="10">10</option><option value="20">20</option></select></div>
        </div>
        <div className="flex flex-wrap gap-3 items-center">
          <button type="submit" name="actionType" value="standard" disabled={!configured||pending||!!busy} className="btn disabled:opacity-50">{pending?"Đang tìm...":"Tìm khách hàng (Google Maps)"}</button>
          <button type="submit" name="actionType" value="find_new" disabled={!configured||pending||!!busy} className="btn-secondary disabled:opacity-50">Tìm thêm khách chưa gặp</button>
          <span className="text-xs text-slate-500">1 request tìm cơ bản · tối đa 3 request tìm thêm</span>
        </div>
      </form>
      {pending&&<div className="rounded-md bg-blue-50 p-3 text-blue-800 text-sm" role="status">Đang truy vấn API… Không cần tải lại trang.</div>}
      {state.error&&<p className="rounded-lg bg-red-50 text-red-800 p-3 text-sm" role="alert">{state.error}</p>}
      {state.warning&&<p role="status" className="rounded-lg bg-amber-50 text-amber-900 p-3 text-sm">{state.warning}</p>}
      {state.attempted&&<div className="flex flex-wrap gap-4 text-xs text-slate-500">
        <span>Lượt gọi: {state.requests??0}</span>{quota?.remaining!=null&&<span>Quota còn lại: {quota.remaining}</span>}{state.diagnostics?.durationMs!=null&&<span>Phản hồi API cuối: {(state.diagnostics.durationMs/1000).toFixed(1)} giây</span>}
        {state.diagnostics?.status==="ERROR"&&<span>{diagnosticsMessage(state.diagnostics)}</span>}
      </div>}
    </section>
    {state.attempted&&!state.error&&<section className="card overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 p-4 border-b border-slate-100">
        <div><h2 className="font-semibold text-lg">{state.results.length} kết quả trực tiếp</h2><p className="text-sm text-slate-500">{state.location} · {state.industry}{state.skipped? " · Bỏ qua "+state.skipped+" khách đã gặp":""}{!sameSearch?" · Bộ lọc đã thay đổi; đây là kết quả của lượt trước.":""}</p></div>
        <span className="text-xs font-medium text-slate-500">Google Maps · RapidAPI</span>
      </div>
      {state.results.length===0?<p className="p-6 text-sm text-slate-600">Không có kết quả mới trong lượt quét này. Thử từ khóa khác hoặc nhấn tìm thêm để chuyển sang địa bàn kế tiếp.</p>:<div className="overflow-x-auto"><table className="w-full min-w-[760px] text-left text-sm">
        <thead className="bg-slate-50 text-slate-600"><tr><th scope="col" className="p-3">Doanh nghiệp</th><th scope="col" className="p-3">Địa chỉ</th><th scope="col" className="p-3">Trạng thái</th><th scope="col" className="p-3">Điện thoại / Website</th><th scope="col" className="p-3">Thao tác</th></tr></thead>
        <tbody className="divide-y">{state.results.map(r=>{
          const key=keyFor(r.externalId), info=cache[key], d=info?.details, stored=saved[r.externalId];
          return <Fragment key={r.externalId}><tr className="align-top hover:bg-slate-50">
            <td className="p-3 min-w-44"><p className="font-semibold">{r.name}</p><a className="text-blue-700 text-xs underline mt-1 inline-block" href={"https://www.google.com/maps/search/?api=1&query="+encodeURIComponent(r.name+" "+(r.address??""))+"&query_place_id="+encodeURIComponent(r.externalId)} target="_blank" rel="noreferrer">Mở Google Maps</a></td>
            <td className="p-3 text-slate-600 max-w-72 break-words">{r.address||"Chưa có địa chỉ"}</td>
            <td className="p-3"><span className={"inline-block rounded-full px-2 py-1 text-xs "+(r.discoveryStatus==="NEW"?"bg-emerald-50 text-emerald-800":"bg-slate-100 text-slate-700")}>{stored?"Đã lưu CRM":statusNames[r.discoveryStatus??"NEW"]}</span></td>
            <td className="p-3">{d?<div><ContactPhone phone={d.phone}/>{d.websiteUrl&&<a className="block mt-1 text-xs text-blue-700 underline" href={d.websiteUrl} target="_blank" rel="noreferrer">Mở website</a>}</div>:<span className="text-xs text-slate-500">Xem chi tiết để lấy số</span>}</td>
            <td className="p-3 whitespace-nowrap">{stored?<Link href={"/leads/"+stored} className="text-blue-700 font-medium">Mở khách đã lưu</Link>:<button type="button" disabled={pending||!!busy} className="btn-secondary text-xs disabled:opacity-50" onClick={()=>detail(r.externalId)}>{busy===key?"Đang xử lý...":expanded===key?"Ẩn chi tiết":"Xem chi tiết / lấy SĐT"}</button>}</td>
          </tr>{expanded===key&&<tr><td colSpan={5} className="p-4 bg-blue-50/40"><div className="flex flex-wrap items-start justify-between gap-4">{busy===key&&!info&&<p role="status">Đang tải Place Details… (1 request)</p>}{info?.error&&<p className="text-red-700" role="alert">{info.error} · Ẩn và mở lại để thử.</p>}{d&&<><div className="space-y-1"><p className="font-semibold">{d.name||r.name}</p><p className="text-slate-600 text-xs">{d.address||r.address}</p>{d.rating!=null&&<p className="text-sm">{d.rating} / 5 · {d.reviewCount??0} đánh giá</p>}<ContactPhone phone={d.phone}/>{d.websiteUrl&&<a href={d.websiteUrl} target="_blank" rel="noreferrer" className="text-blue-700 underline text-xs">Website</a>}</div><div className="max-w-md space-y-2">{!stored&&r.discoveryStatus!=="CRM"&&info?.proof&&<><label className="flex gap-2 text-sm items-start"><input type="checkbox" className="w-auto mt-0.5" checked={!!confirmed[key]} onChange={e=>setConfirmed(c=>({...c,[key]:e.target.checked}))}/>Tôi xác nhận nguồn cho phép lưu thông tin này vào CRM.</label><button type="button" disabled={!confirmed[key]||!!busy} onClick={()=>save(r.externalId)} className="btn disabled:opacity-50">{busy===key?"Đang lưu...":"+ Lưu khách vào CRM"}</button></>}{stored&&<Link className="text-blue-700 underline" href={"/leads/"+stored}>Đã lưu · Mở hồ sơ</Link>}{errors[key]&&<p role="alert" className="text-red-700 text-xs">{errors[key]}</p>}</div></>}</div></td></tr>}</Fragment>;
        })}</tbody></table></div>}
      <p className="text-xs text-slate-500 p-4 border-t border-slate-100">Kết quả hiện tại từ Google Maps. Chỉ gọi Place Details khi bạn chọn xem; số điện thoại có thể không được cung cấp. Lưu từng khách khi có quyền sử dụng, không tự động nhập hàng loạt. Bản ghi chưa xác minh.</p>
    </section>}
  </div>;
}
