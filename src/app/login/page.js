import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import LoginClient from "@/components/LoginClient";

export default async function LoginPage() {
  const session = await getSession();
  if (session) {
    redirect(session.peran === "kasir" ? "/pos" : "/dashboard");
  }
  return <LoginClient />;
}
