import { requirePageAuth } from "@/lib/pageAuth";
import KategoriClient from "@/components/KategoriClient";

export default async function KategoriPage() {
  const user = await requirePageAuth(["admin"]);
  return <KategoriClient user={user} />;
}
