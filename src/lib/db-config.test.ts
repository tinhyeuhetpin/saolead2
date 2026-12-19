import { describe, expect, it } from "vitest";
import { resolveDatabaseUrl } from "./db-config";

describe("database URL configuration", () => {
  const standard = "postgresql://fixture:fixture@127.0.0.1:5432/standard";
  const prefixed = "postgresql://fixture:fixture@127.0.0.1:5432/staging";

  it("uses a Neon Marketplace prefixed connection when present", () => {
    expect(resolveDatabaseUrl({ SAOLEAD_DATABASE_URL: prefixed, DATABASE_URL: standard })).toBe(prefixed);
    expect(resolveDatabaseUrl({ SAOLEAD_DATABASE_URL: prefixed })).toBe(prefixed);
  });

  it("keeps the existing DATABASE_URL configuration compatible", () => {
    expect(resolveDatabaseUrl({ DATABASE_URL: standard })).toBe(standard);
  });

  it("ignores a blank prefixed value and does not manufacture a URL", () => {
    expect(resolveDatabaseUrl({ SAOLEAD_DATABASE_URL: " ", DATABASE_URL: standard })).toBe(standard);
    expect(resolveDatabaseUrl({})).toBeUndefined();
  });
});
