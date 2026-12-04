"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Package,
  Boxes,
  AlertTriangle,
  Wallet,
  PackagePlus,
  ShoppingCart,
  Clock,
  XCircle,
  TrendingUp,
} from "lucide-react";
import AppShell from "./AppShell";
import StatusBadge from "./StatusBadge";
import { ErrorState, LoadingState } from "./DataState";
import {
  formatNoTransaksi,
  formatRupiah,
  formatTanggal,
  formatTanggalWaktu,
} from "@/lib/format";

export default function DashboardClient({ user }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/dashboard");
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Gagal memuat dashboard.");
      setData(json.data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadDashboard();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadDashboard]);

  const maxTrend = Math.max(
    1,
    ...(data?.sales_trend || []).map((d) => Number(d.pendapatan || 0))
  );

  return (
    <AppShell
      user={user}
      title="Dashboard"
      description="Pantau kondisi stok dan penjualan tokomu."
      actions={
        <div className="flex items-center gap-2">
          <Link
            href="/stok-masuk"
            className="inline-flex items-center gap-1.5 rounded-[10px] border border-[#E4EAE2] bg-white px-3.5 py-2 text-xs sm:text-sm font-semibold text-[#1F2D23] hover:bg-[#F7F9F5]"
          >
            <PackagePlus className="h-4 w-4 text-[#2F7D45]" />
            <span className="hidden sm:inline">Catat Stok Masuk</span>
            <span className="sm:hidden">Stok Masuk</span>
          </Link>
        </div>
      }
    >
      {loading ? (
        <LoadingState rows={6} />
      ) : error ? (
        <ErrorState message={error} onRetry={loadDashboard} />
      ) : (
        <div className="space-y-6">
          {/* 5 Kartu Ringkasan Utama */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
            <div className="rounded-[14px] border border-[#E4EAE2] bg-white p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-[#68756B]">
                  Total Produk Aktif
                </span>
                <div className="flex h-9 w-9 items-center justify-center rounded-[10px] bg-[#EAF4E8] text-[#2F7D45]">
                  <Package className="h-5 w-5" />
                </div>
              </div>
              <p className="mt-3 text-3xl font-bold text-[#1F2D23]">
                {data.metrics.total_produk}
              </p>
              <p className="mt-1 text-xs text-[#68756B]">
                Produk terdaftar siap kelola
              </p>
            </div>

            <div className="rounded-[14px] border border-[#E4EAE2] bg-white p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-[#68756B]">
                  Stok Layak Jual
                </span>
                <div className="flex h-9 w-9 items-center justify-center rounded-[10px] bg-[#EAF4E8] text-[#27834A]">
                  <Boxes className="h-5 w-5" />
                </div>
              </div>
              <p className="mt-3 text-3xl font-bold text-[#1F2D23]">
                {data.metrics.stok_tersedia}
              </p>
              <p className="mt-1 text-xs text-[#68756B]">
                Total unit belum kedaluwarsa
              </p>
            </div>

            <div className="rounded-[14px] border border-[#E4EAE2] bg-white p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-[#68756B]">
                  Produk Stok Menipis
                </span>
                <div className="flex h-9 w-9 items-center justify-center rounded-[10px] bg-[#FEF6E7] text-[#D99122]">
                  <AlertTriangle className="h-5 w-5" />
                </div>
              </div>
              <p className="mt-3 text-3xl font-bold text-[#1F2D23]">
                {data.metrics.stok_menipis}
              </p>
              <p className="mt-1 text-xs text-[#68756B]">
                Di bawah atau sama batas minimum
              </p>
            </div>

            <div className="rounded-[14px] border border-[#E4EAE2] bg-white p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-[#68756B]">
                  Produk Stok Habis
                </span>
                <div className="flex h-9 w-9 items-center justify-center rounded-[10px] bg-[#FDECEC] text-[#D84B45]">
                  <XCircle className="h-5 w-5" />
                </div>
              </div>
              <p className="mt-3 text-3xl font-bold text-[#1F2D23]">
                {data.metrics.stok_habis}
              </p>
              <p className="mt-1 text-xs text-[#68756B]">
                Stok layak jual kosong (0)
              </p>
            </div>

            <div className="rounded-[14px] border border-[#E4EAE2] bg-white p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-[#68756B]">
                  Pendapatan (30 Hari)
                </span>
                <div className="flex h-9 w-9 items-center justify-center rounded-[10px] bg-[#EAF4E8] text-[#2F7D45]">
                  <Wallet className="h-5 w-5" />
                </div>
              </div>
              <p className="mt-3 text-2xl sm:text-3xl font-bold text-[#1F2D23]">
                {formatRupiah(data.metrics.pendapatan_30_hari)}
              </p>
              <p className="mt-1 text-xs text-[#68756B]">
                Dari transaksi berstatus berhasil
              </p>
            </div>
          </div>

          {/* Peringatan Kedaluwarsa & Stok Menipis */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {/* Batch Mendekati Kedaluwarsa */}
            <section className="rounded-[14px] border border-[#E4EAE2] bg-white p-5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Clock className="h-5 w-5 text-[#D99122]" />
                  <h2 className="text-base font-semibold text-[#1F2D23]">
                    Batch Mendekati Kedaluwarsa (≤ {data.warning_days ?? 7} Hari)
                  </h2>
                </div>
                <Link
                  href="/inventori?status=mendekati"
                  className="text-xs font-semibold text-[#2F7D45] hover:underline"
                >
                  Lihat Semua
                </Link>
              </div>
              {data.expiring_soon.length === 0 ? (
                <p className="mt-4 text-sm text-[#68756B]">
                  Tidak ada batch yang mendekati kedaluwarsa dalam{" "}
                  {data.warning_days ?? 7} hari ke depan.
                </p>
              ) : (
                <div className="mt-4 space-y-2.5">
                  {data.expiring_soon.map((b) => (
                    <div
                      key={b.id_batch}
                      className="flex items-center justify-between gap-3 rounded-[10px] border border-[#E4EAE2] px-3.5 py-2.5"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-[#1F2D23]">
                          {b.nama_produk}
                        </p>
                        <p className="text-xs text-[#68756B]">
                          Batch #{b.id_batch} · Sisa {b.stok_tersisa} {b.satuan} · Exp:{" "}
                          {formatTanggal(b.tanggal_kedaluwarsa)}
                        </p>
                      </div>
                      <StatusBadge variant="mendekati" />
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Batch Kedaluwarsa & Stok Menipis */}
            <div className="space-y-6">
              <section className="rounded-[14px] border border-[#E4EAE2] bg-white p-5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <XCircle className="h-5 w-5 text-[#D84B45]" />
                    <h2 className="text-base font-semibold text-[#1F2D23]">
                      Batch Kedaluwarsa (Diblokir POS)
                    </h2>
                  </div>
                  <Link
                    href="/inventori?status=kedaluwarsa"
                    className="text-xs font-semibold text-[#2F7D45] hover:underline"
                  >
                    Lihat Semua
                  </Link>
                </div>
                {data.expired_batches.length === 0 ? (
                  <p className="mt-3 text-sm text-[#68756B]">
                    Tidak ada batch kedaluwarsa yang masih memiliki sisa stok.
                  </p>
                ) : (
                  <div className="mt-3 space-y-2">
                    {data.expired_batches.map((b) => (
                      <div
                        key={b.id_batch}
                        className="flex items-center justify-between gap-3 rounded-[10px] border border-[#F6C5C3] bg-[#FDECEC]/40 px-3.5 py-2.5"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-[#1F2D23]">
                            {b.nama_produk}
                          </p>
                          <p className="text-xs text-[#68756B]">
                            Batch #{b.id_batch} · Sisa {b.stok_tersisa} {b.satuan} · Exp:{" "}
                            {formatTanggal(b.tanggal_kedaluwarsa)}
                          </p>
                        </div>
                        <StatusBadge variant="kedaluwarsa" />
                      </div>
                    ))}
                  </div>
                )}
              </section>

              <section className="rounded-[14px] border border-[#E4EAE2] bg-white p-5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <AlertTriangle className="h-5 w-5 text-[#D99122]" />
                    <h2 className="text-base font-semibold text-[#1F2D23]">
                      Produk Stok Menipis & Habis
                    </h2>
                  </div>
                  <Link
                    href="/produk"
                    className="text-xs font-semibold text-[#2F7D45] hover:underline"
                  >
                    Kelola Produk
                  </Link>
                </div>
                {data.low_stock.length === 0 ? (
                  <p className="mt-3 text-sm text-[#68756B]">
                    Seluruh produk memiliki stok layak jual di atas batas minimum.
                  </p>
                ) : (
                  <div className="mt-3 space-y-2">
                    {data.low_stock.map((p) => (
                      <div
                        key={p.id_produk}
                        className="flex items-center justify-between gap-3 rounded-[10px] border border-[#E4EAE2] px-3.5 py-2"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-[#1F2D23]">
                            {p.nama_produk}
                          </p>
                          <p className="text-xs text-[#68756B]">
                            Stok layak jual: {p.stok_tersedia} {p.satuan} (Min:{" "}
                            {p.stok_minimum})
                          </p>
                        </div>
                        {p.stok_tersedia <= 0 ? (
                          <StatusBadge variant="habis" />
                        ) : (
                          <StatusBadge variant="menipis" />
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          </div>

          {/* Grafik Penjualan 7 Hari, Produk Terlaris & Transaksi Terbaru */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <section className="rounded-[14px] border border-[#E4EAE2] bg-white p-5 lg:col-span-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <TrendingUp className="h-5 w-5 text-[#2F7D45]" />
                  <h2 className="text-base font-semibold text-[#1F2D23]">
                    Tren Penjualan 7 Hari Terakhir
                  </h2>
                </div>
                <Link
                  href="/laporan"
                  className="text-xs font-semibold text-[#2F7D45] hover:underline"
                >
                  Buka Laporan
                </Link>
              </div>
              <div className="mt-6 flex items-end gap-3 h-44">
                {data.sales_trend.map((day) => {
                  const val = Number(day.pendapatan || 0);
                  const pct = Math.max(4, Math.round((val / maxTrend) * 100));
                  return (
                    <div
                      key={day.tanggal}
                      className="flex-1 flex flex-col items-center justify-end h-full gap-1.5"
                    >
                      <span className="text-[11px] font-medium text-[#68756B] text-center">
                        {val > 0 ? formatRupiah(val) : "-"}
                      </span>
                      <div className="w-full flex-1 flex items-end">
                        <div
                          className="w-full rounded-t-[8px] bg-[#2F7D45]/85 hover:bg-[#2F7D45] transition-all"
                          style={{ height: `${val === 0 ? 4 : pct}%` }}
                          title={`${formatTanggal(day.tanggal)}: ${formatRupiah(val)} (${day.jumlah_transaksi} transaksi)`}
                        />
                      </div>
                      <span className="text-[11px] text-[#68756B]">
                        {day.tanggal.slice(5)}
                      </span>
                    </div>
                  );
                })}
              </div>
            </section>

            <section className="rounded-[14px] border border-[#E4EAE2] bg-white p-5">
              <h2 className="text-base font-semibold text-[#1F2D23]">
                Produk Terlaris
              </h2>
              {data.top_products.length === 0 ? (
                <p className="mt-4 text-sm text-[#68756B]">
                  Belum ada penjualan tercatat.
                </p>
              ) : (
                <div className="mt-4 space-y-3">
                  {data.top_products.map((p, idx) => (
                    <div
                      key={p.id_produk}
                      className="flex items-center justify-between gap-3 border-b border-[#E4EAE2] pb-2.5 last:border-0 last:pb-0"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#EAF4E8] text-xs font-bold text-[#2F7D45]">
                          {idx + 1}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-[#1F2D23]">
                            {p.nama_produk}
                          </p>
                          <p className="text-xs text-[#68756B]">
                            {formatRupiah(p.total_pendapatan)}
                          </p>
                        </div>
                      </div>
                      <span className="text-xs font-semibold text-[#1F2D23] whitespace-nowrap">
                        {p.total_terjual} {p.satuan}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>

          {/* Transaksi Terbaru */}
          <section className="rounded-[14px] border border-[#E4EAE2] bg-white p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-[#1F2D23]">
                Transaksi Terbaru
              </h2>
              <Link
                href="/transaksi"
                className="text-xs font-semibold text-[#2F7D45] hover:underline"
              >
                Lihat Riwayat
              </Link>
            </div>
            {data.recent_transactions.length === 0 ? (
              <p className="mt-4 text-sm text-[#68756B]">
                Belum ada transaksi penjualan.
              </p>
            ) : (
              <div className="mt-4 overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-[#E4EAE2] text-xs font-semibold text-[#68756B]">
                      <th className="py-2.5 pr-4">No. Transaksi</th>
                      <th className="py-2.5 pr-4">Tanggal</th>
                      <th className="py-2.5 pr-4">Pelanggan</th>
                      <th className="py-2.5 pr-4">Metode</th>
                      <th className="py-2.5 pr-4 text-right">Total</th>
                      <th className="py-2.5 text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E4EAE2]">
                    {data.recent_transactions.map((t) => (
                      <tr key={t.id_transaksi}>
                        <td className="py-3 pr-4 font-semibold text-[#1F2D23]">
                          {formatNoTransaksi(t.id_transaksi)}
                        </td>
                        <td className="py-3 pr-4 text-[#68756B]">
                          {formatTanggalWaktu(t.tanggal_transaksi)}
                        </td>
                        <td className="py-3 pr-4 text-[#1F2D23]">
                          {t.nama_pelanggan}
                        </td>
                        <td className="py-3 pr-4 text-[#68756B]">
                          {t.metode_pembayaran}
                        </td>
                        <td className="py-3 pr-4 text-right font-semibold text-[#1F2D23]">
                          {formatRupiah(t.total_harga)}
                        </td>
                        <td className="py-3 text-right">
                          <StatusBadge variant={t.status} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      )}
    </AppShell>
  );
}
