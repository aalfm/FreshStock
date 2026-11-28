import { requirePageAuth } from "@/lib/pageAuth";
import LaporanClient from "@/components/LaporanClient";

export default async function LaporanPage() {
  const user = await requirePageAuth(["admin"]);
  return <LaporanClient user={user} />;
}
