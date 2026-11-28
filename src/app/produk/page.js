import { requirePageAuth } from "@/lib/pageAuth";
import ProdukClient from "@/components/ProdukClient";

export default async function ProdukPage() {
  const user = await requirePageAuth(["admin"]);
  return <ProdukClient user={user} />;
}
