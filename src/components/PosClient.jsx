"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Search,
  ShoppingCart,
  Plus,
  Minus,
  Trash2,
  CheckCircle2,
  Info,
  Printer,
  UserPlus,
} from "lucide-react";
import AppShell from "./AppShell";
import StatusBadge from "./StatusBadge";
import Modal from "./Modal";
import { EmptyState, ErrorState, LoadingState } from "./DataState";
import { useToast } from "./ToastProvider";
import {
  formatNoTransaksi,
  formatRupiah,
  formatTanggal,
  formatTanggalWaktu,
} from "@/lib/format";
import { parseResponseJson } from "@/lib/http";

const METODE_PEMBAYARAN = ["Tunai", "QRIS", "Transfer", "Kartu"];

export default function PosClient({ user }) {
  const { showToast } = useToast();
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [selectedKategori, setSelectedKategori] = useState("");

  const [cart, setCart] = useState([]);
  const [idPelanggan, setIdPelanggan] = useState("");
  const [metode, setMetode] = useState("Tunai");
  const [uangDibayar, setUangDibayar] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const [receipt, setReceipt] = useState(null);

  // Quick Add Customer Modal
  const [customerModalOpen, setCustomerModalOpen] = useState(false);
  const [newCustomerNama, setNewCustomerNama] = useState("");
  const [newCustomerHp, setNewCustomerHp] = useState("");
  const [newCustomerAlamat, setNewCustomerAlamat] = useState("");
  const [savingCustomer, setSavingCustomer] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [prodRes, pelRes, katRes] = await Promise.all([
        fetch("/api/produk?active_only=true"),
        fetch("/api/pelanggan"),
        fetch("/api/kategori"),
      ]);
      const prodJson = await parseResponseJson(prodRes);
      const pelJson = await parseResponseJson(pelRes);
      const katJson = await parseResponseJson(katRes);
      if (!prodRes.ok) throw new Error(prodJson.error || "Gagal memuat produk.");
      if (pelRes.status === 401 || katRes.status === 401) {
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
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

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

  async function handleQuickAddCustomer(e) {
    e.preventDefault();
    if (!newCustomerNama.trim()) {
      showToast("Nama pelanggan wajib diisi.", "warning");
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

  async function handleCheckout() {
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

    setSubmitting(true);
    try {
      const res = await fetch("/api/transaksi", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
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
        showToast(json.error || "Transaksi gagal diproses.", "error");
        if (res.status === 400 || res.status === 409) {
          loadData();
        }
        return;
      }

      showToast(json.message, "success");
      setReceipt(json.data);
      setCart([]);
      setIdPelanggan("");
      setUangDibayar("");
      loadData();
    } catch {
      showToast("Terjadi gangguan jaringan saat menyimpan transaksi.", "error");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AppShell
      user={user}
      title="Penjualan / POS"
      description="Alokasi stok otomatis mengikuti batch kedaluwarsa terdekat (FEFO)."
    >
      <div className="no-print">
        <div className="mb-4 flex items-center gap-2 rounded-[12px] border border-[#C6E3C2] bg-[#EAF4E8] px-4 py-2.5 text-xs sm:text-sm text-[#1F2D23]">
          <Info className="h-4 w-4 shrink-0 text-[#2F7D45]" />
          <span>
            <strong>Kedaluwarsa Terdekat Digunakan Dahulu:</strong> Sistem
            otomatis memilih batch yang masih layak jual dan memblokir batch
            yang sudah kedaluwarsa.
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Kiri: Katalog Produk */}
          <section className="lg:col-span-7 space-y-4">
            <div className="relative">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#68756B]" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari produk atau kategori..."
                className="w-full rounded-[10px] border border-[#E4EAE2] bg-white pl-10 pr-4 py-2.5 text-sm focus:border-[#2F7D45] focus:outline-none"
              />
            </div>

            {categories.length > 0 && (
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedKategori("")}
                  className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                    selectedKategori === ""
                      ? "border-[#2F7D45] bg-[#EAF4E8] text-[#2F7D45]"
                      : "border-[#E4EAE2] bg-white text-[#68756B] hover:bg-[#F7F9F5]"
                  }`}
                >
                  Semua Kategori
                </button>
                {categories.map((cat) => (
                  <button
                    key={cat.id_kategori}
                    type="button"
                    onClick={() =>
                      setSelectedKategori(String(cat.id_kategori))
                    }
                    className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                      String(selectedKategori) === String(cat.id_kategori)
                        ? "border-[#2F7D45] bg-[#EAF4E8] text-[#2F7D45]"
                        : "border-[#E4EAE2] bg-white text-[#68756B] hover:bg-[#F7F9F5]"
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
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {filteredProducts.map((p) => {
                  const habis = p.stok_tersedia <= 0;
                  const menipis = !habis && p.stok_tersedia <= p.stok_minimum;
                  return (
                    <button
                      key={p.id_produk}
                      type="button"
                      disabled={habis}
                      onClick={() => addToCart(p)}
                      className={`flex flex-col justify-between rounded-[14px] border p-4 text-left transition-colors ${
                        habis
                          ? "border-[#E4EAE2] bg-[#F7F9F5] opacity-60 cursor-not-allowed"
                          : "border-[#E4EAE2] bg-white hover:border-[#2F7D45] hover:bg-[#EAF4E8]/30"
                      }`}
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <span className="text-[11px] font-medium text-[#68756B]">
                            {p.nama_kategori}
                          </span>
                          {habis ? (
                            <StatusBadge
                              variant="kedaluwarsa"
                              labelOverride="Stok Habis"
                            />
                          ) : menipis ? (
                            <StatusBadge variant="menipis" />
                          ) : (
                            <StatusBadge variant="aman" />
                          )}
                        </div>
                        <h3 className="mt-1.5 text-sm font-semibold text-[#1F2D23]">
                          {p.nama_produk}
                        </h3>
                      </div>

                      <div className="mt-3 flex items-end justify-between">
                        <span className="text-base font-bold text-[#2F7D45]">
                          {formatRupiah(p.harga_jual)}
                        </span>
                        <span className="text-xs font-medium text-[#68756B]">
                          Layak jual: {p.stok_tersedia} {p.satuan}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </section>

          {/* Kanan: Keranjang & Checkout */}
          <section className="lg:col-span-5">
            <div className="sticky top-20 rounded-[14px] border border-[#E4EAE2] bg-white p-5 space-y-4">
              <div className="flex items-center justify-between border-b border-[#E4EAE2] pb-3">
                <div className="flex items-center gap-2">
                  <ShoppingCart className="h-5 w-5 text-[#2F7D45]" />
                  <h2 className="text-base font-semibold text-[#1F2D23]">
                    Keranjang Transaksi
                  </h2>
                </div>
                <span className="rounded-full bg-[#EAF4E8] px-2.5 py-0.5 text-xs font-semibold text-[#2F7D45]">
                  {cart.reduce((s, c) => s + (Number(c.jumlah) || 0), 0)} item
                </span>
              </div>

              {cart.length === 0 ? (
                <div className="py-8 text-center text-sm text-[#68756B]">
                  Pilih produk di sebelah kiri untuk ditambahkan ke keranjang.
                </div>
              ) : (
                <div className="space-y-3 max-h-72 overflow-y-auto pr-1">
                  {cart.map((item) => (
                    <div
                      key={item.id_produk}
                      className="flex items-center justify-between gap-3 rounded-[10px] border border-[#E4EAE2] p-3"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-[#1F2D23]">
                          {item.nama_produk}
                        </p>
                        <p className="text-xs text-[#68756B]">
                          {formatRupiah(item.harga_jual)} / {item.satuan}
                        </p>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            updateQty(
                              item.id_produk,
                              (Number(item.jumlah) || 1) - 1
                            )
                          }
                          aria-label="Kurangi jumlah"
                          className="rounded-lg border border-[#E4EAE2] p-1 text-[#1F2D23] hover:bg-[#F7F9F5]"
                        >
                          <Minus className="h-3.5 w-3.5" />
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
                          className="w-12 rounded-lg border border-[#E4EAE2] py-1 text-center text-xs font-semibold"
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
                          className="rounded-lg border border-[#E4EAE2] p-1 text-[#1F2D23] hover:bg-[#F7F9F5]"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => updateQty(item.id_produk, 0)}
                          aria-label="Hapus item"
                          className="ml-1 rounded-lg p-1 text-[#D84B45] hover:bg-[#FDECEC]"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div className="space-y-3 border-t border-[#E4EAE2] pt-4">
                <div>
                  <div className="flex items-center justify-between">
                    <label className="block text-xs font-medium text-[#68756B]">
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
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#2F7D45] hover:underline"
                    >
                      <UserPlus className="h-3.5 w-3.5" />
                      Pelanggan Baru
                    </button>
                  </div>
                  <select
                    value={idPelanggan}
                    onChange={(e) => setIdPelanggan(e.target.value)}
                    className="mt-1 w-full rounded-[10px] border border-[#E4EAE2] bg-white px-3 py-2 text-sm focus:border-[#2F7D45] focus:outline-none"
                  >
                    <option value="">Pelanggan Umum (Default)</option>
                    {customers.map((c) => (
                      <option key={c.id_pelanggan} value={c.id_pelanggan}>
                        {c.nama_pelanggan}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#68756B]">
                    Metode Pembayaran
                  </label>
                  <div className="mt-1.5 grid grid-cols-4 gap-2">
                    {METODE_PEMBAYARAN.map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => {
                          setMetode(m);
                          if (m !== "Tunai") setUangDibayar("");
                        }}
                        className={`rounded-[8px] border py-2 text-xs font-semibold transition-colors ${
                          metode === m
                            ? "border-[#2F7D45] bg-[#EAF4E8] text-[#2F7D45]"
                            : "border-[#E4EAE2] bg-white text-[#68756B] hover:bg-[#F7F9F5]"
                        }`}
                      >
                        {m}
                      </button>
                    ))}
                  </div>
                </div>

                {metode === "Tunai" && (
                  <div className="space-y-2">
                    <label className="block text-xs font-medium text-[#68756B]">
                      Uang Diterima (Opsional)
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="any"
                      value={uangDibayar}
                      onChange={(e) => setUangDibayar(e.target.value)}
                      placeholder="Masukkan nominal uang tunai"
                      className="w-full rounded-[10px] border border-[#E4EAE2] px-3 py-2 text-sm focus:border-[#2F7D45] focus:outline-none"
                    />
                    {totalHarga > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          onClick={() => setUangDibayar(String(totalHarga))}
                          className="rounded-md border border-[#E4EAE2] bg-[#F7F9F5] px-2.5 py-1 text-[11px] font-semibold text-[#1F2D23] hover:bg-[#EAF4E8]"
                        >
                          Uang Pas
                        </button>
                        {[20000, 50000, 100000].map((nom) => (
                          <button
                            key={nom}
                            type="button"
                            onClick={() => setUangDibayar(String(nom))}
                            className="rounded-md border border-[#E4EAE2] bg-[#F7F9F5] px-2.5 py-1 text-[11px] font-semibold text-[#1F2D23] hover:bg-[#EAF4E8]"
                          >
                            {formatRupiah(nom)}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                <div className="rounded-[12px] bg-[#F7F9F5] p-3.5 space-y-1.5">
                  <div className="flex justify-between text-xs text-[#68756B]">
                    <span>Subtotal</span>
                    <span>{formatRupiah(totalHarga)}</span>
                  </div>
                  <div className="flex justify-between text-base font-bold text-[#1F2D23]">
                    <span>Total Bayar</span>
                    <span className="text-[#2F7D45]">
                      {formatRupiah(totalHarga)}
                    </span>
                  </div>
                  {metode === "Tunai" && kembalian !== null && (
                    <div className="flex justify-between border-t border-[#E4EAE2] pt-1.5 text-xs font-semibold">
                      <span className="text-[#68756B]">Kembalian</span>
                      <span
                        className={
                          kembalian < 0 ? "text-[#D84B45]" : "text-[#27834A]"
                        }
                      >
                        {kembalian < 0
                          ? `Kurang ${formatRupiah(Math.abs(kembalian))}`
                          : formatRupiah(kembalian)}
                      </span>
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  disabled={cart.length === 0 || submitting}
                  onClick={handleCheckout}
                  className="w-full rounded-[10px] bg-[#2F7D45] px-4 py-3 text-sm font-semibold text-white hover:bg-[#256638] disabled:opacity-50"
                >
                  {submitting ? "Memproses FEFO..." : "Selesaikan Transaksi"}
                </button>
              </div>
            </div>
          </section>
        </div>
      </div>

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
            <label className="block text-[13px] font-medium text-[#1F2D23]">
              Nama Pelanggan <span className="text-[#D84B45]">*</span>
            </label>
            <input
              type="text"
              required
              maxLength={150}
              value={newCustomerNama}
              onChange={(e) => setNewCustomerNama(e.target.value)}
              placeholder="Contoh: Warung Bu Tini"
              className="mt-1.5 w-full rounded-[10px] border border-[#E4EAE2] px-3.5 py-2 text-sm focus:border-[#2F7D45] focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-[13px] font-medium text-[#1F2D23]">
              Nomor HP
            </label>
            <input
              type="text"
              maxLength={20}
              value={newCustomerHp}
              onChange={(e) => setNewCustomerHp(e.target.value)}
              placeholder="0812xxxxxxxx"
              className="mt-1.5 w-full rounded-[10px] border border-[#E4EAE2] px-3.5 py-2 text-sm focus:border-[#2F7D45] focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-[13px] font-medium text-[#1F2D23]">
              Alamat
            </label>
            <textarea
              rows={2}
              value={newCustomerAlamat}
              onChange={(e) => setNewCustomerAlamat(e.target.value)}
              placeholder="Alamat lengkap (opsional)"
              className="mt-1.5 w-full rounded-[10px] border border-[#E4EAE2] px-3.5 py-2 text-sm focus:border-[#2F7D45] focus:outline-none"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setCustomerModalOpen(false)}
              className="rounded-[10px] border border-[#E4EAE2] bg-white px-4 py-2 text-sm font-semibold text-[#1F2D23] hover:bg-[#F7F9F5]"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={savingCustomer}
              className="rounded-[10px] bg-[#2F7D45] px-4 py-2 text-sm font-semibold text-white hover:bg-[#256638] disabled:opacity-60"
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
            <div className="flex items-center gap-2.5">
              <CheckCircle2 className="h-7 w-7 text-[#27834A]" />
              <div>
                <p className="text-sm font-bold text-[#1F2D23]">
                  FreshStock UMKM — Transaksi Berhasil
                </p>
                <p className="text-xs text-[#68756B]">
                  No. Transaksi:{" "}
                  <strong>
                    {formatNoTransaksi(receipt.transaksi.id_transaksi)}
                  </strong>{" "}
                  · {receipt.transaksi.metode_pembayaran} ·{" "}
                  {formatTanggalWaktu(receipt.transaksi.tanggal_transaksi)}
                </p>
              </div>
            </div>

            <div className="mt-4 rounded-[12px] border border-[#E4EAE2] overflow-hidden">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead className="bg-[#F7F9F5] border-b border-[#E4EAE2] text-[#68756B]">
                  <tr>
                    <th className="px-3.5 py-2">Produk & Batch FEFO</th>
                    <th className="px-3.5 py-2 text-right">Qty</th>
                    <th className="px-3.5 py-2 text-right">Subtotal</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E4EAE2]">
                  {receipt.details.map((d) => (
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
                      <td className="px-3.5 py-2.5 text-right font-semibold">
                        {formatRupiah(d.subtotal)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="mt-4 rounded-[10px] bg-[#EAF4E8] px-4 py-3 space-y-1">
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold text-[#1F2D23]">
                  Total Transaksi
                </span>
                <span className="text-lg font-bold text-[#2F7D45]">
                  {formatRupiah(receipt.transaksi.total_harga)}
                </span>
              </div>
              {receipt.transaksi.uang_dibayar !== null &&
                receipt.transaksi.uang_dibayar !== undefined && (
                  <>
                    <div className="flex items-center justify-between text-xs text-[#68756B]">
                      <span>Uang Diterima</span>
                      <span>{formatRupiah(receipt.transaksi.uang_dibayar)}</span>
                    </div>
                    <div className="flex items-center justify-between text-xs font-semibold text-[#1F2D23]">
                      <span>Kembalian</span>
                      <span>{formatRupiah(receipt.transaksi.kembalian || 0)}</span>
                    </div>
                  </>
                )}
            </div>

            <div className="no-print mt-4 flex gap-2">
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-[10px] border border-[#E4EAE2] bg-white py-2.5 text-sm font-semibold text-[#1F2D23] hover:bg-[#F7F9F5]"
              >
                <Printer className="h-4 w-4 text-[#2F7D45]" />
                Cetak Struk
              </button>
              <button
                type="button"
                onClick={() => setReceipt(null)}
                className="flex-1 rounded-[10px] bg-[#2F7D45] py-2.5 text-sm font-semibold text-white hover:bg-[#256638]"
              >
                Transaksi Baru
              </button>
            </div>
          </div>
        )}
      </Modal>
    </AppShell>
  );
}
