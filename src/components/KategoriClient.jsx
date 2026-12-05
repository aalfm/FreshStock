"use client";

import { useCallback, useEffect, useState } from "react";
import { Plus, Pencil, Trash2 } from "lucide-react";
import AppShell from "./AppShell";
import ConfirmDialog from "./ConfirmDialog";
import Modal from "./Modal";
import Pagination from "./Pagination";
import { EmptyState, ErrorState, LoadingState } from "./DataState";
import { useToast } from "./ToastProvider";
import { paginateItems } from "@/lib/format";

const KATEGORI_PAGE_SIZE = 7;

export default function KategoriClient({ user }) {
  const { showToast } = useToast();
  const [items, setItems] = useState([]);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [nama, setNama] = useState("");
  const [deskripsi, setDeskripsi] = useState("");
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/kategori");
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Gagal memuat kategori.");
      setItems(json.data);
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

  function openCreate() {
    setEditing(null);
    setNama("");
    setDeskripsi("");
    setModalOpen(true);
  }

  function openEdit(item) {
    setEditing(item);
    setNama(item.nama_kategori);
    setDeskripsi(item.deskripsi || "");
    setModalOpen(true);
  }

  async function handleSave(e) {
    e.preventDefault();
    if (!nama.trim()) {
      showToast("Nama kategori wajib diisi.", "warning");
      return;
    }

    setSaving(true);
    try {
      const url = editing
        ? `/api/kategori/${editing.id_kategori}`
        : "/api/kategori";
      const method = editing ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nama_kategori: nama.trim(), deskripsi }),
      });
      const json = await res.json();
      if (!res.ok) {
        showToast(json.error || "Gagal menyimpan kategori.", "error");
        return;
      }
      showToast(json.message, "success");
      setModalOpen(false);
      loadData();
    } catch {
      showToast("Terjadi kesalahan saat menyimpan kategori.", "error");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/kategori/${deleteTarget.id_kategori}`, {
        method: "DELETE",
      });
      const json = await res.json();
      if (!res.ok) {
        showToast(json.error || "Gagal menghapus kategori.", "error");
        return;
      }
      showToast(json.message, "success");
      setDeleteTarget(null);
      loadData();
    } catch {
      showToast("Terjadi kesalahan saat menghapus kategori.", "error");
    } finally {
      setDeleting(false);
    }
  }

  const { items: pagedItems, pagination: categoryPagination } = paginateItems(
    items,
    page,
    KATEGORI_PAGE_SIZE
  );

  return (
    <AppShell
      user={user}
      title="Kategori Produk"
      description="Kelompokkan produk agar mudah dicari dan dipantau."
      actions={
        <button
          type="button"
          onClick={openCreate}
          className="fs-btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-sm"
        >
          <Plus className="h-4 w-4" strokeWidth={1.75} />
          <span>Tambah Kategori</span>
        </button>
      }
    >
      <div className="fs-card overflow-hidden">
        {loading ? (
          <LoadingState rows={4} />
        ) : error ? (
          <div className="p-4">
            <ErrorState message={error} onRetry={loadData} />
          </div>
        ) : items.length === 0 ? (
          <div className="p-4">
            <EmptyState
              title="Belum ada kategori"
              description="Tambahkan kategori pertama untuk mulai mengelompokkan produk."
              action={
                <button
                  type="button"
                  onClick={openCreate}
                  className="fs-btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-sm"
                >
                  <Plus className="h-4 w-4" strokeWidth={1.75} />
                  Tambah Kategori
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
                  <th>Nama Kategori</th>
                  <th>Deskripsi</th>
                  <th>Jumlah Produk</th>
                  <th>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {pagedItems.map((item) => (
                  <tr key={item.id_kategori}>
                    <td className="font-semibold text-[#172B24] whitespace-nowrap">
                      {item.nama_kategori}
                    </td>
                    <td className="text-[#718078] max-w-[360px] truncate">
                      {item.deskripsi || "-"}
                    </td>
                    <td className="fs-tabular font-semibold text-[#172B24] whitespace-nowrap">
                      {item.jumlah_produk}
                    </td>
                    <td className="whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEdit(item)}
                          aria-label={`Edit ${item.nama_kategori}`}
                          className="rounded-[6px] border border-[#E0EAE3] p-1.5 text-[#718078] hover:bg-[#F1F6F2] hover:text-[#172B24] transition-colors"
                        >
                          <Pencil className="h-4 w-4" strokeWidth={1.75} />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(item)}
                          aria-label={`Hapus ${item.nama_kategori}`}
                          className="rounded-[6px] border border-[#E0EAE3] p-1.5 text-[#B9322D] hover:bg-[#FDECEC] transition-colors"
                        >
                          <Trash2 className="h-4 w-4" strokeWidth={1.75} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination pagination={categoryPagination} onPageChange={setPage} />
          </>
        )}
      </div>

      {/* Modal Form */}
      <Modal
        open={modalOpen}
        title={editing ? "Edit Kategori" : "Tambah Kategori"}
        onClose={() => setModalOpen(false)}
        maxWidthClass="max-w-md"
        preventClose={saving}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="block text-[13px] font-semibold text-[#172B24]">
              Nama Kategori <span className="text-[#D84B45]">*</span>
            </label>
            <input
              type="text"
              required
              maxLength={100}
              value={nama}
              onChange={(e) => setNama(e.target.value)}
              placeholder="Contoh: Minuman Segar"
              className="fs-input mt-1.5 w-full px-3.5 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-[13px] font-semibold text-[#172B24]">
              Deskripsi
            </label>
            <textarea
              rows={3}
              value={deskripsi}
              onChange={(e) => setDeskripsi(e.target.value)}
              placeholder="Keterangan singkat kategori (opsional)"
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

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Hapus Kategori"
        message={`Apakah Anda yakin ingin menghapus kategori "${deleteTarget?.nama_kategori}"? Kategori yang masih memiliki produk tidak dapat dihapus.`}
        confirmLabel="Hapus"
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </AppShell>
  );
}
