"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  Plus,
  Pencil,
  Trash2,
  Eye,
  Power,
  Search,
  RotateCcw,
} from "lucide-react";
import AppShell from "./AppShell";
import StatusBadge from "./StatusBadge";
import ConfirmDialog from "./ConfirmDialog";
import Modal from "./Modal";
import { EmptyState, ErrorState, LoadingState } from "./DataState";
import { useToast } from "./ToastProvider";
import { formatRupiah, formatTanggal, getBatchExpiryStatus } from "@/lib/format";
import { parseResponseJson } from "@/lib/http";

const EMPTY_FORM = {
  id_kategori: "",
  nama_produk: "",
  deskripsi: "",
  harga_jual: "",
  satuan: "pcs",
  stok_minimum: "0",
};

export default function ProdukClient({ user }) {
  const { showToast } = useToast();
  const [items, setItems] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [search, setSearch] = useState("");
  const [filterKategori, setFilterKategori] = useState("");
  const abortRef = useRef(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  const [detailData, setDetailData] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const detailAbortRef = useRef(null);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadCategories = useCallback(async () => {
    try {
      const res = await fetch("/api/kategori");
      const json = await res.json();
      if (res.ok) setCategories(json.data || []);
    } catch {
      // Abaikan jika gagal memuat filter kategori
    }
  }, []);

  const loadProducts = useCallback(async () => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set("search", search.trim());
      if (filterKategori) params.set("id_kategori", filterKategori);
      const res = await fetch(`/api/produk?${params.toString()}`, {
        signal: controller.signal,
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Gagal memuat produk.");
      setItems(json.data);
    } catch (err) {
      if (err.name === "AbortError") return;
      setError(err.message);
    } finally {
      if (abortRef.current === controller) {
        setLoading(false);
      }
    }
  }, [search, filterKategori]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadCategories();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadCategories]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadProducts();
    }, search ? 250 : 0);
    return () => {
      clearTimeout(timer);
      abortRef.current?.abort();
    };
  }, [loadProducts, search]);

  function openCreate() {
    setEditing(null);
    setForm({
      ...EMPTY_FORM,
      id_kategori: categories[0]?.id_kategori ? String(categories[0].id_kategori) : "",
    });
    setModalOpen(true);
  }

  function openEdit(item) {
    setEditing(item);
    setForm({
      id_kategori: String(item.id_kategori),
      nama_produk: item.nama_produk,
      deskripsi: item.deskripsi || "",
      harga_jual: String(Number(item.harga_jual)),
      satuan: item.satuan,
      stok_minimum: String(item.stok_minimum),
    });
    setModalOpen(true);
  }

  function closeDetail() {
    detailAbortRef.current?.abort();
    detailAbortRef.current = null;
    setDetailData(null);
    setDetailLoading(false);
  }

  async function openDetail(idProduk) {
    detailAbortRef.current?.abort();
    const controller = new AbortController();
    detailAbortRef.current = controller;

    setDetailLoading(true);
    setDetailData({ loading: true });
    try {
      const res = await fetch(`/api/produk/${idProduk}`, {
        signal: controller.signal,
      });
      const json = await parseResponseJson(res);
      if (!res.ok) throw new Error(json.error || "Gagal memuat detail produk.");
      setDetailData(json.data);
    } catch (err) {
      if (err.name === "AbortError") return;
      showToast(err.message, "error");
      setDetailData(null);
    } finally {
      if (detailAbortRef.current === controller) {
        setDetailLoading(false);
      }
    }
  }

  async function handleSave(e) {
    e.preventDefault();
    if (!form.nama_produk.trim()) {
      showToast("Nama produk wajib diisi.", "warning");
      return;
    }
    if (!form.id_kategori) {
      showToast("Kategori produk wajib dipilih.", "warning");
      return;
    }
    if (!Number.isFinite(Number(form.harga_jual)) || Number(form.harga_jual) <= 0) {
      showToast("Harga jual harus lebih besar dari nol.", "warning");
      return;
    }
    if (!form.satuan.trim()) {
      showToast("Satuan produk wajib diisi.", "warning");
      return;
    }
    const stokMin = Number(form.stok_minimum || 0);
    if (!Number.isInteger(stokMin) || stokMin < 0) {
      showToast("Batas minimum stok harus bilangan bulat >= 0.", "warning");
      return;
    }

    setSaving(true);
    try {
      const url = editing ? `/api/produk/${editing.id_produk}` : "/api/produk";
      const method = editing ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id_kategori: Number(form.id_kategori),
          nama_produk: form.nama_produk.trim(),
          deskripsi: form.deskripsi.trim(),
          harga_jual: Number(form.harga_jual),
          satuan: form.satuan.trim(),
          stok_minimum: Number(form.stok_minimum || 0),
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        showToast(json.error || "Gagal menyimpan produk.", "error");
        return;
      }
      showToast(json.message, "success");
      setModalOpen(false);
      loadProducts();
    } catch {
      showToast("Terjadi kesalahan saat menyimpan produk.", "error");
    } finally {
      setSaving(false);
    }
  }

  async function handleToggleActive(item) {
    try {
      const res = await fetch(`/api/produk/${item.id_produk}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ is_active: !item.is_active }),
      });
      const json = await res.json();
      if (!res.ok) {
        showToast(json.error || "Gagal mengubah status produk.", "error");
        return;
      }
      showToast(json.message, "success");
      loadProducts();
    } catch {
      showToast("Gagal mengubah status produk.", "error");
    }
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/produk/${deleteTarget.id_produk}`, {
        method: "DELETE",
      });
      const json = await res.json();
      if (!res.ok) {
        showToast(json.error || "Gagal menghapus produk.", "error");
        return;
      }
      showToast(json.message, "success");
      setDeleteTarget(null);
      loadProducts();
    } catch {
      showToast("Terjadi kesalahan saat menghapus produk.", "error");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <AppShell
      user={user}
      title="Produk"
      description="Lengkapi informasi produk untuk mulai mencatat persediaan."
      actions={
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-1.5 rounded-[10px] bg-[#2F7D45] px-4 py-2 text-sm font-semibold text-white hover:bg-[#256638]"
        >
          <Plus className="h-4 w-4" />
          <span>Tambah Produk</span>
        </button>
      }
    >
      {/* Filter Bar */}
      <div className="mb-4 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#68756B]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama produk..."
            className="w-full rounded-[10px] border border-[#E4EAE2] bg-white pl-10 pr-4 py-2 text-sm focus:border-[#2F7D45] focus:outline-none"
          />
        </div>
        <select
          value={filterKategori}
          onChange={(e) => setFilterKategori(e.target.value)}
          aria-label="Filter kategori"
          className="rounded-[10px] border border-[#E4EAE2] bg-white px-3.5 py-2 text-sm text-[#1F2D23] focus:border-[#2F7D45] focus:outline-none"
        >
          <option value="">Semua Kategori</option>
          {categories.map((c) => (
            <option key={c.id_kategori} value={c.id_kategori}>
              {c.nama_kategori}
            </option>
          ))}
        </select>
        {(search || filterKategori) && (
          <button
            type="button"
            onClick={() => {
              setSearch("");
              setFilterKategori("");
            }}
            className="inline-flex items-center justify-center gap-1.5 rounded-[10px] border border-[#E4EAE2] bg-white px-3.5 py-2 text-xs font-semibold text-[#68756B] hover:bg-[#F7F9F5] hover:text-[#1F2D23]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset
          </button>
        )}
      </div>

      {/* Table */}
      <div className="rounded-[14px] border border-[#E4EAE2] bg-white overflow-hidden">
        {loading ? (
          <LoadingState rows={5} />
        ) : error ? (
          <div className="p-4">
            <ErrorState message={error} onRetry={loadProducts} />
          </div>
        ) : items.length === 0 ? (
          <div className="p-4">
            <EmptyState
              title="Belum ada produk"
              description="Tambahkan produk pertama untuk mulai mengelola inventori."
              action={
                <button
                  type="button"
                  onClick={openCreate}
                  className="inline-flex items-center gap-1.5 rounded-[10px] bg-[#2F7D45] px-4 py-2 text-sm font-semibold text-white hover:bg-[#256638]"
                >
                  <Plus className="h-4 w-4" />
                  Tambah Produk
                </button>
              }
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-[#F7F9F5] border-b border-[#E4EAE2] text-xs font-semibold text-[#68756B]">
                <tr>
                  <th className="px-5 py-3.5">Nama Produk</th>
                  <th className="px-5 py-3.5">Kategori</th>
                  <th className="px-5 py-3.5 text-right">Harga Jual</th>
                  <th className="px-5 py-3.5">Satuan</th>
                  <th className="px-5 py-3.5 text-right">Stok Layak Jual</th>
                  <th className="px-5 py-3.5 text-right">Min.</th>
                  <th className="px-5 py-3.5">Status Stok</th>
                  <th className="px-5 py-3.5 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4EAE2]">
                {items.map((item) => {
                  const isOut = item.stok_tersedia <= 0;
                  const isLow = !isOut && item.stok_tersedia <= item.stok_minimum;
                  return (
                    <tr
                      key={item.id_produk}
                      className={`hover:bg-[#F7F9F5]/60 ${
                        !item.is_active ? "opacity-60" : ""
                      }`}
                    >
                      <td className="px-5 py-3.5">
                        <p className="font-semibold text-[#1F2D23]">
                          {item.nama_produk}
                        </p>
                        {item.deskripsi && (
                          <p className="text-xs text-[#68756B] line-clamp-1">
                            {item.deskripsi}
                          </p>
                        )}
                      </td>
                      <td className="px-5 py-3.5 text-[#68756B]">
                        {item.nama_kategori}
                      </td>
                      <td className="px-5 py-3.5 text-right font-semibold text-[#1F2D23]">
                        {formatRupiah(item.harga_jual)}
                      </td>
                      <td className="px-5 py-3.5 text-[#68756B]">
                        {item.satuan}
                      </td>
                      <td className="px-5 py-3.5 text-right font-semibold text-[#1F2D23]">
                        {item.stok_tersedia}
                      </td>
                      <td className="px-5 py-3.5 text-right text-[#68756B]">
                        {item.stok_minimum}
                      </td>
                      <td className="px-5 py-3.5">
                        {!item.is_active ? (
                          <StatusBadge variant="nonaktif" />
                        ) : isOut ? (
                          <StatusBadge variant="habis" />
                        ) : isLow ? (
                          <StatusBadge variant="menipis" />
                        ) : (
                          <StatusBadge variant="aman" />
                        )}
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openDetail(item.id_produk)}
                            title="Lihat Detail & Batch"
                            aria-label={`Detail ${item.nama_produk}`}
                            className="rounded-lg border border-[#E4EAE2] p-1.5 text-[#68756B] hover:bg-[#F7F9F5] hover:text-[#1F2D23]"
                          >
                            <Eye className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => openEdit(item)}
                            title="Edit Produk"
                            aria-label={`Edit ${item.nama_produk}`}
                            className="rounded-lg border border-[#E4EAE2] p-1.5 text-[#68756B] hover:bg-[#F7F9F5] hover:text-[#1F2D23]"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleToggleActive(item)}
                            title={
                              item.is_active
                                ? "Nonaktifkan Produk"
                                : "Aktifkan Produk"
                            }
                            aria-label={
                              item.is_active
                                ? `Nonaktifkan ${item.nama_produk}`
                                : `Aktifkan ${item.nama_produk}`
                            }
                            className="rounded-lg border border-[#E4EAE2] p-1.5 text-[#68756B] hover:bg-[#F7F9F5] hover:text-[#2F7D45]"
                          >
                            <Power className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(item)}
                            title="Hapus Produk"
                            aria-label={`Hapus ${item.nama_produk}`}
                            className="rounded-lg border border-[#E4EAE2] p-1.5 text-[#D84B45] hover:bg-[#FDECEC]"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal Tambah/Edit Produk */}
      <Modal
        open={modalOpen}
        title={editing ? "Edit Produk" : "Tambah Produk"}
        onClose={() => setModalOpen(false)}
        maxWidthClass="max-w-lg"
        preventClose={saving}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="block text-[13px] font-medium text-[#1F2D23]">
              Nama Produk <span className="text-[#D84B45]">*</span>
            </label>
            <input
              type="text"
              required
              maxLength={150}
              value={form.nama_produk}
              onChange={(e) =>
                setForm((f) => ({ ...f, nama_produk: e.target.value }))
              }
              placeholder="Contoh: Jus Jeruk Peras 250ml"
              className="mt-1.5 w-full rounded-[10px] border border-[#E4EAE2] px-3.5 py-2 text-sm focus:border-[#2F7D45] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-[13px] font-medium text-[#1F2D23]">
              Kategori <span className="text-[#D84B45]">*</span>
            </label>
            <select
              required
              value={form.id_kategori}
              onChange={(e) =>
                setForm((f) => ({ ...f, id_kategori: e.target.value }))
              }
              className="mt-1.5 w-full rounded-[10px] border border-[#E4EAE2] bg-white px-3.5 py-2 text-sm focus:border-[#2F7D45] focus:outline-none"
            >
              <option value="">Pilih Kategori</option>
              {categories.map((c) => (
                <option key={c.id_kategori} value={c.id_kategori}>
                  {c.nama_kategori}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[13px] font-medium text-[#1F2D23]">
                Harga Jual (Rp) <span className="text-[#D84B45]">*</span>
              </label>
              <input
                type="number"
                min="1"
                step="any"
                required
                value={form.harga_jual}
                onChange={(e) =>
                  setForm((f) => ({ ...f, harga_jual: e.target.value }))
                }
                className="mt-1.5 w-full rounded-[10px] border border-[#E4EAE2] px-3.5 py-2 text-sm focus:border-[#2F7D45] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[13px] font-medium text-[#1F2D23]">
                Satuan <span className="text-[#D84B45]">*</span>
              </label>
              <input
                type="text"
                required
                maxLength={30}
                value={form.satuan}
                onChange={(e) =>
                  setForm((f) => ({ ...f, satuan: e.target.value }))
                }
                placeholder="pcs / botol / kg"
                className="mt-1.5 w-full rounded-[10px] border border-[#E4EAE2] px-3.5 py-2 text-sm focus:border-[#2F7D45] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[13px] font-medium text-[#1F2D23]">
                Stok Minimum <span className="text-[#D84B45]">*</span>
              </label>
              <input
                type="number"
                min="0"
                step="1"
                required
                value={form.stok_minimum}
                onChange={(e) =>
                  setForm((f) => ({ ...f, stok_minimum: e.target.value }))
                }
                className="mt-1.5 w-full rounded-[10px] border border-[#E4EAE2] px-3.5 py-2 text-sm focus:border-[#2F7D45] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-[13px] font-medium text-[#1F2D23]">
              Deskripsi
            </label>
            <textarea
              rows={2}
              value={form.deskripsi}
              onChange={(e) =>
                setForm((f) => ({ ...f, deskripsi: e.target.value }))
              }
              placeholder="Keterangan produk (opsional)"
              className="mt-1.5 w-full rounded-[10px] border border-[#E4EAE2] px-3.5 py-2 text-sm focus:border-[#2F7D45] focus:outline-none"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-[10px] border border-[#E4EAE2] bg-white px-4 py-2 text-sm font-semibold text-[#1F2D23] hover:bg-[#F7F9F5]"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-[10px] bg-[#2F7D45] px-4 py-2 text-sm font-semibold text-white hover:bg-[#256638] disabled:opacity-60"
            >
              {saving ? "Menyimpan..." : "Simpan"}
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal Detail Produk & Batch */}
      <Modal
        open={Boolean(detailData)}
        title="Detail Produk & Daftar Batch"
        onClose={closeDetail}
        maxWidthClass="max-w-2xl"
      >
        {detailLoading ? (
          <LoadingState rows={3} />
        ) : detailData ? (
          <div className="space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 rounded-[12px] bg-[#F7F9F5] p-4 text-sm">
              <div>
                <p className="text-xs text-[#68756B]">Nama Produk</p>
                <p className="font-semibold text-[#1F2D23]">
                  {detailData.nama_produk}
                </p>
              </div>
              <div>
                <p className="text-xs text-[#68756B]">Kategori</p>
                <p className="font-semibold text-[#1F2D23]">
                  {detailData.nama_kategori}
                </p>
              </div>
              <div>
                <p className="text-xs text-[#68756B]">Harga Jual</p>
                <p className="font-semibold text-[#1F2D23]">
                  {formatRupiah(detailData.harga_jual)}
                </p>
              </div>
              <div>
                <p className="text-xs text-[#68756B]">Stok Layak Jual</p>
                <p className="font-semibold text-[#2F7D45]">
                  {detailData.stok_tersedia} {detailData.satuan}
                </p>
              </div>
            </div>

            <div>
              <h3 className="text-sm font-semibold text-[#1F2D23] mb-2">
                Daftar Batch Stok (Urutan FEFO)
              </h3>
              {!detailData.batches || detailData.batches.length === 0 ? (
                <p className="text-sm text-[#68756B]">
                  Belum ada stok masuk untuk produk ini.
                </p>
              ) : (
                <div className="overflow-x-auto rounded-[10px] border border-[#E4EAE2]">
                  <table className="w-full text-left text-xs sm:text-sm">
                    <thead className="bg-[#F7F9F5] border-b border-[#E4EAE2] text-[#68756B]">
                      <tr>
                        <th className="px-3.5 py-2.5">Batch</th>
                        <th className="px-3.5 py-2.5 text-right">Masuk</th>
                        <th className="px-3.5 py-2.5 text-right">Sisa</th>
                        <th className="px-3.5 py-2.5">Tgl Masuk</th>
                        <th className="px-3.5 py-2.5">Kedaluwarsa</th>
                        <th className="px-3.5 py-2.5">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E4EAE2]">
                      {detailData.batches.map((b) => {
                        const statusCode =
                          b.status_batch ||
                          getBatchExpiryStatus(b.tanggal_kedaluwarsa).code;
                        return (
                          <tr key={b.id_batch}>
                            <td className="px-3.5 py-2.5 font-medium">
                              #{b.id_batch}
                            </td>
                            <td className="px-3.5 py-2.5 text-right">
                              {b.jumlah_masuk}
                            </td>
                            <td className="px-3.5 py-2.5 text-right font-semibold">
                              {b.stok_tersisa}
                            </td>
                            <td className="px-3.5 py-2.5 text-[#68756B]">
                              {formatTanggal(b.tanggal_masuk)}
                            </td>
                            <td className="px-3.5 py-2.5 text-[#1F2D23]">
                              {formatTanggal(b.tanggal_kedaluwarsa)}
                            </td>
                            <td className="px-3.5 py-2.5">
                              <StatusBadge
                                variant={
                                  statusCode === "aman"
                                    ? "batch_aman"
                                    : statusCode
                                }
                              />
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        ) : null}
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Hapus Produk"
        message={`Apakah Anda yakin ingin menghapus produk "${deleteTarget?.nama_produk}"? Jika produk sudah memiliki batch stok atau transaksi, penghapusan akan ditolak dan Anda dapat menonaktifkannya.`}
        confirmLabel="Hapus"
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </AppShell>
  );
}
