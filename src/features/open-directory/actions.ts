"use server";
import { Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireActor } from "../../lib/auth";
import { db } from "../../lib/db";
import { normalizeName } from "../../lib/lead";
import { release } from "./repository";

export async function saveDirectoryPlace(form: FormData) {
  const actor = await requireActor();
  const id = form.get("placeId");
  if (typeof id !== "string" || !id || id.length > 100) redirect("/discover?source=open&saveError=invalid");
  let destination = "/discover?source=open&saveError=failed";
  for(let attempt=0; attempt<3; attempt++) {
    try {
      destination = await db.$transaction(async tx => {
        const place = await tx.openDirectoryPlace.findFirst({where:{id,sourceRelease:release}});
        if(!place) return "/discover?source=open&saveError=missing";
        const name = normalizeName(place.businessName);
        const location = (place.address ? place.address + (normalizeName(place.address).includes(normalizeName(place.area)) ? "" : " · " + place.area) : place.area).slice(0, 250);
        const existing = await tx.lead.findMany({where:{workspaceId:actor.workspaceId,OR:[
          {sourceType:"authorized_overture",sourceExternalId:place.id},{businessNameNormalized:name}
        ]},select:{id:true,locationText:true,sourceType:true,sourceExternalId:true,archivedAt:true}});
        const match = existing.find(l => (l.sourceType==="authorized_overture" && l.sourceExternalId===place.id) || normalizeName(l.locationText ?? "")===normalizeName(location));
        if(match) return match.archivedAt ? "/discover?source=open&saveError=archived" : "/leads/"+match.id;
        const lead=await tx.lead.create({data:{
          workspaceId:actor.workspaceId,ownerUserId:actor.user.id,businessName:place.businessName,businessNameNormalized:name,
          industry:place.industry,locationText:location,phone:place.phone,websiteUrl:place.websiteUrl,
          sourceType:"authorized_overture",sourceExternalId:place.id,
          notes:["Nguồn: Overture Maps Places (CDLA-Permissive-2.0)", "Bản dữ liệu: "+place.sourceRelease, "GERS ID: "+place.id, "Nhà cung cấp: "+place.sourceProviders, "Phân vùng: "+(place.areaMatch==="address"?"theo địa chỉ":"ước tính theo vị trí"),"Kiểm tra lại địa chỉ, ngành và số điện thoại trước khi liên hệ."].join("\n"),
        },select:{id:true}});
        return "/leads/"+lead.id;
      },{isolationLevel:Prisma.TransactionIsolationLevel.Serializable});
      break;
    } catch(error) {
      if(error instanceof Prisma.PrismaClientKnownRequestError && error.code==="P2034" && attempt<2) continue;
      break;
    }
  }
  revalidatePath("/leads"); revalidatePath("/discover"); revalidatePath("/");
  redirect(destination);
}
