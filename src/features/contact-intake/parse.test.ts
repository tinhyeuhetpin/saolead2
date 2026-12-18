import { describe, expect, it } from "vitest";
import { identity, parseIntake } from "./parse";
describe("authorized intake", () => {
  it("parses named business rows and empty contacts", () => {
    expect(parseIntake("Mẫu A\tĐức Trọng\tNông nghiệp\t\t").rows).toEqual([{ businessName: "Mẫu A", locationText: "Đức Trọng", industry: "Nông nghiệp", phone: "", websiteUrl: "" }]);
  });
  it("rejects invalid schemes, malformed records and over-limit batches", () => {
    expect(parseIntake("Mẫu A\tĐà Lạt\tCafe\t\tjavascript:alert(1)").errors).toHaveLength(1);
    expect(parseIntake("Mẫu A,Đà Lạt,Cafe").errors).toHaveLength(1);
    expect(parseIntake(Array(101).fill("Mẫu A\tĐà Lạt\tCafe").join("\n")).errors).toHaveLength(1);
  });
  it("compares normalized identity, not shared phone", () => {
    expect(identity({ businessName: "Cà phê A", locationText: "Đà Lạt" })).toBe(identity({ businessName: "CA PHE A", locationText: "Da Lat" }));
    expect(identity({ businessName: "Cà phê A", locationText: "Đà Lạt" })).not.toBe(identity({ businessName: "Cà phê A", locationText: "Đức Trọng" }));
  });
});
