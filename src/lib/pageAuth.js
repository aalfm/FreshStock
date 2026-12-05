import { redirect } from "next/navigation";
import { getSession } from "./auth";

/**
 * Memastikan halaman hanya dapat diakses oleh pengguna yang sudah login
 * dan memiliki peran yang diizinkan.
 */
export async function requirePageAuth(allowedRoles) {
  const session = await getSession();
  if (!session) {
    redirect("/login");
  }
  if (
    Array.isArray(allowedRoles) &&
    allowedRoles.length > 0 &&
    !allowedRoles.includes(session.peran)
  ) {
    if (session.peran === "kasir") {
      redirect("/pos");
    }
    redirect("/dashboard");
  }
  return session;
}
