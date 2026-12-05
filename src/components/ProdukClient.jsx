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
import CustomSelect from "./CustomSelect";
import FileUploadField from "./FileUploadField";
import ProductImage from "./ProductImage";
import Pagination from "./Pagination";
import { EmptyState, ErrorState, LoadingState } from "./DataState";
import { useToast } from "./ToastProvider";
import {
  formatRupiah,
  formatTanggal,
  getBatchExpiryStatus,
  paginateItems,
} from "@/lib/format";
import { parseResponseJson } from "@/lib/http";

const PRODUCT_PAGE_SIZE = 7;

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
  const [page, setPage] = useState(1);
  const [detailBatchPage, setDetailBatchPage] = useState(1);
  const abortRef = useRef(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [photoFile, setPhotoFile] = useState(null);
  const [photoPreviewUrl, setPhotoPreviewUrl] = useState("");
  const objectUrlRef = useRef("");
  const [existingImageUrl, setExistingImageUrl] = useState("");
  const [removeImage, setRemoveImage] = useState(false);
  const [saving, setSaving] = useState(false);

  const [detailData, setDetailData] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const detailAbortRef = useRef(null);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    return () => {
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
        objectUrlRef.current = "";
      }
    };
  }, []);

  function updatePhotoPreview(file) {
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = "";
    }
    if (file) {
      const nextUrl = URL.createObjectURL(file);
      objectUrlRef.current = nextUrl;
      setPhotoPreviewUrl(nextUrl);
    } else {
      setPhotoPreviewUrl("");
    }
  }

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
      setPage(1);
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
      id_kategori: categories[0]?.id_kategori
        ? String(categories[0].id_kategori)
        : "",
    });
    setPhotoFile(null);
    updatePhotoPreview(null);
    setExistingImageUrl("");
    setRemoveImage(false);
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
    setPhotoFile(null);
    updatePhotoPreview(null);
    setExistingImageUrl(item.gambar_url || "");
    setRemoveImage(false);
    setModalOpen(true);
  }

  function handleSelectPhoto(file) {
    setPhotoFile(file);
    updatePhotoPreview(file);
    if (file) {
      setRemoveImage(false);
    }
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
    setDetailBatchPage(1);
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
    let uploadedUrl = null;

    try {
      // 1. Jika ada berkas baru dipilih, unggah terlebih dahulu dengan validasi server
      if (photoFile) {
        const fd = new FormData();
        fd.append("file", photoFile);
        const uploadRes = await fetch("/api/upload/produk", {
          method: "POST",
          body: fd,
        });
        const uploadJson = await parseResponseJson(uploadRes);
        if (!uploadRes.ok) {
          showToast(uploadJson.error || "Gagal mengunggah foto produk.", "error");
          return;
        }
        uploadedUrl = uploadJson.data?.url || null;
      }

      const payload = {
        id_kategori: Number(form.id_kategori),
        nama_produk: form.nama_produk.trim(),
        deskripsi: form.deskripsi.trim(),
        harga_jual: Number(form.harga_jual),
        satuan: form.satuan.trim(),
        stok_minimum: Number(form.stok_minimum || 0),
      };

      if (uploadedUrl) {
        payload.gambar_url = uploadedUrl;
      } else if (removeImage) {
        payload.remove_image = true;
        payload.gambar_url = null;
      }

      const url = editing ? `/api/produk/${editing.id_produk}` : "/api/produk";
      const method = editing ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await parseResponseJson(res);
      if (!res.ok) {
        // Bersihkan file temp upload bila simpan produk ke DB gagal
        if (uploadedUrl) {
          fetch("/api/upload/produk", {
            method: "DELETE",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ url: uploadedUrl }),
          }).catch(() => {});
        }
        showToast(json.error || "Gagal menyimpan produk.", "error");
        return;
      }

      showToast(json.message, "success");
      setModalOpen(false);
      setPhotoFile(null);
      updatePhotoPreview(null);
      loadProducts();
    } catch {
      if (uploadedUrl) {
        fetch("/api/upload/produk", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ url: uploadedUrl }),
        }).catch(() => {});
      }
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

  const activePreviewUrl = removeImage
    ? ""
    : photoPreviewUrl || existingImageUrl || "";

  const { items: pagedItems, pagination: productPagination } = paginateItems(
    items,
    page,
    PRODUCT_PAGE_SIZE
  );
  const { items: pagedDetailBatches, pagination: detailBatchPagination } =
    paginateItems(
      detailData?.batches || [],
      detailBatchPage,
      PRODUCT_PAGE_SIZE
    );

  return (
    <AppShell
      user={user}
      title="Produk"
      description="Lengkapi informasi dan foto produk untuk mulai mencatat persediaan."
      actions={
        <button
          type="button"
          onClick={openCreate}
          className="fs-btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-sm"
        >
          <Plus className="h-4 w-4" strokeWidth={1.75} />
          <span>Tambah Produk</span>
        </button>
      }
    >
      {/* Filter Bar */}
      <div className="mb-4 flex flex-wrap items-center gap-2.5">
        <div className="relative w-full sm:flex-1 sm:max-w-sm">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[#718078]"
            strokeWidth={1.75}
          />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama produk..."
            className="fs-input fs-input-compact w-full pl-9 pr-3"
          />
        </div>
        <CustomSelect
          size="compact"
          value={filterKategori}
          onChange={setFilterKategori}
          ariaLabel="Filter kategori"
          className="w-full sm:w-[200px] shrink-0"
          options={[
            { value: "", label: "Semua Kategori" },
            ...categories.map((c) => ({
              value: String(c.id_kategori),
              label: c.nama_kategori,
            })),
          ]}
        />
        {(search || filterKategori) && (
          <button
            type="button"
            onClick={() => {
              setSearch("");
              setFilterKategori("");
            }}
            className="fs-btn-secondary inline-flex h-[36px] shrink-0 items-center justify-center gap-1.5 px-3 text-xs text-[#718078]"
          >
            <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.75} />
            Reset
          </button>
        )}
      </div>

      {/* Table */}
      <div className="fs-card overflow-hidden">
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
                  className="fs-btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-sm"
                >
                  <Plus className="h-4 w-4" strokeWidth={1.75} />
                  Tambah Produk
                </button>
              }
            />
          </div>
        ) : (
          <>
          <div className="overflow-x-auto">
            <table className="fs-table">
              <thead>
                <tr>
                  <th>Produk</th>
                  <th>Kategori</th>
                  <th>Harga Jual</th>
                  <th>Satuan</th>
                  <th>Stok Layak Jual</th>
                  <th>Min.</th>
                  <th>Status Stok</th>
                  <th>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {pagedItems.map((item) => {
                  const isOut = item.stok_tersedia <= 0;
                  const isLow = !isOut && item.stok_tersedia <= item.stok_minimum;
                  return (
                    <tr
                      key={item.id_produk}
                      className={!item.is_active ? "opacity-60" : ""}
                    >
                      <td className="min-w-[200px] max-w-[270px]">
                        <div className="flex items-center gap-3">
                          <div className="h-10 w-10 shrink-0 overflow-hidden rounded-[8px] border border-[#E0EAE3]">
                            <ProductImage
                              src={item.gambar_url}
                              alt={item.nama_produk}
                              aspectClass="aspect-square"
                            />
                          </div>
                          <div className="min-w-0">
                            <p className="truncate font-semibold text-[#172B24]">
                              {item.nama_produk}
                            </p>
                            {item.deskripsi && (
                              <p className="truncate text-xs text-[#718078]">
                                {item.deskripsi}
                              </p>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="text-[#718078] whitespace-nowrap">
                        {item.nama_kategori}
                      </td>
                      <td className="fs-tabular font-semibold text-[#172B24] whitespace-nowrap">
                        {formatRupiah(item.harga_jual)}
                      </td>
                      <td className="text-[#718078] whitespace-nowrap">
                        {item.satuan}
                      </td>
                      <td className="fs-tabular font-semibold text-[#172B24] whitespace-nowrap">
                        {item.stok_tersedia}
                      </td>
                      <td className="fs-tabular text-[#718078] whitespace-nowrap">
                        {item.stok_minimum}
                      </td>
                      <td className="whitespace-nowrap">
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
                      <td className="whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openDetail(item.id_produk)}
                            title="Lihat Detail & Batch"
                            aria-label={`Detail ${item.nama_produk}`}
                            className="rounded-[6px] border border-[#E0EAE3] p-1.5 text-[#718078] hover:bg-[#F1F6F2] hover:text-[#172B24] transition-colors"
                          >
                            <Eye className="h-4 w-4" strokeWidth={1.75} />
                          </button>
                          <button
                            type="button"
                            onClick={() => openEdit(item)}
                            title="Edit Produk"
                            aria-label={`Edit ${item.nama_produk}`}
                            className="rounded-[6px] border border-[#E0EAE3] p-1.5 text-[#718078] hover:bg-[#F1F6F2] hover:text-[#172B24] transition-colors"
                          >
                            <Pencil className="h-4 w-4" strokeWidth={1.75} />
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
                            className="rounded-[6px] border border-[#E0EAE3] p-1.5 text-[#718078] hover:bg-[#DDF5E8]/70 hover:text-[#087F5B] transition-colors"
                          >
                            <Power className="h-4 w-4" strokeWidth={1.75} />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(item)}
                            title="Hapus Produk"
                            aria-label={`Hapus ${item.nama_produk}`}
                            className="rounded-[6px] border border-[#E0EAE3] p-1.5 text-[#B9322D] hover:bg-[#FDECEC] transition-colors"
                          >
                            <Trash2 className="h-4 w-4" strokeWidth={1.75} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <Pagination pagination={productPagination} onPageChange={setPage} />
        </>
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
          {/* Foto Produk & Preview */}
          <div className="space-y-2">
            <div className="flex items-start gap-3.5">
              <div className="h-20 w-24 shrink-0 overflow-hidden rounded-[8px] border border-[#DCE8DF] bg-[#EEF5F0]">
                <ProductImage
                  src={activePreviewUrl}
                  alt={form.nama_produk || "Preview foto produk"}
                  aspectClass="aspect-[6/5] h-full"
                />
              </div>
              <div className="flex-1 min-w-0">
                <FileUploadField
                  key={modalOpen ? editing?.id_produk ?? "create" : "closed"}
                  label="Foto Produk (Opsional)"
                  accept=".jpg,.jpeg,.png,.webp"
                  acceptedFormatsText="JPG, JPEG, PNG, atau WEBP (maks. 2 MB)"
                  value={photoFile}
                  onChange={handleSelectPhoto}
                  disabled={saving}
                />
                {activePreviewUrl && !photoFile && (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => setRemoveImage(true)}
                    className="mt-1.5 text-xs font-semibold text-[#B9322D] hover:underline"
                  >
                    Hapus foto produk saat ini
                  </button>
                )}
                {removeImage && (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => setRemoveImage(false)}
                    className="mt-1.5 text-xs font-semibold text-[#087F5B] hover:underline"
                  >
                    Batalkan hapus foto
                  </button>
                )}
              </div>
            </div>
          </div>

          <div>
            <label className="block text-[13px] font-semibold text-[#172B24]">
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
              className="fs-input mt-1.5 w-full px-3.5 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-[13px] font-semibold text-[#172B24]">
              Kategori <span className="text-[#D84B45]">*</span>
            </label>
            <CustomSelect
              required
              value={form.id_kategori}
              onChange={(val) => setForm((f) => ({ ...f, id_kategori: val }))}
              ariaLabel="Pilih Kategori"
              placeholder="Pilih Kategori"
              className="mt-1.5 w-full"
              options={[
                { value: "", label: "Pilih Kategori" },
                ...categories.map((c) => ({
                  value: String(c.id_kategori),
                  label: c.nama_kategori,
                })),
              ]}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[13px] font-semibold text-[#172B24]">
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
                className="fs-input fs-tabular mt-1.5 w-full px-3.5 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-[13px] font-semibold text-[#172B24]">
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
                className="fs-input mt-1.5 w-full px-3.5 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-[13px] font-semibold text-[#172B24]">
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
                className="fs-input fs-tabular mt-1.5 w-full px-3.5 py-2 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-[13px] font-semibold text-[#172B24]">
              Deskripsi
            </label>
            <textarea
              rows={2}
              value={form.deskripsi}
              onChange={(e) =>
                setForm((f) => ({ ...f, deskripsi: e.target.value }))
              }
              placeholder="Keterangan produk (opsional)"
              className="fs-input mt-1.5 w-full px-3.5 py-2 text-sm"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="fs-btn-secondary px-4 py-2 text-sm"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving}
              className="fs-btn-primary px-4 py-2 text-sm"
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
            <div className="flex flex-col sm:flex-row gap-4 rounded-[8px] border border-[#E0EAE3] bg-[#F7FAF6] p-4">
              <div className="h-28 w-full sm:w-36 shrink-0 overflow-hidden rounded-[8px] border border-[#DCE8DF] bg-[#EEF5F0]">
                <ProductImage
                  src={detailData.gambar_url}
                  alt={detailData.nama_produk || "Foto produk"}
                  category={detailData.nama_kategori}
                  unit={detailData.satuan}
                  aspectClass="aspect-[4/3] h-full"
                />
              </div>
              <div className="grid flex-1 grid-cols-2 gap-3 text-sm">
                <div>
                  <p className="text-xs text-[#718078]">Nama Produk</p>
                  <p className="font-semibold text-[#172B24]">
                    {detailData.nama_produk}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-[#718078]">Kategori</p>
                  <p className="font-semibold text-[#172B24]">
                    {detailData.nama_kategori}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-[#718078]">Harga Jual</p>
                  <p className="fs-tabular font-semibold text-[#172B24]">
                    {formatRupiah(detailData.harga_jual)}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-[#718078]">Stok Layak Jual</p>
                  <p className="fs-tabular font-semibold text-[#087F5B]">
                    {detailData.stok_tersedia} {detailData.satuan}
                  </p>
                </div>
              </div>
            </div>

            <div>
              <h3 className="text-sm font-semibold text-[#172B24] mb-2">
                Daftar Batch Stok (Urutan FEFO)
              </h3>
              {!detailData.batches || detailData.batches.length === 0 ? (
                <p className="text-sm text-[#718078]">
                  Belum ada stok masuk untuk produk ini.
                </p>
              ) : (
                <div className="overflow-x-auto rounded-[8px] border border-[#E0EAE3]">
                  <table className="fs-table-compact">
                    <thead>
                      <tr>
                        <th>Batch</th>
                        <th>Masuk</th>
                        <th>Sisa</th>
                        <th>Tgl Masuk</th>
                        <th>Kedaluwarsa</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {pagedDetailBatches.map((b) => {
                        const statusCode =
                          b.status_batch ||
                          getBatchExpiryStatus(b.tanggal_kedaluwarsa).code;
                        return (
                          <tr key={b.id_batch}>
                            <td className="fs-tabular font-semibold text-[#172B24] whitespace-nowrap">
                              #{b.id_batch}
                            </td>
                            <td className="fs-tabular text-[#718078] whitespace-nowrap">
                              {b.jumlah_masuk}
                            </td>
                            <td className="fs-tabular font-semibold text-[#172B24] whitespace-nowrap">
                              {b.stok_tersisa}
                            </td>
                            <td className="fs-tabular text-[#718078] whitespace-nowrap">
                              {formatTanggal(b.tanggal_masuk)}
                            </td>
                            <td className="fs-tabular text-[#172B24] whitespace-nowrap">
                              {formatTanggal(b.tanggal_kedaluwarsa)}
                            </td>
                            <td className="whitespace-nowrap">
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
                  <Pagination
                    pagination={detailBatchPagination}
                    onPageChange={setDetailBatchPage}
                  />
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
