"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Download, RotateCcw, Search } from "lucide-react";
import AppShell from "./AppShell";
import StatusBadge from "./StatusBadge";
import Pagination from "./Pagination";
import CustomSelect from "./CustomSelect";
import DatePickerField from "./DatePickerField";
import { EmptyState, ErrorState, LoadingState } from "./DataState";
import { formatNoTransaksi, formatTanggalWaktu } from "@/lib/format";
import { downloadCsv } from "@/lib/csv";
import { parseResponseJson } from "@/lib/http";
import { useToast } from "./ToastProvider";

export default function RiwayatStokClient({ user }) {
  const { showToast } = useToast();
  const [items, setItems] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [search, setSearch] = useState("");
  const [jenis, setJenis] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [page, setPage] = useState(1);
  const abortRef = useRef(null);

  const loadData = useCallback(async () => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set("search", search.trim());
      if (jenis) params.set("jenis", jenis);
      if (dateFrom) params.set("date_from", dateFrom);
      if (dateTo) params.set("date_to", dateTo);
      params.set("page", String(page));
      params.set("limit", "25");

      const res = await fetch(`/api/riwayat-stok?${params.toString()}`, {
        signal: controller.signal,
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "Gagal memuat riwayat stok.");
      }
      setItems(json.data || []);
      setPagination(json.pagination || null);
      if (
        json.pagination &&
        json.pagination.total_pages > 0 &&
        page > json.pagination.total_pages
      ) {
        setPage(json.pagination.total_pages);
      }
    } catch (err) {
      if (err.name === "AbortError") return;
      setError(err.message);
    } finally {
      if (abortRef.current === controller) {
        setLoading(false);
      }
    }
  }, [search, jenis, dateFrom, dateTo, page]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadData();
    }, search ? 250 : 0);
    return () => {
      clearTimeout(timer);
      abortRef.current?.abort();
    };
  }, [loadData, search]);

  function resetFilters() {
    setSearch("");
    setJenis("");
    setDateFrom("");
    setDateTo("");
    setPage(1);
  }

  async function handleExportCsv() {
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set("search", search.trim());
      if (jenis) params.set("jenis", jenis);
      if (dateFrom) params.set("date_from", dateFrom);
      if (dateTo) params.set("date_to", dateTo);
      params.set("all", "true");

      const res = await fetch(`/api/riwayat-stok?${params.toString()}`);
      const json = await parseResponseJson(res);
      if (!res.ok) {
        throw new Error(json.error || "Gagal mengekspor riwayat stok.");
      }

      const headers = [
        "Waktu",
        "Produk",
        "Batch",
        "Jenis Pergerakan",
        "Perubahan",
        "Stok Sebelum",
        "Stok Sesudah",
        "Oleh",
        "Catatan",
      ];
      const rows = (json.data || []).map((r) => [
        r.created_at,
        r.nama_produk,
        `#${r.id_batch}`,
        r.jenis_pergerakan,
        r.perubahan_stok,
        r.stok_sebelum,
        r.stok_sesudah,
        r.nama_pengguna,
        r.catatan || "",
      ]);
      downloadCsv("riwayat-pergerakan-stok.csv", headers, rows);
    } catch (err) {
      showToast(err.message || "Gagal mengunduh CSV.", "error");
    }
  }

  const hasFilters = Boolean(search || jenis || dateFrom || dateTo);

  return (
    <AppShell
      user={user}
      title="Riwayat Pergerakan Stok"
      description="Audit log keluar-masuk stok setiap batch dari penerimaan, penjualan FEFO, pembatalan, hingga penyesuaian."
      actions={
        <button
          type="button"
          onClick={handleExportCsv}
          disabled={items.length === 0 || loading}
          className="fs-btn-secondary inline-flex items-center gap-1.5 px-3.5 py-2 text-sm"
        >
          <Download className="h-4 w-4 text-[#087F5B]" strokeWidth={1.75} />
          <span>Unduh CSV</span>
        </button>
      }
    >
      {/* Filter */}
      <div className="mb-4 flex flex-wrap items-center gap-2.5">
        <div className="relative w-full md:flex-1 md:min-w-[200px] lg:max-w-[400px]">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[#718078]"
            strokeWidth={1.75}
          />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Cari produk atau catatan..."
            className="fs-input fs-filter-control w-full pl-9 pr-3"
          />
        </div>
        <CustomSelect
          size="compact"
          value={jenis}
          onChange={(val) => {
            setJenis(val);
            setPage(1);
          }}
          ariaLabel="Filter jenis pergerakan"
          className="w-full sm:w-[176px] shrink-0"
          options={[
            { value: "", label: "Semua Pergerakan" },
            { value: "stok_masuk", label: "Stok Masuk" },
            { value: "penjualan", label: "Penjualan" },
            { value: "pembatalan", label: "Pembatalan" },
            { value: "pemusnahan", label: "Pemusnahan" },
            { value: "penyesuaian", label: "Penyesuaian" },
          ]}
        />
        <DatePickerField
          size="compact"
          value={dateFrom}
          max={dateTo}
          onChange={(val) => {
            setDateFrom(val);
            setPage(1);
          }}
          ariaLabel="Dari tanggal"
          title="Dari tanggal"
          placeholder="Dari tanggal"
          className="w-[calc(50%-5px)] sm:w-[144px] shrink-0"
        />
        <DatePickerField
          size="compact"
          value={dateTo}
          min={dateFrom}
          onChange={(val) => {
            setDateTo(val);
            setPage(1);
          }}
          ariaLabel="Sampai tanggal"
          title="Sampai tanggal"
          placeholder="Sampai tanggal"
          className="w-[calc(50%-5px)] sm:w-[144px] shrink-0"
        />
        {hasFilters && (
          <button
            type="button"
            onClick={resetFilters}
            className="fs-btn-secondary inline-flex h-[36px] shrink-0 items-center gap-1.5 px-2.5 text-xs text-[#718078]"
          >
            <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.75} />
            <span>Reset</span>
          </button>
        )}
      </div>

      {/* Table */}
      <div className="fs-card overflow-hidden">
        {loading ? (
          <LoadingState rows={5} />
        ) : error ? (
          <div className="p-4">
            <ErrorState message={error} onRetry={loadData} />
          </div>
        ) : items.length === 0 ? (
          <div className="p-4">
            <EmptyState
              title="Belum ada riwayat pergerakan stok"
              description="Aktivitas stok masuk, penjualan, pembatalan, pemusnahan, dan opname akan tercatat di sini."
            />
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="fs-table">
                <thead>
                  <tr>
                    <th>Waktu</th>
                    <th>Produk & Batch</th>
                    <th>Jenis</th>
                    <th>Perubahan</th>
                    <th>Stok Sebelum</th>
                    <th>Stok Sesudah</th>
                    <th>Pelaksana</th>
                    <th>Catatan</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((r) => (
                    <tr key={r.id_riwayat}>
                      <td className="fs-tabular text-xs text-[#718078] whitespace-nowrap">
                        {formatTanggalWaktu(r.created_at)}
                      </td>
                      <td className="min-w-[135px] max-w-[175px]">
                        <p className="truncate font-semibold text-[#172B24]">
                          {r.nama_produk}
                        </p>
                        <p className="fs-tabular text-xs text-[#718078] whitespace-nowrap">
                          Batch #{r.id_batch}
                          {r.referensi_id
                            ? ` · ${formatNoTransaksi(r.referensi_id)}`
                            : ""}
                        </p>
                      </td>
                      <td className="whitespace-nowrap">
                        <StatusBadge variant={r.jenis_pergerakan} />
                      </td>
                      <td
                        className={`fs-tabular text-xs sm:text-sm font-bold whitespace-nowrap ${
                          r.perubahan_stok > 0
                            ? "text-[#087F5B]"
                            : r.perubahan_stok < 0
                            ? "text-[#B9322D]"
                            : "text-[#718078]"
                        }`}
                      >
                        {r.perubahan_stok > 0
                          ? `+${r.perubahan_stok}`
                          : r.perubahan_stok}{" "}
                        {r.satuan}
                      </td>
                      <td className="fs-tabular text-xs font-medium text-[#718078] whitespace-nowrap">
                        {r.stok_sebelum} {r.satuan}
                      </td>
                      <td className="fs-tabular text-xs font-semibold text-[#172B24] whitespace-nowrap">
                        {r.stok_sesudah} {r.satuan}
                      </td>
                      <td
                        className="text-xs text-[#718078] max-w-[115px] truncate"
                        title={r.nama_pengguna}
                      >
                        {r.nama_pengguna}
                      </td>
                      <td
                        className="text-xs text-[#718078] max-w-[155px] truncate"
                        title={r.catatan || ""}
                      >
                        {r.catatan || "-"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination pagination={pagination} onPageChange={setPage} />
          </>
        )}
      </div>
    </AppShell>
  );
}
