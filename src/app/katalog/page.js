import { getSession } from "@/lib/auth";
import {
  getPublicCatalog,
  getPublicCategories,
  validatePublicCatalogParams,
} from "@/lib/publicCatalog";
import CatalogClient from "@/components/CatalogClient";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Katalog Produk — FreshStock",
  description:
    "Jelajahi katalog produk segar UMKM FreshStock lengkap dengan pencarian, filter kategori, ketersediaan, dan harga jual.",
};

export default async function KatalogPage({ searchParams }) {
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

  const [user, categories, initialProducts] = await Promise.all([
    getSession(),
    getPublicCategories(),
    getPublicCatalog(safeFilters),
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
    <CatalogClient
      user={user}
      initialProducts={initialProducts}
      initialCategories={categories}
      initialFilters={initialClientFilters}
    />
  );
}
