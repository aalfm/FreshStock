import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

export default async function KatalogPage({ searchParams }) {
  const sp = await searchParams;
  const params = new URLSearchParams();
  if (sp && typeof sp === "object") {
    for (const [key, value] of Object.entries(sp)) {
      if (typeof value === "string" && value.trim()) {
        params.set(key, value);
      }
    }
  }
  const qs = params.toString();
  redirect(qs ? `/?${qs}#katalog` : "/#katalog");
}
