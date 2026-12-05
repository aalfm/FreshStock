"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Search,
  Plus,
  Minus,
  Trash2,
  Printer,
  UserPlus,
} from "lucide-react";
import AppShell from "./AppShell";
import FreshStockLogo from "./FreshStockLogo";
import StatusBadge from "./StatusBadge";
import Modal from "./Modal";
import CustomSelect from "./CustomSelect";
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

  const totalItemsInCart = cart.reduce(
    (s, c) => s + (Number(c.jumlah) || 0),
    0
  );

  return (
    <AppShell
      user={user}
      title="Penjualan / POS"
      description="Alokasi stok otomatis mengikuti batch kedaluwarsa terdekat (FEFO)."
    >
      <div className="no-print">
        <div className="mb-5 rounded-[8px] border border-[#B2E6CE] border-l-[3px] border-l-[#159B68] bg-[#DDF5E8]/50 px-4 py-2.5 text-xs sm:text-sm text-[#172B24]">
          <strong className="font-semibold text-[#064E3B]">
            Kedaluwarsa Terdekat Digunakan Dahulu:
          </strong>{" "}
          Sistem otomatis memilih batch yang masih layak jual dan memblokir
          batch yang sudah kedaluwarsa.
        </div>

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
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari produk atau kategori..."
                className="fs-input fs-input-compact w-full pl-9 pr-3"
              />
            </div>

            {categories.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => setSelectedKategori("")}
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
                    onClick={() =>
                      setSelectedKategori(String(cat.id_kategori))
                    }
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
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {filteredProducts.map((p) => {
                  const habis = p.stok_tersedia <= 0;
                  const menipis = !habis && p.stok_tersedia <= p.stok_minimum;
                  const inCartQty =
                    cart.find((c) => c.id_produk === p.id_produk)?.jumlah || 0;
                  return (
                    <button
                      key={p.id_produk}
                      type="button"
                      disabled={habis}
                      onClick={() => addToCart(p)}
                      className={`group flex flex-col justify-between rounded-[10px] border p-4 text-left transition-colors ${
                        habis
                          ? "border-[#E0EAE3] bg-[#F1F6F2]/70 opacity-60 cursor-not-allowed"
                          : inCartQty > 0
                          ? "border-[#159B68] bg-white ring-1 ring-[#159B68]/25"
                          : "border-[#E0EAE3] bg-white hover:border-[#159B68]"
                      }`}
                    >
                      <div className="w-full">
                        <div className="flex items-start justify-between gap-2">
                          <span className="text-[11px] font-semibold text-[#718078]">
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
                        <h3 className="mt-2 text-sm font-semibold text-[#172B24] group-hover:text-[#087F5B] transition-colors">
                          {p.nama_produk}
                        </h3>
                      </div>

                      <div className="mt-4 pt-3 border-t border-[#E0EAE3]/70 flex items-end justify-between gap-2 w-full">
                        <div>
                          <span className="fs-tabular block text-base font-bold text-[#087F5B]">
                            {formatRupiah(p.harga_jual)}
                          </span>
                          <span className="fs-tabular text-xs font-medium text-[#718078]">
                            Layak jual: {p.stok_tersedia} {p.satuan}
                          </span>
                        </div>
                        {!habis && (
                          <span className="inline-flex h-7 items-center justify-center rounded-[6px] border border-[#E0EAE3] bg-[#F7FAF6] px-2.5 text-xs font-semibold text-[#087F5B] group-hover:bg-[#087F5B] group-hover:text-white group-hover:border-[#087F5B] transition-colors">
                            {inCartQty > 0 ? `+ (${inCartQty})` : "+ Tambah"}
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </section>

          {/* Kanan: Keranjang & Checkout */}
          <section className="lg:col-span-5">
            <div className="sticky top-24 fs-card p-5 space-y-4">
              <div className="flex items-center justify-between border-b border-[#E0EAE3] pb-3.5">
                <h2 className="text-[15px] font-semibold text-[#172B24]">
                  Keranjang Transaksi
                </h2>
                <span className="fs-tabular rounded-[5px] bg-[#DDF5E8] border border-[#B2E6CE] px-2 py-0.5 text-xs font-semibold text-[#087F5B]">
                  {totalItemsInCart} item
                </span>
              </div>

              {cart.length === 0 ? (
                <div className="py-8 text-center text-sm text-[#718078] rounded-[8px] border border-dashed border-[#C5D9CC] bg-[#F7FAF6]/60 px-4">
                  Pilih produk di sebelah kiri untuk ditambahkan ke keranjang.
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
                    onChange={setIdPelanggan}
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
                      onChange={(e) => setUangDibayar(e.target.value)}
                      placeholder="Masukkan nominal uang tunai"
                      className="fs-input fs-tabular w-full px-3 py-2 text-sm"
                    />
                    {totalHarga > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          onClick={() => setUangDibayar(String(totalHarga))}
                          className="rounded-[6px] border border-[#B2E6CE] bg-[#DDF5E8]/70 px-2.5 py-1 text-[11px] font-semibold text-[#064E3B] hover:bg-[#DDF5E8] transition-colors"
                        >
                          Uang Pas
                        </button>
                        {[20000, 50000, 100000].map((nom) => (
                          <button
                            key={nom}
                            type="button"
                            onClick={() => setUangDibayar(String(nom))}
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

                <button
                  type="button"
                  disabled={cart.length === 0 || submitting}
                  onClick={handleCheckout}
                  className="fs-btn-primary w-full px-4 py-3 text-sm"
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
              type="text"
              maxLength={20}
              value={newCustomerHp}
              onChange={(e) => setNewCustomerHp(e.target.value)}
              placeholder="0812xxxxxxxx"
              className="fs-input fs-tabular mt-1.5 w-full px-3.5 py-2 text-sm"
            />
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
                  · {receipt.transaksi.metode_pembayaran} ·{" "}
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
    </AppShell>
  );
}
