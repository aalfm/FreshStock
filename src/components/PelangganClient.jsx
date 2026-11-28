"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Plus, Pencil, Trash2, Search, RotateCcw } from "lucide-react";
import AppShell from "./AppShell";
import ConfirmDialog from "./ConfirmDialog";
import Modal from "./Modal";
import { EmptyState, ErrorState, LoadingState } from "./DataState";
import { useToast } from "./ToastProvider";

export default function PelangganClient({ user }) {
  const { showToast } = useToast();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const abortRef = useRef(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [nama, setNama] = useState("");
  const [noHp, setNoHp] = useState("");
  const [alamat, setAlamat] = useState("");
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadData = useCallback(async () => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set("search", search.trim());
      const res = await fetch(`/api/pelanggan?${params.toString()}`, {
        signal: controller.signal,
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Gagal memuat pelanggan.");
      setItems(json.data);
    } catch (err) {
      if (err.name === "AbortError") return;
      setError(err.message);
    } finally {
      if (abortRef.current === controller) {
        setLoading(false);
      }
    }
  }, [search]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadData();
    }, search ? 250 : 0);
    return () => {
      clearTimeout(timer);
      abortRef.current?.abort();
    };
  }, [loadData, search]);

  function openCreate() {
    setEditing(null);
    setNama("");
    setNoHp("");
    setAlamat("");
    setModalOpen(true);
  }

  function openEdit(item) {
    setEditing(item);
    setNama(item.nama_pelanggan);
    setNoHp(item.no_hp || "");
    setAlamat(item.alamat || "");
    setModalOpen(true);
  }

  async function handleSave(e) {
    e.preventDefault();
    if (!nama.trim()) {
      showToast("Nama pelanggan wajib diisi.", "warning");
      return;
    }

    setSaving(true);
    try {
      const url = editing
        ? `/api/pelanggan/${editing.id_pelanggan}`
        : "/api/pelanggan";
      const method = editing ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nama_pelanggan: nama.trim(),
          no_hp: noHp.trim(),
          alamat: alamat.trim(),
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        showToast(json.error || "Gagal menyimpan pelanggan.", "error");
        return;
      }
      showToast(json.message, "success");
      setModalOpen(false);
      loadData();
    } catch {
      showToast("Terjadi kesalahan saat menyimpan pelanggan.", "error");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/pelanggan/${deleteTarget.id_pelanggan}`, {
        method: "DELETE",
      });
      const json = await res.json();
      if (!res.ok) {
        showToast(json.error || "Gagal menghapus pelanggan.", "error");
        return;
      }
      showToast(json.message, "success");
      setDeleteTarget(null);
      loadData();
    } catch {
      showToast("Terjadi kesalahan saat menghapus pelanggan.", "error");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <AppShell
      user={user}
      title="Pelanggan"
      description="Kelola data pelanggan tetap. Transaksi tanpa pelanggan dicatat sebagai Pelanggan Umum."
      actions={
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-1.5 rounded-[10px] bg-[#2F7D45] px-4 py-2 text-sm font-semibold text-white hover:bg-[#256638]"
        >
          <Plus className="h-4 w-4" />
          <span>Tambah Pelanggan</span>
        </button>
      }
    >
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#68756B]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama atau nomor HP..."
            className="w-full rounded-[10px] border border-[#E4EAE2] bg-white pl-10 pr-4 py-2 text-sm focus:border-[#2F7D45] focus:outline-none"
          />
        </div>
        {search && (
          <button
            type="button"
            onClick={() => setSearch("")}
            className="inline-flex items-center gap-1.5 rounded-[10px] border border-[#E4EAE2] bg-white px-3 py-2 text-xs font-semibold text-[#68756B] hover:bg-[#F7F9F5] hover:text-[#1F2D23]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset
          </button>
        )}
      </div>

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
              title="Belum ada data pelanggan"
              description="Tambahkan pelanggan tetap atau langsung gunakan Pelanggan Umum saat transaksi di POS."
              action={
                <button
                  type="button"
                  onClick={openCreate}
                  className="inline-flex items-center gap-1.5 rounded-[10px] bg-[#2F7D45] px-4 py-2 text-sm font-semibold text-white hover:bg-[#256638]"
                >
                  <Plus className="h-4 w-4" />
                  Tambah Pelanggan
                </button>
              }
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-[#F7F9F5] border-b border-[#E4EAE2] text-xs font-semibold text-[#68756B]">
                <tr>
                  <th className="px-5 py-3.5">Nama Pelanggan</th>
                  <th className="px-5 py-3.5">Nomor HP</th>
                  <th className="px-5 py-3.5">Alamat</th>
                  <th className="px-5 py-3.5 text-right">Transaksi</th>
                  <th className="px-5 py-3.5 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4EAE2]">
                {items.map((item) => (
                  <tr key={item.id_pelanggan} className="hover:bg-[#F7F9F5]/60">
                    <td className="px-5 py-3.5 font-semibold text-[#1F2D23]">
                      {item.nama_pelanggan}
                    </td>
                    <td className="px-5 py-3.5 text-[#68756B]">
                      {item.no_hp || "-"}
                    </td>
                    <td className="px-5 py-3.5 text-[#68756B]">
                      {item.alamat || "-"}
                    </td>
                    <td className="px-5 py-3.5 text-right font-medium text-[#1F2D23]">
                      {item.jumlah_transaksi}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEdit(item)}
                          aria-label={`Edit ${item.nama_pelanggan}`}
                          className="rounded-lg border border-[#E4EAE2] p-1.5 text-[#68756B] hover:bg-[#F7F9F5] hover:text-[#1F2D23]"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(item)}
                          aria-label={`Hapus ${item.nama_pelanggan}`}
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

      <Modal
        open={modalOpen}
        title={editing ? "Edit Pelanggan" : "Tambah Pelanggan"}
        onClose={() => setModalOpen(false)}
        maxWidthClass="max-w-md"
        preventClose={saving}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="block text-[13px] font-medium text-[#1F2D23]">
              Nama Pelanggan <span className="text-[#D84B45]">*</span>
            </label>
            <input
              type="text"
              required
              maxLength={150}
              value={nama}
              onChange={(e) => setNama(e.target.value)}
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
              value={noHp}
              onChange={(e) => setNoHp(e.target.value)}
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
              value={alamat}
              onChange={(e) => setAlamat(e.target.value)}
              placeholder="Alamat lengkap (opsional)"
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

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Hapus Pelanggan"
        message={`Hapus data pelanggan "${deleteTarget?.nama_pelanggan}"? Pelanggan yang sudah memiliki transaksi tidak dapat dihapus.`}
        confirmLabel="Hapus"
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </AppShell>
  );
}
