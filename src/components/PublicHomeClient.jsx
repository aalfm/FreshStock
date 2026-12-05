"use client";

import { useState } from "react";
import PublicShell from "./PublicShell";
import FreshStockMascot from "./FreshStockMascot";
import Pagination from "./Pagination";
import { CatalogSection } from "./CatalogClient";
import { paginateItems } from "@/lib/format";

const CATEGORY_PAGE_SIZE = 7;

const PRINCIPLES = [
  {
    code: "01",
    title: "Standar Pengawasan Kesegaran",
    description:
      "Setiap produk dikelola menggunakan sistem pencatatan batch dengan prioritas produk paling dekat masa simpannya agar kualitas yang sampai ke pelanggan selalu terjaga.",
  },
  {
    code: "02",
    title: "Status Ketersediaan yang Jujur",
    description:
      "Produk yang melewati tanggal layak konsumsi otomatis diblokir dari perhitungan stok tersedia di katalog maupun sistem kasir toko.",
  },
  {
    code: "03",
    title: "Akses Terpisah Publik & Operasional",
    description:
      "Pengunjung dapat menelusuri katalog dan harga tanpa login, sementara pengelola toko dan kasir beroperasi dalam ruang manajemen terproteksi.",
  },
];

export default function PublicHomeClient({
  user = null,
  categories = [],
  initialProducts = [],
  initialFilters = {},
  summary = { total_produk: 0, produk_siap_beli: 0, total_kategori: 0 },
}) {
  const [selectedKategori, setSelectedKategori] = useState(
    initialFilters.kategori ? String(initialFilters.kategori) : ""
  );
  const [categoryPage, setCategoryPage] = useState(1);

  const { items: pagedCategories, pagination: categoryPagination } =
    paginateItems(categories, categoryPage, CATEGORY_PAGE_SIZE);

  function jumpToCatalog(kategoriId = "") {
    setSelectedKategori(String(kategoriId || ""));
    if (typeof document !== "undefined") {
      document.getElementById("katalog")?.scrollIntoView({ behavior: "smooth" });
    }
  }

  return (
    <PublicShell user={user}>
      {/* Section 1: Hero */}
      <section id="beranda" className="border-b border-[#E0EAE3] bg-white">
        <div className="mx-auto grid max-w-7xl grid-cols-1 items-center gap-8 px-4 py-12 sm:px-6 sm:py-16 lg:grid-cols-12 lg:gap-10 lg:px-8">
          <div className="lg:col-span-7 space-y-5">
            <span className="inline-block rounded-[6px] border border-[#B2E6CE] bg-[#DDF5E8]/70 px-3 py-1 text-xs font-semibold text-[#087F5B]">
              Platform Katalog & Ketersediaan Produk UMKM
            </span>

            <h1 className="text-3xl font-extrabold tracking-[-0.03em] text-[#172B24] sm:text-4xl lg:text-[44px] lg:leading-[1.12]">
              Belanja Produk Segar dengan Status Stok yang Selalu Akurat.
            </h1>

            <p className="max-w-2xl text-[15px] leading-relaxed text-[#718078] sm:text-base">
              FreshStock menghubungkan etalase produk publik langsung dengan
              sistem inventori batch toko. Pantau pilihan minuman segar, roti,
              olahan susu, dan camilan beserta harga transparan dan status
              ketersediaan nyata sebelum berkunjung.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <a
                href="#katalog"
                className="fs-btn-primary inline-flex items-center px-5 py-2.5 text-sm"
              >
                Jelajahi Katalog
              </a>
              <a
                href="#tentang-kami"
                className="fs-btn-secondary inline-flex items-center px-5 py-2.5 text-sm"
              >
                Tentang Kami
              </a>
            </div>
          </div>

          <div className="lg:col-span-5 flex items-center justify-center">
            <FreshStockMascot size="hero" />
          </div>
        </div>
      </section>

      {/* Section 2: Product Categories */}
     
      {/* Section 3: Full Interactive Katalog Produk */}
      <CatalogSection
        embedded
        initialProducts={initialProducts}
        initialCategories={categories}
        initialFilters={initialFilters}
        selectedKategori={selectedKategori}
        onKategoriChange={setSelectedKategori}
      />

      {/* Section 4: Tentang Kami & Komitmen FreshStock */}
      <section
        id="tentang-kami"
        className="mx-auto max-w-7xl px-4 pt-14 sm:px-6 lg:px-8 space-y-6"
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 fs-tabular">
          <div className="fs-card p-5 border-l-[3px] border-l-[#159B68]">
            <p className="text-xs font-semibold text-[#718078]">
              Produk Aktif di Katalog
            </p>
            <p className="mt-2 text-3xl font-bold text-[#172B24]">
              {summary.total_produk}
            </p>
          </div>
          <div className="fs-card p-5 border-l-[3px] border-l-[#087F5B]">
            <p className="text-xs font-semibold text-[#718078]">
              Produk Siap Tersedia
            </p>
            <p className="mt-2 text-3xl font-bold text-[#087F5B]">
              {summary.produk_siap_beli}
            </p>
          </div>
          <div className="fs-card p-5 border-l-[3px] border-l-[#B7E36A]">
            <p className="text-xs font-semibold text-[#718078]">
              Kategori Pilihan
            </p>
            <p className="mt-2 text-3xl font-bold text-[#172B24]">
              {summary.total_kategori}
            </p>
          </div>
        </div>

        <div className="fs-card p-6 sm:p-8">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold text-[#087F5B]">
              Tentang FreshStock
            </p>
            <h2 className="mt-1 text-xl font-bold tracking-[-0.02em] text-[#172B24] sm:text-2xl">
              Komitmen Pengelolaan FreshStock
            </h2>
            <p className="mt-1.5 text-sm text-[#718078]">
              Menyatukan kualitas persediaan toko UMKM dengan informasi produk
              yang rapi, jujur, dan selaras dengan kondisi stok nyata.
            </p>
          </div>

          <div className="mt-6 grid grid-cols-1 gap-6 border-t border-[#E0EAE3] pt-6 md:grid-cols-3">
            {PRINCIPLES.map((item) => (
              <div key={item.code} className="space-y-2">
                <span className="fs-tabular inline-block text-xs font-bold text-[#087F5B]">
                  {item.code}
                </span>
                <h3 className="text-[15px] font-semibold text-[#172B24]">
                  {item.title}
                </h3>
                <p className="text-xs leading-relaxed text-[#718078]">
                  {item.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </PublicShell>
  );
}
