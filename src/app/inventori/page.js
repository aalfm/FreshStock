import { requirePageAuth } from "@/lib/pageAuth";
import InventoriClient from "@/components/InventoriClient";

const VALID_STATUS = new Set(["aman", "mendekati", "kedaluwarsa"]);

export default async function InventoriPage({ searchParams }) {
  const user = await requirePageAuth(["admin"]);
  const sp = await searchParams;
  const rawStatus = typeof sp?.status === "string" ? sp.status : "";
  const initialStatus = VALID_STATUS.has(rawStatus) ? rawStatus : "";
  return (
    <InventoriClient
      key={initialStatus}
      user={user}
      initialStatus={initialStatus}
    />
  );
}
