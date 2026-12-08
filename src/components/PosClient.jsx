"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  Search,
  Plus,
  Minus,
  Trash2,
  Printer,
  UserPlus,
  Clock,
  ArrowDownLeft,
  ArrowUpRight,
  Lock,
  AlertTriangle,
  CheckCircle2,
  PauseCircle,
  PlayCircle,
} from "lucide-react";
import AppShell from "./AppShell";
import FreshStockLogo from "./FreshStockLogo";
import StatusBadge from "./StatusBadge";
import ProductImage from "./ProductImage";
import Modal from "./Modal";
import CustomSelect from "./CustomSelect";
import Pagination from "./Pagination";
import { EmptyState, ErrorState, LoadingState } from "./DataState";
import { useToast } from "./ToastProvider";
import {
  formatNoTransaksi,
  formatRupiah,
  formatTanggal,
  formatTanggalWaktu,
  paginateItems,
  validateIndonesianPhoneNumber,
} from "@/lib/format";
import { parseResponseJson } from "@/lib/http";
import {
  createPosDraft,
  getPosDraftStorageKey,
  loadPosDraftsFromStorage,
  restorePosDraft,
  savePosDraftsToStorage,
} from "@/lib/posDraftCore";

const METODE_PEMBAYARAN = ["Tunai", "QRIS", "Transfer", "Kartu"];
const POS_PRODUCT_PAGE_SIZE = 6;

function generateClientIdempotencyKey() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `pos-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export default function PosClient({ user }) {
  const { showToast } = useToast();
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [activeShift, setActiveShift] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [selectedKategori, setSelectedKategori] = useState("");
  const [productPage, setProductPage] = useState(1);

  const [cart, setCart] = useState([]);
  const [idPelanggan, setIdPelanggan] = useState("");
  const [metode, setMetode] = useState("Tunai");
  const [uangDibayar, setUangDibayar] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [conflictAlert, setConflictAlert] = useState("");

  // Synchronous submit lock & per-intent idempotency key (mencegah double click / retry duplikat)
  const submitLockRef = useRef(false);
  const idempotencyKeyRef = useRef(null);

  const [receipt, setReceipt] = useState(null);

  // Open Shift inline/form
  const [openingCash, setOpeningCash] = useState("0");
  const [openingShiftLoading, setOpeningShiftLoading] = useState(false);

  // Cash In / Out Modal
  const [cashModalOpen, setCashModalOpen] = useState(false);
  const [cashJenis, setCashJenis] = useState("kas_keluar");
  const [cashNominal, setCashNominal] = useState("");
  const [cashKeterangan, setCashKeterangan] = useState("");
  const [savingCash, setSavingCash] = useState(false);

  // Blind Close Shift & Reconciliation Modal
  const [closeModalOpen, setCloseModalOpen] = useState(false);
  const [actualCashInput, setActualCashInput] = useState("");
  const [closingNotesInput, setClosingNotesInput] = useState("");
  const [varianceReasonInput, setVarianceReasonInput] = useState("");
  const [closingResult, setClosingResult] = useState(null);
  const [closingLoading, setClosingLoading] = useState(false);

  // Quick Add Customer Modal
  const [customerModalOpen, setCustomerModalOpen] = useState(false);
  const [newCustomerNama, setNewCustomerNama] = useState("");
  const [newCustomerHp, setNewCustomerHp] = useState("");
  const [newCustomerAlamat, setNewCustomerAlamat] = useState("");
  const [savingCustomer, setSavingCustomer] = useState(false);

  // Hold / Draft Keranjang (localStorage per shift)
  const [drafts, setDrafts] = useState([]);
  const [saveDraftModalOpen, setSaveDraftModalOpen] = useState(false);
  const [draftLabelInput, setDraftLabelInput] = useState("");
  const [draftListModalOpen, setDraftListModalOpen] = useState(false);

  const draftStorageKey = getPosDraftStorageKey(
    user?.id_pengguna,
    activeShift?.id_shift
  );

  const invalidateIdempotencyKey = useCallback(() => {
    idempotencyKeyRef.current = null;
  }, []);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [prodRes, pelRes, katRes, shiftRes] = await Promise.all([
        fetch("/api/produk?active_only=true"),
        fetch("/api/pelanggan"),
        fetch("/api/kategori"),
        fetch("/api/shift/aktif"),
      ]);
      const prodJson = await parseResponseJson(prodRes);
      const pelJson = await parseResponseJson(pelRes);
      const katJson = await parseResponseJson(katRes);
      const shiftJson = await parseResponseJson(shiftRes);

      if (!prodRes.ok) throw new Error(prodJson.error || "Gagal memuat produk.");
      if (
        pelRes.status === 401 ||
        katRes.status === 401 ||
        shiftRes.status === 401
      ) {
        throw new Error("Sesi Anda berakhir. Silakan masuk kembali.");
      }

      const nextProducts = prodJson.data || [];
      setProducts(nextProducts);
      setCart((prev) =>
        prev
          .map((item) => {
            const latest = nextProducts.find(
              (p) => p.id_produk === item.id_produk
            );
            if (!latest || latest.stok_tersedia <= 0) return null;
            const currentQty = Number(item.jumlah) || 1;
            return {
              ...item,
              nama_produk: latest.nama_produk,
              harga_jual: Number(latest.harga_jual),
              satuan: latest.satuan,
              stok_tersedia: latest.stok_tersedia,
              jumlah: Math.min(currentQty, latest.stok_tersedia),
            };
          })
          .filter(Boolean)
      );
      if (pelRes.ok) setCustomers(pelJson.data || []);
      if (katRes.ok) setCategories(katJson.data || []);
      if (shiftRes.ok) {
        const nextShift = shiftJson.data || null;
        setActiveShift(nextShift);
        if (typeof window !== "undefined") {
          const nextKey = getPosDraftStorageKey(
            user?.id_pengguna,
            nextShift?.id_shift
          );
          setDrafts(
            nextKey
              ? loadPosDraftsFromStorage(window.localStorage, nextKey)
              : []
          );
        }
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadData();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadData]);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      const matchKat =
        !selectedKategori || String(p.id_kategori) === String(selectedKategori);
      if (!matchKat) return false;
      if (!q) return true;
      return (
        p.nama_produk.toLowerCase().includes(q) ||
        p.nama_kategori.toLowerCase().includes(q)
      );
    });
  }, [products, search, selectedKategori]);

  function addToCart(product) {
    if (!activeShift || activeShift.status !== "buka") {
      showToast("Buka shift kasir terlebih dahulu sebelum mengisi keranjang.", "warning");
      return;
    }
    if (product.stok_tersedia <= 0) {
      showToast(
        "Stok layak jual habis atau hanya tersisa batch kedaluwarsa.",
        "warning"
      );
      return;
    }
    const existing = cart.find((c) => c.id_produk === product.id_produk);
    const currentQty = existing ? Number(existing.jumlah) || 0 : 0;
    if (existing && currentQty + 1 > product.stok_tersedia) {
      showToast(
        `Stok layak jual "${product.nama_produk}" hanya ${product.stok_tersedia} ${product.satuan}.`,
        "warning"
      );
      return;
    }
    setConflictAlert("");
    invalidateIdempotencyKey();
    setCart((prev) => {
      const item = prev.find((c) => c.id_produk === product.id_produk);
      if (item) {
        const nextQty = (Number(item.jumlah) || 0) + 1;
        if (nextQty > product.stok_tersedia) {
          return prev;
        }
        return prev.map((c) =>
          c.id_produk === product.id_produk ? { ...c, jumlah: nextQty } : c
        );
      }
      return [
        ...prev,
        {
          id_produk: product.id_produk,
          nama_produk: product.nama_produk,
          harga_jual: Number(product.harga_jual),
          satuan: product.satuan,
          stok_tersedia: product.stok_tersedia,
          jumlah: 1,
        },
      ];
    });
  }

  function updateQty(idProduk, nextQty) {
    setConflictAlert("");
    invalidateIdempotencyKey();
    if (nextQty === "") {
      setCart((prev) =>
        prev.map((c) => (c.id_produk === idProduk ? { ...c, jumlah: "" } : c))
      );
      return;
    }
    const parsedQty = Number(nextQty);
    if (!Number.isInteger(parsedQty)) return;
    if (parsedQty <= 0) {
      setCart((prev) => prev.filter((c) => c.id_produk !== idProduk));
      return;
    }
    const targetItem = cart.find((c) => c.id_produk === idProduk);
    if (targetItem && parsedQty > targetItem.stok_tersedia) {
      showToast(
        `Stok layak jual "${targetItem.nama_produk}" hanya ${targetItem.stok_tersedia} ${targetItem.satuan}.`,
        "warning"
      );
    }
    setCart((prev) =>
      prev.map((c) => {
        if (c.id_produk !== idProduk) return c;
        if (parsedQty > c.stok_tersedia) {
          return { ...c, jumlah: c.stok_tersedia };
        }
        return { ...c, jumlah: parsedQty };
      })
    );
  }

  function normalizeQtyOnBlur(idProduk) {
    setCart((prev) =>
      prev.map((c) => {
        if (c.id_produk !== idProduk) return c;
        const n = Number(c.jumlah);
        if (!Number.isInteger(n) || n < 1) {
          return { ...c, jumlah: 1 };
        }
        return c;
      })
    );
  }

  const totalHarga = useMemo(
    () =>
      cart.reduce(
        (sum, item) => sum + item.harga_jual * (Number(item.jumlah) || 0),
        0
      ),
    [cart]
  );

  const parsedCash =
    metode === "Tunai" && uangDibayar !== "" ? Number(uangDibayar) : null;
  const kembalian =
    parsedCash !== null && Number.isFinite(parsedCash)
      ? parsedCash - totalHarga
      : null;

  async function handleOpenShift(e) {
    e.preventDefault();
    const parsed = Number(openingCash);
    if (openingCash === "" || !Number.isFinite(parsed) || parsed < 0) {
      showToast("Modal awal kas tunai harus berupa angka >= 0.", "warning");
      return;
    }
    setOpeningShiftLoading(true);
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
      await loadData();
    } catch {
      showToast("Terjadi gangguan jaringan saat membuka shift.", "error");
    } finally {
      setOpeningShiftLoading(false);
    }
  }

  async function handleAddCashMovement(e) {
    e.preventDefault();
    if (!activeShift) return;
    const amt = Number(cashNominal);
    if (!Number.isFinite(amt) || amt <= 0) {
      showToast("Nominal kas harus lebih besar dari nol.", "warning");
      return;
    }
    if (cashKeterangan.trim().length < 3) {
      showToast("Keterangan wajib diisi minimal 3 karakter.", "warning");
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
        showToast(json.error || "Gagal mencatat pergerakan kas.", "error");
        return;
      }
      showToast(json.message, "success");
      setCashModalOpen(false);
      setCashNominal("");
      setCashKeterangan("");
      await loadData();
    } catch {
      showToast("Terjadi kesalahan saat menyimpan kas.", "error");
    } finally {
      setSavingCash(false);
    }
  }

  function openCloseShiftModal() {
    if (!activeShift) return;
    if (activeShift.status === "menunggu_alasan") {
      setActualCashInput(String(Number(activeShift.actual_cash_locked ?? 0)));
      setClosingNotesInput(activeShift.closing_notes || "");
      setVarianceReasonInput("");
      setClosingResult({
        closed: false,
        needs_reason: true,
        shift: activeShift,
      });
    } else {
      setActualCashInput("");
      setClosingNotesInput("");
      setVarianceReasonInput("");
      setClosingResult(null);
    }
    setCloseModalOpen(true);
  }

  async function handleSubmitCloseShift(e) {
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
        showToast("Jumlah uang tunai aktual wajib diisi (>= 0).", "warning");
        return;
      }
    } else if (varianceReasonInput.trim().length < 5) {
      showToast(
        "Alasan selisih kas wajib diisi minimal 5 karakter.",
        "warning"
      );
      return;
    }

    setClosingLoading(true);
    try {
      const payload = isStep2
        ? {
            variance_reason: varianceReasonInput.trim(),
            closing_notes: closingNotesInput.trim(),
          }
        : {
            actual_cash: Number(actualCashInput),
            closing_notes: closingNotesInput.trim(),
          };

      const res = await fetch(`/api/shift/${activeShift.id_shift}/tutup`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await parseResponseJson(res);
      if (!res.ok) {
        showToast(json.error || "Gagal menutup shift.", "error");
        return;
      }

      const resultData = json.data;
      setClosingResult(resultData);
      if (resultData.closed) {
        showToast(json.message, "success");
        setCart([]);
        setUangDibayar("");
        setIdPelanggan("");
        await loadData();
      } else {
        showToast(json.message, "warning");
        await loadData();
      }
    } catch {
      showToast("Terjadi gangguan jaringan saat menutup shift.", "error");
    } finally {
      setClosingLoading(false);
    }
  }

  async function handleQuickAddCustomer(e) {
    e.preventDefault();
    if (!newCustomerNama.trim()) {
      showToast("Nama pelanggan wajib diisi.", "warning");
      return;
    }
    const phoneCheck = validateIndonesianPhoneNumber(newCustomerHp);
    if (!phoneCheck.valid) {
      showToast(phoneCheck.error, "warning");
      return;
    }

    setSavingCustomer(true);
    try {
      const res = await fetch("/api/pelanggan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nama_pelanggan: newCustomerNama.trim(),
          no_hp: newCustomerHp.trim(),
          alamat: newCustomerAlamat.trim(),
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        showToast(json.error || "Gagal menambahkan pelanggan.", "error");
        return;
      }
      setCustomers((prev) =>
        [...prev, json.data].sort((a, b) =>
          a.nama_pelanggan.localeCompare(b.nama_pelanggan)
        )
      );
      setIdPelanggan(String(json.data.id_pelanggan));
      invalidateIdempotencyKey();
      setCustomerModalOpen(false);
      setNewCustomerNama("");
      setNewCustomerHp("");
      setNewCustomerAlamat("");
      showToast("Pelanggan baru ditambahkan & dipilih.", "success");
    } catch {
      showToast("Terjadi kesalahan saat menyimpan pelanggan.", "error");
    } finally {
      setSavingCustomer(false);
    }
  }

  function persistDrafts(nextDrafts) {
    setDrafts(nextDrafts);
    if (typeof window !== "undefined" && draftStorageKey) {
      savePosDraftsToStorage(window.localStorage, draftStorageKey, nextDrafts);
    }
  }

  function openSaveDraftModal() {
    if (!canTransact || cart.length === 0) return;
    const selectedCustomer = customers.find(
      (c) => String(c.id_pelanggan) === String(idPelanggan)
    );
    setDraftLabelInput(selectedCustomer ? selectedCustomer.nama_pelanggan : "");
    setSaveDraftModalOpen(true);
  }

  function handleSaveDraft(e) {
    e.preventDefault();
    if (!canTransact || cart.length === 0) return;
    const selectedCustomer = customers.find(
      (c) => String(c.id_pelanggan) === String(idPelanggan)
    );
    try {
      const draft = createPosDraft({
        cart,
        idPelanggan,
        customerName: selectedCustomer?.nama_pelanggan || "Pelanggan Umum",
        metode,
        label: draftLabelInput,
      });
      persistDrafts([draft, ...drafts]);
      setCart([]);
      setIdPelanggan("");
      setUangDibayar("");
      setConflictAlert("");
      invalidateIdempotencyKey();
      setSaveDraftModalOpen(false);
      setDraftLabelInput("");
      showToast(
        `Keranjang "${draft.label}" disimpan ke draft. Silakan layani antrean berikutnya.`,
        "success"
      );
    } catch (err) {
      showToast(err.message || "Gagal menyimpan draft.", "error");
    }
  }

  function handleResumeDraft(draft) {
    if (!canTransact) {
      showToast("Buka shift aktif terlebih dahulu sebelum melanjutkan draft.", "warning");
      return;
    }
    if (cart.length > 0) {
      showToast(
        "Keranjang saat ini masih berisi item. Selesaikan, tahan ke draft, atau kosongkan terlebih dahulu.",
        "warning"
      );
      return;
    }

    const restored = restorePosDraft(draft, products);
    if (restored.cart.length === 0) {
      showToast(
        restored.warnings[0] ||
          "Semua item pada draft tidak lagi tersedia atau stok habis.",
        "error"
      );
      return;
    }

    setCart(restored.cart);
    setIdPelanggan(
      customers.some((c) => String(c.id_pelanggan) === restored.idPelanggan)
        ? restored.idPelanggan
        : ""
    );
    setMetode(
      METODE_PEMBAYARAN.includes(restored.metode) ? restored.metode : "Tunai"
    );
    setUangDibayar("");
    setConflictAlert(
      restored.warnings.length > 0 ? restored.warnings.join(" ") : ""
    );
    invalidateIdempotencyKey();

    persistDrafts(drafts.filter((d) => d.id !== draft.id));
    setDraftListModalOpen(false);
    showToast(
      restored.warnings.length > 0
        ? `Draft "${draft.label}" dimuat dengan penyesuaian stok.`
        : `Draft "${draft.label}" berhasil dimuat ke keranjang.`,
      restored.warnings.length > 0 ? "warning" : "success"
    );
  }

  function handleDeleteDraft(draftId) {
    persistDrafts(drafts.filter((d) => d.id !== draftId));
    showToast("Draft transaksi dihapus.", "info");
  }

  async function handleCheckout() {
    if (submitLockRef.current) return;
    if (!activeShift || activeShift.status !== "buka") {
      showToast(
        "Shift kasir harus dalam status aktif sebelum memproses transaksi.",
        "warning"
      );
      return;
    }
    if (cart.length === 0) {
      showToast("Keranjang transaksi masih kosong.", "warning");
      return;
    }

    const invalidItem = cart.find(
      (c) => !Number.isInteger(Number(c.jumlah)) || Number(c.jumlah) <= 0
    );
    if (invalidItem) {
      showToast(
        `Jumlah pembelian untuk "${invalidItem.nama_produk}" harus minimal 1.`,
        "warning"
      );
      return;
    }

    if (metode === "Tunai" && uangDibayar !== "") {
      if (!Number.isFinite(parsedCash) || parsedCash < totalHarga) {
        showToast("Uang diterima kurang dari total pembayaran.", "warning");
        return;
      }
    }

    if (!idempotencyKeyRef.current) {
      idempotencyKeyRef.current = generateClientIdempotencyKey();
    }
    const requestKey = idempotencyKeyRef.current;

    submitLockRef.current = true;
    setSubmitting(true);
    setConflictAlert("");

    try {
      const res = await fetch("/api/transaksi", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Idempotency-Key": requestKey,
        },
        body: JSON.stringify({
          id_shift: Number(activeShift.id_shift),
          idempotency_key: requestKey,
          id_pelanggan: idPelanggan ? Number(idPelanggan) : null,
          metode_pembayaran: metode,
          uang_dibayar:
            metode === "Tunai" && uangDibayar !== "" ? parsedCash : null,
          items: cart.map((c) => ({
            id_produk: c.id_produk,
            jumlah: Number(c.jumlah),
          })),
        }),
      });
      const json = await parseResponseJson(res);
      if (!res.ok) {
        if (json.code === "INSUFFICIENT_STOCK" || res.status === 409) {
          setConflictAlert(
            `${json.error} Stok produk telah diperbarui; periksa keranjang sebelum melanjutkan.`
          );
          invalidateIdempotencyKey();
          await loadData();
        }
        showToast(json.error || "Transaksi gagal diproses.", "error");
        return;
      }

      showToast(json.message, "success");
      idempotencyKeyRef.current = null;
      setConflictAlert("");
      setReceipt(json.data);
      setCart([]);
      setIdPelanggan("");
      setUangDibayar("");
      await loadData();
    } catch {
      // Tetap pertahankan idempotencyKeyRef jika jaringan putus agar retry aman
      showToast("Terjadi gangguan jaringan saat menyimpan transaksi.", "error");
    } finally {
      submitLockRef.current = false;
      setSubmitting(false);
    }
  }

  const totalItemsInCart = cart.reduce(
    (s, c) => s + (Number(c.jumlah) || 0),
    0
  );

  const canTransact = activeShift?.status === "buka";

  return (
    <AppShell
      user={user}
      title="Penjualan / POS"
      description="Alokasi stok otomatis mengikuti batch kedaluwarsa terdekat (FEFO)."
      actions={
        <Link
          href="/shift"
          className="fs-btn-secondary inline-flex items-center gap-1.5 px-3 py-2 text-xs"
        >
          <Clock className="h-3.5 w-3.5 text-[#087F5B]" strokeWidth={1.75} />
          Riwayat Shift
        </Link>
      }
    >
      <div className="no-print space-y-5">
        {/* Shift Kasir Control Bar / Open Shift Gate */}
        {!loading && !activeShift ? (
          <section className="fs-card border-l-[3px] border-l-[#D98218] p-5">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <StatusBadge variant="menunggu_alasan" labelOverride="Shift Belum Dibuka" />
                  <span className="text-xs text-[#718078]">
                    Kasir: <strong className="text-[#172B24]">{user.nama_lengkap}</strong>
                  </span>
                </div>
                <h2 className="text-base font-bold text-[#172B24]">
                  Buka Shift Kasir Sebelum Memulai Transaksi
                </h2>
                <p className="text-xs text-[#718078]">
                  Masukkan modal awal uang tunai di laci kas agar seluruh transaksi penjualan
                  dan rekonsiliasi tutup shift tercatat akurat.
                </p>
              </div>

              <form
                onSubmit={handleOpenShift}
                className="flex flex-wrap items-end gap-2.5 shrink-0"
              >
                <div>
                  <label
                    htmlFor="opening-cash-input"
                    className="block text-[11.5px] font-semibold text-[#172B24]"
                  >
                    Modal Awal Kas (Rp) <span className="text-[#D84B45]">*</span>
                  </label>
                  <input
                    id="opening-cash-input"
                    type="number"
                    min="0"
                    step="500"
                    required
                    value={openingCash}
                    onChange={(e) => setOpeningCash(e.target.value)}
                    placeholder="Contoh: 200000"
                    className="fs-input fs-input-compact fs-tabular mt-1 w-48 px-3"
                  />
                </div>
                <button
                  type="submit"
                  disabled={openingShiftLoading}
                  className="fs-btn-primary h-[36px] px-4 text-xs"
                >
                  {openingShiftLoading ? "Membuka..." : "Buka Shift Sekarang"}
                </button>
              </form>
            </div>
          </section>
        ) : activeShift ? (
          <section
            className={`fs-card border-l-[3px] px-4 py-3.5 ${
              activeShift.status === "menunggu_alasan"
                ? "border-l-[#D98218] bg-[#FEF5E4]/35"
                : "border-l-[#159B68]"
            }`}
          >
            <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
                <StatusBadge variant={activeShift.status} />
                <span className="fs-tabular text-xs font-semibold text-[#172B24]">
                  Shift #{activeShift.id_shift} · {activeShift.nama_kasir}
                </span>
                <span className="fs-tabular text-xs text-[#718078]">
                  Dibuka: {formatTanggalWaktu(activeShift.opened_at)}
                </span>
                <span className="fs-tabular text-xs text-[#718078]">
                  Modal Awal:{" "}
                  <strong className="text-[#172B24]">
                    {formatRupiah(activeShift.opening_cash)}
                  </strong>
                </span>
                <span className="fs-tabular text-xs text-[#718078]">
                  Transaksi:{" "}
                  <strong className="text-[#087F5B]">
                    {activeShift.jumlah_transaksi ?? 0}
                  </strong>
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {activeShift.status === "buka" && (
                  <button
                    type="button"
                    onClick={() => {
                      setCashJenis("kas_keluar");
                      setCashNominal("");
                      setCashKeterangan("");
                      setCashModalOpen(true);
                    }}
                    className="fs-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs"
                  >
                    <ArrowUpRight className="h-3.5 w-3.5 text-[#087F5B]" strokeWidth={1.75} />
                    Kas Masuk / Keluar
                  </button>
                )}
                <button
                  type="button"
                  onClick={openCloseShiftModal}
                  className="inline-flex items-center gap-1.5 rounded-[8px] border border-[#064E3B] bg-[#064E3B] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#087F5B] transition-colors"
                >
                  <Lock className="h-3.5 w-3.5" strokeWidth={1.75} />
                  {activeShift.status === "menunggu_alasan"
                    ? "Selesaikan Alasan Selisih"
                    : "Tutup Shift & Rekonsiliasi"}
                </button>
              </div>
            </div>
          </section>
        ) : null}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Kiri: Katalog Produk */}
          <section className="lg:col-span-7 space-y-4">
            <div className="relative max-w-md">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[#718078]"
                strokeWidth={1.75}
              />
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setProductPage(1);
                }}
                placeholder="Cari produk atau kategori..."
                className="fs-input fs-input-compact w-full pl-9 pr-3"
              />
            </div>

            {categories.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedKategori("");
                    setProductPage(1);
                  }}
                  className={`rounded-[8px] border px-3 py-1.5 text-xs font-semibold transition-colors ${
                    selectedKategori === ""
                      ? "border-[#064E3B] bg-[#064E3B] text-white"
                      : "border-[#E0EAE3] bg-white text-[#718078] hover:bg-[#F1F6F2] hover:text-[#172B24]"
                  }`}
                >
                  Semua Kategori
                </button>
                {categories.map((cat) => (
                  <button
                    key={cat.id_kategori}
                    type="button"
                    onClick={() => {
                      setSelectedKategori(String(cat.id_kategori));
                      setProductPage(1);
                    }}
                    className={`rounded-[8px] border px-3 py-1.5 text-xs font-semibold transition-colors ${
                      String(selectedKategori) === String(cat.id_kategori)
                        ? "border-[#064E3B] bg-[#064E3B] text-white"
                        : "border-[#E0EAE3] bg-white text-[#718078] hover:bg-[#F1F6F2] hover:text-[#172B24]"
                    }`}
                  >
                    {cat.nama_kategori}
                  </button>
                ))}
              </div>
            )}

            {loading ? (
              <LoadingState rows={5} />
            ) : error ? (
              <ErrorState message={error} onRetry={loadData} />
            ) : filteredProducts.length === 0 ? (
              <EmptyState
                title="Produk tidak ditemukan"
                description="Coba kata kunci atau kategori lain, atau tambahkan stok masuk terlebih dahulu."
              />
            ) : (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  {paginateItems(
                    filteredProducts,
                    productPage,
                    POS_PRODUCT_PAGE_SIZE
                  ).items.map((p) => {
                  const habis = p.stok_tersedia <= 0;
                  const menipis = !habis && p.stok_tersedia <= p.stok_minimum;
                  const inCartQty =
                    cart.find((c) => c.id_produk === p.id_produk)?.jumlah || 0;
                  return (
                    <button
                      key={p.id_produk}
                      type="button"
                      disabled={habis || !canTransact}
                      onClick={() => addToCart(p)}
                      className={`group flex flex-col justify-between rounded-[10px] border p-3.5 text-left transition-colors ${
                        habis || !canTransact
                          ? "border-[#E0EAE3] bg-[#F1F6F2]/70 opacity-60 cursor-not-allowed"
                          : inCartQty > 0
                          ? "border-[#159B68] bg-white ring-1 ring-[#159B68]/25"
                          : "border-[#E0EAE3] bg-white hover:border-[#159B68]"
                      }`}
                    >
                      <div className="flex w-full items-start gap-3">
                        <div className="h-14 w-14 shrink-0 overflow-hidden rounded-[8px] border border-[#E0EAE3]">
                          <ProductImage
                            src={p.gambar_url}
                            alt={p.nama_produk}
                            aspectClass="aspect-square"
                          />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-start justify-between gap-2">
                            <span className="truncate text-[11px] font-semibold text-[#718078]">
                              {p.nama_kategori}
                            </span>
                            {habis ? (
                              <StatusBadge
                                variant="habis"
                                labelOverride="Stok Habis"
                              />
                            ) : menipis ? (
                              <StatusBadge variant="menipis" />
                            ) : (
                              <StatusBadge variant="aman" />
                            )}
                          </div>
                          <h3 className="mt-1 line-clamp-2 text-sm font-semibold text-[#172B24] group-hover:text-[#087F5B] transition-colors">
                            {p.nama_produk}
                          </h3>
                        </div>
                      </div>

                      <div className="mt-3 pt-2.5 border-t border-[#E0EAE3]/70 flex items-end justify-between gap-2 w-full">
                        <div>
                          <span className="fs-tabular block text-base font-bold text-[#087F5B]">
                            {formatRupiah(p.harga_jual)}
                          </span>
                          <span className="fs-tabular text-xs font-medium text-[#718078]">
                            Layak jual: {p.stok_tersedia} {p.satuan}
                          </span>
                        </div>
                        {!habis && canTransact && (
                          <span className="inline-flex h-7 items-center justify-center rounded-[6px] border border-[#E0EAE3] bg-[#F7FAF6] px-2.5 text-xs font-semibold text-[#087F5B] group-hover:bg-[#087F5B] group-hover:text-white group-hover:border-[#087F5B] transition-colors">
                            {inCartQty > 0 ? `+ (${inCartQty})` : "+ Tambah"}
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
                </div>
                {paginateItems(
                  filteredProducts,
                  productPage,
                  POS_PRODUCT_PAGE_SIZE
                ).pagination.total_pages > 1 && (
                  <div className="fs-card mt-4 overflow-hidden">
                    <Pagination
                      pagination={
                        paginateItems(
                          filteredProducts,
                          productPage,
                          POS_PRODUCT_PAGE_SIZE
                        ).pagination
                      }
                      onPageChange={setProductPage}
                    />
                  </div>
                )}
              </>
            )}
          </section>

          {/* Kanan: Keranjang & Checkout */}
          <section className="lg:col-span-5">
            <div className="sticky top-24 fs-card p-5 space-y-4">
              <div className="flex items-center justify-between gap-2 border-b border-[#E0EAE3] pb-3.5">
                <h2 className="text-[15px] font-semibold text-[#172B24]">
                  Keranjang Transaksi
                </h2>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={!canTransact}
                    onClick={() => setDraftListModalOpen(true)}
                    className="fs-btn-secondary inline-flex items-center gap-1.5 px-2.5 py-1 text-xs disabled:opacity-50"
                    title="Lihat daftar draft pelanggan"
                  >
                    <PauseCircle className="h-3.5 w-3.5 text-[#087F5B]" strokeWidth={1.75} />
                    <span className="fs-tabular">Draft ({drafts.length})</span>
                  </button>
                  <span className="fs-tabular rounded-[5px] bg-[#DDF5E8] border border-[#B2E6CE] px-2 py-0.5 text-xs font-semibold text-[#087F5B]">
                    {totalItemsInCart} item
                  </span>
                </div>
              </div>

              {conflictAlert && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 rounded-[8px] border border-[#F6C1BF] bg-[#FDECEC] px-3.5 py-2.5 text-xs font-medium text-[#B9322D]"
                >
                  <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" strokeWidth={1.75} />
                  <span>{conflictAlert}</span>
                </div>
              )}

              {cart.length === 0 ? (
                <div className="py-8 text-center text-sm text-[#718078] rounded-[8px] border border-dashed border-[#C5D9CC] bg-[#F7FAF6]/60 px-4">
                  {canTransact
                    ? "Pilih produk di sebelah kiri untuk ditambahkan ke keranjang."
                    : "Buka shift aktif terlebih dahulu untuk mulai menambahkan item."}
                </div>
              ) : (
                <div className="divide-y divide-[#E0EAE3] max-h-72 overflow-y-auto pr-1">
                  {cart.map((item) => {
                    const lineTotal =
                      item.harga_jual * (Number(item.jumlah) || 0);
                    return (
                      <div
                        key={item.id_produk}
                        className="flex items-center justify-between gap-3 py-3 first:pt-1 last:pb-1"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-semibold text-[#172B24]">
                            {item.nama_produk}
                          </p>
                          <p className="fs-tabular text-xs text-[#718078]">
                            {formatRupiah(item.harga_jual)} / {item.satuan} ·{" "}
                            <strong className="text-[#087F5B]">
                              {formatRupiah(lineTotal)}
                            </strong>
                          </p>
                        </div>

                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() =>
                              updateQty(
                                item.id_produk,
                                (Number(item.jumlah) || 1) - 1
                              )
                            }
                            aria-label="Kurangi jumlah"
                            className="rounded-[6px] border border-[#E0EAE3] bg-white p-1.5 text-[#172B24] hover:bg-[#F1F6F2] transition-colors"
                          >
                            <Minus className="h-3.5 w-3.5" strokeWidth={1.75} />
                          </button>
                          <input
                            type="number"
                            min="1"
                            max={item.stok_tersedia}
                            step="1"
                            value={item.jumlah}
                            onChange={(e) =>
                              updateQty(item.id_produk, e.target.value)
                            }
                            onBlur={() => normalizeQtyOnBlur(item.id_produk)}
                            aria-label={`Jumlah ${item.nama_produk}`}
                            className="fs-input fs-tabular w-12 py-1 text-center text-xs font-semibold"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              updateQty(
                                item.id_produk,
                                (Number(item.jumlah) || 0) + 1
                              )
                            }
                            aria-label="Tambah jumlah"
                            className="rounded-[6px] border border-[#E0EAE3] bg-white p-1.5 text-[#172B24] hover:bg-[#F1F6F2] transition-colors"
                          >
                            <Plus className="h-3.5 w-3.5" strokeWidth={1.75} />
                          </button>
                          <button
                            type="button"
                            onClick={() => updateQty(item.id_produk, 0)}
                            aria-label="Hapus item"
                            className="ml-0.5 rounded-[6px] p-1.5 text-[#B9322D] hover:bg-[#FDECEC] transition-colors"
                          >
                            <Trash2 className="h-4 w-4" strokeWidth={1.75} />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              <div className="space-y-3.5 border-t border-[#E0EAE3] pt-4">
                <div>
                  <div className="flex items-center justify-between">
                    <label className="block text-xs font-semibold text-[#718078]">
                      Pelanggan
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setNewCustomerNama("");
                        setNewCustomerHp("");
                        setNewCustomerAlamat("");
                        setCustomerModalOpen(true);
                      }}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#087F5B] hover:underline"
                    >
                      <UserPlus className="h-3.5 w-3.5" strokeWidth={1.75} />
                      Pelanggan Baru
                    </button>
                  </div>
                  <CustomSelect
                    searchable
                    searchPlaceholder="Cari nama pelanggan..."
                    value={idPelanggan}
                    onChange={(val) => {
                      setIdPelanggan(val);
                      invalidateIdempotencyKey();
                    }}
                    ariaLabel="Pilih pelanggan"
                    className="mt-1.5 w-full"
                    options={[
                      { value: "", label: "Pelanggan Umum (Default)" },
                      ...customers.map((c) => ({
                        value: String(c.id_pelanggan),
                        label: c.nama_pelanggan,
                      })),
                    ]}
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#718078]">
                    Metode Pembayaran
                  </label>
                  <div className="mt-1.5 grid grid-cols-4 gap-1.5">
                    {METODE_PEMBAYARAN.map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => {
                          setMetode(m);
                          invalidateIdempotencyKey();
                          if (m !== "Tunai") setUangDibayar("");
                        }}
                        className={`rounded-[8px] border py-2 text-xs font-semibold transition-colors ${
                          metode === m
                            ? "border-[#087F5B] bg-[#DDF5E8] text-[#064E3B]"
                            : "border-[#E0EAE3] bg-white text-[#718078] hover:bg-[#F1F6F2] hover:text-[#172B24]"
                        }`}
                      >
                        {m}
                      </button>
                    ))}
                  </div>
                </div>

                {metode === "Tunai" && (
                  <div className="space-y-2">
                    <label className="block text-xs font-semibold text-[#718078]">
                      Uang Diterima (Opsional)
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="any"
                      value={uangDibayar}
                      onChange={(e) => {
                        setUangDibayar(e.target.value);
                        invalidateIdempotencyKey();
                      }}
                      placeholder="Masukkan nominal uang tunai"
                      className="fs-input fs-tabular w-full px-3 py-2 text-sm"
                    />
                    {totalHarga > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setUangDibayar(String(totalHarga));
                            invalidateIdempotencyKey();
                          }}
                          className="rounded-[6px] border border-[#B2E6CE] bg-[#DDF5E8]/70 px-2.5 py-1 text-[11px] font-semibold text-[#064E3B] hover:bg-[#DDF5E8] transition-colors"
                        >
                          Uang Pas
                        </button>
                        {[20000, 50000, 100000].map((nom) => (
                          <button
                            key={nom}
                            type="button"
                            onClick={() => {
                              setUangDibayar(String(nom));
                              invalidateIdempotencyKey();
                            }}
                            className="fs-tabular rounded-[6px] border border-[#E0EAE3] bg-[#F7FAF6] px-2.5 py-1 text-[11px] font-semibold text-[#172B24] hover:bg-[#F1F6F2] transition-colors"
                          >
                            {formatRupiah(nom)}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* Checkout Summary Highlight */}
                <div className="fs-hero-gradient rounded-[10px] p-4 text-white space-y-2">
                  <div className="flex justify-between text-xs text-[#CBE5D8]">
                    <span>Subtotal</span>
                    <span className="fs-tabular">{formatRupiah(totalHarga)}</span>
                  </div>
                  <div className="flex items-baseline justify-between">
                    <span className="text-sm font-semibold text-white">
                      Total Bayar
                    </span>
                    <span className="fs-tabular text-xl font-extrabold text-[#B7E36A]">
                      {formatRupiah(totalHarga)}
                    </span>
                  </div>
                  {metode === "Tunai" && kembalian !== null && (
                    <div className="flex justify-between border-t border-white/15 pt-2 text-xs font-semibold">
                      <span className="text-[#CBE5D8]">Kembalian</span>
                      <span
                        className={`fs-tabular ${
                          kembalian < 0 ? "text-[#FCA5A5]" : "text-[#B7E36A]"
                        }`}
                      >
                        {kembalian < 0
                          ? `Kurang ${formatRupiah(Math.abs(kembalian))}`
                          : formatRupiah(kembalian)}
                      </span>
                    </div>
                  )}
                </div>

                <div className="space-y-2">
                  <button
                    type="button"
                    disabled={!canTransact || cart.length === 0 || submitting}
                    onClick={handleCheckout}
                    className="fs-btn-primary w-full px-4 py-3 text-sm"
                  >
                    {submitting ? "Memproses FEFO..." : "Selesaikan Transaksi"}
                  </button>
                  <button
                    type="button"
                    disabled={!canTransact || cart.length === 0 || submitting}
                    onClick={openSaveDraftModal}
                    className="fs-btn-secondary inline-flex w-full items-center justify-center gap-1.5 px-4 py-2.5 text-xs"
                  >
                    <PauseCircle className="h-4 w-4 text-[#087F5B]" strokeWidth={1.75} />
                    <span>Tahan ke Draft (Antrean Berikutnya)</span>
                  </button>
                </div>
              </div>
            </div>
          </section>
        </div>
      </div>

      {/* Modal Pergerakan Kas Shift (Kas Masuk / Kas Keluar) */}
      <Modal
        open={cashModalOpen}
        title="Catat Kas Masuk / Kas Keluar Shift"
        onClose={() => setCashModalOpen(false)}
        maxWidthClass="max-w-md"
        preventClose={savingCash}
      >
        <form onSubmit={handleAddCashMovement} className="space-y-4">
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setCashJenis("kas_masuk")}
              className={`flex items-center justify-center gap-1.5 rounded-[8px] border py-2.5 text-xs font-semibold transition-colors ${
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
              className={`flex items-center justify-center gap-1.5 rounded-[8px] border py-2.5 text-xs font-semibold transition-colors ${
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
              placeholder="Contoh: 25000"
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
              placeholder={
                cashJenis === "kas_masuk"
                  ? "Contoh: Tambah uang receh kembalian dari pemilik"
                  : "Contoh: Beli kantong kemasan & tisu kasir"
              }
              className="fs-input mt-1.5 w-full px-3.5 py-2 text-sm"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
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
              {savingCash ? "Menyimpan..." : "Simpan Catatan Kas"}
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal Tutup Shift & Blind Cash Reconciliation */}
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
            <div className="flex items-start gap-3 rounded-[8px] border border-[#B2E6CE] bg-[#DDF5E8]/55 p-4">
              <CheckCircle2
                className="h-5 w-5 shrink-0 text-[#087F5B]"
                strokeWidth={1.75}
              />
              <div>
                <p className="text-sm font-bold text-[#064E3B]">
                  Shift #{closingResult.shift.id_shift} Resmi Ditutup & Terkunci
                </p>
                <p className="mt-0.5 text-xs text-[#172B24]">
                  Hasil rekonsiliasi tercatat dalam sistem dan laporan pemilik/admin.
                </p>
              </div>
            </div>

            <dl className="space-y-2 rounded-[8px] border border-[#E0EAE3] bg-[#F7FAF6] p-4 text-sm">
              <div className="flex justify-between">
                <dt className="text-[#718078]">Modal Awal</dt>
                <dd className="fs-tabular font-medium text-[#172B24]">
                  {formatRupiah(closingResult.shift.opening_cash)}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[#718078]">Penjualan Tunai</dt>
                <dd className="fs-tabular font-medium text-[#172B24]">
                  {formatRupiah(closingResult.shift.cash_sales)}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[#718078]">Kas Masuk</dt>
                <dd className="fs-tabular font-medium text-[#087F5B]">
                  +{formatRupiah(closingResult.shift.total_cash_in)}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[#718078]">Kas Keluar</dt>
                <dd className="fs-tabular font-medium text-[#B9322D]">
                  -{formatRupiah(closingResult.shift.total_cash_out)}
                </dd>
              </div>
              <div className="flex justify-between border-t border-[#E0EAE3] pt-2">
                <dt className="font-semibold text-[#172B24]">Expected Cash</dt>
                <dd className="fs-tabular font-bold text-[#172B24]">
                  {formatRupiah(closingResult.shift.expected_cash)}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="font-semibold text-[#172B24]">Kas Aktual Laci</dt>
                <dd className="fs-tabular font-bold text-[#172B24]">
                  {formatRupiah(closingResult.shift.actual_cash)}
                </dd>
              </div>
              <div className="flex items-center justify-between border-t border-[#E0EAE3] pt-2">
                <dt className="font-semibold text-[#172B24]">Selisih Kas</dt>
                <dd className="flex items-center gap-2">
                  <StatusBadge
                    variant={closingResult.shift.reconciliation_status}
                  />
                  <span className="fs-tabular font-bold text-[#172B24]">
                    {formatRupiah(closingResult.shift.cash_variance)}
                  </span>
                </dd>
              </div>
              <div className="flex justify-between text-xs text-[#718078] pt-1">
                <dt>Penjualan Non-Tunai (QRIS/Transfer/Kartu)</dt>
                <dd className="fs-tabular font-semibold text-[#172B24]">
                  {formatRupiah(closingResult.shift.non_cash_sales)}
                </dd>
              </div>
            </dl>

            <div className="flex justify-end gap-2">
              <Link href="/shift" className="fs-btn-secondary px-4 py-2 text-sm">
                Lihat Riwayat Shift
              </Link>
              <button
                type="button"
                onClick={() => {
                  setCloseModalOpen(false);
                  setClosingResult(null);
                }}
                className="fs-btn-primary px-4 py-2 text-sm"
              >
                Selesai
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmitCloseShift} className="space-y-4">
            {!closingResult?.needs_reason ? (
              <div className="rounded-[8px] border border-[#B2E6CE] bg-[#DDF5E8]/45 px-4 py-3 text-xs leading-relaxed text-[#172B24]">
                <strong className="font-semibold text-[#064E3B]">
                  Hitung Fisik Laci (Blind Count):
                </strong>{" "}
                Hitung uang tunai fisik di laci kas saat ini dan masukkan jumlah
                aktualnya. Sistem baru menampilkan Expected Cash setelah kas
                aktual Anda dikunci.
              </div>
            ) : (
              <div className="space-y-3">
                <div className="rounded-[8px] border border-[#F3D7A0] bg-[#FEF5E4] px-4 py-3 text-xs text-[#9A5B0C]">
                  <strong>Ditemukan Selisih Kas:</strong> Jumlah kas aktual
                  Anda telah dikunci dan tidak dapat diubah. Wajib isi alasan
                  selisih untuk menyelesaikan penutupan shift.
                </div>
                <dl className="space-y-1.5 rounded-[8px] border border-[#E0EAE3] bg-[#F7FAF6] p-3.5 text-xs">
                  <div className="flex justify-between">
                    <dt className="text-[#718078]">Kas Aktual (Terkunci)</dt>
                    <dd className="fs-tabular font-bold text-[#172B24]">
                      {formatRupiah(
                        closingResult.shift.actual_cash ??
                          closingResult.shift.actual_cash_locked
                      )}
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-[#718078]">
                      Expected Cash (Opening + Sales + In - Out)
                    </dt>
                    <dd className="fs-tabular font-bold text-[#172B24]">
                      {formatRupiah(closingResult.shift.expected_cash)}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between border-t border-[#E0EAE3] pt-1.5">
                    <dt className="font-semibold text-[#172B24]">
                      Selisih (Actual - Expected)
                    </dt>
                    <dd className="flex items-center gap-2">
                      <StatusBadge
                        variant={closingResult.shift.reconciliation_status}
                      />
                      <span className="fs-tabular font-bold text-[#172B24]">
                        {formatRupiah(closingResult.shift.cash_variance)}
                      </span>
                    </dd>
                  </div>
                </dl>
              </div>
            )}

            <div>
              <label className="block text-[13px] font-semibold text-[#172B24]">
                Uang Tunai Aktual di Laci (Rp){" "}
                <span className="text-[#D84B45]">*</span>
              </label>
              <input
                type="number"
                min="0"
                step="any"
                required
                disabled={Boolean(closingResult?.needs_reason)}
                value={actualCashInput}
                onChange={(e) => setActualCashInput(e.target.value)}
                placeholder="Masukkan hasil hitung fisik uang laci"
                className="fs-input fs-tabular mt-1.5 w-full px-3.5 py-2 text-sm"
              />
            </div>

            {closingResult?.needs_reason && (
              <div>
                <label className="block text-[13px] font-semibold text-[#172B24]">
                  Alasan / Keterangan Selisih{" "}
                  <span className="text-[#D84B45]">*</span>
                </label>
                <textarea
                  rows={2}
                  required
                  minLength={5}
                  value={varianceReasonInput}
                  onChange={(e) => setVarianceReasonInput(e.target.value)}
                  placeholder="Jelaskan penyebab selisih uang tunai (min. 5 karakter)..."
                  className="fs-input mt-1.5 w-full px-3.5 py-2 text-sm"
                />
              </div>
            )}

            <div>
              <label className="block text-[13px] font-semibold text-[#172B24]">
                Catatan Shift (Opsional)
              </label>
              <input
                type="text"
                maxLength={250}
                value={closingNotesInput}
                onChange={(e) => setClosingNotesInput(e.target.value)}
                placeholder="Catatan serah terima shift (opsional)"
                className="fs-input mt-1.5 w-full px-3.5 py-2 text-sm"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  setCloseModalOpen(false);
                  setClosingResult(null);
                }}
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
                  ? "Konfirmasi & Tutup Shift"
                  : "Kunci Kas & Hitung Rekonsiliasi"}
              </button>
            </div>
          </form>
        )}
      </Modal>

      {/* Modal Tambah Pelanggan Cepat */}
      <Modal
        open={customerModalOpen}
        title="Tambah Pelanggan Baru"
        onClose={() => setCustomerModalOpen(false)}
        maxWidthClass="max-w-md"
        preventClose={savingCustomer}
      >
        <form onSubmit={handleQuickAddCustomer} className="space-y-4">
          <div>
            <label className="block text-[13px] font-semibold text-[#172B24]">
              Nama Pelanggan <span className="text-[#D84B45]">*</span>
            </label>
            <input
              type="text"
              required
              maxLength={150}
              value={newCustomerNama}
              onChange={(e) => setNewCustomerNama(e.target.value)}
              placeholder="Contoh: Warung Bu Tini"
              className="fs-input mt-1.5 w-full px-3.5 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-[13px] font-semibold text-[#172B24]">
              Nomor HP
            </label>
            <input
              type="tel"
              inputMode="tel"
              maxLength={15}
              pattern="^(?:08|\+628)\d{8,11}$"
              title="Nomor HP harus diawali 08 (10–13 digit) atau +628 (12–15 karakter)"
              value={newCustomerHp}
              onChange={(e) => setNewCustomerHp(e.target.value)}
              placeholder="081234567890 atau +6281234567890"
              className="fs-input fs-tabular mt-1.5 w-full px-3.5 py-2 text-sm"
            />
            <p className="mt-1 text-[11px] text-[#718078]">
              Awali dengan <code className="font-mono">08</code> (10–13 digit) atau{" "}
              <code className="font-mono">+628</code> (12–15 karakter).
            </p>
          </div>
          <div>
            <label className="block text-[13px] font-semibold text-[#172B24]">
              Alamat
            </label>
            <textarea
              rows={2}
              value={newCustomerAlamat}
              onChange={(e) => setNewCustomerAlamat(e.target.value)}
              placeholder="Alamat lengkap (opsional)"
              className="fs-input mt-1.5 w-full px-3.5 py-2 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setCustomerModalOpen(false)}
              className="fs-btn-secondary px-4 py-2 text-sm"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={savingCustomer}
              className="fs-btn-primary px-4 py-2 text-sm"
            >
              {savingCustomer ? "Menyimpan..." : "Simpan & Pilih"}
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal Ringkasan & Struk Cetak Transaksi Berhasil */}
      <Modal
        open={Boolean(receipt)}
        title="Struk Transaksi Penjualan"
        onClose={() => setReceipt(null)}
        maxWidthClass="max-w-lg"
        overlayClassName="print-receipt-overlay"
        cardClassName="print-receipt-card"
      >
        {receipt && (
          <div>
            <div className="flex items-start justify-between gap-3 pb-3 border-b border-[#E0EAE3]">
              <div className="space-y-1">
                <FreshStockLogo
                  variant="light"
                  size="sm"
                  subtitle="Struk Penjualan Resmi"
                />
                <p className="fs-tabular text-xs text-[#718078] pt-1">
                  No. Transaksi:{" "}
                  <strong className="text-[#172B24]">
                    {formatNoTransaksi(receipt.transaksi.id_transaksi)}
                  </strong>{" "}
                  · Shift #{receipt.transaksi.id_shift || "-"} ·{" "}
                  {receipt.transaksi.metode_pembayaran} ·{" "}
                  {formatTanggalWaktu(receipt.transaksi.tanggal_transaksi)}
                </p>
              </div>
              <StatusBadge variant="berhasil" />
            </div>

            <div className="mt-4 rounded-[8px] border border-[#E0EAE3] overflow-hidden">
              <table className="fs-table-compact w-full">
                <thead>
                  <tr>
                    <th>Produk & Batch FEFO</th>
                    <th>Qty</th>
                    <th>Subtotal</th>
                  </tr>
                </thead>
                <tbody>
                  {receipt.details.map((d) => (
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
                      <td className="fs-tabular font-semibold text-[#172B24] whitespace-nowrap">
                        {formatRupiah(d.subtotal)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="mt-4 rounded-[8px] bg-[#DDF5E8]/60 border border-[#B2E6CE] px-4 py-3 space-y-1">
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold text-[#172B24]">
                  Total Transaksi
                </span>
                <span className="fs-tabular text-lg font-bold text-[#087F5B]">
                  {formatRupiah(receipt.transaksi.total_harga)}
                </span>
              </div>
              {receipt.transaksi.uang_dibayar !== null &&
                receipt.transaksi.uang_dibayar !== undefined && (
                  <>
                    <div className="flex items-center justify-between text-xs text-[#718078]">
                      <span>Uang Diterima</span>
                      <span className="fs-tabular">
                        {formatRupiah(receipt.transaksi.uang_dibayar)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-xs font-semibold text-[#172B24]">
                      <span>Kembalian</span>
                      <span className="fs-tabular">
                        {formatRupiah(receipt.transaksi.kembalian || 0)}
                      </span>
                    </div>
                  </>
                )}
            </div>

            <div className="no-print mt-4 flex gap-2">
              <button
                type="button"
                onClick={() => window.print()}
                className="fs-btn-secondary inline-flex flex-1 items-center justify-center gap-1.5 py-2.5 text-sm"
              >
                <Printer className="h-4 w-4 text-[#087F5B]" strokeWidth={1.75} />
                Cetak Struk
              </button>
              <button
                type="button"
                onClick={() => setReceipt(null)}
                className="fs-btn-primary flex-1 py-2.5 text-sm"
              >
                Transaksi Baru
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Modal Simpan ke Draft Pelanggan */}
      <Modal
        open={saveDraftModalOpen}
        title="Tahan Keranjang ke Draft"
        onClose={() => setSaveDraftModalOpen(false)}
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleSaveDraft} className="space-y-4">
          <p className="text-xs leading-relaxed text-[#718078]">
            Keranjang saat ini ({totalItemsInCart} item ·{" "}
            <strong className="fs-tabular text-[#172B24]">
              {formatRupiah(totalHarga)}
            </strong>
            ) akan disimpan sementara tanpa memotong stok agar Anda bisa melayani
            antrean berikutnya.
          </p>
          <div>
            <label
              htmlFor="draft-label-input"
              className="mb-1.5 block text-xs font-semibold text-[#172B24]"
            >
              Nama / Ciri Pelanggan (Opsional)
            </label>
            <input
              id="draft-label-input"
              type="text"
              value={draftLabelInput}
              onChange={(e) => setDraftLabelInput(e.target.value)}
              placeholder="Misal: Ibu Ani - lupa dompet"
              maxLength={80}
              className="fs-input w-full px-3.5 py-2.5 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setSaveDraftModalOpen(false)}
              className="fs-btn-secondary px-4 py-2 text-sm"
            >
              Batal
            </button>
            <button
              type="submit"
              className="fs-btn-primary px-4 py-2 text-sm"
            >
              Simpan Draft
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal Daftar Draft Pelanggan */}
      <Modal
        open={draftListModalOpen}
        title={`Daftar Draft Pelanggan (${drafts.length})`}
        onClose={() => setDraftListModalOpen(false)}
        maxWidthClass="max-w-lg"
      >
        {drafts.length === 0 ? (
          <EmptyState
            title="Belum ada draft tersimpan"
            description="Gunakan tombol Tahan ke Draft pada keranjang jika ada pelanggan yang menunda pembayaran."
          />
        ) : (
          <div className="space-y-3 max-h-[60vh] overflow-y-auto pr-1">
            {drafts.map((draft) => (
              <div
                key={draft.id}
                className="rounded-[10px] border border-[#E0EAE3] bg-[#F7FAF6] p-3.5 space-y-2.5"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-[#172B24]">
                      {draft.label}
                    </p>
                    <p className="fs-tabular text-[11.5px] text-[#718078]">
                      {draft.customer_name} · {formatTanggalWaktu(draft.created_at)}
                    </p>
                  </div>
                  <span className="fs-tabular shrink-0 text-sm font-bold text-[#087F5B]">
                    {formatRupiah(draft.total_preview)}
                  </span>
                </div>

                <ul className="space-y-1 border-t border-[#E0EAE3] pt-2 text-xs text-[#172B24]">
                  {draft.items.map((it) => (
                    <li
                      key={it.id_produk}
                      className="flex items-center justify-between gap-2"
                    >
                      <span className="truncate">
                        {it.nama_produk}{" "}
                        <span className="text-[#718078]">× {it.jumlah}</span>
                      </span>
                      <span className="fs-tabular shrink-0 text-[#718078]">
                        {formatRupiah(it.harga_jual * it.jumlah)}
                      </span>
                    </li>
                  ))}
                </ul>

                <div className="flex items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => handleDeleteDraft(draft.id)}
                    className="inline-flex items-center gap-1 rounded-[8px] border border-[#E0EAE3] bg-white px-3 py-1.5 text-xs font-medium text-[#B9322D] hover:bg-[#FDECEC] transition-colors"
                  >
                    <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} />
                    <span>Hapus</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleResumeDraft(draft)}
                    className="fs-btn-primary inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs"
                  >
                    <PlayCircle className="h-3.5 w-3.5" strokeWidth={1.75} />
                    <span>Lanjutkan</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </Modal>
    </AppShell>
  );
}
