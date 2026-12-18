import { redirect } from "next/navigation";
import { requireActor } from "../../lib/auth";

export default async function OutreachPage() {
  await requireActor();
  redirect("/leads");
}
