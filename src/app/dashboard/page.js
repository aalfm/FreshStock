import { requirePageAuth } from "@/lib/pageAuth";
import DashboardClient from "@/components/DashboardClient";

export default async function DashboardPage() {
  const user = await requirePageAuth(["admin"]);
  return <DashboardClient user={user} />;
}
