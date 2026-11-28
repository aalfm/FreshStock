"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, Leaf, LogIn } from "lucide-react";
import { useToast } from "@/components/ToastProvider";
import { parseResponseJson } from "@/lib/http";

export default function LoginClient() {
  const router = useRouter();
  const { showToast } = useToast();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setErrorMsg("");

    if (!username.trim() || !password) {
      setErrorMsg("Username dan password wajib diisi.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: username.trim(), password }),
      });
      const json = await parseResponseJson(res);
      if (!res.ok) {
        setErrorMsg(json.error || "Gagal masuk. Silakan periksa kembali.");
        return;
      }

      showToast(`Selamat datang, ${json.data.nama_lengkap}!`, "success");
      router.push(json.data.peran === "kasir" ? "/pos" : "/");
      router.refresh();
    } catch {
      setErrorMsg("Terjadi gangguan jaringan. Silakan coba kembali.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#F7F9F5] p-4">
      <div className="w-full max-w-md rounded-[16px] border border-[#E4EAE2] bg-white p-6 sm:p-8 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-[12px] bg-[#2F7D45] text-white">
            <Leaf className="h-6 w-6" />
          </div>
          <div>
            <p className="text-lg font-bold text-[#1F2D23]">FreshStock UMKM</p>
            <p className="text-xs text-[#68756B]">
              Sistem Persediaan Batch & Penjualan FEFO
            </p>
          </div>
        </div>

        <div className="mt-6">
          <h1 className="text-2xl font-bold text-[#1F2D23]">
            Selamat datang kembali
          </h1>
          <p className="mt-1 text-sm text-[#68756B]">
            Masuk ke akun Anda untuk mengelola stok dan transaksi toko.
          </p>
        </div>

        {errorMsg && (
          <div
            role="alert"
            className="mt-4 rounded-[10px] border border-[#F6C5C3] bg-[#FDECEC] px-3.5 py-2.5 text-sm font-medium text-[#D84B45]"
          >
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label
              htmlFor="username"
              className="block text-[13px] font-medium text-[#1F2D23]"
            >
              Username <span className="text-[#D84B45]">*</span>
            </label>
            <input
              id="username"
              type="text"
              autoComplete="username"
              maxLength={50}
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Contoh: admin atau kasir"
              className="mt-1.5 w-full rounded-[10px] border border-[#E4EAE2] bg-white px-3.5 py-2.5 text-sm text-[#1F2D23] focus:border-[#2F7D45] focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="password"
              className="block text-[13px] font-medium text-[#1F2D23]"
            >
              Password <span className="text-[#D84B45]">*</span>
            </label>
            <div className="relative mt-1.5">
              <input
                id="password"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                maxLength={128}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Masukkan password"
                className="w-full rounded-[10px] border border-[#E4EAE2] bg-white px-3.5 py-2.5 pr-10 text-sm text-[#1F2D23] focus:border-[#2F7D45] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={
                  showPassword ? "Sembunyikan password" : "Tampilkan password"
                }
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-[#68756B] hover:text-[#1F2D23]"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="mt-2 flex w-full items-center justify-center gap-2 rounded-[10px] bg-[#2F7D45] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#256638] disabled:opacity-60"
          >
            <LogIn className="h-4 w-4" />
            <span>{loading ? "Memproses..." : "Masuk"}</span>
          </button>
        </form>

        <div className="mt-6 rounded-[12px] border border-[#E4EAE2] bg-[#F7F9F5] p-3.5 text-xs text-[#68756B]">
          <p className="font-semibold text-[#1F2D23]">Akun Demo Pengujian:</p>
          <p className="mt-1">
            Pemilik/Admin:{" "}
            <span className="font-mono text-[#1F2D23]">admin</span> /{" "}
            <span className="font-mono text-[#1F2D23]">admin123</span>
          </p>
          <p>
            Kasir: <span className="font-mono text-[#1F2D23]">kasir</span> /{" "}
            <span className="font-mono text-[#1F2D23]">kasir123</span>
          </p>
        </div>
      </div>
    </div>
  );
}
