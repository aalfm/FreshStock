"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { BarChart3, Download, ReceiptText, ShoppingBag, Wallet } from "lucide-react";
import AppShell from "./AppShell";
import { EmptyState, ErrorState, LoadingState } from "./DataState";
import { formatRupiah, formatTanggal, getLocalDateString } from "@/lib/format";
import { downloadCsv } from "@/lib/csv";
import { parseResponseJson } from "@/lib/http";

export default function LaporanClient({ user }) {
  const [dateFrom, setDateFrom] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() - 29);
    return getLocalDateString(d);
  });
  const [dateTo, setDateTo] = useState(() => getLocalDateString());
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const abortRef = useRef(null);

  const loadData = useCallback(async () => {
    if (!dateFrom || !dateTo) return;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams({
        date_from: dateFrom,
        date_to: dateTo,
      });
      const res = await fetch(`/api/laporan?${params.toString()}`, {
        signal: controller.signal,
      });
      const json = await parseResponseJson(res);
      if (!res.ok) throw new Error(json.error || "Gagal memuat laporan.");
      setData(json.data);
    } catch (err) {
      if (err.name === "AbortError") return;
      setError(err.message);
    } finally {
      if (abortRef.current === controller) {
        setLoading(false);
      }
    }
  }, [dateFrom, dateTo]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadData();
    }, 0);
    return () => {
      clearTimeout(timer);
      abortRef.current?.abort();
    };
  }, [loadData]);

  function applyPreset(days) {
    const now = new Date();
    const from = new Date(now);
    if (days === "month") {
      from.setDate(1);
    } else {
      from.setDate(from.getDate() - (days - 1));
    }
    setDateFrom(getLocalDateString(from));
    setDateTo(getLocalDateString(now));
  }

  const maxDaily = Math.max(
    1,
    ...(data?.daily_sales || []).map((d) => Number(d.pendapatan || 0))
  );

  function handleExportCsv() {
    if (!data) return;
    const headers = [
      "Tipe",
      "Tanggal / Produk",
      "Kategori",
      "Jumlah Transaksi / Unit Terjual",
      "Pendapatan (Rp)",
    ];
    const rows = [
      ...(data.daily_sales || []).map((d) => [
        "Penjualan Harian",
        d.tanggal,
        "-",
        d.jumlah_transaksi,
        d.pendapatan,
      ]),
      ...(data.top_products || []).map((p) => [
        "Produk Terlaris",
        p.nama_produk,
        p.nama_kategori,
        `${p.total_terjual} ${p.satuan}`,
        p.total_pendapatan,
      ]),
    ];
    downloadCsv(`laporan-penjualan-${dateFrom}-sd-${dateTo}.csv`, headers, rows);
  }

  return (
    <AppShell
      user={user}
      title="Laporan Penjualan"
      description="Ringkasan pendapatan dan produk terlaris dari transaksi berstatus berhasil."
      actions={
        <button
          type="button"
          disabled={!data || loading}
          onClick={handleExportCsv}
          className="inline-flex items-center gap-1.5 rounded-[10px] border border-[#E4EAE2] bg-white px-3.5 py-2 text-sm font-semibold text-[#1F2D23] hover:bg-[#F7F9F5] disabled:opacity-50"
        >
          <Download className="h-4 w-4 text-[#2F7D45]" />
          <span>Unduh CSV</span>
        </button>
      }
    >
      {/* Filter Rentang Tanggal */}
      <div className="mb-5 flex flex-wrap items-end gap-3 rounded-[14px] border border-[#E4EAE2] bg-white p-4">
        <div>
          <label className="block text-xs font-medium text-[#68756B]">
            Dari Tanggal
          </label>
          <input
            type="date"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
            className="mt-1 rounded-[10px] border border-[#E4EAE2] px-3 py-2 text-sm focus:border-[#2F7D45] focus:outline-none"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-[#68756B]">
            Sampai Tanggal
          </label>
          <input
            type="date"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
            className="mt-1 rounded-[10px] border border-[#E4EAE2] px-3 py-2 text-sm focus:border-[#2F7D45] focus:outline-none"
          />
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => applyPreset(7)}
            className="rounded-[8px] border border-[#E4EAE2] bg-[#F7F9F5] px-3 py-2 text-xs font-semibold text-[#1F2D23] hover:bg-[#EAF4E8]"
          >
            7 Hari
          </button>
          <button
            type="button"
            onClick={() => applyPreset(30)}
            className="rounded-[8px] border border-[#E4EAE2] bg-[#F7F9F5] px-3 py-2 text-xs font-semibold text-[#1F2D23] hover:bg-[#EAF4E8]"
          >
            30 Hari
          </button>
          <button
            type="button"
            onClick={() => applyPreset("month")}
            className="rounded-[8px] border border-[#E4EAE2] bg-[#F7F9F5] px-3 py-2 text-xs font-semibold text-[#1F2D23] hover:bg-[#EAF4E8]"
          >
            Bulan Ini
          </button>
        </div>
      </div>

      {loading ? (
        <LoadingState rows={5} />
      ) : error ? (
        <ErrorState message={error} onRetry={loadData} />
      ) : (
        <div className="space-y-6">
          {/* 3 Kartu Ringkasan */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="rounded-[14px] border border-[#E4EAE2] bg-white p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-[#68756B]">
                  Total Pendapatan
                </span>
                <Wallet className="h-5 w-5 text-[#2F7D45]" />
              </div>
              <p className="mt-2.5 text-2xl font-bold text-[#2F7D45]">
                {formatRupiah(data.summary.total_pendapatan)}
              </p>
            </div>
            <div className="rounded-[14px] border border-[#E4EAE2] bg-white p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-[#68756B]">
                  Transaksi Berhasil
                </span>
                <ReceiptText className="h-5 w-5 text-[#3D7DB8]" />
              </div>
              <p className="mt-2.5 text-2xl font-bold text-[#1F2D23]">
                {data.summary.jumlah_transaksi}
              </p>
            </div>
            <div className="rounded-[14px] border border-[#E4EAE2] bg-white p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-[#68756B]">
                  Total Unit Terjual
                </span>
                <ShoppingBag className="h-5 w-5 text-[#79A96B]" />
              </div>
              <p className="mt-2.5 text-2xl font-bold text-[#1F2D23]">
                {data.summary.total_unit_terjual}
              </p>
            </div>
          </div>

          {/* Grafik Penjualan Harian */}
          <section className="rounded-[14px] border border-[#E4EAE2] bg-white p-5">
            <div className="flex items-center gap-2 mb-4">
              <BarChart3 className="h-5 w-5 text-[#2F7D45]" />
              <h2 className="text-base font-semibold text-[#1F2D23]">
                Penjualan per Hari
              </h2>
            </div>
            {data.daily_sales.length === 0 ? (
              <p className="text-sm text-[#68756B]">
                Belum ada transaksi berhasil pada rentang tanggal ini.
              </p>
            ) : (
              <div className="space-y-2.5">
                {data.daily_sales.map((d) => {
                  const pct = Math.max(
                    4,
                    Math.round((Number(d.pendapatan) / maxDaily) * 100)
                  );
                  return (
                    <div key={d.tanggal} className="space-y-1">
                      <div className="flex justify-between text-xs">
                        <span className="font-medium text-[#1F2D23]">
                          {formatTanggal(d.tanggal)} ({d.jumlah_transaksi}{" "}
                          transaksi)
                        </span>
                        <span className="font-semibold text-[#2F7D45]">
                          {formatRupiah(d.pendapatan)}
                        </span>
                      </div>
                      <div className="h-2.5 w-full rounded-full bg-[#EAF4E8]">
                        <div
                          className="h-2.5 rounded-full bg-[#2F7D45]"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Produk Terlaris */}
          <section className="rounded-[14px] border border-[#E4EAE2] bg-white overflow-hidden">
            <div className="border-b border-[#E4EAE2] px-5 py-4">
              <h2 className="text-base font-semibold text-[#1F2D23]">
                Produk Terlaris Berdasarkan Unit Terjual
              </h2>
            </div>
            {data.top_products.length === 0 ? (
              <div className="p-4">
                <EmptyState
                  title="Belum ada data penjualan"
                  description="Tidak ada transaksi berhasil pada rentang tanggal yang dipilih."
                />
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-[#F7F9F5] border-b border-[#E4EAE2] text-xs font-semibold text-[#68756B]">
                    <tr>
                      <th className="px-5 py-3">Peringkat</th>
                      <th className="px-5 py-3">Nama Produk</th>
                      <th className="px-5 py-3">Kategori</th>
                      <th className="px-5 py-3 text-right">Unit Terjual</th>
                      <th className="px-5 py-3 text-right">Total Pendapatan</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E4EAE2]">
                    {data.top_products.map((p, idx) => (
                      <tr key={p.id_produk}>
                        <td className="px-5 py-3 font-semibold text-[#2F7D45]">
                          #{idx + 1}
                        </td>
                        <td className="px-5 py-3 font-semibold text-[#1F2D23]">
                          {p.nama_produk}
                        </td>
                        <td className="px-5 py-3 text-[#68756B]">
                          {p.nama_kategori}
                        </td>
                        <td className="px-5 py-3 text-right font-semibold text-[#1F2D23]">
                          {p.total_terjual} {p.satuan}
                        </td>
                        <td className="px-5 py-3 text-right font-semibold text-[#2F7D45]">
                          {formatRupiah(p.total_pendapatan)}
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
