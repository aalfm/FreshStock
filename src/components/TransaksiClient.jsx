"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Eye, Search, Ban, Printer, RotateCcw, ShieldCheck, Lock } from "lucide-react";
import AppShell from "./AppShell";
import FreshStockLogo from "./FreshStockLogo";
import StatusBadge from "./StatusBadge";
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
  const [shiftHistoryRestricted, setShiftHistoryRestricted] = useState(false);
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

  // Authorized Void / Refund / Pembatalan modal
  const [cancelTarget, setCancelTarget] = useState(null);
  const [cancelAction, setCancelAction] = useState("pembatalan");
  const [cancelReason, setCancelReason] = useState("");
  const [adminUsername, setAdminUsername] = useState("");
  const [adminPassword, setAdminPassword] = useState("");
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
      params.set("limit", "7");

      const res = await fetch(`/api/transaksi?${params.toString()}`, {
        signal: controller.signal,
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Gagal memuat transaksi.");
      setItems(json.data);
      setPagination(json.pagination || null);
      setShiftHistoryRestricted(Boolean(json.shift_history_restricted));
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

  function openCancelModal(trx) {
    setCancelTarget(trx);
    setCancelAction(user.peran === "kasir" ? "void" : "pembatalan");
    setCancelReason("");
    setAdminUsername("");
    setAdminPassword("");
  }

  async function handleCancelTransaction(e) {
    e.preventDefault();
    if (!cancelTarget) return;

    if (cancelReason.trim().length < 3) {
      showToast("Alasan pembatalan / void / refund wajib diisi minimal 3 karakter.", "warning");
      return;
    }

    if (user.peran === "kasir" && (!adminUsername.trim() || !adminPassword)) {
      showToast("Masukkan username dan password Pemilik/Admin untuk otorisasi.", "warning");
      return;
    }

    setCancelling(true);
    try {
      const payload = {
        action: cancelAction,
        alasan: cancelReason.trim(),
      };
      if (user.peran === "kasir") {
        payload.admin_username = adminUsername.trim();
        payload.admin_password = adminPassword;
      }

      const res = await fetch(`/api/transaksi/${cancelTarget.id_transaksi}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await parseResponseJson(res);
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
      description="Daftar transaksi penjualan beserta detail harga, shift kasir, dan batch FEFO."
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

        {shiftHistoryRestricted && (
          <div className="mb-4 flex items-start gap-2.5 rounded-xl border border-[#C6DFD0] bg-[#EEF5F0] px-4 py-3 text-xs text-[#172B24]">
            <Lock className="mt-0.5 h-4 w-4 shrink-0 text-[#087F5B]" strokeWidth={1.75} />
            <p className="leading-relaxed">
              <span className="font-semibold">Mode Blind Closing aktif:</span>{" "}
              Transaksi pada shift Anda yang sedang berjalan disembunyikan dari daftar umum sampai shift ditutup. Untuk cetak ulang struk atau pengajuan void/refund, masukkan nomor struk lengkap (contoh:{" "}
              <span className="font-mono font-semibold">TRX-0012</span>) pada kolom pencarian.
            </p>
          </div>
        )}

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
                description={
                  shiftHistoryRestricted && !search.trim()
                    ? "Transaksi shift yang sedang berjalan disembunyikan hingga shift ditutup. Cari nomor struk lengkap (misal TRX-0012) jika perlu mencetak ulang struk."
                    : "Transaksi yang dicatat melalui POS akan muncul di sini."
                }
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
                      <th>Kasir / Shift</th>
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
                        <td className="text-[#718078] whitespace-nowrap">
                          <span className="font-medium text-[#172B24]">
                            {t.nama_kasir || "-"}
                          </span>
                          {t.id_shift && (
                            <span className="fs-tabular ml-1.5 text-xs text-[#718078]">
                              (Shift #{t.id_shift})
                            </span>
                          )}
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
                          <StatusBadge
                            variant={
                              t.status === "dibatalkan" && t.jenis_pembatalan
                                ? t.jenis_pembatalan
                                : t.status
                            }
                          />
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
              <StatusBadge
                variant={
                  detail.status === "dibatalkan" && detail.jenis_pembatalan
                    ? detail.jenis_pembatalan
                    : detail.status
                }
              />
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 rounded-[8px] border border-[#E0EAE3] bg-[#F7FAF6] p-4 text-sm">
              <div>
                <p className="text-xs text-[#718078]">No. Transaksi</p>
                <p className="fs-tabular font-semibold text-[#172B24]">
                  {formatNoTransaksi(detail.id_transaksi)}
                </p>
                {detail.id_shift && (
                  <p className="fs-tabular text-[11px] text-[#718078]">
                    Shift #{detail.id_shift}
                  </p>
                )}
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

            {detail.status === "dibatalkan" && (
              <div className="rounded-[8px] border border-[#F6C1BF] bg-[#FDECEC]/65 px-4 py-3 text-xs text-[#B9322D]">
                <p className="font-semibold">
                  Status: {detail.jenis_pembatalan || "pembatalan"}
                  {detail.dibatalkan_oleh_nama
                    ? ` · Diotorisasi oleh ${detail.dibatalkan_oleh_nama}`
                    : ""}
                  {detail.dibatalkan_pada
                    ? ` (${formatTanggalWaktu(detail.dibatalkan_pada)})`
                    : ""}
                </p>
                {detail.alasan_pembatalan && (
                  <p className="mt-1 text-[#172B24]">
                    Alasan: {detail.alasan_pembatalan}
                  </p>
                )}
              </div>
            )}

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

              <div className="no-print flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="fs-btn-secondary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs"
                >
                  <Printer className="h-4 w-4 text-[#087F5B]" strokeWidth={1.75} />
                  Cetak Struk
                </button>
                {detail.status === "berhasil" && (
                  <button
                    type="button"
                    onClick={() => openCancelModal(detail)}
                    className="inline-flex items-center gap-1.5 rounded-[8px] border border-[#F6C1BF] bg-white px-3.5 py-2 text-xs font-semibold text-[#B9322D] hover:bg-[#FDECEC] transition-colors"
                  >
                    <Ban className="h-4 w-4" strokeWidth={1.75} />
                    {user.peran === "kasir"
                      ? "Void / Refund (Otorisasi Admin)"
                      : "Void / Refund / Batalkan"}
                  </button>
                )}
              </div>
            </div>
          </div>
        ) : null}
      </Modal>

      {/* Modal Pembatalan / Void / Refund Berotorisasi */}
      <Modal
        open={Boolean(cancelTarget)}
        title={`Otorisasi ${
          cancelAction === "refund"
            ? "Refund"
            : cancelAction === "void"
            ? "Void"
            : "Pembatalan"
        } ${cancelTarget ? formatNoTransaksi(cancelTarget.id_transaksi) : ""}`}
        onClose={() => setCancelTarget(null)}
        maxWidthClass="max-w-md"
        preventClose={cancelling}
      >
        <form onSubmit={handleCancelTransaction} className="space-y-4">
          <div className="rounded-[8px] border border-[#F3D7A0] bg-[#FEF5E4]/70 px-3.5 py-2.5 text-xs text-[#9A5B0C]">
            Stok produk akan dikembalikan ke batch asal secara atomik dan aktivitas
            tercatat permanen pada log audit. Transaksi tidak pernah dihapus.
          </div>

          <div>
            <label className="block text-[13px] font-semibold text-[#172B24]">
              Jenis Tindakan <span className="text-[#D84B45]">*</span>
            </label>
            <CustomSelect
              value={cancelAction}
              onChange={setCancelAction}
              ariaLabel="Jenis pembatalan"
              className="mt-1.5 w-full"
              options={[
                { value: "pembatalan", label: "Pembatalan Transaksi" },
                { value: "void", label: "Void Kesalahan Input Kasir" },
                { value: "refund", label: "Refund Pengembalian Pelanggan" },
              ]}
            />
          </div>

          <div>
            <label className="block text-[13px] font-semibold text-[#172B24]">
              Alasan / Keterangan Audit <span className="text-[#D84B45]">*</span>
            </label>
            <textarea
              rows={2}
              required
              minLength={3}
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              placeholder="Jelaskan alasan void / refund (min. 3 karakter)..."
              className="fs-input mt-1.5 w-full px-3.5 py-2 text-sm"
            />
          </div>

          {user.peran === "kasir" && (
            <div className="space-y-3 rounded-[8px] border border-[#E0EAE3] bg-[#F7FAF6] p-3.5">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[#064E3B]">
                <ShieldCheck className="h-4 w-4 text-[#087F5B]" strokeWidth={1.75} />
                Otorisasi Pemilik / Admin Wajib
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#172B24]">
                  Username Admin
                </label>
                <input
                  type="text"
                  required
                  value={adminUsername}
                  onChange={(e) => setAdminUsername(e.target.value)}
                  placeholder="Contoh: admin"
                  className="fs-input fs-input-compact mt-1 w-full px-3"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#172B24]">
                  Password Admin
                </label>
                <input
                  type="password"
                  required
                  value={adminPassword}
                  onChange={(e) => setAdminPassword(e.target.value)}
                  placeholder="Masukkan password admin"
                  className="fs-input fs-input-compact mt-1 w-full px-3"
                />
              </div>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setCancelTarget(null)}
              className="fs-btn-secondary px-4 py-2 text-sm"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={cancelling}
              className="rounded-[8px] bg-[#D84B45] px-4 py-2 text-sm font-semibold text-white hover:bg-[#B9322D] transition-colors disabled:opacity-55"
            >
              {cancelling ? "Memproses..." : "Konfirmasi & Catat Audit"}
            </button>
          </div>
        </form>
      </Modal>
    </AppShell>
  );
}
