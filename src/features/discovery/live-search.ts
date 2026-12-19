"use server";
import { Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "../../lib/db";
import { requireActor } from "../../lib/auth";
import { normalizeName } from "../../lib/lead";
import { buildTextQuery, buildDiversifiedQuery, areaSubLocalities, searchInputSchema } from "./query";
import { PlacesService, type BusinessSearchResult, type ProviderDiagnostics } from "./provider";
import { diagnosticsFromError, diagnosticsMessage, preferredQuota } from "./diagnostics";
import { resolvePlacesStatus } from "./seen-places";
import { signContact,verifyContact } from "./live-token";
import type { LiveState, LiveDetail } from "./live-types";

const placeId = z.string().regex(/^[A-Za-z0-9_-]{5,200}$/);
const sessionIdSchema=z.string().uuid();
const clean=(v:string|null|undefined,n:number)=>v?.replace(/[\u0000-\u001f\u007f]/g," ").trim().slice(0,n)||null;
const urlSafe=(v:string|null)=>{try {const u=new URL(v||"");return ["https:","http:"].includes(u.protocol)&&!u.username&&!u.password&&u.href.length<=300?u.href:null;}catch{return null;}};
const phoneSafe=(v:string|null)=>v&&/^\+?[\d][\d ().-]{6,30}$/.test(v)?v:null;

async function log(workspaceId:string,diagnostics:ProviderDiagnostics,sessionId?:string) {
  try { await db.providerRequestLog.create({data:{
    workspaceId, searchSessionId:sessionId, transport:diagnostics.transport,operation:diagnostics.operation,status:diagnostics.status,
    errorKind:diagnostics.errorKind,httpStatus:diagnostics.httpStatus,providerCode:diagnostics.providerCode,
    providerMessage:null,durationMs:diagnostics.durationMs,...(diagnostics.quota?{quota:diagnostics.quota as Prisma.InputJsonValue}:{}),
  }}); }catch {/* telemetry must not hide live results */}
}

// Store IDs only (not names/addresses) to recognize already seen businesses.
// A single batched insert and update per search instead of N per-place writes.
async function recordSeen(workspaceId:string, results:BusinessSearchResult[], location:string,industry:string,sessionId:string) {
  if(!results.length)return;
  await db.$transaction(async tx=>{
    const ids=results.map(r=>r.externalId);
    const existing=await tx.discoverySeenPlace.findMany({where:{workspaceId,provider:"google_places",externalId:{in:ids}},select:{externalId:true}});
    if(existing.length) await tx.discoverySeenPlace.updateMany({where:{workspaceId,provider:"google_places",externalId:{in:existing.map(r=>r.externalId)}},data:{seenCount:{increment:1},lastSeenAt:new Date(),lastSearchSessionId:sessionId}});
    const old=new Set(existing.map(r=>r.externalId));
    const newIds=ids.filter(id=>!old.has(id));
    if(newIds.length) await tx.discoverySeenPlace.createMany({data:newIds.map(externalId=>({workspaceId,provider:"google_places",externalId,location,industry,lastSearchSessionId:sessionId})),skipDuplicates:true});
  });
}

export async function liveSearch(previous:LiveState,form:FormData):Promise<LiveState> {
  const actor=await requireActor();
  const parsed=searchInputSchema.safeParse({location:form.get("location"),industry:form.get("industry"),keyword:form.get("keyword")??"",maxResults:form.get("maxResults")});
  if(!parsed.success)return {...previous,error:"Thông tin tìm kiếm không hợp lệ."};
  const input=parsed.data;
  const base={location:input.location,industry:input.industry,keyword:input.keyword,maxResults:input.maxResults,attempted:true};
  const more=form.get("actionType")==="find_new";
  const query=buildTextQuery(input);
  const provider=(()=>{try{return new PlacesService();}catch{return null;}})();
  if(!provider)return {...base,results:[],error:"Cấu hình Places API không hợp lệ."};
  let sessionId:string|undefined, diagnostic:ProviderDiagnostics|undefined, warning:string|undefined;
  const all=new Map<string,BusinessSearchResult>();
  let requests=0, skipped=0, subIndex=0, pageToken:string|null=null, activeQuery:string|undefined;
  try {
    // Reuse an authenticated prior session cursor only for exactly the same criteria.
    if(more && sessionIdSchema.safeParse(previous.sessionId).success) {
      const prior=await db.searchSession.findFirst({where:{id:previous.sessionId,workspaceId:actor.workspaceId,provider:"google_places",query},select:{createdAt:true,searchStats:true,nextPageToken:true}});
      const cursor=prior?.searchStats as {nextSubIndex?:number;activeQuery?:string;maxResults?:number}|null;
      if(prior && cursor?.maxResults===input.maxResults) {
        subIndex=Math.min(areaSubLocalities[input.location].length,Math.max(0,Number(cursor.nextSubIndex)||0));
        if(Date.now()-prior.createdAt.getTime()<10*60_000) {
          pageToken=prior.nextPageToken;
          activeQuery=typeof cursor.activeQuery==="string"?cursor.activeQuery:undefined;
        }
      }
    }
    const limit=more?3:1;
    const locations=areaSubLocalities[input.location];
    let startWithBase=!more || !previous.sessionId || previous.location!==input.location || previous.industry!==input.industry || previous.keyword!==input.keyword || previous.maxResults!==input.maxResults;
    if(more&&subIndex>=locations.length&&!pageToken){subIndex=0;startWithBase=true;}
    let scanned=0;
    for(let i=0;i<limit;i++){
      if(!pageToken){
        if(startWithBase){activeQuery=undefined;startWithBase=false;}
        else if(subIndex<locations.length){activeQuery=buildDiversifiedQuery(input,locations[subIndex++]);}
        else break;
      }
      requests++;
      try {
        const batch=await provider.searchWithPagination({...input,pageToken,customQuery:activeQuery});
        diagnostic=provider.lastDiagnostics?{...provider.lastDiagnostics,providerMessage:null}:undefined;
        pageToken=batch.nextPageToken;
        const fresh=batch.results.filter(r=>placeId.safeParse(r.externalId).success&&!all.has(r.externalId));
        const enriched=await resolvePlacesStatus(actor.workspaceId,fresh,undefined,undefined,true);
        for(const r of enriched){
          scanned++;
          if(more&&r.discoveryStatus!=="NEW"){skipped++;continue;}
          all.set(r.externalId,r);
        }
        // Stop after a usable first batch, or when enough new candidates were found.
        if(!more||all.size>=input.maxResults)break;
        const q=preferredQuota(diagnostic?.quota??null);
        if(q?.remaining==="0"){warning="API đã hết hạn mức. Hiển thị những kết quả đã nhận.";break;}
      }catch(err){
        diagnostic={...diagnosticsFromError(err),providerMessage:null};
        warning=diagnosticsMessage(diagnostic);
        break;
      }
    }
    const results=[...all.values()].slice(0,input.maxResults) as LiveState["results"];
    if(!results.length&&diagnostic?.status==="ERROR"){await log(actor.workspaceId,diagnostic);return {...base,results,requests,skipped,diagnostics:diagnostic,error:warning};}
    // Store only search metadata and Place IDs. Results stay in current browser state.
    const session=await db.searchSession.create({data:{workspaceId:actor.workspaceId,provider:"google_places",query,location:input.location,industry:input.industry,resultCount:results.length,resultPlaceIds:results.map(r=>r.externalId),nextPageToken:pageToken,mode:more?"FIND_NEW":"STANDARD",searchStats:{totalReturned:scanned,newFound:results.length,skippedSeen:skipped,requestsUsed:requests,nextSubIndex:subIndex,maxResults:input.maxResults,activeQuery:activeQuery??null}}});
    sessionId=session.id;
    await Promise.all([recordSeen(actor.workspaceId,results,input.location,input.industry,session.id).catch(()=>{warning=warning??"Không ghi được trạng thái đã xem; kết quả trực tiếp vẫn hiển thị.";}), ...(diagnostic?[log(actor.workspaceId,diagnostic,session.id)]:[])]);
    return {...base,sessionId,results,requests,skipped,warning,diagnostics:diagnostic};
  }catch {
    return {...base,sessionId,results:[],requests,error:"Không thể hoàn tất tìm kiếm hoặc kết nối database. Vui lòng thử lại."};
  }
}

export async function livePlaceDetails(input:{sessionId:string;externalId:string}):Promise<LiveDetail> {
  const actor=await requireActor();
  if(!sessionIdSchema.safeParse(input?.sessionId).success||!placeId.safeParse(input?.externalId).success)return {error:"Điểm kinh doanh không hợp lệ."};
  try {
    const session=await db.searchSession.findFirst({where:{id:input.sessionId,workspaceId:actor.workspaceId,provider:"google_places",resultPlaceIds:{has:input.externalId}},select:{id:true}});
    if(!session)return {error:"Hãy tìm kiếm địa điểm trước."};
    const provider=new PlacesService();
    const d=await provider.getDetails(input.externalId);
    if(d.externalId!==input.externalId)return {error:"Nguồn trả về địa điểm không khớp."};
    if(provider.lastDiagnostics)await log(actor.workspaceId,provider.lastDiagnostics,session.id);
    const details={name:clean(d.name,200),address:clean(d.address,250),phone:phoneSafe(d.phone)??phoneSafe(d.internationalPhone),websiteUrl:urlSafe(d.websiteUrl),rating:d.rating,reviewCount:d.reviewCount,businessStatus:d.businessStatus};
    const proof=details.name?signContact({workspaceId:actor.workspaceId,userId:actor.user.id,sessionId:session.id,externalId:input.externalId,expires:Date.now()+30*60_000,name:details.name,address:details.address,phone:details.phone,websiteUrl:details.websiteUrl}):undefined;
    return {details,proof};
  }catch(e){const d=diagnosticsFromError(e);await log(actor.workspaceId,{...d,operation:"details"});return {error:diagnosticsMessage(d)};}
}
export async function saveLiveContact(input:{proof:string;permission:boolean}):Promise<{id?:string;error?:string;alreadySaved?:boolean}> {
  const actor=await requireActor();
  if(input?.permission!==true)return {error:"Cần xác nhận có quyền lưu dữ liệu của nguồn."};
  const contact=verifyContact(input.proof,actor.workspaceId,actor.user.id);
  if(!contact)return {error:"Chi tiết đã hết hạn hoặc không hợp lệ. Hãy xem lại thông tin."};
  const session=await db.searchSession.findFirst({where:{id:contact.sessionId,workspaceId:actor.workspaceId,provider:"google_places",resultPlaceIds:{has:contact.externalId}},select:{industry:true,location:true}});
  if(!session)return {error:"Phiên tìm kiếm không hợp lệ."};
  for(let retry=0;retry<3;retry++) {
    try {
      const result=await db.$transaction(async tx=>{
        const existing=await tx.lead.findFirst({where:{workspaceId:actor.workspaceId,sourceExternalId:contact.externalId},select:{id:true,archivedAt:true}});
        if(existing)return existing.archivedAt?{error:"Khách này đã được lưu trữ trước đó."}:{id:existing.id,alreadySaved:true};
        const created=await tx.lead.create({data:{workspaceId:actor.workspaceId, ownerUserId:actor.user.id,businessName:contact.name,businessNameNormalized:normalizeName(contact.name),industry:session.industry,locationText:contact.address??session.location,phone:contact.phone,websiteUrl:contact.websiteUrl,sourceType:"google_places_user_confirmed",sourceExternalId:contact.externalId,notes:"Nguồn: Google Maps qua Places API; người dùng xác nhận quyền lưu. Thông tin liên hệ cần xác minh."},select:{id:true}});
        return {id:created.id};
      },{isolationLevel:Prisma.TransactionIsolationLevel.Serializable});
      revalidatePath("/leads");revalidatePath("/");return result;
    }catch(e){if(e instanceof Prisma.PrismaClientKnownRequestError&&e.code==="P2034"&&retry<2)continue;return {error:"Chưa lưu được khách hàng. Hãy thử lại."};}
  }
  return {error:"Chưa lưu được khách hàng."};
}
