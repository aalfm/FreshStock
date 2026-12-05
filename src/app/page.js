import { getSession } from "@/lib/auth";
import {
  getPublicCatalog,
  getPublicCatalogSummary,
  getPublicCategories,
  validatePublicCatalogParams,
} from "@/lib/publicCatalog";
import PublicHomeClient from "@/components/PublicHomeClient";

export const dynamic = "force-dynamic";

export default async function HomePage({ searchParams }) {
  const sp = await searchParams;
  const rawFilters = {
    search: typeof sp?.search === "string" ? sp.search : "",
    kategori:
      typeof sp?.kategori === "string"
        ? sp.kategori
        : typeof sp?.id_kategori === "string"
        ? sp.id_kategori
        : "",
    ketersediaan:
      typeof sp?.ketersediaan === "string"
        ? sp.ketersediaan
        : typeof sp?.availability === "string"
        ? sp.availability
        : "",
    min_harga: typeof sp?.min_harga === "string" ? sp.min_harga : "",
    max_harga: typeof sp?.max_harga === "string" ? sp.max_harga : "",
    sort: typeof sp?.sort === "string" ? sp.sort : "default",
  };

  const validated = validatePublicCatalogParams(rawFilters);
  const safeFilters = validated.error ? {} : rawFilters;

  const [user, categories, initialProducts, summary] = await Promise.all([
    getSession(),
    getPublicCategories(),
    getPublicCatalog(safeFilters),
    getPublicCatalogSummary(),
  ]);

  const initialClientFilters = validated.error
    ? { sort: "default" }
    : {
        search: validated.filters.search,
        kategori: validated.filters.idKategori
          ? String(validated.filters.idKategori)
          : "",
        ketersediaan: validated.filters.ketersediaan,
        minHarga:
          validated.filters.minHarga !== null
            ? String(validated.filters.minHarga)
            : "",
        maxHarga:
          validated.filters.maxHarga !== null
            ? String(validated.filters.maxHarga)
            : "",
        sort: validated.filters.sort,
      };

  return (
    <PublicHomeClient
      user={user}
      categories={categories}
      initialProducts={initialProducts}
      initialFilters={initialClientFilters}
      summary={summary}
    />
  );
}
