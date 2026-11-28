import { requirePageAuth } from "@/lib/pageAuth";
import InventoriClient from "@/components/InventoriClient";

export default async function InventoriPage() {
  const user = await requirePageAuth(["admin"]);
  return <InventoriClient user={user} />;
}
