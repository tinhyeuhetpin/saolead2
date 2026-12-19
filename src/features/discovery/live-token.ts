import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";

// Proof of the exact server-fetched contact. Never put API key or token in URL/logs.
const proofSchema = z.object({
  workspaceId:z.string(), userId:z.string(), sessionId:z.string().uuid(),
  externalId:z.string().regex(/^[A-Za-z0-9_-]{5,200}$/), expires:z.number(),
  name:z.string().min(1).max(200), address:z.string().max(250).nullable(),
  phone:z.string().max(32).nullable(), websiteUrl:z.string().max(300).nullable(),
});
export type ContactProof = z.infer<typeof proofSchema>;
const secret = () => process.env.PLACES_CONTACT_SIGNING_KEY || process.env.SAOLEAD_DATABASE_URL || process.env.DATABASE_URL;
function signature(body:string) {
  const key=secret();
  if(!key) throw new Error("Contact signing unavailable");
  return createHmac("sha256",key).update("saolead-live-contact-v1:").update(body).digest();
}
export function signContact(value:ContactProof) {
  const body=Buffer.from(JSON.stringify(proofSchema.parse(value))).toString("base64url");
  return body+"."+signature(body).toString("base64url");
}
export function verifyContact(supplied:unknown, workspaceId:string,userId:string,now=Date.now()):ContactProof|null {
  if(typeof supplied!=="string" || supplied.length>5000) return null;
  try {
    const parts=supplied.split(".");
    if(parts.length!==2) return null;
    const [body,mac]=parts;
    const sig=Buffer.from(mac,"base64url"), expected=signature(body);
    if(sig.length!==expected.length || !timingSafeEqual(sig,expected)) return null;
    const {data,success}=proofSchema.safeParse(JSON.parse(Buffer.from(body,"base64url").toString("utf8")));
    if(!success || data.workspaceId!==workspaceId || data.userId!==userId || data.expires<now) return null;
    return data;
  } catch {return null;}
}
