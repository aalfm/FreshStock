"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  Package,
  Tags,
  Boxes,
  PackagePlus,
  Users,
  ShoppingCart,
  ReceiptText,
  BarChart3,
  History,
  UserCog,
  Clock,
  LogOut,
  Menu,
  X,
} from "lucide-react";
import FreshStockLogo from "./FreshStockLogo";
import { useToast } from "./ToastProvider";

const MENU_GROUPS = [
  {
    id: "ringkasan",
    label: "Ringkasan",
    items: [
      {
        href: "/dashboard",
        label: "Dashboard",
        icon: LayoutDashboard,
        roles: ["admin"],
      },
      {
        href: "/pos",
        label: "Penjualan / POS",
        icon: ShoppingCart,
        roles: ["kasir"],
      },
    ],
  },
  {
    id: "inventori",
    label: "Stok & Katalog",
    items: [
      {
        href: "/produk",
        label: "Produk",
        icon: Package,
        roles: ["admin"],
      },
      {
        href: "/kategori",
        label: "Kategori",
        icon: Tags,
        roles: ["admin"],
      },
      {
        href: "/inventori",
        label: "Inventori Batch",
        icon: Boxes,
        roles: ["admin"],
      },
      {
        href: "/stok-masuk",
        label: "Stok Masuk",
        icon: PackagePlus,
        roles: ["admin"],
      },
      {
        href: "/riwayat-stok",
        label: "Riwayat Stok",
        icon: History,
        roles: ["admin"],
      },
    ],
  },
  {
    id: "operasional",
    label: "Penjualan & Akses",
    items: [
      {
        href: "/transaksi",
        label: "Riwayat Transaksi",
        icon: ReceiptText,
        roles: ["admin", "kasir"],
      },
      {
        href: "/shift",
        label: "Shift & Rekonsiliasi",
        icon: Clock,
        roles: ["admin", "kasir"],
      },
      {
        href: "/pelanggan",
        label: "Pelanggan",
        icon: Users,
        roles: ["admin"],
      },
      {
        href: "/laporan",
        label: "Laporan",
        icon: BarChart3,
        roles: ["admin"],
      },
      {
        href: "/pengguna",
        label: "Pengguna",
        icon: UserCog,
        roles: ["admin"],
      },
    ],
  },
];

function getInitials(name) {
  const parts = String(name || "U")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return "U";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

export default function AppShell({
  user,
  title,
  description,
  actions,
  children,
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { showToast } = useToast();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => {
    if (!drawerOpen) return;
    function handleKeyDown(e) {
      if (e.key === "Escape") {
        setDrawerOpen(false);
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [drawerOpen]);

  const visibleGroups = MENU_GROUPS.map((group) => ({
    ...group,
    items: group.items.filter((item) => item.roles.includes(user?.peran)),
  })).filter((group) => group.items.length > 0);

  const activeGroup = visibleGroups.find((g) =>
    g.items.some((item) =>
      item.href === "/"
        ? pathname === "/"
        : pathname === item.href || pathname.startsWith(`${item.href}/`)
    )
  );

  async function handleLogout() {
    setLoggingOut(true);
    try {
      const res = await fetch("/api/auth/logout", { method: "POST" });
      if (!res.ok) {
        throw new Error("Gagal keluar dari sistem.");
      }
      showToast("Anda telah keluar dari sistem.", "info");
      router.push("/login");
      router.refresh();
    } catch {
      showToast("Gagal keluar dari sistem.", "error");
    } finally {
      setLoggingOut(false);
    }
  }

  const displayName = user?.nama_lengkap || user?.username || "Pengguna";
  const roleLabel = user?.peran === "admin" ? "Pemilik / Admin" : "Kasir";

  const sidebarContent = (
    <div className="fs-hero-gradient flex h-full flex-col justify-between text-white border-r border-[#0B5D47]/50">
      <div className="flex flex-col min-h-0 flex-1">
        {/* Brand Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/10">
          <Link
            href={user?.peran === "kasir" ? "/pos" : "/dashboard"}
            className="focus-visible:outline-white rounded-[6px]"
            onClick={() => setDrawerOpen(false)}
          >
            <FreshStockLogo
              variant="dark"
              size="md"
              subtitle="Inventori & POS FEFO"
            />
          </Link>
          <button
            type="button"
            onClick={() => setDrawerOpen(false)}
            aria-label="Tutup menu"
            className="lg:hidden rounded-[8px] p-1.5 text-[#CBE5D8] hover:bg-white/10 hover:text-white transition-colors"
          >
            <X className="h-5 w-5" strokeWidth={1.75} />
          </button>
        </div>

        {/* Navigation Groups */}
        <nav
          aria-label="Menu utama"
          className="fs-scrollbar-dark flex-1 overflow-y-auto px-3 py-4 space-y-5"
        >
          {visibleGroups.map((group) => (
            <div key={group.id}>
              {visibleGroups.length > 1 && (
                <p className="px-3 mb-1.5 text-[11px] font-semibold text-[#9BCBB4]/80">
                  {group.label}
                </p>
              )}
              <div className="space-y-0.5">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const active =
                    item.href === "/"
                      ? pathname === "/"
                      : pathname === item.href ||
                        pathname.startsWith(`${item.href}/`);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setDrawerOpen(false)}
                      className={`group relative flex items-center gap-3 rounded-[8px] px-3 py-2 text-[13.5px] transition-colors ${
                        active
                          ? "bg-white/12 text-white font-semibold"
                          : "text-[#D4ECE0]/85 font-medium hover:bg-white/8 hover:text-white"
                      }`}
                    >
                      {active && (
                        <span
                          aria-hidden="true"
                          className="absolute left-0 top-1/2 -translate-y-1/2 h-4 w-[3px] rounded-r bg-[#B7E36A]"
                        />
                      )}
                      <Icon
                        className={`h-4 w-4 shrink-0 transition-colors ${
                          active
                            ? "text-[#B7E36A]"
                            : "text-[#A3D4BC] group-hover:text-white"
                        }`}
                        strokeWidth={1.75}
                      />
                      <span className="truncate">{item.label}</span>
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>
      </div>

      {/* User & Session Footer */}
      <div className="border-t border-white/12 px-4 py-3.5 space-y-3 bg-[#043629]/30">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[6px] bg-[#B7E36A] text-xs font-bold text-[#064E3B]">
            {getInitials(displayName)}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[13px] font-semibold text-white">
              {displayName}
            </p>
            <p className="truncate text-[11px] font-medium text-[#A8D5BF]">
              {roleLabel}
            </p>
          </div>
        </div>
        <div className="space-y-2">
          <Link
            href="/#katalog"
            onClick={() => setDrawerOpen(false)}
            className="flex w-full items-center justify-center rounded-[8px] border border-white/12 px-3 py-1.5 text-xs font-medium text-[#DDF5E8] underline decoration-[#B7E36A]/65 underline-offset-4 hover:bg-white/8 hover:text-white transition-colors"
          >
            Lihat Katalog Publik
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            disabled={loggingOut}
            className="flex w-full items-center justify-center gap-2 rounded-[8px] border border-white/15 bg-white/5 px-3 py-2 text-xs font-semibold text-[#FDECEC] hover:bg-[#D84B45]/25 hover:border-[#F6C1BF]/40 hover:text-white transition-colors disabled:opacity-60"
          >
            <LogOut className="h-3.5 w-3.5" strokeWidth={1.75} />
            <span>{loggingOut ? "Keluar..." : "Keluar"}</span>
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#F7FAF6]">
      {/* Desktop Sidebar */}
      <aside className="no-print hidden lg:block w-[256px] shrink-0 sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile / Tablet Drawer */}
      {drawerOpen && (
        <div className="no-print fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-[#043629]/45 backdrop-blur-[2px]"
            onClick={() => setDrawerOpen(false)}
          />
          <aside className="relative z-10 w-72 max-w-[85vw] h-full shadow-lg">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Topbar */}
        <header className="no-print sticky top-0 z-30 border-b border-[#E0EAE3] bg-white/95 backdrop-blur-sm">
          <div className="flex items-center justify-between gap-4 px-4 py-3.5 sm:px-6 lg:px-8 max-w-[1440px] mx-auto">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setDrawerOpen(true)}
                aria-label="Buka menu navigasi"
                className="lg:hidden fs-btn-secondary p-2 text-[#172B24]"
              >
                <Menu className="h-5 w-5" strokeWidth={1.75} />
              </button>
              <div className="lg:hidden shrink-0">
                <FreshStockLogo
                  variant="light"
                  size="sm"
                  showWordmark={false}
                />
              </div>
              <div className="min-w-0">
                <div className="hidden sm:flex items-center gap-1.5 text-[11px] font-medium text-[#718078] mb-0.5">
                  <span>FreshStock</span>
                  {activeGroup && (
                    <>
                      <span>/</span>
                      <span className="text-[#087F5B] font-semibold">
                        {activeGroup.label}
                      </span>
                    </>
                  )}
                </div>
                <h1 className="truncate text-lg sm:text-[22px] font-bold tracking-[-0.02em] text-[#172B24]">
                  {title}
                </h1>
                {description && (
                  <p className="truncate text-xs sm:text-[13px] text-[#718078]">
                    {description}
                  </p>
                )}
              </div>
            </div>
            {actions && (
              <div className="flex items-center gap-2 shrink-0">{actions}</div>
            )}
          </div>
        </header>

        <main className="flex-1 flex flex-col justify-between px-4 py-5 sm:px-6 sm:py-6 lg:px-8 max-w-[1440px] w-full mx-auto">
          <div className="flex-1">{children}</div>

          {/* Product Footer */}
          <footer className="no-print mt-10 pt-5 border-t border-[#E0EAE3] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-[#718078]">
            <FreshStockLogo
              variant="light"
              size="sm"
              subtitle="Manajemen Batch & Penjualan FEFO"
            />
            <span className="text-[#718078]">
              Metode Alokasi: First Expired, First Out — FreshStock UMKM
            </span>
          </footer>
        </main>
      </div>
    </div>
  );
}
