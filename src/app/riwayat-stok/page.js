import { requirePageAuth } from "@/lib/pageAuth";
import RiwayatStokClient from "@/components/RiwayatStokClient";

export default async function RiwayatStokPage() {
  const user = await requirePageAuth(["admin"]);
  return <RiwayatStokClient user={user} />;
}
