"use client";

import { useCallback, useEffect, useState } from "react";
import AppShell from "./AppShell";
import StatusBadge from "./StatusBadge";
import CustomSelect from "./CustomSelect";
import DatePickerField from "./DatePickerField";
import Pagination from "./Pagination";
import { useToast } from "./ToastProvider";
import { formatTanggal, getLocalDateString } from "@/lib/format";
import { parseResponseJson } from "@/lib/http";
import { EmptyState, ErrorState, LoadingState } from "./DataState";

export default function StokMasukClient({ user }) {
  const { showToast } = useToast();
  const todayStr = getLocalDateString();

  const [products, setProducts] = useState([]);
  const [recentBatches, setRecentBatches] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [page, setPage] = useState(1);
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
        fetch(`/api/batch-stok?sort=newest&limit=7&page=${page}`),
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
        const queryProd =
          typeof window !== "undefined"
            ? new URLSearchParams(window.location.search).get("id_produk")
            : null;
        const matchedQuery =
          queryProd &&
          prodList.find((p) => String(p.id_produk) === String(queryProd));
        setIdProduk(
          (prev) =>
            prev ||
            (matchedQuery
              ? String(matchedQuery.id_produk)
              : String(prodList[0].id_produk))
        );
      }
      setRecentBatches(batchJson.data || []);
      setPagination(batchJson.pagination || null);
      if (
        batchJson.pagination &&
        batchJson.pagination.total_pages > 0 &&
        page > batchJson.pagination.total_pages
      ) {
        setPage(batchJson.pagination.total_pages);
      }
    } catch (err) {
      const msg = err.message || "Gagal memuat data produk atau batch.";
      setError(msg);
      showToast(msg, "error");
    } finally {
      setLoading(false);
    }
  }, [page, showToast]);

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
      showToast(
        "Jumlah stok masuk harus bilangan bulat lebih besar dari nol.",
        "warning"
      );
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
      setPage(1);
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
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6 items-start">
        {/* Form Stok Masuk */}
        <section className="lg:col-span-2 fs-card p-6">
          <div className="pb-4 mb-4 border-b border-[#E0EAE3]">
            <h2 className="text-[15px] font-semibold text-[#172B24]">
              Catat Penerimaan Batch Baru
            </h2>
            <p className="mt-0.5 text-xs text-[#718078]">
              Tidak menimpa stok batch sebelumnya.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-[13px] font-semibold text-[#172B24]">
                Pilih Produk <span className="text-[#D84B45]">*</span>
              </label>
              <CustomSelect
                required
                searchable
                searchPlaceholder="Cari nama produk..."
                value={idProduk}
                onChange={setIdProduk}
                ariaLabel="Pilih Produk"
                placeholder="-- Pilih Produk --"
                className="mt-1.5 w-full"
                options={[
                  { value: "", label: "-- Pilih Produk --" },
                  ...products.map((p) => ({
                    value: String(p.id_produk),
                    label: `${p.nama_produk} (Stok saat ini: ${p.stok_tersedia} ${p.satuan})`,
                  })),
                ]}
              />
            </div>

            <div>
              <label className="block text-[13px] font-semibold text-[#172B24]">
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
                className="fs-input fs-input-form fs-tabular mt-1.5 w-full px-3.5"
              />
              <p className="mt-1 text-xs text-[#718078]">
                Harus lebih besar dari nol.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[13px] font-semibold text-[#172B24]">
                  Tanggal Masuk <span className="text-[#D84B45]">*</span>
                </label>
                <DatePickerField
                  required
                  clearable={false}
                  value={tanggalMasuk}
                  onChange={setTanggalMasuk}
                  ariaLabel="Tanggal Masuk"
                  placeholder="Pilih tanggal masuk"
                  className="mt-1.5 w-full"
                />
              </div>
              <div>
                <label className="block text-[13px] font-semibold text-[#172B24]">
                  Tanggal Kedaluwarsa <span className="text-[#D84B45]">*</span>
                </label>
                <DatePickerField
                  required
                  min={tanggalMasuk}
                  value={tanggalKedaluwarsa}
                  onChange={setTanggalKedaluwarsa}
                  ariaLabel="Tanggal Kedaluwarsa"
                  placeholder="Pilih tanggal kedaluwarsa"
                  error={
                    Boolean(
                      tanggalKedaluwarsa &&
                        tanggalMasuk &&
                        tanggalKedaluwarsa < tanggalMasuk
                    )
                  }
                  className="mt-1.5 w-full"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="fs-btn-primary w-full px-4 py-2.5 text-sm"
            >
              {submitting ? "Menyimpan..." : "Simpan Batch Baru"}
            </button>
          </form>
        </section>

        {/* Daftar Batch Terbaru */}
        <section className="lg:col-span-3 fs-card overflow-hidden">
          <div className="border-b border-[#E0EAE3] px-5 py-4">
            <h2 className="text-[15px] font-semibold text-[#172B24]">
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
            <>
              <div className="overflow-x-auto">
                <table className="fs-table-compact">
                  <thead>
                    <tr>
                      <th>Produk</th>
                      <th>Masuk</th>
                      <th>Sisa</th>
                      <th>Kedaluwarsa</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {recentBatches.map((b) => (
                      <tr key={b.id_batch}>
                        <td className="min-w-[160px] max-w-[220px]">
                          <p className="truncate font-semibold text-[#172B24]">
                            {b.nama_produk}
                          </p>
                          <p className="fs-tabular text-xs text-[#718078] whitespace-nowrap">
                            Batch #{b.id_batch} · Masuk{" "}
                            {formatTanggal(b.tanggal_masuk)}
                          </p>
                        </td>
                        <td className="fs-tabular text-[#718078] whitespace-nowrap">
                          {b.jumlah_masuk}
                        </td>
                        <td className="fs-tabular font-semibold text-[#172B24] whitespace-nowrap">
                          {b.stok_tersisa} {b.satuan}
                        </td>
                        <td className="fs-tabular text-[#172B24] whitespace-nowrap">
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
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <Pagination pagination={pagination} onPageChange={setPage} />
            </>
          )}
        </section>
      </div>
    </AppShell>
  );
}
