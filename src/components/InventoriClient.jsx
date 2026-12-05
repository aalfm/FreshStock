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
import CustomSelect from "./CustomSelect";
import DatePickerField from "./DatePickerField";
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
            className="fs-btn-secondary inline-flex items-center gap-1.5 px-3.5 py-2 text-sm"
          >
            <Download className="h-4 w-4 text-[#087F5B]" strokeWidth={1.75} />
            <span className="hidden sm:inline">Unduh CSV</span>
          </button>
          <Link
            href="/stok-masuk"
            className="fs-btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-sm"
          >
            <PackagePlus className="h-4 w-4" strokeWidth={1.75} />
            <span>Catat Stok Masuk</span>
          </Link>
        </div>
      }
    >
      {/* 5 Summary Metrics */}
      {summary && (
        <div className="mb-5 grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-3.5">
          <div className="fs-card p-4 border-l-[3px] border-l-[#159B68]">
            <p className="text-xs font-semibold text-[#718078]">
              Total Stok Layak Jual
            </p>
            <p className="fs-tabular mt-1.5 text-2xl font-bold text-[#087F5B]">
              {summary.total_stok_layak}
            </p>
          </div>
          <div className="fs-card p-4 border-l-[3px] border-l-[#D98218]">
            <p className="text-xs font-semibold text-[#718078]">
              Produk Stok Menipis
            </p>
            <p className="fs-tabular mt-1.5 text-2xl font-bold text-[#172B24]">
              {summary.produk_stok_menipis}
            </p>
          </div>
          <div className="fs-card p-4 border-l-[3px] border-l-[#D84B45]">
            <p className="text-xs font-semibold text-[#718078]">
              Produk Stok Habis
            </p>
            <p className="fs-tabular mt-1.5 text-2xl font-bold text-[#B9322D]">
              {summary.produk_stok_habis ?? 0}
            </p>
          </div>
          <div className="fs-card p-4 border-l-[3px] border-l-[#D98218]">
            <p className="text-xs font-semibold text-[#718078]">
              Batch Segera Kedaluwarsa
            </p>
            <p className="fs-tabular mt-1.5 text-2xl font-bold text-[#9A5B0C]">
              {summary.batch_mendekati}
            </p>
          </div>
          <div className="fs-card p-4 border-l-[3px] border-l-[#D84B45] col-span-2 md:col-span-1">
            <p className="text-xs font-semibold text-[#718078]">
              Batch Kedaluwarsa
            </p>
            <p className="fs-tabular mt-1.5 text-2xl font-bold text-[#B9322D]">
              {summary.batch_kedaluwarsa}
            </p>
          </div>
        </div>
      )}

      {/* Filter Bar */}
      <div className="mb-4 flex flex-wrap items-center gap-2.5">
        <div className="relative w-full md:flex-1 md:min-w-[180px] lg:max-w-[300px]">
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
            placeholder="Cari nama produk..."
            className="fs-input fs-input-compact w-full pl-9 pr-3"
          />
        </div>
        <CustomSelect
          size="compact"
          value={filterKategori}
          onChange={(val) => {
            setFilterKategori(val);
            setPage(1);
          }}
          ariaLabel="Filter kategori"
          className="w-full sm:w-[175px] shrink-0"
          options={[
            { value: "", label: "Semua Kategori" },
            ...categories.map((c) => ({
              value: String(c.id_kategori),
              label: c.nama_kategori,
            })),
          ]}
        />
        <CustomSelect
          size="compact"
          value={filterStatus}
          onChange={(val) => {
            setFilterStatus(val);
            setPage(1);
          }}
          ariaLabel="Filter status batch"
          className="w-full sm:w-[170px] shrink-0"
          options={[
            { value: "", label: "Semua Status" },
            { value: "aman", label: "Aman" },
            { value: "mendekati", label: "Segera Kedaluwarsa" },
            { value: "kedaluwarsa", label: "Kedaluwarsa" },
          ]}
        />
        <div className="flex w-full sm:w-auto items-center gap-2 shrink-0">
          <DatePickerField
            size="compact"
            value={expFrom}
            max={expTo}
            onChange={(val) => {
              setExpFrom(val);
              setPage(1);
            }}
            ariaLabel="Kedaluwarsa dari"
            title="Kedaluwarsa dari"
            placeholder="Exp. dari"
            className="flex-1 sm:w-[144px] sm:flex-none"
          />
          <span className="shrink-0 text-xs text-[#718078]">-</span>
          <DatePickerField
            size="compact"
            value={expTo}
            min={expFrom}
            onChange={(val) => {
              setExpTo(val);
              setPage(1);
            }}
            ariaLabel="Kedaluwarsa sampai"
            title="Kedaluwarsa sampai"
            placeholder="Exp. sampai"
            className="flex-1 sm:w-[144px] sm:flex-none"
          />
        </div>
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
              title="Belum ada batch stok"
              description="Catat penerimaan stok masuk untuk mulai memantau batch dan kedaluwarsa."
            />
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="fs-table">
                <thead>
                  <tr>
                    <th>ID Batch</th>
                    <th>Nama Produk</th>
                    <th>Masuk</th>
                    <th>Sisa & Rasio</th>
                    <th>Tanggal Masuk</th>
                    <th>Kedaluwarsa</th>
                    <th>Status Batch</th>
                    <th>Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((b) => {
                    const ratio =
                      b.jumlah_masuk > 0
                        ? Math.round((b.stok_tersisa / b.jumlah_masuk) * 100)
                        : 0;
                    return (
                      <tr key={b.id_batch}>
                        <td className="fs-tabular font-semibold text-[#172B24] whitespace-nowrap">
                          #{b.id_batch}
                        </td>
                        <td className="min-w-[180px] max-w-[260px]">
                          <p className="truncate font-semibold text-[#172B24]">
                            {b.nama_produk}
                          </p>
                          <p className="truncate text-xs text-[#718078]">
                            {b.nama_kategori}
                          </p>
                        </td>
                        <td className="fs-tabular text-[#718078] whitespace-nowrap">
                          {b.jumlah_masuk} {b.satuan}
                        </td>
                        <td className="fs-tabular whitespace-nowrap">
                          <span className="font-semibold text-[#172B24]">
                            {b.stok_tersisa} {b.satuan}
                          </span>
                          <div className="mt-1 h-1.5 w-20 rounded-[3px] bg-[#F1F6F2] overflow-hidden">
                            <div
                              className={`h-full rounded-[3px] ${
                                b.status_batch === "kedaluwarsa"
                                  ? "bg-[#D84B45]"
                                  : b.status_batch === "mendekati"
                                  ? "bg-[#D98218]"
                                  : "bg-[#159B68]"
                              }`}
                              style={{
                                width: `${Math.min(100, Math.max(0, ratio))}%`,
                              }}
                            />
                          </div>
                        </td>
                        <td className="fs-tabular text-[#718078] whitespace-nowrap">
                          {formatTanggal(b.tanggal_masuk)}
                        </td>
                        <td className="fs-tabular font-medium text-[#172B24] whitespace-nowrap">
                          {formatTanggal(b.tanggal_kedaluwarsa)}
                        </td>
                        <td className="whitespace-nowrap">
                          <StatusBadge
                            variant={
                              b.status_batch === "aman"
                                ? "batch_aman"
                                : b.status_batch
                            }
                          />
                        </td>
                        <td className="whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => openAdjustModal(b)}
                              title="Sesuaikan Stok Opname"
                              aria-label={`Sesuaikan batch ${b.id_batch}`}
                              className="rounded-[6px] border border-[#E0EAE3] p-1.5 text-[#718078] hover:bg-[#F1F6F2] hover:text-[#172B24] transition-colors"
                            >
                              <SlidersHorizontal
                                className="h-4 w-4"
                                strokeWidth={1.75}
                              />
                            </button>
                            {b.stok_tersisa > 0 && (
                              <button
                                type="button"
                                onClick={() => setWriteOffTarget(b)}
                                title="Musnahkan Sisa Stok"
                                aria-label={`Musnahkan batch ${b.id_batch}`}
                                className="rounded-[6px] border border-[#E0EAE3] p-1.5 text-[#B9322D] hover:bg-[#FDECEC] transition-colors"
                              >
                                <Trash2
                                  className="h-4 w-4"
                                  strokeWidth={1.75}
                                />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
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
            <div className="rounded-[8px] border border-[#E0EAE3] bg-[#F7FAF6] p-3.5 text-xs text-[#718078]">
              <p className="font-semibold text-[#172B24]">
                {adjustTarget.nama_produk}
              </p>
              <p className="fs-tabular mt-0.5">
                Stok saat ini: {adjustTarget.stok_tersisa} /{" "}
                {adjustTarget.jumlah_masuk} {adjustTarget.satuan}
              </p>
            </div>
            <div>
              <label className="block text-[13px] font-semibold text-[#172B24]">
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
                className="fs-input fs-tabular mt-1.5 w-full px-3.5 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-[13px] font-semibold text-[#172B24]">
                Catatan Alasan
              </label>
              <textarea
                rows={2}
                value={adjustNote}
                onChange={(e) => setAdjustNote(e.target.value)}
                placeholder="Contoh: Hasil stok opname fisik mingguan"
                className="fs-input mt-1.5 w-full px-3.5 py-2 text-sm"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setAdjustTarget(null)}
                className="fs-btn-secondary px-4 py-2 text-sm"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={
                  adjusting ||
                  Number(adjustStock) === Number(adjustTarget.stok_tersisa)
                }
                className="fs-btn-primary px-4 py-2 text-sm"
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
