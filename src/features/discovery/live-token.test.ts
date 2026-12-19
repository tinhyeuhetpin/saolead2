import { afterEach, describe, expect, it, vi } from "vitest";
import { signContact,verifyContact } from "./live-token";
const base={workspaceId:"workspace-a",userId:"actor",sessionId:"00000000-0000-4000-8000-000000000001",externalId:"ChIJ_fixture",name:"Fixture business",address:null,phone:null,websiteUrl:null,expires:10000};
describe("live contact proof",()=>{
  afterEach(()=>vi.unstubAllEnvs());
  it("binds contact to actor/workspace and expires",()=>{
    vi.stubEnv("PLACES_CONTACT_SIGNING_KEY","fixture-only-secret");
    const t=signContact(base);
    expect(verifyContact(t,"workspace-a","actor",9999)).toEqual(base);
    expect(verifyContact(t,"workspace-b","actor",9999)).toBeNull();
    expect(verifyContact(t,"workspace-a","other",9999)).toBeNull();
    expect(verifyContact(t,"workspace-a","actor",10001)).toBeNull();
    const [body,sig]=t.split(".");
    const altered=Buffer.from(JSON.stringify({...base,phone:"0900000000"})).toString("base64url");
    expect(verifyContact(altered+"."+sig,base.workspaceId,base.userId,0)).toBeNull();
    expect(verifyContact(body+".invalid",base.workspaceId,base.userId,0)).toBeNull();
  });
});
