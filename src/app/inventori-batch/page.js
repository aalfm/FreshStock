import { redirect } from "next/navigation";
import { requirePageAuth } from "@/lib/pageAuth";

export default async function InventoriBatchRedirectPage() {
  await requirePageAuth(["admin"]);
  redirect("/inventori");
}
