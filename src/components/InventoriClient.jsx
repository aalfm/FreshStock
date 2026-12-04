"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Download,
  PackagePlus,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Trash2,
} from "lucide-react";
import AppShell from "./AppShell";
import StatusBadge from "./StatusBadge";
import ConfirmDialog from "./ConfirmDialog";
import Modal from "./Modal";
import Pagination from "./Pagination";
import { EmptyState, ErrorState, LoadingState } from "./DataState";
import { useToast } from "./ToastProvider";
import { formatTanggal } from "@/lib/format";
import { downloadCsv } from "@/lib/csv";

export default function InventoriClient({ user, initialStatus = "" }) {
  const { showToast } = useToast();
  const [items, setItems] = useState([]);
  const [summary, setSummary] = useState(null);
  const [pagination, setPagination] = useState(null);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [search, setSearch] = useState("");
  const [filterKategori, setFilterKategori] = useState("");
  const [filterStatus, setFilterStatus] = useState(initialStatus);
  const [expFrom, setExpFrom] = useState("");
  const [expTo, setExpTo] = useState("");
  const [page, setPage] = useState(1);
  const abortRef = useRef(null);

  const [writeOffTarget, setWriteOffTarget] = useState(null);
  const [writingOff, setWritingOff] = useState(false);

  const [adjustTarget, setAdjustTarget] = useState(null);
  const [adjustStock, setAdjustStock] = useState("");
  const [adjustNote, setAdjustNote] = useState("");
  const [adjusting, setAdjusting] = useState(false);

  useEffect(() => {
    fetch("/api/kategori")
      .then((r) => r.json())
      .then((j) => setCategories(j.data || []))
      .catch(() => {});
  }, []);

  const buildFilterParams = useCallback(
    (includePage = true) => {
      const params = new URLSearchParams();
      if (search.trim()) params.set("search", search.trim());
      if (filterKategori) params.set("id_kategori", filterKategori);
      if (filterStatus) params.set("status", filterStatus);
      if (expFrom) params.set("exp_from", expFrom);
      if (expTo) params.set("exp_to", expTo);
      if (includePage) {
        params.set("page", String(page));
        params.set("limit", "20");
      }
      return params;
    },
    [search, filterKategori, filterStatus, expFrom, expTo, page]
  );

  const loadData = useCallback(async () => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setLoading(true);
    setError("");
    try {
      const params = buildFilterParams(true);
      const res = await fetch(`/api/batch-stok?${params.toString()}`, {
        signal: controller.signal,
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Gagal memuat inventori.");
      setItems(json.data);
      setSummary(json.summary);
      setPagination(json.pagination || null);
      if (json.pagination && json.pagination.total_pages > 0) {
        const maxPages = json.pagination.total_pages;
        setPage((prev) => (prev > maxPages ? maxPages : prev));
      }
    } catch (err) {
      if (err.name === "AbortError") return;
      setError(err.message);
    } finally {
      if (abortRef.current === controller) {
        setLoading(false);
      }
    }
  }, [buildFilterParams]);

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
    setFilterKategori("");
    setFilterStatus("");
    setExpFrom("");
    setExpTo("");
    setPage(1);
  }

  async function handleExportCsv() {
    try {
      const params = buildFilterParams(false);
      params.set("all", "true");
      const res = await fetch(`/api/batch-stok?${params.toString()}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Gagal mengekspor data.");

      const headers = [
        "ID Batch",
        "Nama Produk",
        "Kategori",
        "Jumlah Masuk",
        "Stok Tersisa",
        "Satuan",
        "Tanggal Masuk",
        "Tanggal Kedaluwarsa",
        "Status Batch",
      ];
      const rows = (json.data || []).map((b) => [
        b.id_batch,
        b.nama_produk,
        b.nama_kategori,
        b.jumlah_masuk,
        b.stok_tersisa,
        b.satuan,
        b.tanggal_masuk,
        b.tanggal_kedaluwarsa,
        b.status_batch,
      ]);
      downloadCsv("inventori-batch.csv", headers, rows);
    } catch (err) {
      showToast(err.message || "Gagal mengekspor CSV.", "error");
    }
  }

  async function handleWriteOff() {
    if (!writeOffTarget) return;
    setWritingOff(true);
    try {
      const res = await fetch(`/api/batch-stok/${writeOffTarget.id_batch}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "write_off",
          catatan: `Pemusnahan batch #${writeOffTarget.id_batch} (${writeOffTarget.nama_produk})`,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        showToast(json.error || "Gagal memusnahkan stok batch.", "error");
        return;
      }
      showToast(json.message, "success");
      setWriteOffTarget(null);
      loadData();
    } catch {
      showToast("Terjadi kesalahan saat memusnahkan batch.", "error");
    } finally {
      setWritingOff(false);
    }
  }

  function openAdjustModal(batch) {
    setAdjustTarget(batch);
    setAdjustStock(String(batch.stok_tersisa));
    setAdjustNote("");
  }

  async function handleAdjustSubmit(e) {
    e.preventDefault();
    if (!adjustTarget) return;
    const targetQty = Number(adjustStock);
    if (
      !Number.isInteger(targetQty) ||
      targetQty < 0 ||
      targetQty > adjustTarget.jumlah_masuk
    ) {
      showToast(
        `Stok baru harus bilangan bulat 0 - ${adjustTarget.jumlah_masuk}.`,
        "warning"
      );
      return;
    }

    setAdjusting(true);
    try {
      const res = await fetch(`/api/batch-stok/${adjustTarget.id_batch}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "adjust",
          stok_baru: targetQty,
          catatan: adjustNote.trim(),
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        showToast(json.error || "Gagal menyesuaikan stok.", "error");
        return;
      }
      showToast(json.message, "success");
      setAdjustTarget(null);
      loadData();
    } catch {
      showToast("Terjadi kesalahan saat menyesuaikan stok.", "error");
    } finally {
      setAdjusting(false);
    }
  }

  const hasFilters = Boolean(
    search || filterKategori || filterStatus || expFrom || expTo
  );

  return (
    <AppShell
      user={user}
      title="Inventori Batch"
      description="Pantau stok layak jual, tanggal kedaluwarsa, dan penyesuaian stok setiap batch."
      actions={
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-[10px] border border-[#E4EAE2] bg-white px-3.5 py-2 text-sm font-semibold text-[#1F2D23] hover:bg-[#F7F9F5] disabled:opacity-50"
          >
            <Download className="h-4 w-4 text-[#2F7D45]" />
            <span className="hidden sm:inline">Unduh CSV</span>
          </button>
          <Link
            href="/stok-masuk"
            className="inline-flex items-center gap-1.5 rounded-[10px] bg-[#2F7D45] px-4 py-2 text-sm font-semibold text-white hover:bg-[#256638]"
          >
            <PackagePlus className="h-4 w-4" />
            <span>Catat Stok Masuk</span>
          </Link>
        </div>
      }
    >
      {/* 4 Kartu Ringkasan */}
      {summary && (
        <div className="mb-5 grid grid-cols-2 lg:grid-cols-5 gap-4">
          <div className="rounded-[14px] border border-[#E4EAE2] bg-white p-4">
            <p className="text-xs font-medium text-[#68756B]">
              Total Stok Layak Jual
            </p>
            <p className="mt-1.5 text-2xl font-bold text-[#2F7D45]">
              {summary.total_stok_layak}
            </p>
          </div>
          <div className="rounded-[14px] border border-[#E4EAE2] bg-white p-4">
            <p className="text-xs font-medium text-[#68756B]">
              Produk Stok Menipis
            </p>
            <p className="mt-1.5 text-2xl font-bold text-[#D99122]">
              {summary.produk_stok_menipis}
            </p>
          </div>
          <div className="rounded-[14px] border border-[#E4EAE2] bg-white p-4">
            <p className="text-xs font-medium text-[#68756B]">
              Produk Stok Habis
            </p>
            <p className="mt-1.5 text-2xl font-bold text-[#D84B45]">
              {summary.produk_stok_habis ?? 0}
            </p>
          </div>
          <div className="rounded-[14px] border border-[#E4EAE2] bg-white p-4">
            <p className="text-xs font-medium text-[#68756B]">
              Batch Segera Kedaluwarsa
            </p>
            <p className="mt-1.5 text-2xl font-bold text-[#D99122]">
              {summary.batch_mendekati}
            </p>
          </div>
          <div className="rounded-[14px] border border-[#E4EAE2] bg-white p-4">
            <p className="text-xs font-medium text-[#68756B]">
              Batch Kedaluwarsa
            </p>
            <p className="mt-1.5 text-2xl font-bold text-[#D84B45]">
              {summary.batch_kedaluwarsa}
            </p>
          </div>
        </div>
      )}

      {/* Filter Bar */}
      <div className="mb-4 flex flex-col gap-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
          <div className="relative sm:col-span-2 lg:col-span-2">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#68756B]" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Cari nama produk..."
              className="w-full rounded-[10px] border border-[#E4EAE2] bg-white pl-10 pr-4 py-2 text-sm focus:border-[#2F7D45] focus:outline-none"
            />
          </div>
          <select
            value={filterKategori}
            onChange={(e) => {
              setFilterKategori(e.target.value);
              setPage(1);
            }}
            aria-label="Filter kategori"
            className="rounded-[10px] border border-[#E4EAE2] bg-white px-3 py-2 text-sm focus:border-[#2F7D45] focus:outline-none"
          >
            <option value="">Semua Kategori</option>
            {categories.map((c) => (
              <option key={c.id_kategori} value={c.id_kategori}>
                {c.nama_kategori}
              </option>
            ))}
          </select>
          <select
            value={filterStatus}
            onChange={(e) => {
              setFilterStatus(e.target.value);
              setPage(1);
            }}
            aria-label="Filter status batch"
            className="rounded-[10px] border border-[#E4EAE2] bg-white px-3 py-2 text-sm focus:border-[#2F7D45] focus:outline-none"
          >
            <option value="">Semua Status</option>
            <option value="aman">Aman</option>
            <option value="mendekati">Segera Kedaluwarsa</option>
            <option value="kedaluwarsa">Kedaluwarsa</option>
          </select>
          <div className="flex items-center gap-2 sm:col-span-2 lg:col-span-2">
            <input
              type="date"
              value={expFrom}
              onChange={(e) => {
                setExpFrom(e.target.value);
                setPage(1);
              }}
              aria-label="Kedaluwarsa dari"
              title="Kedaluwarsa dari"
              className="min-w-0 flex-1 rounded-[10px] border border-[#E4EAE2] bg-white px-3 py-2 text-sm focus:border-[#2F7D45] focus:outline-none"
            />
            <span className="shrink-0 text-xs text-[#68756B]">-</span>
            <input
              type="date"
              value={expTo}
              onChange={(e) => {
                setExpTo(e.target.value);
                setPage(1);
              }}
              aria-label="Kedaluwarsa sampai"
              title="Kedaluwarsa sampai"
              className="min-w-0 flex-1 rounded-[10px] border border-[#E4EAE2] bg-white px-3 py-2 text-sm focus:border-[#2F7D45] focus:outline-none"
            />
          </div>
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
              title="Belum ada batch stok"
              description="Catat penerimaan stok masuk untuk mulai memantau batch dan kedaluwarsa."
            />
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-[#F7F9F5] border-b border-[#E4EAE2] text-xs font-semibold text-[#68756B]">
                  <tr>
                    <th className="px-5 py-3.5">ID Batch</th>
                    <th className="px-5 py-3.5">Nama Produk</th>
                    <th className="px-5 py-3.5 text-right">Jumlah Masuk</th>
                    <th className="px-5 py-3.5 text-right">Stok Tersisa</th>
                    <th className="px-5 py-3.5">Tanggal Masuk</th>
                    <th className="px-5 py-3.5">Kedaluwarsa</th>
                    <th className="px-5 py-3.5">Status Batch</th>
                    <th className="px-5 py-3.5 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E4EAE2]">
                  {items.map((b) => (
                    <tr key={b.id_batch} className="hover:bg-[#F7F9F5]/60">
                      <td className="px-5 py-3.5 font-semibold text-[#1F2D23]">
                        #{b.id_batch}
                      </td>
                      <td className="px-5 py-3.5">
                        <p className="font-semibold text-[#1F2D23]">
                          {b.nama_produk}
                        </p>
                        <p className="text-xs text-[#68756B]">
                          {b.nama_kategori}
                        </p>
                      </td>
                      <td className="px-5 py-3.5 text-right text-[#68756B]">
                        {b.jumlah_masuk} {b.satuan}
                      </td>
                      <td className="px-5 py-3.5 text-right font-semibold text-[#1F2D23]">
                        {b.stok_tersisa} {b.satuan}
                      </td>
                      <td className="px-5 py-3.5 text-[#68756B]">
                        {formatTanggal(b.tanggal_masuk)}
                      </td>
                      <td className="px-5 py-3.5 font-medium text-[#1F2D23]">
                        {formatTanggal(b.tanggal_kedaluwarsa)}
                      </td>
                      <td className="px-5 py-3.5">
                        <StatusBadge
                          variant={
                            b.status_batch === "aman"
                              ? "batch_aman"
                              : b.status_batch
                          }
                        />
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openAdjustModal(b)}
                            title="Sesuaikan Stok Opname"
                            aria-label={`Sesuaikan batch ${b.id_batch}`}
                            className="rounded-lg border border-[#E4EAE2] p-1.5 text-[#68756B] hover:bg-[#F7F9F5] hover:text-[#1F2D23]"
                          >
                            <SlidersHorizontal className="h-4 w-4" />
                          </button>
                          {b.stok_tersisa > 0 && (
                            <button
                              type="button"
                              onClick={() => setWriteOffTarget(b)}
                              title="Musnahkan Sisa Stok"
                              aria-label={`Musnahkan batch ${b.id_batch}`}
                              className="rounded-lg border border-[#E4EAE2] p-1.5 text-[#D84B45] hover:bg-[#FDECEC]"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          )}
                        </div>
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

      {/* Modal Penyesuaian Stok Opname */}
      <Modal
        open={Boolean(adjustTarget)}
        title={
          adjustTarget
            ? `Sesuaikan Stok Batch #${adjustTarget.id_batch}`
            : "Sesuaikan Stok"
        }
        onClose={() => setAdjustTarget(null)}
        maxWidthClass="max-w-md"
        preventClose={adjusting}
      >
        {adjustTarget && (
          <form onSubmit={handleAdjustSubmit} className="space-y-4">
            <div className="rounded-[10px] bg-[#F7F9F5] p-3 text-xs text-[#68756B]">
              <p className="font-semibold text-[#1F2D23]">
                {adjustTarget.nama_produk}
              </p>
              <p className="mt-0.5">
                Stok saat ini: {adjustTarget.stok_tersisa} /{" "}
                {adjustTarget.jumlah_masuk} {adjustTarget.satuan}
              </p>
            </div>
            <div>
              <label className="block text-[13px] font-medium text-[#1F2D23]">
                Stok Tersisa Baru ({adjustTarget.satuan}){" "}
                <span className="text-[#D84B45]">*</span>
              </label>
              <input
                type="number"
                min="0"
                max={adjustTarget.jumlah_masuk}
                step="1"
                required
                value={adjustStock}
                onChange={(e) => setAdjustStock(e.target.value)}
                className="mt-1.5 w-full rounded-[10px] border border-[#E4EAE2] px-3.5 py-2 text-sm focus:border-[#2F7D45] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[13px] font-medium text-[#1F2D23]">
                Catatan Alasan
              </label>
              <textarea
                rows={2}
                value={adjustNote}
                onChange={(e) => setAdjustNote(e.target.value)}
                placeholder="Contoh: Hasil stok opname fisik mingguan"
                className="mt-1.5 w-full rounded-[10px] border border-[#E4EAE2] px-3.5 py-2 text-sm focus:border-[#2F7D45] focus:outline-none"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setAdjustTarget(null)}
                className="rounded-[10px] border border-[#E4EAE2] bg-white px-4 py-2 text-sm font-semibold text-[#1F2D23] hover:bg-[#F7F9F5]"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={
                  adjusting ||
                  Number(adjustStock) === Number(adjustTarget.stok_tersisa)
                }
                className="rounded-[10px] bg-[#2F7D45] px-4 py-2 text-sm font-semibold text-white hover:bg-[#256638] disabled:opacity-60"
              >
                {adjusting ? "Menyimpan..." : "Simpan Penyesuaian"}
              </button>
            </div>
          </form>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(writeOffTarget)}
        title="Musnahkan Sisa Stok Batch"
        message={`Tandai seluruh sisa stok (${writeOffTarget?.stok_tersisa} ${writeOffTarget?.satuan}) pada Batch #${writeOffTarget?.id_batch} (${writeOffTarget?.nama_produk}) sebagai dimusnahkan (stok menjadi 0)? Perubahan ini dicatat ke riwayat stok.`}
        confirmLabel="Ya, Musnahkan"
        loading={writingOff}
        onConfirm={handleWriteOff}
        onCancel={() => setWriteOffTarget(null)}
      />
    </AppShell>
  );
}
