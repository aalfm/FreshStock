import { redirect } from "next/navigation";
import { requirePageAuth } from "@/lib/pageAuth";

export default async function RiwayatTransaksiRedirectPage() {
  await requirePageAuth(["admin", "kasir"]);
  redirect("/transaksi");
}
