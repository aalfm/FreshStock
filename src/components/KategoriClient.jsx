"use client";

import { useCallback, useEffect, useState } from "react";
import { Plus, Pencil, Trash2, X } from "lucide-react";
import AppShell from "./AppShell";
import ConfirmDialog from "./ConfirmDialog";
import { EmptyState, ErrorState, LoadingState } from "./DataState";
import { useToast } from "./ToastProvider";

export default function KategoriClient({ user }) {
  const { showToast } = useToast();
  const [items, setItems] = useState([]);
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

  return (
    <AppShell
      user={user}
      title="Kategori Produk"
      description="Kelompokkan produk agar mudah dicari dan dipantau."
      actions={
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-1.5 rounded-[10px] bg-[#2F7D45] px-4 py-2 text-sm font-semibold text-white hover:bg-[#256638]"
        >
          <Plus className="h-4 w-4" />
          <span>Tambah Kategori</span>
        </button>
      }
    >
      <div className="rounded-[14px] border border-[#E4EAE2] bg-white overflow-hidden">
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
                  className="inline-flex items-center gap-1.5 rounded-[10px] bg-[#2F7D45] px-4 py-2 text-sm font-semibold text-white hover:bg-[#256638]"
                >
                  <Plus className="h-4 w-4" />
                  Tambah Kategori
                </button>
              }
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-[#F7F9F5] border-b border-[#E4EAE2] text-xs font-semibold text-[#68756B]">
                <tr>
                  <th className="px-5 py-3.5">Nama Kategori</th>
                  <th className="px-5 py-3.5">Deskripsi</th>
                  <th className="px-5 py-3.5 text-right">Jumlah Produk</th>
                  <th className="px-5 py-3.5 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4EAE2]">
                {items.map((item) => (
                  <tr key={item.id_kategori} className="hover:bg-[#F7F9F5]/60">
                    <td className="px-5 py-3.5 font-semibold text-[#1F2D23]">
                      {item.nama_kategori}
                    </td>
                    <td className="px-5 py-3.5 text-[#68756B]">
                      {item.deskripsi || "-"}
                    </td>
                    <td className="px-5 py-3.5 text-right font-medium text-[#1F2D23]">
                      {item.jumlah_produk}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEdit(item)}
                          aria-label={`Edit ${item.nama_kategori}`}
                          className="rounded-lg border border-[#E4EAE2] p-1.5 text-[#68756B] hover:bg-[#F7F9F5] hover:text-[#1F2D23]"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(item)}
                          aria-label={`Hapus ${item.nama_kategori}`}
                          className="rounded-lg border border-[#E4EAE2] p-1.5 text-[#D84B45] hover:bg-[#FDECEC]"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal Form */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-[16px] border border-[#E4EAE2] bg-white p-6 shadow-md">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-[#1F2D23]">
                {editing ? "Edit Kategori" : "Tambah Kategori"}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Tutup modal"
                className="rounded-lg p-1 text-[#68756B] hover:bg-[#F7F9F5]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleSave} className="mt-4 space-y-4">
              <div>
                <label className="block text-[13px] font-medium text-[#1F2D23]">
                  Nama Kategori <span className="text-[#D84B45]">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={nama}
                  onChange={(e) => setNama(e.target.value)}
                  placeholder="Contoh: Minuman Segar"
                  className="mt-1.5 w-full rounded-[10px] border border-[#E4EAE2] px-3.5 py-2 text-sm focus:border-[#2F7D45] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[13px] font-medium text-[#1F2D23]">
                  Deskripsi
                </label>
                <textarea
                  rows={3}
                  value={deskripsi}
                  onChange={(e) => setDeskripsi(e.target.value)}
                  placeholder="Keterangan singkat kategori (opsional)"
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
          </div>
        </div>
      )}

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
