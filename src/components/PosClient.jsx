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
  X,
} from "lucide-react";
import AppShell from "./AppShell";
import StatusBadge from "./StatusBadge";
import { EmptyState, ErrorState, LoadingState } from "./DataState";
import { useToast } from "./ToastProvider";
import {
  formatNoTransaksi,
  formatRupiah,
  formatTanggal,
} from "@/lib/format";

const METODE_PEMBAYARAN = ["Tunai", "QRIS", "Transfer", "Kartu"];

export default function PosClient({ user }) {
  const { showToast } = useToast();
  const [products, setProducts] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");

  const [cart, setCart] = useState([]);
  const [idPelanggan, setIdPelanggan] = useState("");
  const [metode, setMetode] = useState("Tunai");
  const [submitting, setSubmitting] = useState(false);

  const [receipt, setReceipt] = useState(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [prodRes, pelRes] = await Promise.all([
        fetch("/api/produk?active_only=true"),
        fetch("/api/pelanggan"),
      ]);
      const prodJson = await prodRes.json();
      const pelJson = await pelRes.json();
      if (!prodRes.ok) throw new Error(prodJson.error || "Gagal memuat produk.");
      setProducts(prodJson.data || []);
      if (pelRes.ok) setCustomers(pelJson.data || []);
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
    if (!q) return products;
    return products.filter(
      (p) =>
        p.nama_produk.toLowerCase().includes(q) ||
        p.nama_kategori.toLowerCase().includes(q)
    );
  }, [products, search]);

  function addToCart(product) {
    if (product.stok_tersedia <= 0) {
      showToast(
        "Stok layak jual habis atau hanya tersisa batch kedaluwarsa.",
        "warning"
      );
      return;
    }
    const existing = cart.find((c) => c.id_produk === product.id_produk);
    if (existing && existing.jumlah + 1 > product.stok_tersedia) {
      showToast(
        `Stok layak jual "${product.nama_produk}" hanya ${product.stok_tersedia} ${product.satuan}.`,
        "warning"
      );
      return;
    }
    setCart((prev) => {
      const item = prev.find((c) => c.id_produk === product.id_produk);
      if (item) {
        if (item.jumlah + 1 > product.stok_tersedia) {
          return prev;
        }
        return prev.map((c) =>
          c.id_produk === product.id_produk
            ? { ...c, jumlah: c.jumlah + 1 }
            : c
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

    setSubmitting(true);
    try {
      const res = await fetch("/api/transaksi", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id_pelanggan: idPelanggan ? Number(idPelanggan) : null,
          metode_pembayaran: metode,
          items: cart.map((c) => ({
            id_produk: c.id_produk,
            jumlah: c.jumlah,
          })),
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        showToast(json.error || "Transaksi gagal diproses.", "error");
        return;
      }

      showToast(json.message, "success");
      setReceipt(json.data);
      setCart([]);
      setIdPelanggan("");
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
      <div className="mb-4 flex items-center gap-2 rounded-[12px] border border-[#C6E3C2] bg-[#EAF4E8] px-4 py-2.5 text-xs sm:text-sm text-[#1F2D23]">
        <Info className="h-4 w-4 shrink-0 text-[#2F7D45]" />
        <span>
          <strong>Kedaluwarsa Terdekat Digunakan Dahulu:</strong> Sistem
          otomatis memilih batch yang masih layak jual dan memblokir batch yang
          sudah kedaluwarsa.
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

          {loading ? (
            <LoadingState rows={5} />
          ) : error ? (
            <ErrorState message={error} onRetry={loadData} />
          ) : filteredProducts.length === 0 ? (
            <EmptyState
              title="Produk tidak ditemukan"
              description="Coba kata kunci lain atau tambahkan stok masuk terlebih dahulu."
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
                          updateQty(item.id_produk, (Number(item.jumlah) || 1) - 1)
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
                          updateQty(item.id_produk, (Number(item.jumlah) || 0) + 1)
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
                <label className="block text-xs font-medium text-[#68756B]">
                  Pelanggan
                </label>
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
                      onClick={() => setMetode(m)}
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

      {/* Modal Ringkasan Transaksi Berhasil */}
      {receipt && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-lg rounded-[16px] border border-[#E4EAE2] bg-white p-6 shadow-md max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-2.5">
                <CheckCircle2 className="h-7 w-7 text-[#27834A]" />
                <div>
                  <h2 className="text-lg font-bold text-[#1F2D23]">
                    Transaksi Berhasil
                  </h2>
                  <p className="text-xs text-[#68756B]">
                    No. Transaksi:{" "}
                    <strong>
                      {formatNoTransaksi(receipt.transaksi.id_transaksi)}
                    </strong>{" "}
                    · {receipt.transaksi.metode_pembayaran}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setReceipt(null)}
                aria-label="Tutup ringkasan"
                className="rounded-lg p-1 text-[#68756B] hover:bg-[#F7F9F5]"
              >
                <X className="h-5 w-5" />
              </button>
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

            <div className="mt-4 flex items-center justify-between rounded-[10px] bg-[#EAF4E8] px-4 py-3">
              <span className="text-sm font-semibold text-[#1F2D23]">
                Total Transaksi
              </span>
              <span className="text-lg font-bold text-[#2F7D45]">
                {formatRupiah(receipt.transaksi.total_harga)}
              </span>
            </div>

            <button
              type="button"
              onClick={() => setReceipt(null)}
              className="mt-4 w-full rounded-[10px] bg-[#2F7D45] py-2.5 text-sm font-semibold text-white hover:bg-[#256638]"
            >
              Transaksi Baru
            </button>
          </div>
        </div>
      )}
    </AppShell>
  );
}
