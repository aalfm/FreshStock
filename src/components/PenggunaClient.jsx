"use client";

import { useCallback, useEffect, useState } from "react";
import { Plus, Pencil, Power } from "lucide-react";
import AppShell from "./AppShell";
import StatusBadge from "./StatusBadge";
import ConfirmDialog from "./ConfirmDialog";
import Modal from "./Modal";
import CustomSelect from "./CustomSelect";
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
          className="fs-btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-sm"
        >
          <Plus className="h-4 w-4" strokeWidth={1.75} />
          <span>Tambah Pengguna</span>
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
              title="Belum ada pengguna"
              description="Tambahkan akun kasir atau admin baru."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="fs-table">
              <thead>
                <tr>
                  <th>Nama Lengkap</th>
                  <th>Username</th>
                  <th>Peran</th>
                  <th>Status</th>
                  <th>Dibuat</th>
                  <th>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item) => {
                  const isSelf =
                    Number(item.id_pengguna) === Number(user.id_pengguna);
                  return (
                    <tr
                      key={item.id_pengguna}
                      className={!item.is_active ? "opacity-60" : ""}
                    >
                      <td className="font-semibold text-[#172B24] whitespace-nowrap">
                        {item.nama_lengkap}
                        {isSelf && (
                          <span className="ml-2 rounded-[5px] bg-[#DDF5E8] border border-[#B2E6CE] px-1.5 py-0.5 text-[10.5px] font-semibold text-[#087F5B]">
                            Anda
                          </span>
                        )}
                      </td>
                      <td className="font-mono text-xs text-[#718078] whitespace-nowrap">
                        {item.username}
                      </td>
                      <td className="text-[#172B24] whitespace-nowrap">
                        {item.peran === "admin" ? "Pemilik / Admin" : "Kasir"}
                      </td>
                      <td className="whitespace-nowrap">
                        <StatusBadge
                          variant={item.is_active ? "aktif" : "nonaktif"}
                        />
                      </td>
                      <td className="fs-tabular text-xs text-[#718078] whitespace-nowrap">
                        {formatTanggalWaktu(item.created_at)}
                      </td>
                      <td className="whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEdit(item)}
                            title="Edit / Reset Password"
                            aria-label={`Edit ${item.username}`}
                            className="rounded-[6px] border border-[#E0EAE3] p-1.5 text-[#718078] hover:bg-[#F1F6F2] hover:text-[#172B24] transition-colors"
                          >
                            <Pencil className="h-4 w-4" strokeWidth={1.75} />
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
                              className="rounded-[6px] border border-[#E0EAE3] p-1.5 text-[#718078] hover:bg-[#DDF5E8]/70 hover:text-[#087F5B] transition-colors"
                            >
                              <Power className="h-4 w-4" strokeWidth={1.75} />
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
        title={
          editing ? `Edit Pengguna (${editing.username})` : "Tambah Pengguna"
        }
        onClose={() => setModalOpen(false)}
        maxWidthClass="max-w-md"
        preventClose={saving}
      >
        <form onSubmit={handleSave} className="space-y-4">
          {!editing && (
            <div>
              <label className="block text-[13px] font-semibold text-[#172B24]">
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
                className="fs-input mt-1.5 w-full px-3.5 py-2 text-sm"
              />
            </div>
          )}
          <div>
            <label className="block text-[13px] font-semibold text-[#172B24]">
              Nama Lengkap <span className="text-[#D84B45]">*</span>
            </label>
            <input
              type="text"
              required
              maxLength={120}
              value={namaLengkap}
              onChange={(e) => setNamaLengkap(e.target.value)}
              placeholder="Contoh: Andi Pratama (Kasir)"
              className="fs-input mt-1.5 w-full px-3.5 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-[13px] font-semibold text-[#172B24]">
              Peran <span className="text-[#D84B45]">*</span>
            </label>
            <CustomSelect
              required
              value={peran}
              onChange={setPeran}
              ariaLabel="Pilih peran pengguna"
              disabled={
                Boolean(editing) &&
                Number(editing.id_pengguna) === Number(user.id_pengguna)
              }
              className="mt-1.5 w-full"
              options={[
                { value: "kasir", label: "Kasir" },
                { value: "admin", label: "Pemilik / Admin" },
              ]}
            />
          </div>
          <div>
            <label className="block text-[13px] font-semibold text-[#172B24]">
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
        open={Boolean(toggleTarget)}
        title={toggleTarget?.is_active ? "Nonaktifkan Akun" : "Aktifkan Akun"}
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
