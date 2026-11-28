"use client";

import { useCallback, useEffect, useState } from "react";
import { PackagePlus } from "lucide-react";
import AppShell from "./AppShell";
import StatusBadge from "./StatusBadge";
import { useToast } from "./ToastProvider";
import { formatTanggal, getLocalDateString } from "@/lib/format";
import { parseResponseJson } from "@/lib/http";
import { EmptyState, ErrorState, LoadingState } from "./DataState";

export default function StokMasukClient({ user }) {
  const { showToast } = useToast();
  const todayStr = getLocalDateString();

  const [products, setProducts] = useState([]);
  const [recentBatches, setRecentBatches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const [idProduk, setIdProduk] = useState("");
  const [jumlahMasuk, setJumlahMasuk] = useState("");
  const [tanggalMasuk, setTanggalMasuk] = useState(todayStr);
  const [tanggalKedaluwarsa, setTanggalKedaluwarsa] = useState("");

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [prodRes, batchRes] = await Promise.all([
        fetch("/api/produk?active_only=true"),
        fetch("/api/batch-stok?sort=newest&limit=8"),
      ]);
      const prodJson = await parseResponseJson(prodRes);
      const batchJson = await parseResponseJson(batchRes);
      if (!prodRes.ok) {
        throw new Error(prodJson.error || "Gagal memuat data produk.");
      }
      if (!batchRes.ok) {
        throw new Error(batchJson.error || "Gagal memuat data batch stok.");
      }
      const prodList = prodJson.data || [];
      setProducts(prodList);
      if (prodList.length > 0) {
        setIdProduk((prev) => prev || String(prodList[0].id_produk));
      }
      setRecentBatches(batchJson.data || []);
    } catch (err) {
      const msg = err.message || "Gagal memuat data produk atau batch.";
      setError(msg);
      showToast(msg, "error");
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadData();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadData]);

  async function handleSubmit(e) {
    e.preventDefault();
    if (!idProduk) {
      showToast("Produk wajib dipilih.", "warning");
      return;
    }
    const parsedQty = Number(jumlahMasuk);
    if (!jumlahMasuk || !Number.isInteger(parsedQty) || parsedQty <= 0) {
      showToast("Jumlah stok masuk harus bilangan bulat lebih besar dari nol.", "warning");
      return;
    }
    if (!tanggalMasuk || !tanggalKedaluwarsa) {
      showToast("Tanggal masuk dan kedaluwarsa wajib diisi.", "warning");
      return;
    }
    if (tanggalKedaluwarsa < tanggalMasuk) {
      showToast(
        "Tanggal kedaluwarsa tidak boleh lebih awal dari tanggal masuk.",
        "warning"
      );
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/batch-stok", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id_produk: Number(idProduk),
          jumlah_masuk: parsedQty,
          tanggal_masuk: tanggalMasuk,
          tanggal_kedaluwarsa: tanggalKedaluwarsa,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        showToast(json.error || "Gagal menyimpan batch stok.", "error");
        return;
      }

      showToast("Batch stok berhasil ditambahkan.", "success");
      setJumlahMasuk("");
      setTanggalKedaluwarsa("");
      loadData();
    } catch {
      showToast("Terjadi kesalahan saat menyimpan batch stok.", "error");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AppShell
      user={user}
      title="Stok Masuk"
      description="Setiap stok masuk akan dicatat sebagai batch baru."
    >
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        {/* Form Stok Masuk */}
        <section className="lg:col-span-2 rounded-[14px] border border-[#E4EAE2] bg-white p-6 h-fit">
          <div className="flex items-center gap-2 mb-4">
            <div className="flex h-9 w-9 items-center justify-center rounded-[10px] bg-[#EAF4E8] text-[#2F7D45]">
              <PackagePlus className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-[#1F2D23]">
                Catat Penerimaan Batch Baru
              </h2>
              <p className="text-xs text-[#68756B]">
                Tidak menimpa stok batch sebelumnya.
              </p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-[13px] font-medium text-[#1F2D23]">
                Pilih Produk <span className="text-[#D84B45]">*</span>
              </label>
              <select
                required
                value={idProduk}
                onChange={(e) => setIdProduk(e.target.value)}
                className="mt-1.5 w-full rounded-[10px] border border-[#E4EAE2] bg-white px-3.5 py-2.5 text-sm focus:border-[#2F7D45] focus:outline-none"
              >
                <option value="">-- Pilih Produk --</option>
                {products.map((p) => (
                  <option key={p.id_produk} value={p.id_produk}>
                    {p.nama_produk} (Stok saat ini: {p.stok_tersedia} {p.satuan})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[13px] font-medium text-[#1F2D23]">
                Jumlah Stok Masuk <span className="text-[#D84B45]">*</span>
              </label>
              <input
                type="number"
                min="1"
                step="1"
                required
                value={jumlahMasuk}
                onChange={(e) => setJumlahMasuk(e.target.value)}
                placeholder="Contoh: 24"
                className="mt-1.5 w-full rounded-[10px] border border-[#E4EAE2] px-3.5 py-2.5 text-sm focus:border-[#2F7D45] focus:outline-none"
              />
              <p className="mt-1 text-xs text-[#68756B]">
                Harus lebih besar dari nol.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[13px] font-medium text-[#1F2D23]">
                  Tanggal Masuk <span className="text-[#D84B45]">*</span>
                </label>
                <input
                  type="date"
                  required
                  value={tanggalMasuk}
                  onChange={(e) => setTanggalMasuk(e.target.value)}
                  className="mt-1.5 w-full rounded-[10px] border border-[#E4EAE2] px-3.5 py-2 text-sm focus:border-[#2F7D45] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[13px] font-medium text-[#1F2D23]">
                  Tanggal Kedaluwarsa <span className="text-[#D84B45]">*</span>
                </label>
                <input
                  type="date"
                  required
                  min={tanggalMasuk}
                  value={tanggalKedaluwarsa}
                  onChange={(e) => setTanggalKedaluwarsa(e.target.value)}
                  className="mt-1.5 w-full rounded-[10px] border border-[#E4EAE2] px-3.5 py-2 text-sm focus:border-[#2F7D45] focus:outline-none"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-[10px] bg-[#2F7D45] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#256638] disabled:opacity-60"
            >
              {submitting ? "Menyimpan..." : "Simpan Batch Baru"}
            </button>
          </form>
        </section>

        {/* Daftar Batch Terbaru */}
        <section className="lg:col-span-3 rounded-[14px] border border-[#E4EAE2] bg-white overflow-hidden">
          <div className="border-b border-[#E4EAE2] px-5 py-4">
            <h2 className="text-base font-semibold text-[#1F2D23]">
              Daftar Batch Aktif & Terbaru
            </h2>
          </div>
          {loading ? (
            <LoadingState rows={5} />
          ) : error ? (
            <div className="p-4">
              <ErrorState message={error} onRetry={loadData} />
            </div>
          ) : recentBatches.length === 0 ? (
            <div className="p-4">
              <EmptyState
                title="Belum ada batch stok"
                description="Batch stok yang baru dicatat akan muncul di sini."
              />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-[#F7F9F5] border-b border-[#E4EAE2] text-xs font-semibold text-[#68756B]">
                  <tr>
                    <th className="px-4 py-3">Produk</th>
                    <th className="px-4 py-3 text-right">Masuk</th>
                    <th className="px-4 py-3 text-right">Sisa</th>
                    <th className="px-4 py-3">Kedaluwarsa</th>
                    <th className="px-4 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E4EAE2]">
                  {recentBatches.map((b) => (
                    <tr key={b.id_batch}>
                      <td className="px-4 py-3">
                        <p className="font-semibold text-[#1F2D23]">
                          {b.nama_produk}
                        </p>
                        <p className="text-xs text-[#68756B]">
                          Batch #{b.id_batch} · Masuk{" "}
                          {formatTanggal(b.tanggal_masuk)}
                        </p>
                      </td>
                      <td className="px-4 py-3 text-right text-[#68756B]">
                        {b.jumlah_masuk}
                      </td>
                      <td className="px-4 py-3 text-right font-semibold text-[#1F2D23]">
                        {b.stok_tersisa} {b.satuan}
                      </td>
                      <td className="px-4 py-3 text-[#1F2D23]">
                        {formatTanggal(b.tanggal_kedaluwarsa)}
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge
                          variant={
                            b.status_batch === "aman"
                              ? "batch_aman"
                              : b.status_batch
                          }
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </AppShell>
  );
}
