"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Plus, Pencil, Trash2, Search, RotateCcw } from "lucide-react";
import AppShell from "./AppShell";
import ConfirmDialog from "./ConfirmDialog";
import Modal from "./Modal";
import { EmptyState, ErrorState, LoadingState } from "./DataState";
import { useToast } from "./ToastProvider";
import { validateIndonesianPhoneNumber } from "@/lib/format";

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
    const phoneCheck = validateIndonesianPhoneNumber(noHp);
    if (!phoneCheck.valid) {
      showToast(phoneCheck.error, "warning");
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
          className="fs-btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-sm"
        >
          <Plus className="h-4 w-4" strokeWidth={1.75} />
          <span>Tambah Pelanggan</span>
        </button>
      }
    >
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
            placeholder="Cari nama atau nomor HP..."
            className="fs-input fs-input-compact w-full pl-9 pr-3"
          />
        </div>
        {search && (
          <button
            type="button"
            onClick={() => setSearch("")}
            className="fs-btn-secondary inline-flex h-[36px] items-center gap-1.5 px-3 text-xs text-[#718078]"
          >
            <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.75} />
            Reset
          </button>
        )}
      </div>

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
              title="Belum ada data pelanggan"
              description="Tambahkan pelanggan tetap atau langsung gunakan Pelanggan Umum saat transaksi di POS."
              action={
                <button
                  type="button"
                  onClick={openCreate}
                  className="fs-btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-sm"
                >
                  <Plus className="h-4 w-4" strokeWidth={1.75} />
                  Tambah Pelanggan
                </button>
              }
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="fs-table">
              <thead>
                <tr>
                  <th>Nama Pelanggan</th>
                  <th>Nomor HP</th>
                  <th>Alamat</th>
                  <th>Transaksi</th>
                  <th>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item) => (
                  <tr key={item.id_pelanggan}>
                    <td className="font-semibold text-[#172B24] whitespace-nowrap">
                      {item.nama_pelanggan}
                    </td>
                    <td className="fs-tabular text-[#718078] whitespace-nowrap">
                      {item.no_hp || "-"}
                    </td>
                    <td className="text-[#718078] max-w-[300px] truncate">
                      {item.alamat || "-"}
                    </td>
                    <td className="fs-tabular font-semibold text-[#172B24] whitespace-nowrap">
                      {item.jumlah_transaksi}
                    </td>
                    <td className="whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEdit(item)}
                          aria-label={`Edit ${item.nama_pelanggan}`}
                          className="rounded-[6px] border border-[#E0EAE3] p-1.5 text-[#718078] hover:bg-[#F1F6F2] hover:text-[#172B24] transition-colors"
                        >
                          <Pencil className="h-4 w-4" strokeWidth={1.75} />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(item)}
                          aria-label={`Hapus ${item.nama_pelanggan}`}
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
            <label className="block text-[13px] font-semibold text-[#172B24]">
              Nama Pelanggan <span className="text-[#D84B45]">*</span>
            </label>
            <input
              type="text"
              required
              maxLength={150}
              value={nama}
              onChange={(e) => setNama(e.target.value)}
              placeholder="Contoh: Warung Bu Tini"
              className="fs-input mt-1.5 w-full px-3.5 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-[13px] font-semibold text-[#172B24]">
              Nomor HP
            </label>
            <input
              type="tel"
              inputMode="tel"
              maxLength={15}
              pattern="^(?:08|\+628)\d{8,11}$"
              title="Nomor HP harus diawali 08 (10–13 digit) atau +628 (12–15 karakter)"
              value={noHp}
              onChange={(e) => setNoHp(e.target.value)}
              placeholder="081234567890 atau +6281234567890"
              className="fs-input fs-tabular mt-1.5 w-full px-3.5 py-2 text-sm"
            />
            <p className="mt-1 text-[11px] text-[#718078]">
              Awali dengan <code className="font-mono">08</code> (10–13 digit) atau{" "}
              <code className="font-mono">+628</code> (12–15 karakter).
            </p>
          </div>
          <div>
            <label className="block text-[13px] font-semibold text-[#172B24]">
              Alamat
            </label>
            <textarea
              rows={2}
              value={alamat}
              onChange={(e) => setAlamat(e.target.value)}
              placeholder="Alamat lengkap (opsional)"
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
