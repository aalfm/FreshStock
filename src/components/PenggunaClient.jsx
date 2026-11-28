"use client";

import { useCallback, useEffect, useState } from "react";
import { Plus, Pencil, Power } from "lucide-react";
import AppShell from "./AppShell";
import StatusBadge from "./StatusBadge";
import ConfirmDialog from "./ConfirmDialog";
import Modal from "./Modal";
import { EmptyState, ErrorState, LoadingState } from "./DataState";
import { useToast } from "./ToastProvider";
import { formatTanggalWaktu } from "@/lib/format";

export default function PenggunaClient({ user }) {
  const { showToast } = useToast();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [username, setUsername] = useState("");
  const [namaLengkap, setNamaLengkap] = useState("");
  const [peran, setPeran] = useState("kasir");
  const [password, setPassword] = useState("");
  const [saving, setSaving] = useState(false);

  const [toggleTarget, setToggleTarget] = useState(null);
  const [toggling, setToggling] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/pengguna");
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Gagal memuat pengguna.");
      setItems(json.data || []);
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
    setUsername("");
    setNamaLengkap("");
    setPeran("kasir");
    setPassword("");
    setModalOpen(true);
  }

  function openEdit(item) {
    setEditing(item);
    setUsername(item.username);
    setNamaLengkap(item.nama_lengkap);
    setPeran(item.peran);
    setPassword("");
    setModalOpen(true);
  }

  async function handleSave(e) {
    e.preventDefault();
    if (!namaLengkap.trim()) {
      showToast("Nama lengkap wajib diisi.", "warning");
      return;
    }
    if (!editing && !username.trim()) {
      showToast("Username wajib diisi.", "warning");
      return;
    }
    if (!editing && password.length < 6) {
      showToast("Password minimal 6 karakter.", "warning");
      return;
    }
    if (editing && password && password.length < 6) {
      showToast("Password baru minimal 6 karakter.", "warning");
      return;
    }

    setSaving(true);
    try {
      const url = editing
        ? `/api/pengguna/${editing.id_pengguna}`
        : "/api/pengguna";
      const method = editing ? "PATCH" : "POST";
      const payload = editing
        ? {
            nama_lengkap: namaLengkap.trim(),
            peran,
            ...(password ? { password } : {}),
          }
        : {
            username: username.trim().toLowerCase(),
            nama_lengkap: namaLengkap.trim(),
            peran,
            password,
          };

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) {
        showToast(json.error || "Gagal menyimpan pengguna.", "error");
        return;
      }
      showToast(json.message, "success");
      setModalOpen(false);
      loadData();
    } catch {
      showToast("Terjadi kesalahan saat menyimpan pengguna.", "error");
    } finally {
      setSaving(false);
    }
  }

  async function handleConfirmToggleActive() {
    if (!toggleTarget) return;
    setToggling(true);
    try {
      const res = await fetch(`/api/pengguna/${toggleTarget.id_pengguna}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ is_active: !toggleTarget.is_active }),
      });
      const json = await res.json();
      if (!res.ok) {
        showToast(json.error || "Gagal mengubah status pengguna.", "error");
        return;
      }
      showToast(json.message, "success");
      setToggleTarget(null);
      loadData();
    } catch {
      showToast("Gagal mengubah status pengguna.", "error");
    } finally {
      setToggling(false);
    }
  }

  return (
    <AppShell
      user={user}
      title="Manajemen Pengguna"
      description="Kelola akun admin dan kasir yang dapat masuk ke sistem."
      actions={
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-1.5 rounded-[10px] bg-[#2F7D45] px-4 py-2 text-sm font-semibold text-white hover:bg-[#256638]"
        >
          <Plus className="h-4 w-4" />
          <span>Tambah Pengguna</span>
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
              title="Belum ada pengguna"
              description="Tambahkan akun kasir atau admin baru."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-[#F7F9F5] border-b border-[#E4EAE2] text-xs font-semibold text-[#68756B]">
                <tr>
                  <th className="px-5 py-3.5">Nama Lengkap</th>
                  <th className="px-5 py-3.5">Username</th>
                  <th className="px-5 py-3.5">Peran</th>
                  <th className="px-5 py-3.5">Status</th>
                  <th className="px-5 py-3.5">Dibuat</th>
                  <th className="px-5 py-3.5 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4EAE2]">
                {items.map((item) => {
                  const isSelf =
                    Number(item.id_pengguna) === Number(user.id_pengguna);
                  return (
                    <tr
                      key={item.id_pengguna}
                      className={`hover:bg-[#F7F9F5]/60 ${
                        !item.is_active ? "opacity-60" : ""
                      }`}
                    >
                      <td className="px-5 py-3.5 font-semibold text-[#1F2D23]">
                        {item.nama_lengkap}{" "}
                        {isSelf && (
                          <span className="ml-1 rounded-full bg-[#EAF4E8] px-2 py-0.5 text-[10px] font-semibold text-[#2F7D45]">
                            Anda
                          </span>
                        )}
                      </td>
                      <td className="px-5 py-3.5 font-mono text-xs text-[#68756B]">
                        {item.username}
                      </td>
                      <td className="px-5 py-3.5 capitalize text-[#1F2D23]">
                        {item.peran === "admin" ? "Pemilik / Admin" : "Kasir"}
                      </td>
                      <td className="px-5 py-3.5">
                        <StatusBadge
                          variant={item.is_active ? "aktif" : "nonaktif"}
                        />
                      </td>
                      <td className="px-5 py-3.5 text-xs text-[#68756B]">
                        {formatTanggalWaktu(item.created_at)}
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEdit(item)}
                            title="Edit / Reset Password"
                            aria-label={`Edit ${item.username}`}
                            className="rounded-lg border border-[#E4EAE2] p-1.5 text-[#68756B] hover:bg-[#F7F9F5] hover:text-[#1F2D23]"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          {!isSelf && (
                            <button
                              type="button"
                              onClick={() => setToggleTarget(item)}
                              title={
                                item.is_active
                                  ? "Nonaktifkan Akun"
                                  : "Aktifkan Akun"
                              }
                              aria-label={
                                item.is_active
                                  ? `Nonaktifkan ${item.username}`
                                  : `Aktifkan ${item.username}`
                              }
                              className="rounded-lg border border-[#E4EAE2] p-1.5 text-[#68756B] hover:bg-[#F7F9F5] hover:text-[#2F7D45]"
                            >
                              <Power className="h-4 w-4" />
                            </button>
                          )}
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

      <Modal
        open={modalOpen}
        title={editing ? `Edit Pengguna (${editing.username})` : "Tambah Pengguna"}
        onClose={() => setModalOpen(false)}
        maxWidthClass="max-w-md"
        preventClose={saving}
      >
        <form onSubmit={handleSave} className="space-y-4">
          {!editing && (
            <div>
              <label className="block text-[13px] font-medium text-[#1F2D23]">
                Username <span className="text-[#D84B45]">*</span>
              </label>
              <input
                type="text"
                required
                minLength={3}
                maxLength={50}
                value={username}
                onChange={(e) => setUsername(e.target.value.toLowerCase())}
                placeholder="Contoh: kasir2"
                className="mt-1.5 w-full rounded-[10px] border border-[#E4EAE2] px-3.5 py-2 text-sm focus:border-[#2F7D45] focus:outline-none"
              />
            </div>
          )}
          <div>
            <label className="block text-[13px] font-medium text-[#1F2D23]">
              Nama Lengkap <span className="text-[#D84B45]">*</span>
            </label>
            <input
              type="text"
              required
              maxLength={120}
              value={namaLengkap}
              onChange={(e) => setNamaLengkap(e.target.value)}
              placeholder="Contoh: Andi Pratama (Kasir)"
              className="mt-1.5 w-full rounded-[10px] border border-[#E4EAE2] px-3.5 py-2 text-sm focus:border-[#2F7D45] focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-[13px] font-medium text-[#1F2D23]">
              Peran <span className="text-[#D84B45]">*</span>
            </label>
            <select
              value={peran}
              onChange={(e) => setPeran(e.target.value)}
              disabled={
                editing &&
                Number(editing.id_pengguna) === Number(user.id_pengguna)
              }
              className="mt-1.5 w-full rounded-[10px] border border-[#E4EAE2] bg-white px-3.5 py-2 text-sm focus:border-[#2F7D45] focus:outline-none disabled:opacity-60"
            >
              <option value="kasir">Kasir</option>
              <option value="admin">Pemilik / Admin</option>
            </select>
          </div>
          <div>
            <label className="block text-[13px] font-medium text-[#1F2D23]">
              {editing ? "Password Baru (opsional)" : "Password"}{" "}
              {!editing && <span className="text-[#D84B45]">*</span>}
            </label>
            <input
              type="password"
              required={!editing}
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={
                editing
                  ? "Kosongkan jika tidak ingin mengubah password"
                  : "Minimal 6 karakter"
              }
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
        open={Boolean(toggleTarget)}
        title={
          toggleTarget?.is_active ? "Nonaktifkan Akun" : "Aktifkan Akun"
        }
        message={
          toggleTarget?.is_active
            ? `Nonaktifkan akun "${toggleTarget?.nama_lengkap}" (${toggleTarget?.username})? Pengguna ini tidak akan dapat mengakses sistem lagi.`
            : `Aktifkan kembali akun "${toggleTarget?.nama_lengkap}" (${toggleTarget?.username})?`
        }
        confirmLabel={
          toggleTarget?.is_active ? "Ya, Nonaktifkan" : "Ya, Aktifkan"
        }
        danger={Boolean(toggleTarget?.is_active)}
        loading={toggling}
        onConfirm={handleConfirmToggleActive}
        onCancel={() => setToggleTarget(null)}
      />
    </AppShell>
  );
}
