"use client";

import Link from "next/link";
import FreshStockLogo from "./FreshStockLogo";

const SECTION_LINKS = [
  { href: "/#beranda", label: "Beranda" },
  { href: "/#katalog", label: "Katalog Produk" },
  { href: "/#tentang-kami", label: "Tentang Kami" },
];

export default function PublicShell({ user = null, children }) {
  const dashboardHref = user?.peran === "kasir" ? "/pos" : "/dashboard";
  const dashboardLabel =
    user?.peran === "kasir" ? "Masuk Kasir" : "Dashboard Admin";

  return (
    <div className="min-h-screen flex flex-col bg-[#F7FAF6] text-[#172B24]">
      {/* Sticky Minimalist Public Navbar */}
      <header className="sticky top-0 z-40 border-b border-[#E0EAE3] bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <Link href="/" className="shrink-0 rounded-[6px]">
            <FreshStockLogo variant="light" size="md" />
          </Link>

          {/* Right Auth / Role Action */}
          <div className="flex items-center gap-2.5">
            {user ? (
              <>
                <span className="hidden sm:inline text-xs font-medium text-[#718078]">
                  {user.nama_lengkap}
                </span>
                <Link
                  href={dashboardHref}
                  className="fs-btn-primary inline-flex items-center px-3.5 py-2 text-xs sm:text-sm"
                >
                  {dashboardLabel}
                </Link>
              </>
            ) : (
              <Link
                href="/login"
                className="fs-btn-primary inline-flex items-center px-4 py-2 text-xs sm:text-sm"
              >
                Login
              </Link>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1">{children}</main>

      {/* Editorial Product Storefront Footer */}
      <footer className="mt-16 border-t border-[#DCE8DF] bg-white">
        <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 lg:py-12">
          <div className="grid grid-cols-1 items-start gap-8 md:grid-cols-[minmax(0,42fr)_minmax(0,25fr)_minmax(0,33fr)] md:gap-8 lg:gap-12">
            {/* Column 1 — Brand Identity (42%) */}
            <div className="space-y-3.5">
              <Link href="/" className="inline-flex rounded-[6px]">
                <FreshStockLogo
                  variant="light"
                  size="md"
                  subtitle="Katalog & Persediaan Segar UMKM"
                />
              </Link>
              <p className="max-w-sm text-[13px] leading-[1.65] text-[#718078]">
                Informasi katalog produk, harga jual transparan, dan status
                ketersediaan stok yang tersinkron langsung dengan sistem
                inventori FreshStock.
              </p>
            </div>

            {/* Column 2 — Navigasi Publik (25%) */}
            <div>
              <h2 className="text-[13px] font-semibold tracking-[-0.01em] text-[#172B24]">
                Navigasi Publik
              </h2>
              <ul className="mt-3.5 space-y-2.5">
                {SECTION_LINKS.map((item) => (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      className="inline-block text-sm font-medium text-[#718078] transition-colors hover:text-[#087F5B]"
                    >
                      {item.label}
                    </Link>
                  </li>
                ))}
                <li>
                  <Link
                    href={user ? dashboardHref : "/login"}
                    className="inline-block text-sm font-medium text-[#718078] transition-colors hover:text-[#087F5B]"
                  >
                    {user ? dashboardLabel : "Masuk Staf & Admin"}
                  </Link>
                </li>
              </ul>
            </div>

            {/* Column 3 — Informasi Toko (33%) */}
            <div>
              <h2 className="text-[13px] font-semibold tracking-[-0.01em] text-[#172B24]">
                Informasi Toko
              </h2>
              <div className="mt-3.5 space-y-3">
                <div className="space-y-1">
                  <p className="text-sm font-medium text-[#172B24]">
                    FreshStock Market UMKM.
                  </p>
                  <p className="text-[13px] leading-relaxed text-[#718078]">
                    Jam Layanan Toko: Senin–Minggu, 08.00–21.00 WIB.
                  </p>
                </div>
                <p className="text-[13px] leading-[1.6] text-[#718078]">
                  Status ketersediaan pada katalog dihitung otomatis dari batch
                  layak jual yang belum melewati tanggal kedaluwarsa.
                </p>
              </div>
            </div>
          </div>

          {/* Bottom Copyright Divider & Row */}
          <div className="mt-9 flex flex-col items-start justify-between gap-2 border-t border-[#DCE8DF] pt-5 text-xs text-[#718078] sm:flex-row sm:items-center sm:gap-4">
            <p>© 2026 FreshStock. Platform Katalog & Persediaan Segar.</p>
            <p className="sm:text-right">
              Harga katalog tersinkron langsung dengan POS toko.
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
