import { expect, it } from "vitest";
import { allowLegacyPlacesWrites } from "./legacy-policy";
it("does not allow legacy Places writes by default", () => {
  expect(allowLegacyPlacesWrites()).toBe(false);
});
