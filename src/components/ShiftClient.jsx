"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Eye,
  Lock,
  ArrowDownLeft,
  ArrowUpRight,
  RotateCcw,
  ShieldAlert,
  CheckCircle2,
  ShoppingCart,
} from "lucide-react";
import AppShell from "./AppShell";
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
  formatTanggalWaktu,
} from "@/lib/format";
import { parseResponseJson } from "@/lib/http";

export default function ShiftClient({ user }) {
  const { showToast } = useToast();
  const isAdmin = user?.peran === "admin";

  const [tab, setTab] = useState("shifts"); // shifts | audit (admin only)
  const [shifts, setShifts] = useState([]);
  const [summary, setSummary] = useState(null);
  const [pagination, setPagination] = useState(null);
  const [activeShift, setActiveShift] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Filters
  const [statusFilter, setStatusFilter] = useState("");
  const [reconFilter, setReconFilter] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [page, setPage] = useState(1);

  // Admin audit logs state
  const [auditLogs, setAuditLogs] = useState([]);
  const [auditPagination, setAuditPagination] = useState(null);
  const [auditKategori, setAuditKategori] = useState("");
  const [auditSearch, setAuditSearch] = useState("");
  const [auditPage, setAuditPage] = useState(1);
  const [auditLoading, setAuditLoading] = useState(false);

  // Cashier quick open/close/cash modals
  const [openingCash, setOpeningCash] = useState("0");
  const [openingLoading, setOpeningLoading] = useState(false);
  const [cashModalOpen, setCashModalOpen] = useState(false);
  const [cashJenis, setCashJenis] = useState("kas_keluar");
  const [cashNominal, setCashNominal] = useState("");
  const [cashKeterangan, setCashKeterangan] = useState("");
  const [savingCash, setSavingCash] = useState(false);

  const [closeModalOpen, setCloseModalOpen] = useState(false);
  const [actualCashInput, setActualCashInput] = useState("");
  const [varianceReasonInput, setVarianceReasonInput] = useState("");
  const [closingNotesInput, setClosingNotesInput] = useState("");
  const [closingResult, setClosingResult] = useState(null);
  const [closingLoading, setClosingLoading] = useState(false);

  // Shift detail & Admin official correction modal
  const [detailData, setDetailData] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [correctModalOpen, setCorrectModalOpen] = useState(false);
  const [correctActualCash, setCorrectActualCash] = useState("");
  const [correctVarianceReason, setCorrectVarianceReason] = useState("");
  const [correctionNotes, setCorrectionNotes] = useState("");
  const [correcting, setCorrecting] = useState(false);

  const loadShifts = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams();
      if (statusFilter) params.set("status", statusFilter);
      if (reconFilter) params.set("reconciliation_status", reconFilter);
      if (dateFrom) params.set("date_from", dateFrom);
      if (dateTo) params.set("date_to", dateTo);
      params.set("page", String(page));
      params.set("limit", "15");

      const reqs = [fetch(`/api/shift?${params.toString()}`)];
      if (!isAdmin) {
        reqs.push(fetch("/api/shift/aktif"));
      }
      const [listRes, activeRes] = await Promise.all(reqs);
      const listJson = await parseResponseJson(listRes);
      if (!listRes.ok) {
        throw new Error(listJson.error || "Gagal memuat data shift.");
      }
      setShifts(listJson.data || []);
      setSummary(listJson.summary || null);
      setPagination(listJson.pagination || null);

      if (activeRes) {
        const activeJson = await parseResponseJson(activeRes);
        if (activeRes.ok) setActiveShift(activeJson.data || null);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [isAdmin, statusFilter, reconFilter, dateFrom, dateTo, page]);

  const loadAuditLogs = useCallback(async () => {
    if (!isAdmin) return;
    setAuditLoading(true);
    try {
      const params = new URLSearchParams();
      if (auditKategori) params.set("kategori", auditKategori);
      if (auditSearch.trim()) params.set("search", auditSearch.trim());
      params.set("page", String(auditPage));
      params.set("limit", "20");

      const res = await fetch(`/api/audit?${params.toString()}`);
      const json = await parseResponseJson(res);
      if (res.ok) {
        setAuditLogs(json.data || []);
        setAuditPagination(json.pagination || null);
      }
    } finally {
      setAuditLoading(false);
    }
  }, [isAdmin, auditKategori, auditSearch, auditPage]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadShifts();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadShifts]);

  useEffect(() => {
    if (isAdmin && tab === "audit") {
      const timer = setTimeout(() => {
        loadAuditLogs();
      }, auditSearch ? 250 : 0);
      return () => clearTimeout(timer);
    }
  }, [isAdmin, tab, auditSearch, loadAuditLogs]);

  async function openDetail(idShift) {
    setDetailLoading(true);
    setDetailData({ loading: true });
    try {
      const res = await fetch(`/api/shift/${idShift}`);
      const json = await parseResponseJson(res);
      if (!res.ok) throw new Error(json.error || "Gagal memuat detail shift.");
      setDetailData(json.data);
    } catch (err) {
      showToast(err.message, "error");
      setDetailData(null);
    } finally {
      setDetailLoading(false);
    }
  }

  async function handleOpenShift(e) {
    e.preventDefault();
    const parsed = Number(openingCash);
    if (openingCash === "" || !Number.isFinite(parsed) || parsed < 0) {
      showToast("Modal awal kas wajib diisi (>= 0).", "warning");
      return;
    }
    setOpeningLoading(true);
    try {
      const res = await fetch("/api/shift", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ opening_cash: parsed }),
      });
      const json = await parseResponseJson(res);
      if (!res.ok) {
        showToast(json.error || "Gagal membuka shift.", "error");
        return;
      }
      showToast(json.message, "success");
      setOpeningCash("0");
      await loadShifts();
    } catch {
      showToast("Gagal membuka shift.", "error");
    } finally {
      setOpeningLoading(false);
    }
  }

  async function handleAddCashMovement(e) {
    e.preventDefault();
    if (!activeShift) return;
    const amt = Number(cashNominal);
    if (!Number.isFinite(amt) || amt <= 0 || cashKeterangan.trim().length < 3) {
      showToast("Isi nominal > 0 dan keterangan minimal 3 karakter.", "warning");
      return;
    }
    setSavingCash(true);
    try {
      const res = await fetch(`/api/shift/${activeShift.id_shift}/kas`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          jenis: cashJenis,
          nominal: amt,
          keterangan: cashKeterangan.trim(),
        }),
      });
      const json = await parseResponseJson(res);
      if (!res.ok) {
        showToast(json.error || "Gagal mencatat kas.", "error");
        return;
      }
      showToast(json.message, "success");
      setCashModalOpen(false);
      await loadShifts();
    } catch {
      showToast("Terjadi kesalahan saat menyimpan kas.", "error");
    } finally {
      setSavingCash(false);
    }
  }

  function openCloseModal() {
    if (!activeShift) return;
    if (activeShift.status === "menunggu_alasan") {
      setActualCashInput(String(Number(activeShift.actual_cash_locked ?? 0)));
      setVarianceReasonInput("");
      setClosingNotesInput(activeShift.closing_notes || "");
      setClosingResult({ closed: false, needs_reason: true, shift: activeShift });
    } else {
      setActualCashInput("");
      setVarianceReasonInput("");
      setClosingNotesInput("");
      setClosingResult(null);
    }
    setCloseModalOpen(true);
  }

  async function handleCloseShift(e) {
    e.preventDefault();
    if (!activeShift) return;
    const isStep2 =
      closingResult?.needs_reason || activeShift.status === "menunggu_alasan";

    if (!isStep2) {
      const parsedActual = Number(actualCashInput);
      if (
        actualCashInput === "" ||
        !Number.isFinite(parsedActual) ||
        parsedActual < 0
      ) {
        showToast("Jumlah kas aktual laci wajib diisi (>= 0).", "warning");
        return;
      }
    } else if (varianceReasonInput.trim().length < 5) {
      showToast("Alasan selisih minimal 5 karakter.", "warning");
      return;
    }

    setClosingLoading(true);
    try {
      const res = await fetch(`/api/shift/${activeShift.id_shift}/tutup`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          isStep2
            ? {
                variance_reason: varianceReasonInput.trim(),
                closing_notes: closingNotesInput.trim(),
              }
            : {
                actual_cash: Number(actualCashInput),
                closing_notes: closingNotesInput.trim(),
              }
        ),
      });
      const json = await parseResponseJson(res);
      if (!res.ok) {
        showToast(json.error || "Gagal menutup shift.", "error");
        return;
      }
      setClosingResult(json.data);
      showToast(json.message, json.data.closed ? "success" : "warning");
      await loadShifts();
    } catch {
      showToast("Gagal menutup shift.", "error");
    } finally {
      setClosingLoading(false);
    }
  }

  function openCorrectionModal() {
    if (!detailData?.shift) return;
    setCorrectActualCash(String(Number(detailData.shift.actual_cash ?? 0)));
    setCorrectVarianceReason(detailData.shift.variance_reason || "");
    setCorrectionNotes("");
    setCorrectModalOpen(true);
  }

  async function handleSubmitCorrection(e) {
    e.preventDefault();
    if (!detailData?.shift) return;
    if (correctionNotes.trim().length < 5) {
      showToast("Catatan koreksi resmi wajib diisi minimal 5 karakter.", "warning");
      return;
    }

    setCorrecting(true);
    try {
      const res = await fetch(`/api/shift/${detailData.shift.id_shift}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "correct",
          actual_cash: Number(correctActualCash),
          variance_reason: correctVarianceReason.trim(),
          correction_notes: correctionNotes.trim(),
        }),
      });
      const json = await parseResponseJson(res);
      if (!res.ok) {
        showToast(json.error || "Gagal menyimpan koreksi.", "error");
        return;
      }
      showToast(json.message, "success");
      setCorrectModalOpen(false);
      await openDetail(detailData.shift.id_shift);
      await loadShifts();
      if (tab === "audit") loadAuditLogs();
    } catch {
      showToast("Terjadi kesalahan saat menyimpan koreksi.", "error");
    } finally {
      setCorrecting(false);
    }
  }

  function resetFilters() {
    setStatusFilter("");
    setReconFilter("");
    setDateFrom("");
    setDateTo("");
    setPage(1);
  }

  const hasFilters = Boolean(statusFilter || reconFilter || dateFrom || dateTo);

  return (
    <AppShell
      user={user}
      title="Shift Kasir & Rekonsiliasi Kas"
      description="Transparansi modal awal, penjualan tunai vs non-tunai, kas masuk/keluar, dan audit selisih laci."
      actions={
        !isAdmin && (
          <Link
            href="/pos"
            className="fs-btn-primary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm"
          >
            <ShoppingCart className="h-4 w-4" strokeWidth={1.75} />
            Buka Layar POS
          </Link>
        )
      }
    >
      <div className="space-y-6">
        {/* Cashier Active Shift Panel */}
        {!isAdmin && !loading && (
          !activeShift ? (
            <section className="fs-card border-l-[3px] border-l-[#D98218] p-5">
              <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                <div>
                  <StatusBadge variant="menunggu_alasan" labelOverride="Belum Ada Shift Aktif" />
                  <h2 className="mt-2 text-base font-bold text-[#172B24]">
                    Buka Shift Kasir Baru
                  </h2>
                  <p className="text-xs text-[#718078]">
                    Catat saldo awal uang tunai di laci sebelum melayani transaksi di POS.
                  </p>
                </div>
                <form onSubmit={handleOpenShift} className="flex flex-wrap items-end gap-2.5">
                  <div>
                    <label className="block text-xs font-semibold text-[#172B24]">
                      Modal Awal (Rp)
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="500"
                      required
                      value={openingCash}
                      onChange={(e) => setOpeningCash(e.target.value)}
                      className="fs-input fs-input-compact fs-tabular mt-1 w-44 px-3"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={openingLoading}
                    className="fs-btn-primary h-[36px] px-4 text-xs"
                  >
                    {openingLoading ? "Membuka..." : "Buka Shift"}
                  </button>
                </form>
              </div>
            </section>
          ) : (
            <section className="fs-card border-l-[3px] border-l-[#159B68] p-5">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <StatusBadge variant={activeShift.status} />
                    <span className="fs-tabular text-sm font-bold text-[#172B24]">
                      Shift #{activeShift.id_shift}
                    </span>
                  </div>
                  <p className="fs-tabular text-xs text-[#718078]">
                    Dibuka: {formatTanggalWaktu(activeShift.opened_at)} · Modal
                    Awal:{" "}
                    <strong className="text-[#172B24]">
                      {formatRupiah(activeShift.opening_cash)}
                    </strong>{" "}
                    · Transaksi berhasil:{" "}
                    <strong className="text-[#087F5B]">
                      {activeShift.jumlah_transaksi ?? 0}
                    </strong>
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {activeShift.status === "buka" && (
                    <button
                      type="button"
                      onClick={() => {
                        setCashJenis("kas_keluar");
                        setCashNominal("");
                        setCashKeterangan("");
                        setCashModalOpen(true);
                      }}
                      className="fs-btn-secondary inline-flex items-center gap-1.5 px-3 py-2 text-xs"
                    >
                      <ArrowUpRight className="h-3.5 w-3.5 text-[#087F5B]" strokeWidth={1.75} />
                      Kas Masuk / Keluar
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={openCloseModal}
                    className="fs-btn-primary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs"
                  >
                    <Lock className="h-3.5 w-3.5" strokeWidth={1.75} />
                    {activeShift.status === "menunggu_alasan"
                      ? "Isi Alasan Selisih"
                      : "Tutup Shift & Rekonsiliasi"}
                  </button>
                </div>
              </div>
            </section>
          )
        )}

        {/* Admin Summary Cards & Tabs */}
        {isAdmin && summary && (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
            <div className="fs-card p-4">
              <p className="text-xs font-semibold text-[#718078]">Shift Aktif</p>
              <p className="fs-tabular mt-1 text-2xl font-bold text-[#087F5B]">
                {summary.shift_aktif}
              </p>
            </div>
            <div className="fs-card p-4">
              <p className="text-xs font-semibold text-[#718078]">Shift Ditutup</p>
              <p className="fs-tabular mt-1 text-2xl font-bold text-[#172B24]">
                {summary.shift_tertutup}
              </p>
            </div>
            <div className="fs-card border-l-[3px] border-l-[#087F5B] p-4">
              <p className="text-xs font-semibold text-[#718078]">Sesuai</p>
              <p className="fs-tabular mt-1 text-2xl font-bold text-[#087F5B]">
                {summary.shift_sesuai}
              </p>
            </div>
            <div className="fs-card border-l-[3px] border-l-[#D84B45] p-4">
              <p className="text-xs font-semibold text-[#718078]">Berselisih</p>
              <p className="fs-tabular mt-1 text-2xl font-bold text-[#B9322D]">
                {summary.shift_selisih}
              </p>
            </div>
            <div className="col-span-2 sm:col-span-1 fs-card p-4">
              <p className="text-xs font-semibold text-[#718078]">Akumulasi Selisih</p>
              <p
                className={`fs-tabular mt-1 text-lg font-bold ${
                  Number(summary.akumulasi_selisih) < 0
                    ? "text-[#B9322D]"
                    : Number(summary.akumulasi_selisih) > 0
                    ? "text-[#9A5B0C]"
                    : "text-[#087F5B]"
                }`}
              >
                {formatRupiah(summary.akumulasi_selisih)}
              </p>
            </div>
          </div>
        )}

        {isAdmin && (
          <div className="flex gap-2 border-b border-[#E0EAE3] pb-2">
            <button
              type="button"
              onClick={() => setTab("shifts")}
              className={`rounded-[8px] px-3.5 py-2 text-xs font-semibold transition-colors ${
                tab === "shifts"
                  ? "bg-[#064E3B] text-white"
                  : "bg-white text-[#718078] border border-[#E0EAE3] hover:text-[#172B24]"
              }`}
            >
              Rekonsiliasi Shift Kasir
            </button>
            <button
              type="button"
              onClick={() => setTab("audit")}
              className={`rounded-[8px] px-3.5 py-2 text-xs font-semibold transition-colors ${
                tab === "audit"
                  ? "bg-[#064E3B] text-white"
                  : "bg-white text-[#718078] border border-[#E0EAE3] hover:text-[#172B24]"
              }`}
            >
              Log Audit Aktivitas
            </button>
          </div>
        )}

        {tab === "shifts" ? (
          <div>
            {/* Filters */}
            <div className="mb-4 flex flex-wrap items-center gap-2.5">
              <CustomSelect
                size="compact"
                value={statusFilter}
                onChange={(v) => {
                  setStatusFilter(v);
                  setPage(1);
                }}
                ariaLabel="Filter status shift"
                className="w-full sm:w-[175px]"
                options={[
                  { value: "", label: "Semua Status Shift" },
                  { value: "buka", label: "Shift Aktif" },
                  { value: "menunggu_alasan", label: "Butuh Alasan Selisih" },
                  { value: "tutup", label: "Shift Ditutup" },
                ]}
              />
              <CustomSelect
                size="compact"
                value={reconFilter}
                onChange={(v) => {
                  setReconFilter(v);
                  setPage(1);
                }}
                ariaLabel="Filter hasil rekonsiliasi"
                className="w-full sm:w-[185px]"
                options={[
                  { value: "", label: "Semua Rekonsiliasi" },
                  { value: "sesuai", label: "Sesuai" },
                  { value: "kurang", label: "Selisih Kurang" },
                  { value: "lebih", label: "Selisih Lebih" },
                ]}
              />
              <DatePickerField
                size="compact"
                value={dateFrom}
                max={dateTo}
                onChange={(v) => {
                  setDateFrom(v);
                  setPage(1);
                }}
                ariaLabel="Dari tanggal"
                placeholder="Dari tanggal"
                className="w-[calc(50%-5px)] sm:w-[148px]"
              />
              <DatePickerField
                size="compact"
                value={dateTo}
                min={dateFrom}
                onChange={(v) => {
                  setDateTo(v);
                  setPage(1);
                }}
                ariaLabel="Sampai tanggal"
                placeholder="Sampai tanggal"
                className="w-[calc(50%-5px)] sm:w-[148px]"
              />
              {hasFilters && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="fs-btn-secondary inline-flex h-[36px] items-center gap-1.5 px-2.5 text-xs text-[#718078]"
                >
                  <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.75} />
                  Reset
                </button>
              )}
            </div>

            <div className="fs-card overflow-hidden">
              {loading ? (
                <LoadingState rows={5} />
              ) : error ? (
                <div className="p-4">
                  <ErrorState message={error} onRetry={loadShifts} />
                </div>
              ) : shifts.length === 0 ? (
                <div className="p-4">
                  <EmptyState
                    title="Belum ada riwayat shift"
                    description="Pembukaan shift kasir akan tercatat dan muncul di sini."
                  />
                </div>
              ) : (
                <>
                  <div className="overflow-x-auto">
                    <table className="fs-table">
                      <thead>
                        <tr>
                          <th>Shift</th>
                          <th>Kasir</th>
                          <th>Waktu Buka / Tutup</th>
                          <th>Modal Awal</th>
                          <th>Expected Cash</th>
                          <th>Kas Aktual</th>
                          <th>Selisih</th>
                          <th>Status</th>
                          <th>Aksi</th>
                        </tr>
                      </thead>
                      <tbody>
                        {shifts.map((s) => {
                          const hiddenBlind =
                            !isAdmin && s.status === "buka";
                          return (
                            <tr key={s.id_shift}>
                              <td className="fs-tabular font-semibold text-[#172B24] whitespace-nowrap">
                                #{s.id_shift}
                                <span className="block text-[11px] font-normal text-[#718078]">
                                  {s.jumlah_transaksi} trx
                                </span>
                              </td>
                              <td className="font-medium text-[#172B24] whitespace-nowrap">
                                {s.nama_kasir}
                              </td>
                              <td className="fs-tabular text-xs text-[#718078] whitespace-nowrap">
                                <span>{formatTanggalWaktu(s.opened_at)}</span>
                                {s.closed_at && (
                                  <span className="block text-[#172B24]">
                                    s.d. {formatTanggalWaktu(s.closed_at)}
                                  </span>
                                )}
                              </td>
                              <td className="fs-tabular text-[#172B24] whitespace-nowrap">
                                {formatRupiah(s.opening_cash)}
                              </td>
                              <td className="fs-tabular font-semibold text-[#172B24] whitespace-nowrap">
                                {hiddenBlind || s.expected_cash === null
                                  ? "-"
                                  : formatRupiah(s.expected_cash)}
                              </td>
                              <td className="fs-tabular font-semibold text-[#172B24] whitespace-nowrap">
                                {s.actual_cash === null
                                  ? "-"
                                  : formatRupiah(s.actual_cash)}
                              </td>
                              <td className="whitespace-nowrap">
                                {s.reconciliation_status ? (
                                  <div className="space-y-0.5">
                                    <StatusBadge
                                      variant={s.reconciliation_status}
                                    />
                                    <span className="fs-tabular block text-xs font-semibold text-[#172B24]">
                                      {formatRupiah(s.cash_variance)}
                                    </span>
                                  </div>
                                ) : (
                                  <span className="text-xs text-[#718078]">-</span>
                                )}
                              </td>
                              <td className="whitespace-nowrap">
                                <StatusBadge variant={s.status} />
                              </td>
                              <td className="whitespace-nowrap">
                                <button
                                  type="button"
                                  onClick={() => openDetail(s.id_shift)}
                                  className="inline-flex items-center gap-1 rounded-[6px] border border-[#E0EAE3] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#087F5B] hover:bg-[#DDF5E8]/60 transition-colors"
                                >
                                  <Eye className="h-3.5 w-3.5" strokeWidth={1.75} />
                                  Detail
                                </button>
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
          </div>
        ) : (
          /* Admin Tab 2: Audit Log */
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2.5">
              <input
                type="text"
                value={auditSearch}
                onChange={(e) => {
                  setAuditSearch(e.target.value);
                  setAuditPage(1);
                }}
                placeholder="Cari keterangan atau pelaku audit..."
                className="fs-input fs-input-compact w-full sm:max-w-xs px-3"
              />
              <CustomSelect
                size="compact"
                value={auditKategori}
                onChange={(v) => {
                  setAuditKategori(v);
                  setAuditPage(1);
                }}
                ariaLabel="Filter kategori audit"
                className="w-full sm:w-[190px]"
                options={[
                  { value: "", label: "Semua Kategori Audit" },
                  { value: "shift", label: "Shift Kasir" },
                  { value: "kas_shift", label: "Kas Masuk / Keluar" },
                  { value: "rekonsiliasi", label: "Rekonsiliasi & Koreksi" },
                  { value: "transaksi", label: "Pembatalan / Void / Refund" },
                  { value: "stok", label: "Penyesuaian & Pemusnahan Stok" },
                ]}
              />
            </div>

            <div className="fs-card overflow-hidden">
              {auditLoading ? (
                <LoadingState rows={5} />
              ) : auditLogs.length === 0 ? (
                <div className="p-4">
                  <EmptyState
                    title="Belum ada catatan audit"
                    description="Seluruh pembukaan/penutupan shift, kas, void/refund, dan penyesuaian stok tercatat di sini."
                  />
                </div>
              ) : (
                <>
                  <div className="overflow-x-auto">
                    <table className="fs-table-compact">
                      <thead>
                        <tr>
                          <th>Waktu</th>
                          <th>Aksi</th>
                          <th>Pelaku</th>
                          <th>Otorisator</th>
                          <th>Keterangan Audit</th>
                        </tr>
                      </thead>
                      <tbody>
                        {auditLogs.map((a) => (
                          <tr key={a.id_audit}>
                            <td className="fs-tabular text-[#718078] whitespace-nowrap">
                              {formatTanggalWaktu(a.created_at)}
                            </td>
                            <td className="whitespace-nowrap">
                              <span className="rounded-[5px] border border-[#DCE8DF] bg-[#F5F8F5] px-2 py-0.5 text-[11px] font-semibold text-[#172B24]">
                                {a.aksi}
                              </span>
                            </td>
                            <td className="font-medium text-[#172B24] whitespace-nowrap">
                              {a.pelaku_nama}
                            </td>
                            <td className="text-[#718078] whitespace-nowrap">
                              {a.otorisator_nama}
                            </td>
                            <td className="min-w-[260px] text-[#172B24]">
                              {a.keterangan}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <Pagination
                    pagination={auditPagination}
                    onPageChange={setAuditPage}
                  />
                </>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Modal Kas Masuk / Keluar */}
      <Modal
        open={cashModalOpen}
        title="Catat Kas Masuk / Kas Keluar"
        onClose={() => setCashModalOpen(false)}
        maxWidthClass="max-w-md"
        preventClose={savingCash}
      >
        <form onSubmit={handleAddCashMovement} className="space-y-4">
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setCashJenis("kas_masuk")}
              className={`flex items-center justify-center gap-1.5 rounded-[8px] border py-2.5 text-xs font-semibold ${
                cashJenis === "kas_masuk"
                  ? "border-[#087F5B] bg-[#DDF5E8] text-[#064E3B]"
                  : "border-[#E0EAE3] bg-white text-[#718078]"
              }`}
            >
              <ArrowDownLeft className="h-3.5 w-3.5" strokeWidth={1.75} />
              Kas Masuk
            </button>
            <button
              type="button"
              onClick={() => setCashJenis("kas_keluar")}
              className={`flex items-center justify-center gap-1.5 rounded-[8px] border py-2.5 text-xs font-semibold ${
                cashJenis === "kas_keluar"
                  ? "border-[#D98218] bg-[#FEF5E4] text-[#9A5B0C]"
                  : "border-[#E0EAE3] bg-white text-[#718078]"
              }`}
            >
              <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.75} />
              Kas Keluar
            </button>
          </div>
          <div>
            <label className="block text-[13px] font-semibold text-[#172B24]">
              Nominal (Rp) <span className="text-[#D84B45]">*</span>
            </label>
            <input
              type="number"
              min="1"
              step="any"
              required
              value={cashNominal}
              onChange={(e) => setCashNominal(e.target.value)}
              className="fs-input fs-tabular mt-1.5 w-full px-3.5 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-[13px] font-semibold text-[#172B24]">
              Keterangan <span className="text-[#D84B45]">*</span>
            </label>
            <textarea
              rows={2}
              required
              minLength={3}
              value={cashKeterangan}
              onChange={(e) => setCashKeterangan(e.target.value)}
              className="fs-input mt-1.5 w-full px-3.5 py-2 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setCashModalOpen(false)}
              className="fs-btn-secondary px-4 py-2 text-sm"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={savingCash}
              className="fs-btn-primary px-4 py-2 text-sm"
            >
              {savingCash ? "Menyimpan..." : "Simpan"}
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal Tutup Shift (Kasir) */}
      <Modal
        open={closeModalOpen}
        title="Tutup Shift & Rekonsiliasi Kas"
        onClose={() => {
          setCloseModalOpen(false);
          setClosingResult(null);
        }}
        maxWidthClass="max-w-lg"
        preventClose={closingLoading}
      >
        {closingResult?.closed ? (
          <div className="space-y-4">
            <div className="flex items-start gap-2.5 rounded-[8px] border border-[#B2E6CE] bg-[#DDF5E8]/55 p-3.5 text-xs text-[#064E3B]">
              <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" strokeWidth={1.75} />
              <span>
                Shift #{closingResult.shift.id_shift} ditutup (
                {closingResult.shift.reconciliation_status}). Expected:{" "}
                <strong>{formatRupiah(closingResult.shift.expected_cash)}</strong>,
                Aktual:{" "}
                <strong>{formatRupiah(closingResult.shift.actual_cash)}</strong>,
                Selisih:{" "}
                <strong>{formatRupiah(closingResult.shift.cash_variance)}</strong>.
              </span>
            </div>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => {
                  setCloseModalOpen(false);
                  setClosingResult(null);
                }}
                className="fs-btn-primary px-4 py-2 text-sm"
              >
                Tutup
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleCloseShift} className="space-y-4">
            {!closingResult?.needs_reason ? (
              <p className="rounded-[8px] border border-[#B2E6CE] bg-[#DDF5E8]/45 px-3.5 py-2.5 text-xs text-[#172B24]">
                Masukkan jumlah uang tunai fisik di laci kas saat ini. Sistem baru
                menampilkan Expected Cash setelah uang aktual dikunci.
              </p>
            ) : (
              <div className="rounded-[8px] border border-[#F3D7A0] bg-[#FEF5E4] p-3.5 text-xs space-y-1 text-[#9A5B0C]">
                <p className="font-semibold">
                  Selisih Terdeteksi ({closingResult.shift.reconciliation_status}):{" "}
                  {formatRupiah(closingResult.shift.cash_variance)}
                </p>
                <p>
                  Expected Cash: {formatRupiah(closingResult.shift.expected_cash)}{" "}
                  · Kas Aktual (Terkunci):{" "}
                  {formatRupiah(
                    closingResult.shift.actual_cash ??
                      closingResult.shift.actual_cash_locked
                  )}
                </p>
              </div>
            )}

            <div>
              <label className="block text-[13px] font-semibold text-[#172B24]">
                Kas Aktual Laci (Rp) <span className="text-[#D84B45]">*</span>
              </label>
              <input
                type="number"
                min="0"
                step="any"
                required
                disabled={Boolean(closingResult?.needs_reason)}
                value={actualCashInput}
                onChange={(e) => setActualCashInput(e.target.value)}
                className="fs-input fs-tabular mt-1.5 w-full px-3.5 py-2 text-sm"
              />
            </div>

            {closingResult?.needs_reason && (
              <div>
                <label className="block text-[13px] font-semibold text-[#172B24]">
                  Alasan Selisih <span className="text-[#D84B45]">*</span>
                </label>
                <textarea
                  rows={2}
                  required
                  minLength={5}
                  value={varianceReasonInput}
                  onChange={(e) => setVarianceReasonInput(e.target.value)}
                  className="fs-input mt-1.5 w-full px-3.5 py-2 text-sm"
                />
              </div>
            )}

            <div>
              <label className="block text-[13px] font-semibold text-[#172B24]">
                Catatan (Opsional)
              </label>
              <input
                type="text"
                value={closingNotesInput}
                onChange={(e) => setClosingNotesInput(e.target.value)}
                className="fs-input mt-1.5 w-full px-3.5 py-2 text-sm"
              />
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setCloseModalOpen(false)}
                className="fs-btn-secondary px-4 py-2 text-sm"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={closingLoading}
                className="fs-btn-primary px-4 py-2 text-sm"
              >
                {closingLoading
                  ? "Memproses..."
                  : closingResult?.needs_reason
                  ? "Konfirmasi & Tutup"
                  : "Kunci Kas Aktual"}
              </button>
            </div>
          </form>
        )}
      </Modal>

      {/* Modal Detail Rekonsiliasi & Audit Shift */}
      <Modal
        open={Boolean(detailData)}
        title="Detail Shift & Rekonsiliasi Kas"
        onClose={() => setDetailData(null)}
        maxWidthClass="max-w-3xl"
      >
        {detailLoading ? (
          <LoadingState rows={4} />
        ) : detailData?.shift ? (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E0EAE3] pb-3">
              <div>
                <p className="fs-tabular text-base font-bold text-[#172B24]">
                  Shift #{detailData.shift.id_shift} ·{" "}
                  {detailData.shift.nama_kasir}
                </p>
                <p className="fs-tabular text-xs text-[#718078]">
                  Buka: {formatTanggalWaktu(detailData.shift.opened_at)}
                  {detailData.shift.closed_at
                    ? ` · Tutup: ${formatTanggalWaktu(detailData.shift.closed_at)}`
                    : ""}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <StatusBadge variant={detailData.shift.status} />
                {detailData.shift.reconciliation_status && (
                  <StatusBadge
                    variant={detailData.shift.reconciliation_status}
                  />
                )}
              </div>
            </div>

            {/* Financial Formula Summary */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 rounded-[8px] border border-[#E0EAE3] bg-[#F7FAF6] p-4 text-xs">
              <div>
                <p className="text-[#718078]">Opening Cash</p>
                <p className="fs-tabular mt-0.5 text-sm font-bold text-[#172B24]">
                  {formatRupiah(detailData.shift.opening_cash)}
                </p>
              </div>
              <div>
                <p className="text-[#718078]">Penjualan Tunai</p>
                <p className="fs-tabular mt-0.5 text-sm font-bold text-[#172B24]">
                  {detailData.shift.cash_sales === null
                    ? "Rahasia"
                    : formatRupiah(detailData.shift.cash_sales)}
                </p>
              </div>
              <div>
                <p className="text-[#718078]">Kas Masuk / Keluar</p>
                <p className="fs-tabular mt-0.5 text-sm font-bold text-[#172B24]">
                  {detailData.shift.total_cash_in === null
                    ? "Rahasia"
                    : `+${formatRupiah(
                        detailData.shift.total_cash_in
                      )} / -${formatRupiah(detailData.shift.total_cash_out)}`}
                </p>
              </div>
              <div>
                <p className="text-[#718078]">Penjualan Non-Tunai</p>
                <p className="fs-tabular mt-0.5 text-sm font-bold text-[#087F5B]">
                  {detailData.shift.non_cash_sales === null
                    ? "Rahasia"
                    : formatRupiah(detailData.shift.non_cash_sales)}
                </p>
              </div>
              <div>
                <p className="text-[#718078]">Expected Cash</p>
                <p className="fs-tabular mt-0.5 text-sm font-bold text-[#172B24]">
                  {detailData.shift.expected_cash === null
                    ? "Rahasia"
                    : formatRupiah(detailData.shift.expected_cash)}
                </p>
              </div>
              <div>
                <p className="text-[#718078]">Kas Aktual Laci</p>
                <p className="fs-tabular mt-0.5 text-sm font-bold text-[#172B24]">
                  {detailData.shift.actual_cash === null
                    ? "-"
                    : formatRupiah(detailData.shift.actual_cash)}
                </p>
              </div>
              <div className="col-span-2">
                <p className="text-[#718078]">Selisih (Actual - Expected)</p>
                <p
                  className={`fs-tabular mt-0.5 text-sm font-bold ${
                    Number(detailData.shift.cash_variance || 0) < 0
                      ? "text-[#B9322D]"
                      : Number(detailData.shift.cash_variance || 0) > 0
                      ? "text-[#9A5B0C]"
                      : "text-[#087F5B]"
                  }`}
                >
                  {detailData.shift.cash_variance === null
                    ? "-"
                    : formatRupiah(detailData.shift.cash_variance)}
                </p>
              </div>
            </div>

            {detailData.shift.variance_reason && (
              <div className="rounded-[8px] border border-[#F3D7A0] bg-[#FEF5E4]/65 px-3.5 py-2.5 text-xs text-[#172B24]">
                <strong className="text-[#9A5B0C]">Alasan Selisih Kasir:</strong>{" "}
                {detailData.shift.variance_reason}
              </div>
            )}

            {detailData.shift.correction_notes && (
              <div className="rounded-[8px] border border-[#BCDCF0] bg-[#E8F3FA] px-3.5 py-2.5 text-xs text-[#15618A]">
                <strong>
                  Koreksi Admin ({detailData.shift.corrected_by_nama || "Admin"}):
                </strong>{" "}
                {detailData.shift.correction_notes}
              </div>
            )}

            {/* Payment Method Breakdown */}
            {detailData.payment_breakdown?.length > 0 && (
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-[0.04em] text-[#718078] mb-2">
                  Ringkasan Metode Pembayaran
                </h3>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {detailData.payment_breakdown.map((m) => (
                    <div
                      key={m.metode_pembayaran}
                      className="rounded-[8px] border border-[#E0EAE3] bg-white px-3 py-2 text-xs"
                    >
                      <span className="font-semibold text-[#718078]">
                        {m.metode_pembayaran} ({m.jumlah_berhasil}x)
                      </span>
                      <p className="fs-tabular mt-0.5 text-sm font-bold text-[#172B24]">
                        {formatRupiah(m.total_berhasil)}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Cash Movements */}
            {detailData.cash_movements?.length > 0 && (
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-[0.04em] text-[#718078] mb-2">
                  Pergerakan Kas Laci
                </h3>
                <div className="overflow-x-auto rounded-[8px] border border-[#E0EAE3]">
                  <table className="fs-table-compact">
                    <thead>
                      <tr>
                        <th>Waktu</th>
                        <th>Jenis</th>
                        <th>Nominal</th>
                        <th>Keterangan</th>
                      </tr>
                    </thead>
                    <tbody>
                      {detailData.cash_movements.map((m) => (
                        <tr key={m.id_kas}>
                          <td className="fs-tabular text-[#718078] whitespace-nowrap">
                            {formatTanggalWaktu(m.created_at)}
                          </td>
                          <td className="whitespace-nowrap">
                            <StatusBadge variant={m.jenis} />
                          </td>
                          <td className="fs-tabular font-semibold text-[#172B24] whitespace-nowrap">
                            {formatRupiah(m.nominal)}
                          </td>
                          <td className="text-[#172B24]">{m.keterangan}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* Shift Transactions */}
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-[0.04em] text-[#718078] mb-2">
                Transaksi Shift ({detailData.transactions?.length || 0})
              </h3>
              {!detailData.transactions || detailData.transactions.length === 0 ? (
                <p className="text-xs text-[#718078]">
                  Belum ada transaksi tercatat pada shift ini.
                </p>
              ) : (
                <div className="overflow-x-auto rounded-[8px] border border-[#E0EAE3] max-h-56">
                  <table className="fs-table-compact">
                    <thead>
                      <tr>
                        <th>No. TRX</th>
                        <th>Waktu</th>
                        <th>Metode</th>
                        <th>Total</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {detailData.transactions.map((t) => (
                        <tr key={t.id_transaksi}>
                          <td className="fs-tabular font-semibold text-[#172B24]">
                            {formatNoTransaksi(t.id_transaksi)}
                          </td>
                          <td className="fs-tabular text-[#718078]">
                            {formatTanggalWaktu(t.tanggal_transaksi)}
                          </td>
                          <td>{t.metode_pembayaran}</td>
                          <td className="fs-tabular font-semibold">
                            {t.total_harga === null
                              ? "Rahasia"
                              : formatRupiah(t.total_harga)}
                          </td>
                          <td>
                            <StatusBadge
                              variant={
                                t.status === "dibatalkan" && t.jenis_pembatalan
                                  ? t.jenis_pembatalan
                                  : t.status
                              }
                            />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {isAdmin && detailData.shift.status === "tutup" && (
              <div className="flex justify-end border-t border-[#E0EAE3] pt-3">
                <button
                  type="button"
                  onClick={openCorrectionModal}
                  className="fs-btn-secondary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs text-[#087F5B]"
                >
                  <ShieldAlert className="h-3.5 w-3.5" strokeWidth={1.75} />
                  Ajukan Koreksi Rekonsiliasi (Tercatat Audit)
                </button>
              </div>
            )}
          </div>
        ) : null}
      </Modal>

      {/* Modal Koreksi Resmi Admin */}
      <Modal
        open={correctModalOpen}
        title="Koreksi Rekonsiliasi Shift (Audit Trail)"
        onClose={() => setCorrectModalOpen(false)}
        maxWidthClass="max-w-md"
        preventClose={correcting}
      >
        <form onSubmit={handleSubmitCorrection} className="space-y-4">
          <div className="rounded-[8px] border border-[#F3D7A0] bg-[#FEF5E4] px-3.5 py-2.5 text-xs text-[#9A5B0C]">
            Shift yang sudah dikonfirmasi hanya dapat dikoreksi oleh Pemilik/Admin
            dengan mencatat nilai sebelum/sesudah ke log audit permanen.
          </div>
          <div>
            <label className="block text-[13px] font-semibold text-[#172B24]">
              Kas Aktual Terkoreksi (Rp)
            </label>
            <input
              type="number"
              min="0"
              step="any"
              required
              value={correctActualCash}
              onChange={(e) => setCorrectActualCash(e.target.value)}
              className="fs-input fs-tabular mt-1.5 w-full px-3.5 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-[13px] font-semibold text-[#172B24]">
              Keterangan Selisih (jika berselisih)
            </label>
            <input
              type="text"
              value={correctVarianceReason}
              onChange={(e) => setCorrectVarianceReason(e.target.value)}
              className="fs-input mt-1.5 w-full px-3.5 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-[13px] font-semibold text-[#172B24]">
              Catatan Koreksi Resmi <span className="text-[#D84B45]">*</span>
            </label>
            <textarea
              rows={2}
              required
              minLength={5}
              value={correctionNotes}
              onChange={(e) => setCorrectionNotes(e.target.value)}
              placeholder="Jelaskan dasar koreksi resmi (min. 5 karakter)..."
              className="fs-input mt-1.5 w-full px-3.5 py-2 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setCorrectModalOpen(false)}
              className="fs-btn-secondary px-4 py-2 text-sm"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={correcting}
              className="fs-btn-primary px-4 py-2 text-sm"
            >
              {correcting ? "Menyimpan..." : "Simpan Koreksi Audit"}
            </button>
          </div>
        </form>
      </Modal>
    </AppShell>
  );
}
