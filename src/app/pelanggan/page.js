import { requirePageAuth } from "@/lib/pageAuth";
import PelangganClient from "@/components/PelangganClient";

export default async function PelangganPage() {
  const user = await requirePageAuth(["admin"]);
  return <PelangganClient user={user} />;
}
