import { requirePageAuth } from "@/lib/pageAuth";
import TransaksiClient from "@/components/TransaksiClient";

export default async function TransaksiPage() {
  const user = await requirePageAuth(["admin", "kasir"]);
  return <TransaksiClient user={user} />;
}
