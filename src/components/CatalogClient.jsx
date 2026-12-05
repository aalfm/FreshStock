"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { RotateCcw, Search } from "lucide-react";
import PublicShell from "./PublicShell";
import PublicProductCard from "./PublicProductCard";
import CustomSelect from "./CustomSelect";
import Pagination from "./Pagination";
import { EmptyState, ErrorState, LoadingState } from "./DataState";
import { paginateItems } from "@/lib/format";

const CATALOG_PAGE_SIZE = 8;

export function CatalogSection({
  initialProducts = [],
  initialCategories = [],
  initialFilters = {},
  embedded = false,
  selectedKategori = undefined,
  onKategoriChange = undefined,
}) {
  const [products, setProducts] = useState(initialProducts);
  const [categories, setCategories] = useState(initialCategories);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const [search, setSearch] = useState(initialFilters.search || "");
  const [internalKategori, setInternalKategori] = useState(
    initialFilters.kategori ? String(initialFilters.kategori) : ""
  );
  const kategori =
    selectedKategori !== undefined ? String(selectedKategori) : internalKategori;
  const setKategori = (val) => {
    const next = String(val || "");
    if (onKategoriChange) onKategoriChange(next);
    if (selectedKategori === undefined) setInternalKategori(next);
  };

  const [ketersediaan, setKetersediaan] = useState(
    initialFilters.ketersediaan || ""
  );
  const [minHarga, setMinHarga] = useState(initialFilters.minHarga || "");
  const [maxHarga, setMaxHarga] = useState(initialFilters.maxHarga || "");
  const [sort, setSort] = useState(initialFilters.sort || "default");
  const [page, setPage] = useState(1);

  const didMountRef = useRef(false);
  const abortRef = useRef(null);

  const buildQueryString = useCallback(() => {
    const params = new URLSearchParams();
    if (search.trim()) params.set("search", search.trim());
    if (kategori) params.set("kategori", kategori);
    if (ketersediaan) params.set("ketersediaan", ketersediaan);
    if (minHarga !== "") params.set("min_harga", minHarga);
    if (maxHarga !== "") params.set("max_harga", maxHarga);
    if (sort && sort !== "default") params.set("sort", sort);
    return params.toString();
  }, [search, kategori, ketersediaan, minHarga, maxHarga, sort]);

  const priceRangeInvalid =
    minHarga !== "" &&
    maxHarga !== "" &&
    Number.isFinite(Number(minHarga)) &&
    Number.isFinite(Number(maxHarga)) &&
    Number(minHarga) > Number(maxHarga);

  const fetchCatalog = useCallback(async () => {
    if (priceRangeInvalid) {
      setError("Harga maksimum tidak boleh lebih kecil dari harga minimum.");
      return;
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setLoading(true);
    setError("");
    try {
      const qs = buildQueryString();
      const targetUrl = qs ? `/api/public/katalog?${qs}` : "/api/public/katalog";
      const baseBrowserPath = embedded ? "/" : "/katalog";
      const browserUrl = qs ? `${baseBrowserPath}?${qs}` : baseBrowserPath;
      if (typeof window !== "undefined") {
        const hash = embedded ? "#katalog" : "";
        window.history.replaceState(null, "", `${browserUrl}${hash}`);
      }

      const res = await fetch(targetUrl, { signal: controller.signal });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "Gagal memuat katalog produk.");
      }
      setProducts(json.data || []);
      setPage(1);
      if (Array.isArray(json.categories)) {
        setCategories(json.categories);
      }
    } catch (err) {
      if (err.name === "AbortError") return;
      setError(err.message);
    } finally {
      if (abortRef.current === controller) {
        setLoading(false);
      }
    }
  }, [buildQueryString, priceRangeInvalid, embedded]);

  useEffect(() => {
    if (!didMountRef.current) {
      didMountRef.current = true;
      return;
    }
    const timer = setTimeout(
      () => {
        fetchCatalog();
      },
      search || minHarga || maxHarga ? 250 : 0
    );
    return () => {
      clearTimeout(timer);
      abortRef.current?.abort();
    };
  }, [fetchCatalog, search, minHarga, maxHarga]);

  function resetFilters() {
    setSearch("");
    setKategori("");
    setKetersediaan("");
    setMinHarga("");
    setMaxHarga("");
    setSort("default");
    setError("");
  }

  const hasFilters = Boolean(
    search.trim() ||
      kategori ||
      ketersediaan ||
      minHarga !== "" ||
      maxHarga !== "" ||
      (sort && sort !== "default")
  );

  const { items: pagedProducts, pagination: productPagination } = paginateItems(
    products,
    page,
    CATALOG_PAGE_SIZE
  );

  function handlePageChange(nextPage) {
    setPage(nextPage);
    if (typeof document !== "undefined") {
      document.getElementById("katalog")?.scrollIntoView({ behavior: "smooth" });
    }
  }

  return (
    <section
      id="katalog"
      className={
        embedded
          ? "mx-auto max-w-7xl px-4 pt-14 sm:px-6 lg:px-8"
          : "mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8"
      }
    >
      {/* Page Heading */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 border-b border-[#E0EAE3] pb-5">
        <div>
          <p className="text-xs font-semibold text-[#087F5B]">
            Etalase Publik FreshStock
          </p>
          <h2 className="mt-1 text-xl font-bold tracking-[-0.02em] text-[#172B24] sm:text-2xl">
            Katalog Produk
          </h2>
          <p className="mt-1 text-sm text-[#718078]">
            Cari produk, bandingkan harga jual, dan cek status ketersediaan
            terkini dari stok layak jual toko.
          </p>
        </div>
        <p className="fs-tabular shrink-0 text-xs font-medium text-[#718078]">
          Menampilkan {products.length} produk
        </p>
      </div>

      {/* Unified Filter Bar */}
      <div
        aria-label="Filter dan pencarian katalog"
        className="mt-6 fs-card p-4"
      >
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-12">
            {/* Search */}
            <div className="lg:col-span-3">
              <label
                htmlFor="catalog-search"
                className="mb-1 block text-[11.5px] font-semibold text-[#718078]"
              >
                Cari Produk
              </label>
              <div className="relative">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#718078]"
                  strokeWidth={1.75}
                />
                <input
                  id="catalog-search"
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Cari nama produk..."
                  className="fs-input fs-filter-control w-full pl-9 pr-3"
                />
              </div>
            </div>

            {/* Category */}
            <div className="lg:col-span-2">
              <label
                htmlFor="catalog-category"
                className="mb-1 block text-[11.5px] font-semibold text-[#718078]"
              >
                Kategori
              </label>
              <CustomSelect
                id="catalog-category"
                size="compact"
                value={kategori}
                onChange={setKategori}
                ariaLabel="Filter kategori"
                placeholder="Semua Kategori"
                options={[
                  { value: "", label: "Semua Kategori" },
                  ...categories.map((cat) => ({
                    value: String(cat.id_kategori),
                    label: cat.nama_kategori,
                  })),
                ]}
              />
            </div>

            {/* Availability */}
            <div className="lg:col-span-2">
              <label
                htmlFor="catalog-availability"
                className="mb-1 block text-[11.5px] font-semibold text-[#718078]"
              >
                Ketersediaan
              </label>
              <CustomSelect
                id="catalog-availability"
                size="compact"
                value={ketersediaan}
                onChange={setKetersediaan}
                ariaLabel="Filter ketersediaan"
                placeholder="Semua Status"
                options={[
                  { value: "", label: "Semua Status" },
                  { value: "tersedia", label: "Tersedia" },
                  { value: "terbatas", label: "Stok Terbatas" },
                  { value: "habis", label: "Stok Habis" },
                ]}
              />
            </div>

            {/* Price Range */}
            <div className="sm:col-span-2 lg:col-span-3">
              <span className="mb-1 block text-[11.5px] font-semibold text-[#718078]">
                Rentang Harga (Rp)
              </span>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="number"
                  min="0"
                  step="500"
                  value={minHarga}
                  onChange={(e) => setMinHarga(e.target.value)}
                  placeholder="Min harga"
                  aria-label="Harga minimum"
                  aria-invalid={priceRangeInvalid || undefined}
                  className="fs-input fs-filter-control fs-tabular w-full px-2.5"
                />
                <input
                  type="number"
                  min="0"
                  step="500"
                  value={maxHarga}
                  onChange={(e) => setMaxHarga(e.target.value)}
                  placeholder="Max harga"
                  aria-label="Harga maksimum"
                  aria-invalid={priceRangeInvalid || undefined}
                  className="fs-input fs-filter-control fs-tabular w-full px-2.5"
                />
              </div>
              {priceRangeInvalid && (
                <p role="alert" className="mt-1 text-[11px] font-medium text-[#B9322D]">
                  Max harus ≥ Min harga.
                </p>
              )}
            </div>

            {/* Sort */}
            <div className="lg:col-span-2">
              <label
                htmlFor="catalog-sort"
                className="mb-1 block text-[11.5px] font-semibold text-[#718078]"
              >
                Urutkan
              </label>
              <CustomSelect
                id="catalog-sort"
                size="compact"
                value={sort}
                onChange={setSort}
                ariaLabel="Urutkan produk"
                options={[
                  { value: "default", label: "Urutan Default" },
                  { value: "harga_asc", label: "Harga: Terendah - Tertinggi" },
                  { value: "harga_desc", label: "Harga: Tertinggi - Terendah" },
                  { value: "nama_asc", label: "Nama: A - Z" },
                  { value: "nama_desc", label: "Nama: Z - A" },
                ]}
              />
            </div>
          </div>

          {hasFilters && (
            <div className="mt-3 flex items-center justify-between border-t border-[#F1F6F2] pt-3">
              <span className="text-xs text-[#718078]">
                Filter aktif diterapkan pada daftar katalog.
              </span>
              <button
                type="button"
                onClick={resetFilters}
                className="fs-btn-secondary inline-flex h-[32px] items-center gap-1.5 px-3 text-xs text-[#718078]"
              >
                <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.75} />
                <span>Reset Filter</span>
              </button>
            </div>
          )}
        </div>

        {/* Product Grid Area */}
        <div className="mt-6">
          {loading ? (
            <LoadingState rows={6} />
          ) : error ? (
            <ErrorState message={error} onRetry={fetchCatalog} />
          ) : products.length === 0 ? (
            <EmptyState
              title="Tidak ada produk yang sesuai"
              description="Coba ubah kata kunci pencarian, pilih kategori lain, atau perluas rentang harga."
              action={
                hasFilters && (
                  <button
                    type="button"
                    onClick={resetFilters}
                    className="fs-btn-secondary px-4 py-2 text-sm"
                  >
                    Tampilkan Semua Produk
                  </button>
                )
              }
            />
          ) : (
            <>
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {pagedProducts.map((product) => (
                  <PublicProductCard key={product.id_produk} product={product} />
                ))}
              </div>
              {productPagination.total_pages > 1 && (
                <div className="fs-card mt-6 overflow-hidden">
                  <Pagination
                    pagination={productPagination}
                    onPageChange={handlePageChange}
                  />
                </div>
              )}
            </>
          )}
        </div>
    </section>
  );
}

export default function CatalogClient({
  user = null,
  initialProducts = [],
  initialCategories = [],
  initialFilters = {},
}) {
  return (
    <PublicShell user={user}>
      <CatalogSection
        initialProducts={initialProducts}
        initialCategories={initialCategories}
        initialFilters={initialFilters}
      />
    </PublicShell>
  );
}
