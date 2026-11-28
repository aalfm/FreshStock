import { requirePageAuth } from "@/lib/pageAuth";
import PenggunaClient from "@/components/PenggunaClient";

export default async function PenggunaPage() {
  const user = await requirePageAuth(["admin"]);
  return <PenggunaClient user={user} />;
}
