import { describe, expect, it } from "vitest";
import { transform, release } from "./overture-transform.mjs";

function feature(id, name, primary, extra = {}, coordinates = [108.31611,11.69722]) {
  return {type:"Feature",id,geometry:{type:"Point",coordinates},properties:{
    names:{primary:name},taxonomy:{primary},confidence:0.9,
    addresses:[{freeform:"Đức Trọng, Lâm Đồng",country:"VN"}],
    sources:[{dataset:"Fixture",license:"CDLA-Permissive-2.0"}],...extra
  }};
}
describe("Open directory transformation",()=>{
  it("maps agriculture supply, cafe, dental and retail; never invents a phone",()=>{
    const rows=transform([
      feature("a","Vật tư nông nghiệp thử nghiệm","farm"),
      feature("b","Cafe thử nghiệm","cafe",{phones:["+84 900 000 000"]}),
      feature("c","Nha khoa thử nghiệm","dental_clinic",{phones:["invalid"]}),
      feature("d","Tạp hóa thử nghiệm","grocery_store")
    ]);
    expect(rows.map(r=>r.industry)).toEqual(["Vật tư nông nghiệp","Cafe","Nha khoa","Tạp hóa / Bán lẻ"]);
    expect(rows.map(r=>r.hasPhone)).toEqual([false,true,false,false]);
    expect(rows[0].sourceRelease).toBe(release);
    expect(rows[1].phoneSearch).toBe("84900000000");
  });
  it("excludes unlicensed, closed, wrong-area, low-confidence and duplicate records",()=>{
    const good=feature("good","Cafe thử nghiệm","cafe");
    expect(transform([good,good,
      feature("unknown","Missing licence","cafe",{sources:[{dataset:"Unknown"}]}),
      feature("mixed","Mixed licence","cafe",{sources:[{dataset:"Fixture",license:"CDLA-Permissive-2.0"},{dataset:"unknown",license:"other"}]}),
      feature("closed","Closed","cafe",{operating_status:"permanently_closed"}),
      feature("outside","Far away","cafe",{},[106,10]),
      feature("uncertain","Uncertain","cafe",{confidence:0.2}),
    ]).map(r=>r.id)).toEqual(["good"]);
  });
});
