"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Download } from "lucide-react";
import AppShell from "./AppShell";
import DatePickerField from "./DatePickerField";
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
          className="fs-btn-secondary inline-flex items-center gap-1.5 px-3.5 py-2 text-sm"
        >
          <Download className="h-4 w-4 text-[#087F5B]" strokeWidth={1.75} />
          <span>Unduh CSV</span>
        </button>
      }
    >
      {/* Filter Rentang Tanggal */}
      <div className="mb-5 fs-card p-4 flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-wrap items-end gap-3">
          <div>
            <label className="block text-xs font-semibold text-[#718078]">
              Dari Tanggal
            </label>
            <DatePickerField
              size="compact"
              clearable={false}
              value={dateFrom}
              max={dateTo}
              onChange={setDateFrom}
              ariaLabel="Dari tanggal"
              className="mt-1 w-[155px]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#718078]">
              Sampai Tanggal
            </label>
            <DatePickerField
              size="compact"
              clearable={false}
              value={dateTo}
              min={dateFrom}
              onChange={setDateTo}
              ariaLabel="Sampai tanggal"
              className="mt-1 w-[155px]"
            />
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => applyPreset(7)}
            className="inline-flex h-[36px] items-center rounded-[8px] border border-[#DCE8DF] bg-[#F7FAF6] px-3 text-xs font-semibold text-[#172B24] hover:border-[#159B68] hover:bg-[#DDF5E8]/60 transition-colors"
          >
            7 Hari
          </button>
          <button
            type="button"
            onClick={() => applyPreset(30)}
            className="inline-flex h-[36px] items-center rounded-[8px] border border-[#DCE8DF] bg-[#F7FAF6] px-3 text-xs font-semibold text-[#172B24] hover:border-[#159B68] hover:bg-[#DDF5E8]/60 transition-colors"
          >
            30 Hari
          </button>
          <button
            type="button"
            onClick={() => applyPreset("month")}
            className="inline-flex h-[36px] items-center rounded-[8px] border border-[#DCE8DF] bg-[#F7FAF6] px-3 text-xs font-semibold text-[#172B24] hover:border-[#159B68] hover:bg-[#DDF5E8]/60 transition-colors"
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
            <div className="fs-hero-gradient rounded-[10px] p-5 text-white">
              <span className="text-xs font-semibold text-[#CBE5D8]">
                Total Pendapatan
              </span>
              <p className="fs-tabular mt-3 text-2xl sm:text-[26px] font-extrabold text-white">
                {formatRupiah(data.summary.total_pendapatan)}
              </p>
              <p className="mt-1 text-xs text-[#B8D9C7]">
                Periode {formatTanggal(dateFrom)} – {formatTanggal(dateTo)}
              </p>
            </div>

            <div className="fs-card p-5 flex flex-col justify-between">
              <span className="text-xs font-semibold text-[#718078]">
                Transaksi Berhasil
              </span>
              <p className="fs-tabular mt-3 text-2xl sm:text-[26px] font-bold text-[#172B24]">
                {data.summary.jumlah_transaksi}
              </p>
              <p className="mt-1 text-xs text-[#718078]">
                Tidak termasuk transaksi dibatalkan
              </p>
            </div>

            <div className="fs-card p-5 flex flex-col justify-between">
              <span className="text-xs font-semibold text-[#718078]">
                Total Unit Terjual
              </span>
              <p className="fs-tabular mt-3 text-2xl sm:text-[26px] font-bold text-[#087F5B]">
                {data.summary.total_unit_terjual}
              </p>
              <p className="mt-1 text-xs text-[#718078]">
                Total unit teralokasi per batch
              </p>
            </div>
          </div>

          {/* Grafik Penjualan Harian */}
          <section className="fs-card p-5">
            <div className="pb-3.5 mb-4 border-b border-[#E0EAE3]">
              <h2 className="text-[15px] font-semibold text-[#172B24]">
                Penjualan per Hari
              </h2>
            </div>
            {data.daily_sales.length === 0 ? (
              <p className="text-sm text-[#718078]">
                Belum ada transaksi berhasil pada rentang tanggal ini.
              </p>
            ) : (
              <div className="space-y-3">
                {data.daily_sales.map((d) => {
                  const val = Number(d.pendapatan || 0);
                  const pct = Math.max(4, Math.round((val / maxDaily) * 100));
                  const isPeak = val > 0 && val === maxDaily;
                  return (
                    <div key={d.tanggal} className="space-y-1.5">
                      <div className="flex justify-between text-xs">
                        <span className="fs-tabular font-medium text-[#172B24]">
                          {formatTanggal(d.tanggal)} ({d.jumlah_transaksi}{" "}
                          transaksi)
                        </span>
                        <span className="fs-tabular font-semibold text-[#087F5B]">
                          {formatRupiah(d.pendapatan)}
                        </span>
                      </div>
                      <div className="h-2.5 w-full rounded-[3px] bg-[#F1F6F2] overflow-hidden">
                        <div
                          className={`h-2.5 rounded-[3px] transition-all ${
                            isPeak
                              ? "fs-accent-gradient"
                              : "fs-primary-gradient"
                          }`}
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
          <section className="fs-card overflow-hidden">
            <div className="border-b border-[#E0EAE3] px-5 py-4">
              <h2 className="text-[15px] font-semibold text-[#172B24]">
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
                <table className="fs-table">
                  <thead>
                    <tr>
                      <th>Peringkat</th>
                      <th>Nama Produk</th>
                      <th>Kategori</th>
                      <th>Unit Terjual</th>
                      <th>Total Pendapatan</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.top_products.map((p, idx) => (
                      <tr key={p.id_produk}>
                        <td className="fs-tabular font-bold text-[#087F5B] whitespace-nowrap">
                          #{String(idx + 1).padStart(2, "0")}
                        </td>
                        <td className="font-semibold text-[#172B24] min-w-[180px] max-w-[260px] truncate">
                          {p.nama_produk}
                        </td>
                        <td className="text-[#718078] whitespace-nowrap">
                          {p.nama_kategori}
                        </td>
                        <td className="fs-tabular font-semibold text-[#172B24] whitespace-nowrap">
                          {p.total_terjual} {p.satuan}
                        </td>
                        <td className="fs-tabular font-semibold text-[#087F5B] whitespace-nowrap">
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
