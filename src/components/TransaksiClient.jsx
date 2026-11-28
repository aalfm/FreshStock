"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Eye, Search, Ban, Printer, RotateCcw } from "lucide-react";
import AppShell from "./AppShell";
import StatusBadge from "./StatusBadge";
import ConfirmDialog from "./ConfirmDialog";
import Modal from "./Modal";
import Pagination from "./Pagination";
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
                placeholder="Cari no. transaksi / pelanggan..."
                className="w-full rounded-[10px] border border-[#E4EAE2] bg-white pl-10 pr-4 py-2 text-sm focus:border-[#2F7D45] focus:outline-none"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              aria-label="Filter status transaksi"
              className="rounded-[10px] border border-[#E4EAE2] bg-white px-3.5 py-2 text-sm focus:border-[#2F7D45] focus:outline-none"
            >
              <option value="">Semua Status</option>
              <option value="berhasil">Berhasil</option>
              <option value="dibatalkan">Dibatalkan</option>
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
                title="Belum ada transaksi pada periode ini"
                description="Transaksi yang dicatat melalui POS akan muncul di sini."
              />
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-[#F7F9F5] border-b border-[#E4EAE2] text-xs font-semibold text-[#68756B]">
                    <tr>
                      <th className="px-5 py-3.5">No. Transaksi</th>
                      <th className="px-5 py-3.5">Tanggal</th>
                      <th className="px-5 py-3.5">Pelanggan</th>
                      <th className="px-5 py-3.5">Metode</th>
                      <th className="px-5 py-3.5 text-right">Total</th>
                      <th className="px-5 py-3.5">Status</th>
                      <th className="px-5 py-3.5 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E4EAE2]">
                    {items.map((t) => (
                      <tr key={t.id_transaksi} className="hover:bg-[#F7F9F5]/60">
                        <td className="px-5 py-3.5 font-semibold text-[#1F2D23]">
                          {formatNoTransaksi(t.id_transaksi)}
                        </td>
                        <td className="px-5 py-3.5 text-[#68756B]">
                          {formatTanggalWaktu(t.tanggal_transaksi)}
                        </td>
                        <td className="px-5 py-3.5 text-[#1F2D23]">
                          {t.nama_pelanggan}
                        </td>
                        <td className="px-5 py-3.5 text-[#68756B]">
                          {t.metode_pembayaran}
                        </td>
                        <td className="px-5 py-3.5 text-right font-semibold text-[#1F2D23]">
                          {formatRupiah(t.total_harga)}
                        </td>
                        <td className="px-5 py-3.5">
                          <StatusBadge variant={t.status} />
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          <button
                            type="button"
                            onClick={() => openDetail(t.id_transaksi)}
                            className="inline-flex items-center gap-1 rounded-lg border border-[#E4EAE2] px-2.5 py-1.5 text-xs font-semibold text-[#2F7D45] hover:bg-[#EAF4E8]"
                          >
                            <Eye className="h-3.5 w-3.5" />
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
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 rounded-[12px] bg-[#F7F9F5] p-4 text-sm">
              <div>
                <p className="text-xs text-[#68756B]">No. Transaksi</p>
                <p className="font-semibold text-[#1F2D23]">
                  {formatNoTransaksi(detail.id_transaksi)}
                </p>
              </div>
              <div>
                <p className="text-xs text-[#68756B]">Tanggal</p>
                <p className="font-medium text-[#1F2D23]">
                  {formatTanggalWaktu(detail.tanggal_transaksi)}
                </p>
              </div>
              <div>
                <p className="text-xs text-[#68756B]">Pelanggan</p>
                <p className="font-semibold text-[#1F2D23]">
                  {detail.nama_pelanggan}
                </p>
              </div>
              <div>
                <p className="text-xs text-[#68756B]">Status</p>
                <div className="mt-0.5">
                  <StatusBadge variant={detail.status} />
                </div>
              </div>
            </div>

            <div className="overflow-x-auto rounded-[10px] border border-[#E4EAE2]">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead className="bg-[#F7F9F5] border-b border-[#E4EAE2] text-[#68756B]">
                  <tr>
                    <th className="px-3.5 py-2.5">Produk & Batch</th>
                    <th className="px-3.5 py-2.5 text-right">Qty</th>
                    <th className="px-3.5 py-2.5 text-right">Harga Satuan</th>
                    <th className="px-3.5 py-2.5 text-right">Subtotal</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E4EAE2]">
                  {detail.details?.map((d) => (
                    <tr key={d.id_detail}>
                      <td className="px-3.5 py-2.5">
                        <p className="font-semibold text-[#1F2D23]">
                          {d.nama_produk}
                        </p>
                        <p className="text-[11px] text-[#68756B]">
                          Batch #{d.id_batch} · Exp:{" "}
                          {formatTanggal(d.tanggal_kedaluwarsa)}
                        </p>
                      </td>
                      <td className="px-3.5 py-2.5 text-right">
                        {d.jumlah} {d.satuan}
                      </td>
                      <td className="px-3.5 py-2.5 text-right text-[#68756B]">
                        {formatRupiah(d.harga_satuan)}
                      </td>
                      <td className="px-3.5 py-2.5 text-right font-semibold text-[#1F2D23]">
                        {formatRupiah(d.subtotal)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 rounded-[12px] bg-[#EAF4E8] px-4 py-3">
              <div className="space-y-0.5">
                <p className="text-xs text-[#68756B]">
                  Pembayaran: {detail.metode_pembayaran} · Kasir:{" "}
                  {detail.nama_kasir}
                </p>
                <p className="text-base font-bold text-[#2F7D45]">
                  Total: {formatRupiah(detail.total_harga)}
                </p>
                {detail.uang_dibayar !== null &&
                  detail.uang_dibayar !== undefined && (
                    <p className="text-xs text-[#1F2D23]">
                      Tunai: {formatRupiah(detail.uang_dibayar)} · Kembalian:{" "}
                      <strong>{formatRupiah(detail.kembalian || 0)}</strong>
                    </p>
                  )}
              </div>

              <div className="no-print flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 rounded-[10px] border border-[#E4EAE2] bg-white px-3.5 py-2 text-xs font-semibold text-[#1F2D23] hover:bg-[#F7F9F5]"
                >
                  <Printer className="h-4 w-4 text-[#2F7D45]" />
                  Cetak Struk
                </button>
                {user.peran === "admin" && detail.status === "berhasil" && (
                  <button
                    type="button"
                    onClick={() => setCancelTarget(detail)}
                    className="inline-flex items-center gap-1.5 rounded-[10px] border border-[#D84B45] bg-white px-3.5 py-2 text-xs font-semibold text-[#D84B45] hover:bg-[#FDECEC]"
                  >
                    <Ban className="h-4 w-4" />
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
