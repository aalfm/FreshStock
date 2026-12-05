"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, X } from "lucide-react";
import FreshStockLogo from "./FreshStockLogo";

const NAV_LINKS = [
  { href: "/", label: "Beranda" },
  { href: "/katalog", label: "Katalog Produk" },
  { href: "/tentang-kami", label: "Tentang Kami" },
];

export default function PublicShell({ user = null, children }) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  const dashboardHref = user?.peran === "kasir" ? "/pos" : "/dashboard";
  const dashboardLabel =
    user?.peran === "kasir" ? "Masuk Kasir" : "Dashboard Admin";

  function isActive(href) {
    if (href === "/") return pathname === "/";
    if (href === "/katalog") {
      return pathname === "/katalog" || pathname.startsWith("/produk/");
    }
    return pathname === href || pathname.startsWith(`${href}/`);
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#F7FAF6] text-[#172B24]">
      {/* Sticky Minimalist Public Navbar */}
      <header className="sticky top-0 z-40 border-b border-[#E0EAE3] bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <Link
            href="/"
            className="shrink-0 rounded-[6px]"
            onClick={() => setMobileOpen(false)}
          >
            <FreshStockLogo variant="light" size="md" />
          </Link>

          {/* Desktop Navigation */}
          <nav
            aria-label="Navigasi publik"
            className="hidden md:flex items-center gap-7"
          >
            {NAV_LINKS.map((item) => {
              const active = isActive(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`text-sm transition-colors ${
                    active
                      ? "font-semibold text-[#087F5B] underline decoration-[#087F5B]/60 decoration-2 underline-offset-[6px]"
                      : "font-medium text-[#172B24] hover:text-[#087F5B]"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          {/* Right Auth / Role Action */}
          <div className="flex items-center gap-2.5">
            {user ? (
              <>
                <span className="hidden lg:inline text-xs font-medium text-[#718078]">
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

            <button
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              aria-label={mobileOpen ? "Tutup menu navigasi" : "Buka menu navigasi"}
              aria-expanded={mobileOpen}
              className="md:hidden fs-btn-secondary p-2 text-[#172B24]"
            >
              {mobileOpen ? (
                <X className="h-5 w-5" strokeWidth={1.75} />
              ) : (
                <Menu className="h-5 w-5" strokeWidth={1.75} />
              )}
            </button>
          </div>
        </div>

        {/* Mobile Drawer Navigation */}
        {mobileOpen && (
          <nav
            aria-label="Navigasi seluler"
            className="md:hidden border-t border-[#E0EAE3] bg-white px-4 py-3 space-y-1"
          >
            {NAV_LINKS.map((item) => {
              const active = isActive(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className={`block rounded-[8px] px-3 py-2 text-sm transition-colors ${
                    active
                      ? "bg-[#DDF5E8]/60 font-semibold text-[#087F5B]"
                      : "font-medium text-[#172B24] hover:bg-[#F7FAF6]"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
        )}
      </header>

      {/* Main Content */}
      <main className="flex-1">{children}</main>

      {/* Editorial Product Storefront Footer */}
      <footer className="mt-16 border-t border-[#E0EAE3] bg-white">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-8 md:grid-cols-12">
            <div className="md:col-span-5 space-y-3">
              <FreshStockLogo
                variant="light"
                size="md"
                subtitle="Katalog & Persediaan Segar UMKM"
              />
              <p className="max-w-sm text-sm leading-relaxed text-[#718078]">
                Informasi katalog produk, harga jual transparan, dan status
                ketersediaan stok nyata yang tersinkron langsung dengan sistem
                inventori FreshStock.
              </p>
            </div>

            <div className="md:col-span-3 space-y-3">
              <p className="text-xs font-semibold text-[#172B24]">
                Navigasi Publik
              </p>
              <ul className="space-y-2 text-sm">
                <li>
                  <Link href="/" className="fs-link text-sm font-medium">
                    Beranda
                  </Link>
                </li>
                <li>
                  <Link href="/katalog" className="fs-link text-sm font-medium">
                    Katalog Produk
                  </Link>
                </li>
                <li>
                  <Link
                    href="/tentang-kami"
                    className="fs-link text-sm font-medium"
                  >
                    Tentang Kami
                  </Link>
                </li>
                <li>
                  <Link
                    href={user ? dashboardHref : "/login"}
                    className="fs-link text-sm font-medium"
                  >
                    {user ? dashboardLabel : "Masuk Staf & Admin"}
                  </Link>
                </li>
              </ul>
            </div>

            <div className="md:col-span-4 space-y-3 text-sm text-[#718078]">
              <p className="text-xs font-semibold text-[#172B24]">
                Informasi Toko
              </p>
              <p>FreshStock Market UMKM</p>
              <p>Jam Layanan Toko: Senin - Minggu, 08.00 - 21.00 WIB</p>
              <p className="text-xs leading-relaxed">
                Status ketersediaan pada katalog dihitung otomatis dari batch
                layak jual yang belum melewati tanggal kedaluwarsa.
              </p>
            </div>
          </div>

          <div className="mt-10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 border-t border-[#E0EAE3] pt-6 text-xs text-[#718078]">
            <span>
              © {new Date().getFullYear()} FreshStock. Platform Katalog &
              Persediaan Segar.
            </span>
            <span>Harga katalog tersinkron langsung dengan POS toko.</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
