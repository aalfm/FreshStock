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
  LogOut,
  Menu,
  X,
  Leaf,
} from "lucide-react";
import { useToast } from "./ToastProvider";

const MENU_ITEMS = [
  {
    href: "/",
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
  {
    href: "/transaksi",
    label: "Riwayat Transaksi",
    icon: ReceiptText,
    roles: ["admin", "kasir"],
  },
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
];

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

  const visibleMenu = MENU_ITEMS.filter((item) =>
    item.roles.includes(user?.peran)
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

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-white border-r border-[#E4EAE2]">
      <div>
        {/* Brand */}
        <div className="flex items-center justify-between px-5 py-5 border-b border-[#E4EAE2]">
          <Link href={user?.peran === "kasir" ? "/pos" : "/"} className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-[10px] bg-[#2F7D45] text-white">
              <Leaf className="h-5 w-5" />
            </div>
            <div>
              <span className="block text-base font-bold leading-tight text-[#1F2D23]">
                FreshStock
              </span>
              <span className="block text-[11px] font-medium text-[#68756B]">
                UMKM Makanan & Minuman
              </span>
            </div>
          </Link>
          <button
            type="button"
            onClick={() => setDrawerOpen(false)}
            aria-label="Tutup menu"
            className="lg:hidden rounded-lg p-1.5 text-[#68756B] hover:bg-[#F7F9F5]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Navigation */}
        <nav aria-label="Menu utama" className="p-3 space-y-1">
          {visibleMenu.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === "/"
                ? pathname === "/"
                : pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setDrawerOpen(false)}
                className={`flex items-center gap-3 rounded-[10px] px-3.5 py-2.5 text-sm font-medium transition-colors ${
                  active
                    ? "bg-[#EAF4E8] text-[#2F7D45] font-semibold"
                    : "text-[#68756B] hover:bg-[#F7F9F5] hover:text-[#1F2D23]"
                }`}
              >
                <Icon
                  className={`h-[18px] w-[18px] shrink-0 ${
                    active ? "text-[#2F7D45]" : "text-[#68756B]"
                  }`}
                />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>

      {/* User Footer */}
      <div className="border-t border-[#E4EAE2] p-4">
        <div className="mb-3 rounded-[10px] bg-[#F7F9F5] px-3 py-2.5">
          <p className="truncate text-sm font-semibold text-[#1F2D23]">
            {user?.nama_lengkap || user?.username}
          </p>
          <p className="text-xs font-medium text-[#68756B] capitalize">
            Peran: {user?.peran === "admin" ? "Pemilik / Admin" : "Kasir"}
          </p>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          disabled={loggingOut}
          className="flex w-full items-center justify-center gap-2 rounded-[10px] border border-[#E4EAE2] bg-white px-3 py-2 text-sm font-semibold text-[#D84B45] hover:bg-[#FDECEC]/60 disabled:opacity-60"
        >
          <LogOut className="h-4 w-4" />
          <span>{loggingOut ? "Keluar..." : "Keluar"}</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#F7F9F5]">
      {/* Desktop Sidebar */}
      <aside className="no-print hidden lg:block w-64 shrink-0 sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile / Tablet Drawer */}
      {drawerOpen && (
        <div className="no-print fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/40"
            onClick={() => setDrawerOpen(false)}
          />
          <aside className="relative z-10 w-72 max-w-[85vw] h-full">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Topbar */}
        <header className="no-print sticky top-0 z-30 flex items-center justify-between gap-4 border-b border-[#E4EAE2] bg-white/95 backdrop-blur px-4 py-3 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Buka menu navigasi"
              className="lg:hidden rounded-[10px] border border-[#E4EAE2] bg-white p-2 text-[#1F2D23] hover:bg-[#F7F9F5]"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <h1 className="truncate text-xl sm:text-2xl font-bold text-[#1F2D23]">
                {title}
              </h1>
              {description && (
                <p className="truncate text-xs sm:text-sm text-[#68756B]">
                  {description}
                </p>
              )}
            </div>
          </div>
          {actions && <div className="flex items-center gap-2 shrink-0">{actions}</div>}
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
