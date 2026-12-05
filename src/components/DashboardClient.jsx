"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { PackagePlus } from "lucide-react";
import AppShell from "./AppShell";
import StatusBadge from "./StatusBadge";
import ProductImage from "./ProductImage";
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
  const maxTopSold = Math.max(
    1,
    ...(data?.top_products || []).map((p) => Number(p.total_terjual || 0))
  );

  const outOfStock = data?.out_of_stock || [];
  const lowStock = data?.low_stock || [];

  return (
    <AppShell
      user={user}
      title="Dashboard"
      description="Pantau kesegaran batch, kesiapan stok, dan tren penjualan toko."
      actions={
        <div className="flex items-center gap-2">
          <Link
            href="/stok-masuk"
            className="fs-btn-primary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm"
          >
            <PackagePlus className="h-4 w-4" strokeWidth={1.75} />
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
          {/* Asymmetric Operational Hero + Stock Matrix */}
          <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-12 items-stretch">
            {/* Primary Financial Hero Card */}
            <section className="lg:col-span-6 xl:col-span-7 fs-hero-gradient rounded-[10px] p-5 sm:p-6 text-white flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#CBE5D8]">
                    Pendapatan (30 Hari Terakhir)
                  </span>
                  <span className="rounded-[5px] bg-white/10 px-2 py-0.5 text-[11px] font-semibold text-[#DDF5E8]">
                    Transaksi Berhasil
                  </span>
                </div>

                <p className="fs-tabular mt-3 text-3xl sm:text-[36px] xl:text-[40px] font-extrabold tracking-[-0.03em] leading-tight text-white">
                  {formatRupiah(data.metrics.pendapatan_30_hari)}
                </p>
                <p className="mt-1.5 text-xs text-[#B8D9C7]">
                  Akumulasi penjualan bersih dari batch layak jual
                </p>
              </div>

              <div className="mt-5 pt-4 border-t border-white/15 flex flex-wrap items-center justify-between gap-4">
                <div className="flex flex-wrap items-center gap-5 fs-tabular">
                  <div>
                    <span className="block text-[11px] text-[#A8D5BF]">
                      Batch Segera Exp
                    </span>
                    <span className="text-base font-bold text-[#B7E36A]">
                      {data.expiring_soon.length} batch
                    </span>
                  </div>
                  <div className="h-7 w-px bg-white/15" />
                  <div>
                    <span className="block text-[11px] text-[#A8D5BF]">
                      Batch Diblokir
                    </span>
                    <span className="text-base font-bold text-white">
                      {data.expired_batches.length} batch
                    </span>
                  </div>
                  <div className="h-7 w-px bg-white/15" />
                  <div>
                    <span className="block text-[11px] text-[#A8D5BF]">
                      Shift Kasir Aktif
                    </span>
                    <span className="text-base font-bold text-white">
                      {data.shift_summary?.shift_aktif ?? 0} shift
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-4">
                  <Link href="/shift" className="fs-link-light text-xs">
                    Audit Shift
                  </Link>
                  <Link href="/laporan" className="fs-link-light text-xs">
                    Laporan
                  </Link>
                </div>
              </div>
            </section>

            {/* 2x2 Stock Health Matrix */}
            <div className="lg:col-span-6 xl:col-span-5 grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Link
                href="/produk"
                className="fs-card p-4 hover:border-[#159B68] transition-colors flex flex-col justify-between group"
              >
                <span className="text-xs font-semibold text-[#718078]">
                  Total Produk Aktif
                </span>
                <div className="mt-2.5 flex items-baseline justify-between gap-2">
                  <p className="fs-tabular text-[26px] font-bold tracking-[-0.02em] text-[#172B24]">
                    {data.metrics.total_produk}
                  </p>
                  <span className="fs-link text-xs">Kelola</span>
                </div>
                <p className="mt-1 text-xs text-[#718078]">
                  SKU aktif terdaftar di katalog
                </p>
              </Link>

              <Link
                href="/inventori"
                className="fs-card p-4 hover:border-[#159B68] transition-colors flex flex-col justify-between group"
              >
                <span className="text-xs font-semibold text-[#718078]">
                  Stok Layak Jual
                </span>
                <div className="mt-2.5 flex items-baseline justify-between gap-2">
                  <p className="fs-tabular text-[26px] font-bold tracking-[-0.02em] text-[#087F5B]">
                    {data.metrics.stok_tersedia}
                  </p>
                  <span className="fs-link text-xs">Inventori</span>
                </div>
                <p className="mt-1 text-xs text-[#718078]">
                  Total unit belum melewati kedaluwarsa
                </p>
              </Link>

              <Link
                href="/produk"
                className={`fs-card p-4 transition-colors flex flex-col justify-between border-l-[3px] ${
                  Number(data.metrics.stok_menipis) > 0
                    ? "border-l-[#D98218] hover:border-[#D98218]"
                    : "border-l-[#E0EAE3] hover:border-[#159B68]"
                }`}
              >
                <span className="text-xs font-semibold text-[#718078]">
                  Produk Stok Menipis
                </span>
                <p className="fs-tabular mt-2.5 text-[26px] font-bold tracking-[-0.02em] text-[#9A5B0C]">
                  {data.metrics.stok_menipis}
                </p>
                <p className="mt-1 text-xs text-[#718078]">
                  Stok &gt; 0 s.d. batas minimum
                </p>
              </Link>

              <Link
                href="/produk"
                className={`fs-card p-4 transition-colors flex flex-col justify-between border-l-[3px] ${
                  Number(data.metrics.stok_habis) > 0
                    ? "border-l-[#D84B45] hover:border-[#D84B45]"
                    : "border-l-[#E0EAE3] hover:border-[#159B68]"
                }`}
              >
                <span className="text-xs font-semibold text-[#718078]">
                  Produk Stok Habis
                </span>
                <p className="fs-tabular mt-2.5 text-[26px] font-bold tracking-[-0.02em] text-[#B9322D]">
                  {data.metrics.stok_habis}
                </p>
                <p className="mt-1 text-xs text-[#718078]">
                  Stok layak jual kosong (0 unit)
                </p>
              </Link>
            </div>
          </div>

          {/* 3-Category Stock Status Summary Strip */}
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            <div className="fs-card border-l-[3px] border-l-[#D84B45] p-4 flex items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <StatusBadge variant="habis" />
                  <span className="text-xs text-[#718078]">Stok = 0</span>
                </div>
                <p className="mt-1.5 text-xs text-[#718078]">
                  Tidak tersedia dijual; perlu restok segera.
                </p>
              </div>
              <span className="fs-tabular text-2xl font-bold text-[#B9322D]">
                {data.metrics.stok_habis}
              </span>
            </div>

            <div className="fs-card border-l-[3px] border-l-[#D98218] p-4 flex items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <StatusBadge variant="menipis" />
                  <span className="text-xs text-[#718078]">
                    1 s.d. batas minimum
                  </span>
                </div>
                <p className="mt-1.5 text-xs text-[#718078]">
                  Menipis mendekati atau sama batas aman.
                </p>
              </div>
              <span className="fs-tabular text-2xl font-bold text-[#9A5B0C]">
                {data.metrics.stok_menipis}
              </span>
            </div>

            <div className="fs-card border-l-[3px] border-l-[#087F5B] p-4 flex items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <StatusBadge variant="aman" />
                  <span className="text-xs text-[#718078]">
                    Di atas batas minimum
                  </span>
                </div>
                <p className="mt-1.5 text-xs text-[#718078]">
                  Persediaan layak jual berada pada level aman.
                </p>
              </div>
              <span className="fs-tabular text-2xl font-bold text-[#087F5B]">
                {data.metrics.stok_aman ?? 0}
              </span>
            </div>
          </div>

          {/* Watchlist: Product Stock Alerts (Out of Stock & Low Stock) + Batch Expiry */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Left Watchlist Column: Out of Stock (separated!) + Low Stock */}
            <div className="lg:col-span-6 space-y-6">
              <section className="fs-card border-l-[3px] border-l-[#D84B45] p-5">
                <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#E0EAE3]">
                  <div>
                    <h2 className="text-[15px] font-semibold text-[#172B24]">
                      Produk Stok Habis ({data.metrics.stok_habis})
                    </h2>
                    <p className="text-xs text-[#718078]">
                      Stok layak jual = 0; segera lakukan pencatatan stok masuk.
                    </p>
                  </div>
                  <Link href="/stok-masuk" className="fs-link text-xs shrink-0">
                    Stok Masuk
                  </Link>
                </div>

                {outOfStock.length === 0 ? (
                  <p className="mt-3.5 text-sm text-[#718078]">
                    Tidak ada produk yang kehabisan stok saat ini.
                  </p>
                ) : (
                  <div className="divide-y divide-[#E0EAE3]">
                    {outOfStock.map((p) => (
                      <div
                        key={p.id_produk}
                        className="flex items-center justify-between gap-3 py-3 first:pt-3.5 last:pb-0"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="h-10 w-10 shrink-0 overflow-hidden rounded-[6px] border border-[#E0EAE3]">
                            <ProductImage
                              src={p.gambar_url}
                              alt={p.nama_produk}
                              aspectClass="aspect-square"
                            />
                          </div>
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-[#172B24]">
                              {p.nama_produk}
                            </p>
                            <p className="fs-tabular text-xs text-[#718078]">
                              Stok: 0 {p.satuan} · Min: {p.stok_minimum}
                              {Number(p.stok_kedaluwarsa) > 0
                                ? ` · ${p.stok_kedaluwarsa} unit kedaluwarsa`
                                : ""}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <StatusBadge variant="habis" />
                          <Link
                            href={`/stok-masuk?id_produk=${p.id_produk}`}
                            className="rounded-[6px] border border-[#B2E6CE] bg-[#DDF5E8]/70 px-2.5 py-1 text-xs font-semibold text-[#087F5B] hover:bg-[#DDF5E8] transition-colors"
                          >
                            Restok
                          </Link>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              <section className="fs-card border-l-[3px] border-l-[#D98218] p-5">
                <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#E0EAE3]">
                  <div>
                    <h2 className="text-[15px] font-semibold text-[#172B24]">
                      Produk Stok Menipis ({data.metrics.stok_menipis})
                    </h2>
                    <p className="text-xs text-[#718078]">
                      Stok di atas 0 tetapi kurang dari atau sama batas minimum.
                    </p>
                  </div>
                  <Link href="/produk" className="fs-link text-xs shrink-0">
                    Kelola Produk
                  </Link>
                </div>

                {lowStock.length === 0 ? (
                  <p className="mt-3.5 text-sm text-[#718078]">
                    Tidak ada produk aktif pada kategori stok menipis.
                  </p>
                ) : (
                  <div className="divide-y divide-[#E0EAE3]">
                    {lowStock.map((p) => (
                      <div
                        key={p.id_produk}
                        className="flex items-center justify-between gap-3 py-3 first:pt-3.5 last:pb-0"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="h-10 w-10 shrink-0 overflow-hidden rounded-[6px] border border-[#E0EAE3]">
                            <ProductImage
                              src={p.gambar_url}
                              alt={p.nama_produk}
                              aspectClass="aspect-square"
                            />
                          </div>
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-[#172B24]">
                              {p.nama_produk}
                            </p>
                            <p className="fs-tabular text-xs text-[#718078]">
                              Layak jual: {p.stok_tersedia} {p.satuan} · Min:{" "}
                              {p.stok_minimum}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <StatusBadge variant="menipis" />
                          <Link
                            href={`/stok-masuk?id_produk=${p.id_produk}`}
                            className="rounded-[6px] border border-[#E0EAE3] bg-white px-2.5 py-1 text-xs font-semibold text-[#172B24] hover:border-[#159B68] hover:text-[#087F5B] transition-colors"
                          >
                            Tambah
                          </Link>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>

            {/* Right Watchlist Column: FEFO Batch Alerts */}
            <div className="lg:col-span-6 space-y-6">
              <section className="fs-card p-5">
                <div className="flex items-center justify-between gap-2 pb-3.5 border-b border-[#E0EAE3]">
                  <h2 className="text-[15px] font-semibold text-[#172B24]">
                    Mendekati Kedaluwarsa (≤ {data.warning_days ?? 7} Hari)
                  </h2>
                  <Link
                    href="/inventori?status=mendekati"
                    className="fs-link text-xs"
                  >
                    Lihat Semua
                  </Link>
                </div>
                {data.expiring_soon.length === 0 ? (
                  <p className="mt-4 text-sm text-[#718078]">
                    Tidak ada batch yang mendekati kedaluwarsa dalam{" "}
                    {data.warning_days ?? 7} hari ke depan.
                  </p>
                ) : (
                  <div className="divide-y divide-[#E0EAE3]">
                    {data.expiring_soon.map((b) => (
                      <div
                        key={b.id_batch}
                        className="flex items-center justify-between gap-3 py-3 first:pt-3.5 last:pb-0"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-[#172B24]">
                            {b.nama_produk}
                          </p>
                          <p className="fs-tabular text-xs text-[#718078]">
                            Batch #{b.id_batch} · Sisa {b.stok_tersisa}{" "}
                            {b.satuan} · Exp:{" "}
                            {formatTanggal(b.tanggal_kedaluwarsa)}
                          </p>
                        </div>
                        <StatusBadge variant="mendekati" />
                      </div>
                    ))}
                  </div>
                )}
              </section>

              <section className="fs-card p-5">
                <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#E0EAE3]">
                  <h2 className="text-[15px] font-semibold text-[#172B24]">
                    Batch Kedaluwarsa (Diblokir POS)
                  </h2>
                  <Link
                    href="/inventori?status=kedaluwarsa"
                    className="fs-link text-xs"
                  >
                    Lihat Semua
                  </Link>
                </div>
                {data.expired_batches.length === 0 ? (
                  <p className="mt-3.5 text-sm text-[#718078]">
                    Tidak ada batch kedaluwarsa yang masih memiliki sisa stok.
                  </p>
                ) : (
                  <div className="divide-y divide-[#E0EAE3]">
                    {data.expired_batches.map((b) => (
                      <div
                        key={b.id_batch}
                        className="flex items-center justify-between gap-3 py-3 first:pt-3.5 last:pb-0"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-[#172B24]">
                            {b.nama_produk}
                          </p>
                          <p className="fs-tabular text-xs text-[#718078]">
                            Batch #{b.id_batch} · Sisa {b.stok_tersisa}{" "}
                            {b.satuan} · Exp:{" "}
                            {formatTanggal(b.tanggal_kedaluwarsa)}
                          </p>
                        </div>
                        <StatusBadge variant="kedaluwarsa" />
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          </div>

          {/* Data Visualizations: 7-Day Sales Trend & Top Products */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <section className="lg:col-span-8 fs-card p-5">
              <div className="flex items-center justify-between gap-2 pb-3.5 border-b border-[#E0EAE3]">
                <h2 className="text-[15px] font-semibold text-[#172B24]">
                  Tren Penjualan 7 Hari Terakhir
                </h2>
                <Link href="/laporan" className="fs-link text-xs">
                  Buka Laporan
                </Link>
              </div>

              <div className="relative mt-6 h-48 flex items-end gap-2.5 sm:gap-4 pt-6">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 top-6 bottom-6 flex flex-col justify-between"
                >
                  <div className="border-t border-dashed border-[#E0EAE3]" />
                  <div className="border-t border-dashed border-[#E0EAE3]" />
                  <div className="border-t border-[#E0EAE3]" />
                </div>

                {data.sales_trend.map((day) => {
                  const val = Number(day.pendapatan || 0);
                  const pct = Math.max(5, Math.round((val / maxTrend) * 100));
                  const isPeak = val > 0 && val === maxTrend;
                  return (
                    <div
                      key={day.tanggal}
                      className="relative z-10 flex-1 flex flex-col items-center justify-end h-full gap-1.5 group"
                    >
                      <span className="fs-tabular text-[10.5px] sm:text-[11px] font-semibold text-[#718078] group-hover:text-[#087F5B] transition-colors text-center truncate max-w-full">
                        {val > 0 ? formatRupiah(val) : "-"}
                      </span>
                      <div className="w-full flex-1 flex items-end">
                        <div
                          className={`w-full rounded-t-[4px] transition-all duration-200 ${
                            val === 0
                              ? "bg-[#E0EAE3]"
                              : isPeak
                              ? "fs-accent-gradient"
                              : "fs-primary-gradient opacity-90 group-hover:opacity-100"
                          }`}
                          style={{ height: `${val === 0 ? 4 : pct}%` }}
                          title={`${formatTanggal(day.tanggal)}: ${formatRupiah(
                            val
                          )} (${day.jumlah_transaksi} transaksi)`}
                        />
                      </div>
                      <span className="fs-tabular text-[11px] font-medium text-[#718078]">
                        {day.tanggal.slice(5)}
                      </span>
                    </div>
                  );
                })}
              </div>
            </section>

            <section className="lg:col-span-4 fs-card p-5">
              <div className="pb-3.5 border-b border-[#E0EAE3]">
                <h2 className="text-[15px] font-semibold text-[#172B24]">
                  Produk Terlaris
                </h2>
              </div>
              {data.top_products.length === 0 ? (
                <p className="mt-4 text-sm text-[#718078]">
                  Belum ada penjualan tercatat.
                </p>
              ) : (
                <div className="mt-4 space-y-3.5">
                  {data.top_products.map((p, idx) => {
                    const sharePct = Math.max(
                      8,
                      Math.round((Number(p.total_terjual) / maxTopSold) * 100)
                    );
                    return (
                      <div key={p.id_produk} className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span className="fs-tabular text-xs font-bold text-[#087F5B] w-5 shrink-0">
                              {String(idx + 1).padStart(2, "0")}
                            </span>
                            <div className="min-w-0">
                              <p className="truncate text-sm font-semibold text-[#172B24]">
                                {p.nama_produk}
                              </p>
                              <p className="fs-tabular text-xs text-[#718078]">
                                {formatRupiah(p.total_pendapatan)}
                              </p>
                            </div>
                          </div>
                          <span className="fs-tabular text-xs font-bold text-[#172B24] whitespace-nowrap">
                            {p.total_terjual} {p.satuan}
                          </span>
                        </div>
                        <div className="h-1.5 w-full rounded-[3px] bg-[#F1F6F2] overflow-hidden">
                          <div
                            className="h-full rounded-[3px] fs-primary-gradient"
                            style={{ width: `${sharePct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </div>

          {/* Recent Transactions */}
          <section className="fs-card overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-[#E0EAE3]">
              <h2 className="text-[15px] font-semibold text-[#172B24]">
                Transaksi Terbaru
              </h2>
              <Link href="/transaksi" className="fs-link text-xs">
                Lihat Riwayat
              </Link>
            </div>
            {data.recent_transactions.length === 0 ? (
              <p className="p-5 text-sm text-[#718078]">
                Belum ada transaksi penjualan.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="fs-table">
                  <thead>
                    <tr>
                      <th>No. Transaksi</th>
                      <th>Tanggal</th>
                      <th>Kasir</th>
                      <th>Pelanggan</th>
                      <th>Metode</th>
                      <th>Total</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.recent_transactions.map((t) => (
                      <tr key={t.id_transaksi}>
                        <td className="fs-tabular font-semibold text-[#172B24] whitespace-nowrap">
                          {formatNoTransaksi(t.id_transaksi)}
                        </td>
                        <td className="fs-tabular text-[#718078] whitespace-nowrap">
                          {formatTanggalWaktu(t.tanggal_transaksi)}
                        </td>
                        <td className="text-[#718078] whitespace-nowrap">
                          {t.nama_kasir || "-"}
                        </td>
                        <td className="font-medium text-[#172B24] max-w-[200px] truncate">
                          {t.nama_pelanggan}
                        </td>
                        <td className="text-[#718078] whitespace-nowrap">
                          {t.metode_pembayaran}
                        </td>
                        <td className="fs-tabular font-semibold text-[#172B24] whitespace-nowrap">
                          {formatRupiah(t.total_harga)}
                        </td>
                        <td className="whitespace-nowrap">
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
