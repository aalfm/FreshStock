import { redirect } from "next/navigation";
import { requirePageAuth } from "@/lib/pageAuth";

export default async function ProdukManagementRedirectPage() {
  await requirePageAuth(["admin"]);
  redirect("/produk");
}
