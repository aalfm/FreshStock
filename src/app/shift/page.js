import { requirePageAuth } from "@/lib/pageAuth";
import ShiftClient from "@/components/ShiftClient";

export default async function ShiftPage() {
  const user = await requirePageAuth(["admin", "kasir"]);
  return <ShiftClient user={user} />;
}
