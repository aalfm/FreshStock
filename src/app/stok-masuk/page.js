import { requirePageAuth } from "@/lib/pageAuth";
import StokMasukClient from "@/components/StokMasukClient";

export default async function StokMasukPage() {
  const user = await requirePageAuth(["admin"]);
  return <StokMasukClient user={user} />;
}
