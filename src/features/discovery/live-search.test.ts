import { beforeEach, describe,expect,it,vi } from "vitest";
const mock=vi.hoisted(()=>({search:vi.fn(),details:vi.fn(),findSession:vi.fn(),createSession:vi.fn(),log:vi.fn(),seen:vi.fn(),status:vi.fn(),transaction:vi.fn(),createLead:vi.fn(),findLead:vi.fn(),insertSeen:vi.fn(),updateSeen:vi.fn()}));
vi.mock("../../lib/auth",()=>({requireActor:async()=>({workspaceId:"workspace-a",user:{id:"actor"}})}));
vi.mock("../../lib/db",()=>({db:{
  searchSession:{findFirst:mock.findSession,create:mock.createSession},
  providerRequestLog:{create:mock.log},
  $transaction:mock.transaction,
}}));
vi.mock("./seen-places",()=>({resolvePlacesStatus:mock.status}));
vi.mock("next/cache",()=>({revalidatePath:vi.fn()}));
vi.mock("./provider",async original=>({...await original<typeof import("./provider")>(),PlacesService:class{searchWithPagination=mock.search;getDetails=mock.details;lastDiagnostics=null;}}));
import {liveSearch,livePlaceDetails,saveLiveContact} from "./live-search";
import type { BusinessSearchResult } from "./provider";
const sessionId="00000000-0000-4000-8000-000000000001";
const place=(id:string):BusinessSearchResult=>({provider:"google_places",externalId:id,name:"Fixture",address:"Đức Trọng",type:null,location:null,locationQuality:{distanceKm:null,accepted:true,reason:"MISSING_COORDINATES"}});
function form(type="standard"){const f=new FormData();f.set("location","Đức Trọng");f.set("industry","Vật tư nông nghiệp");f.set("maxResults","20");f.set("keyword","");f.set("actionType",type);return f;}
describe("live RapidAPI search and selective CRM save",()=>{
  beforeEach(()=>{vi.clearAllMocks();vi.stubEnv("PLACES_CONTACT_SIGNING_KEY","test-secret");mock.findSession.mockResolvedValue({id:sessionId,location:"Đức Trọng",industry:"Vật tư nông nghiệp"});mock.createSession.mockResolvedValue({id:sessionId});mock.seen.mockResolvedValue([]);mock.status.mockImplementation(async(_ws,rows)=>rows.map((p:BusinessSearchResult)=>({...p,discoveryStatus:"NEW",inInbox:false})));mock.transaction.mockImplementation(async(work)=>work({discoverySeenPlace:{findMany:mock.seen,createMany:mock.insertSeen,updateMany:mock.updateSeen},lead:{findFirst:mock.findLead,create:mock.createLead}}));mock.findLead.mockResolvedValue(null);mock.createLead.mockResolvedValue({id:"stored-fixture"});mock.details.mockResolvedValue({externalId:"ChIJ_fixture",name:"Fixture",address:"Đức Trọng",phone:"0900000000",internationalPhone:null,websiteUrl:"https://example.com",rating:4,reviewCount:2,businessStatus:"OPERATIONAL"});});
  it("calls live search once and persists only IDs, not provider result content",async()=>{
    mock.search.mockResolvedValue({results:[place("ChIJ_fixture")],nextPageToken:null});
    const r=await liveSearch({results:[]},form());
    expect(r.results).toHaveLength(1);
    expect(mock.search).toHaveBeenCalledOnce();expect(mock.details).not.toHaveBeenCalled();
    const session=mock.createSession.mock.calls[0][0].data;
    expect(session.resultPlaceIds).toEqual(["ChIJ_fixture"]);expect(session.resultsJson).toBeUndefined();
    expect(mock.insertSeen.mock.calls[0][0].data[0].name).toBeUndefined();
  });
  it("uses up to 3 requests, skipping even once-seen and CRM contacts",async()=>{
    mock.search.mockResolvedValue({results:[place("ChIJ_seen"),place("ChIJ_fresh")],nextPageToken:null});
    mock.status.mockImplementation(async(_w,rows)=>rows.map((p:BusinessSearchResult)=>({...p,discoveryStatus:p.externalId==="ChIJ_seen"?"SEEN_BEFORE":"NEW",inInbox:false})));
    const r=await liveSearch({results:[]},form("find_new"));
    expect(r.results.map(p=>p.externalId)).toEqual(["ChIJ_fresh"]);expect(mock.search).toHaveBeenCalledTimes(3);
    expect(mock.status).toHaveBeenCalledWith("workspace-a",expect.any(Array),undefined,undefined,true);
  });
  it("does not fetch details of a place outside the workspace search session",async()=>{
    mock.findSession.mockResolvedValueOnce(null);
    expect(await livePlaceDetails({sessionId,externalId:"ChIJ_fixture"})).toHaveProperty("error");
    expect(mock.details).not.toHaveBeenCalled();
  });
  it("uses one details call and a server proof to save, only after consent",async()=>{
    const d=await livePlaceDetails({sessionId,externalId:"ChIJ_fixture"});
    expect(d.details?.phone).toBe("0900000000");expect(d.proof).toBeTruthy();
    expect(await saveLiveContact({proof:d.proof!,permission:false})).toHaveProperty("error");
    expect(mock.createLead).not.toHaveBeenCalled();
    expect(await saveLiveContact({proof:d.proof!,permission:true})).toEqual({id:"stored-fixture"});
    expect(mock.details).toHaveBeenCalledOnce();
    expect(mock.createLead).toHaveBeenCalledWith(expect.objectContaining({data:expect.objectContaining({workspaceId:"workspace-a",sourceExternalId:"ChIJ_fixture",phone:"0900000000"})}));
  });
});
