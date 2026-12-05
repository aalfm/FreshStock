"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Eye, Search, Ban, Printer, RotateCcw } from "lucide-react";
import AppShell from "./AppShell";
import FreshStockLogo from "./FreshStockLogo";
import StatusBadge from "./StatusBadge";
import ConfirmDialog from "./ConfirmDialog";
import Modal from "./Modal";
import Pagination from "./Pagination";
import CustomSelect from "./CustomSelect";
import DatePickerField from "./DatePickerField";
import { EmptyState, ErrorState, LoadingState } from "./DataState";
import { useToast } from "./ToastProvider";
import {
  formatNoTransaksi,
  formatRupiah,
  formatTanggal,
  formatTanggalWaktu,
} from "@/lib/format";
import { parseResponseJson } from "@/lib/http";

export default function TransaksiClient({ user }) {
  const { showToast } = useToast();
  const [items, setItems] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [page, setPage] = useState(1);
  const abortRef = useRef(null);

  const [detail, setDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const detailAbortRef = useRef(null);

  const [cancelTarget, setCancelTarget] = useState(null);
  const [cancelling, setCancelling] = useState(false);

  const loadData = useCallback(async () => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set("search", search.trim());
      if (statusFilter) params.set("status", statusFilter);
      if (dateFrom) params.set("date_from", dateFrom);
      if (dateTo) params.set("date_to", dateTo);
      params.set("page", String(page));
      params.set("limit", "20");

      const res = await fetch(`/api/transaksi?${params.toString()}`, {
        signal: controller.signal,
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Gagal memuat transaksi.");
      setItems(json.data);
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
  }, [search, statusFilter, dateFrom, dateTo, page]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadData();
    }, search ? 250 : 0);
    return () => {
      clearTimeout(timer);
      abortRef.current?.abort();
    };
  }, [loadData, search]);

  function closeDetail() {
    detailAbortRef.current?.abort();
    detailAbortRef.current = null;
    setDetail(null);
    setDetailLoading(false);
  }

  async function openDetail(idTransaksi) {
    detailAbortRef.current?.abort();
    const controller = new AbortController();
    detailAbortRef.current = controller;

    setDetailLoading(true);
    setDetail({ loading: true });
    try {
      const res = await fetch(`/api/transaksi/${idTransaksi}`, {
        signal: controller.signal,
      });
      const json = await parseResponseJson(res);
      if (!res.ok) throw new Error(json.error || "Gagal memuat detail.");
      setDetail(json.data);
    } catch (err) {
      if (err.name === "AbortError") return;
      showToast(err.message, "error");
      setDetail(null);
    } finally {
      if (detailAbortRef.current === controller) {
        setDetailLoading(false);
      }
    }
  }

  async function handleCancelTransaction() {
    if (!cancelTarget) return;
    setCancelling(true);
    try {
      const res = await fetch(`/api/transaksi/${cancelTarget.id_transaksi}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "cancel" }),
      });
      const json = await res.json();
      if (!res.ok) {
        showToast(json.error || "Gagal membatalkan transaksi.", "error");
        return;
      }
      showToast(json.message, "success");
      setCancelTarget(null);
      setDetail(null);
      loadData();
    } catch {
      showToast("Terjadi kesalahan saat membatalkan transaksi.", "error");
    } finally {
      setCancelling(false);
    }
  }

  function resetFilters() {
    setSearch("");
    setStatusFilter("");
    setDateFrom("");
    setDateTo("");
    setPage(1);
  }

  const hasFilters = Boolean(search || statusFilter || dateFrom || dateTo);

  return (
    <AppShell
      user={user}
      title="Riwayat Transaksi"
      description="Daftar transaksi penjualan beserta detail harga saat transaksi dan batch FEFO."
    >
      <div className="no-print">
        {/* Filter */}
        <div className="mb-4 flex flex-wrap items-center gap-2.5">
          <div className="relative w-full md:flex-1 md:min-w-[200px] lg:max-w-[360px]">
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
              placeholder="Cari no. transaksi / pelanggan..."
              className="fs-input fs-input-compact w-full pl-9 pr-3"
            />
          </div>
          <CustomSelect
            size="compact"
            value={statusFilter}
            onChange={(val) => {
              setStatusFilter(val);
              setPage(1);
            }}
            ariaLabel="Filter status transaksi"
            className="w-full sm:w-[172px] shrink-0"
            options={[
              { value: "", label: "Semua Status" },
              { value: "berhasil", label: "Berhasil" },
              { value: "dibatalkan", label: "Dibatalkan" },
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
            placeholder="Dari tanggal"
            className="w-[calc(50%-5px)] sm:w-[148px] shrink-0"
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
            placeholder="Sampai tanggal"
            className="w-[calc(50%-5px)] sm:w-[148px] shrink-0"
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
                title="Belum ada transaksi pada periode ini"
                description="Transaksi yang dicatat melalui POS akan muncul di sini."
              />
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="fs-table">
                  <thead>
                    <tr>
                      <th>No. Transaksi</th>
                      <th>Tanggal</th>
                      <th>Pelanggan</th>
                      <th>Metode</th>
                      <th>Total</th>
                      <th>Status</th>
                      <th>Aksi</th>
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((t) => (
                      <tr key={t.id_transaksi}>
                        <td className="fs-tabular font-semibold text-[#172B24] whitespace-nowrap">
                          {formatNoTransaksi(t.id_transaksi)}
                        </td>
                        <td className="fs-tabular text-[#718078] whitespace-nowrap">
                          {formatTanggalWaktu(t.tanggal_transaksi)}
                        </td>
                        <td className="font-medium text-[#172B24] max-w-[220px] truncate">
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
                        <td className="whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => openDetail(t.id_transaksi)}
                            className="inline-flex items-center gap-1 rounded-[6px] border border-[#E0EAE3] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#087F5B] hover:bg-[#DDF5E8]/60 hover:border-[#B2E6CE] transition-colors"
                          >
                            <Eye className="h-3.5 w-3.5" strokeWidth={1.75} />
                            Detail
                          </button>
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
      </div>

      {/* Modal Detail Transaksi & Struk Cetak */}
      <Modal
        open={Boolean(detail)}
        title="Detail Transaksi"
        onClose={closeDetail}
        maxWidthClass="max-w-2xl"
        preventClose={Boolean(cancelTarget)}
        overlayClassName="print-receipt-overlay"
        cardClassName="print-receipt-card"
      >
        {detailLoading ? (
          <LoadingState rows={4} />
        ) : detail ? (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-3 pb-2 border-b border-[#E0EAE3]">
              <FreshStockLogo
                variant="light"
                size="sm"
                subtitle="Salinan Struk Transaksi"
              />
              <StatusBadge variant={detail.status} />
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 rounded-[8px] border border-[#E0EAE3] bg-[#F7FAF6] p-4 text-sm">
              <div>
                <p className="text-xs text-[#718078]">No. Transaksi</p>
                <p className="fs-tabular font-semibold text-[#172B24]">
                  {formatNoTransaksi(detail.id_transaksi)}
                </p>
              </div>
              <div>
                <p className="text-xs text-[#718078]">Tanggal</p>
                <p className="fs-tabular font-medium text-[#172B24]">
                  {formatTanggalWaktu(detail.tanggal_transaksi)}
                </p>
              </div>
              <div>
                <p className="text-xs text-[#718078]">Pelanggan</p>
                <p className="font-semibold text-[#172B24]">
                  {detail.nama_pelanggan}
                </p>
              </div>
              <div>
                <p className="text-xs text-[#718078]">Kasir</p>
                <p className="font-semibold text-[#172B24]">
                  {detail.nama_kasir}
                </p>
              </div>
            </div>

            <div className="overflow-x-auto rounded-[8px] border border-[#E0EAE3]">
              <table className="fs-table-compact">
                <thead>
                  <tr>
                    <th>Produk & Batch</th>
                    <th>Qty</th>
                    <th>Harga Satuan</th>
                    <th>Subtotal</th>
                  </tr>
                </thead>
                <tbody>
                  {detail.details?.map((d) => (
                    <tr key={d.id_detail}>
                      <td>
                        <p className="font-semibold text-[#172B24]">
                          {d.nama_produk}
                        </p>
                        <p className="fs-tabular text-[11px] text-[#718078]">
                          Batch #{d.id_batch} · Exp:{" "}
                          {formatTanggal(d.tanggal_kedaluwarsa)}
                        </p>
                      </td>
                      <td className="fs-tabular whitespace-nowrap">
                        {d.jumlah} {d.satuan}
                      </td>
                      <td className="fs-tabular text-[#718078] whitespace-nowrap">
                        {formatRupiah(d.harga_satuan)}
                      </td>
                      <td className="fs-tabular font-semibold text-[#172B24] whitespace-nowrap">
                        {formatRupiah(d.subtotal)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 rounded-[8px] border border-[#B2E6CE] bg-[#DDF5E8]/55 px-4 py-3">
              <div className="space-y-0.5">
                <p className="text-xs text-[#718078]">
                  Pembayaran: {detail.metode_pembayaran}
                </p>
                <p className="fs-tabular text-base font-bold text-[#087F5B]">
                  Total: {formatRupiah(detail.total_harga)}
                </p>
                {detail.uang_dibayar !== null &&
                  detail.uang_dibayar !== undefined && (
                    <p className="fs-tabular text-xs text-[#172B24]">
                      Tunai: {formatRupiah(detail.uang_dibayar)} · Kembalian:{" "}
                      <strong>{formatRupiah(detail.kembalian || 0)}</strong>
                    </p>
                  )}
              </div>

              <div className="no-print flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="fs-btn-secondary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs"
                >
                  <Printer className="h-4 w-4 text-[#087F5B]" strokeWidth={1.75} />
                  Cetak Struk
                </button>
                {user.peran === "admin" && detail.status === "berhasil" && (
                  <button
                    type="button"
                    onClick={() => setCancelTarget(detail)}
                    className="inline-flex items-center gap-1.5 rounded-[8px] border border-[#F6C1BF] bg-white px-3.5 py-2 text-xs font-semibold text-[#B9322D] hover:bg-[#FDECEC] transition-colors"
                  >
                    <Ban className="h-4 w-4" strokeWidth={1.75} />
                    Batalkan Transaksi
                  </button>
                )}
              </div>
            </div>
          </div>
        ) : null}
      </Modal>

      <ConfirmDialog
        open={Boolean(cancelTarget)}
        title="Batalkan Transaksi"
        message={`Apakah Anda yakin ingin membatalkan transaksi ${
          cancelTarget ? formatNoTransaksi(cancelTarget.id_transaksi) : ""
        }? Stok akan dikembalikan ke batch asal dan transaksi tidak dihitung pada laporan pendapatan.`}
        confirmLabel="Ya, Batalkan Transaksi"
        loading={cancelling}
        onConfirm={handleCancelTransaction}
        onCancel={() => setCancelTarget(null)}
      />
    </AppShell>
  );
}
