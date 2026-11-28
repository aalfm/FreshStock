"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Download, RotateCcw, Search } from "lucide-react";
import AppShell from "./AppShell";
import StatusBadge from "./StatusBadge";
import Pagination from "./Pagination";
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
          className="inline-flex items-center gap-1.5 rounded-[10px] border border-[#E4EAE2] bg-white px-3.5 py-2 text-sm font-semibold text-[#1F2D23] hover:bg-[#F7F9F5] disabled:opacity-50"
        >
          <Download className="h-4 w-4 text-[#2F7D45]" />
          <span>Unduh CSV</span>
        </button>
      }
    >
      {/* Filter */}
      <div className="mb-4 flex flex-col gap-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="relative">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#68756B]" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Cari produk atau catatan..."
              className="w-full rounded-[10px] border border-[#E4EAE2] bg-white pl-10 pr-4 py-2 text-sm focus:border-[#2F7D45] focus:outline-none"
            />
          </div>
          <select
            value={jenis}
            onChange={(e) => {
              setJenis(e.target.value);
              setPage(1);
            }}
            aria-label="Filter jenis pergerakan"
            className="rounded-[10px] border border-[#E4EAE2] bg-white px-3.5 py-2 text-sm focus:border-[#2F7D45] focus:outline-none"
          >
            <option value="">Semua Pergerakan</option>
            <option value="stok_masuk">Stok Masuk</option>
            <option value="penjualan">Penjualan</option>
            <option value="pembatalan">Pembatalan</option>
            <option value="pemusnahan">Pemusnahan</option>
            <option value="penyesuaian">Penyesuaian</option>
          </select>
          <input
            type="date"
            value={dateFrom}
            onChange={(e) => {
              setDateFrom(e.target.value);
              setPage(1);
            }}
            aria-label="Dari tanggal"
            className="rounded-[10px] border border-[#E4EAE2] bg-white px-3.5 py-2 text-sm focus:border-[#2F7D45] focus:outline-none"
          />
          <input
            type="date"
            value={dateTo}
            onChange={(e) => {
              setDateTo(e.target.value);
              setPage(1);
            }}
            aria-label="Sampai tanggal"
            className="rounded-[10px] border border-[#E4EAE2] bg-white px-3.5 py-2 text-sm focus:border-[#2F7D45] focus:outline-none"
          />
        </div>
        {hasFilters && (
          <div>
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex items-center gap-1.5 rounded-[10px] border border-[#E4EAE2] bg-white px-3 py-1.5 text-xs font-semibold text-[#68756B] hover:bg-[#F7F9F5] hover:text-[#1F2D23]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset Filter
            </button>
          </div>
        )}
      </div>

      {/* Table */}
      <div className="rounded-[14px] border border-[#E4EAE2] bg-white overflow-hidden">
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
              <table className="w-full text-left text-sm">
                <thead className="bg-[#F7F9F5] border-b border-[#E4EAE2] text-xs font-semibold text-[#68756B]">
                  <tr>
                    <th className="px-5 py-3.5">Waktu</th>
                    <th className="px-5 py-3.5">Produk & Batch</th>
                    <th className="px-5 py-3.5">Jenis</th>
                    <th className="px-5 py-3.5 text-right">Perubahan</th>
                    <th className="px-5 py-3.5 text-right">Sebelum → Sesudah</th>
                    <th className="px-5 py-3.5">Pelaksana</th>
                    <th className="px-5 py-3.5">Catatan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E4EAE2]">
                  {items.map((r) => (
                    <tr key={r.id_riwayat} className="hover:bg-[#F7F9F5]/60">
                      <td className="px-5 py-3.5 text-xs text-[#68756B] whitespace-nowrap">
                        {formatTanggalWaktu(r.created_at)}
                      </td>
                      <td className="px-5 py-3.5">
                        <p className="font-semibold text-[#1F2D23]">
                          {r.nama_produk}
                        </p>
                        <p className="text-xs text-[#68756B]">
                          Batch #{r.id_batch}
                          {r.referensi_id
                            ? ` · ${formatNoTransaksi(r.referensi_id)}`
                            : ""}
                        </p>
                      </td>
                      <td className="px-5 py-3.5">
                        <StatusBadge variant={r.jenis_pergerakan} />
                      </td>
                      <td
                        className={`px-5 py-3.5 text-right font-bold ${
                          r.perubahan_stok > 0
                            ? "text-[#27834A]"
                            : r.perubahan_stok < 0
                            ? "text-[#D84B45]"
                            : "text-[#68756B]"
                        }`}
                      >
                        {r.perubahan_stok > 0
                          ? `+${r.perubahan_stok}`
                          : r.perubahan_stok}{" "}
                        {r.satuan}
                      </td>
                      <td className="px-5 py-3.5 text-right text-xs font-medium text-[#1F2D23]">
                        {r.stok_sebelum} → {r.stok_sesudah} {r.satuan}
                      </td>
                      <td className="px-5 py-3.5 text-xs text-[#68756B]">
                        {r.nama_pengguna}
                      </td>
                      <td className="px-5 py-3.5 text-xs text-[#68756B]">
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
