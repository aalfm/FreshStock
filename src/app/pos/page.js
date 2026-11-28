import { requirePageAuth } from "@/lib/pageAuth";
import PosClient from "@/components/PosClient";

export default async function PosPage() {
  const user = await requirePageAuth(["kasir"]);
  return <PosClient user={user} />;
}
