"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, LogIn } from "lucide-react";
import FreshStockLogo from "@/components/FreshStockLogo";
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
      router.push(json.data.peran === "kasir" ? "/pos" : "/dashboard");
      router.refresh();
    } catch {
      setErrorMsg("Terjadi gangguan jaringan. Silakan coba kembali.");
    } finally {
      setLoading(false);
    }
  }

  function fillDemoAccount(demoUser, demoPass) {
    setUsername(demoUser);
    setPassword(demoPass);
    setErrorMsg("");
  }

  return (
    <main className="min-h-screen w-full bg-[#F5F8F5] flex flex-col items-center justify-center px-4 py-8 sm:px-6">
      <div className="w-full max-w-[460px] rounded-[12px] border border-[#DCE8DF] bg-white px-6 py-7 shadow-[0_6px_24px_rgba(6,78,59,0.06)] sm:px-8 sm:py-8">
        {/* Card Brand Header */}
        <div className="border-b border-[#EBF2ED] pb-5">
          <Link
            href="/"
            aria-label="Kembali ke Beranda FreshStock"
            className="inline-flex rounded-[8px]"
          >
            <FreshStockLogo
              variant="light"
              size="md"
              subtitle="Sistem Inventori Batch & POS FEFO"
            />
          </Link>
        </div>

        {/* Heading & Description */}
        <div className="mt-5">
          <h1 className="text-[22px] font-bold tracking-[-0.02em] text-[#172B24] sm:text-2xl">
            Masuk ke Akun
          </h1>
          <p className="mt-1 text-sm text-[#718078]">
            Masuk untuk mengakses ruang kerja FreshStock.
          </p>
        </div>

        {errorMsg && (
          <div
            role="alert"
            className="mt-4 rounded-[8px] border border-[#F6C1BF] bg-[#FDECEC] px-3.5 py-2.5 text-sm font-medium text-[#B9322D]"
          >
            {errorMsg}
          </div>
        )}

        {/* Authentication Form */}
        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label
              htmlFor="username"
              className="block text-[13px] font-semibold text-[#172B24]"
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
              aria-invalid={Boolean(errorMsg) || undefined}
              placeholder="Contoh: admin atau kasir"
              className="fs-input fs-input-form mt-1.5 w-full px-3.5"
            />
          </div>

          <div>
            <label
              htmlFor="password"
              className="block text-[13px] font-semibold text-[#172B24]"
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
                aria-invalid={Boolean(errorMsg) || undefined}
                placeholder="Masukkan password"
                className="fs-input fs-input-form w-full px-3.5 pr-10"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={
                  showPassword
                    ? "Sembunyikan password"
                    : "Tampilkan password"
                }
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-[6px] p-1 text-[#718078] transition-colors hover:bg-[#E2F4E8]/70 hover:text-[#172B24]"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" strokeWidth={1.75} />
                ) : (
                  <Eye className="h-4 w-4" strokeWidth={1.75} />
                )}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="fs-btn-primary mt-2 flex w-full items-center justify-center gap-2 px-4 py-2.5 text-sm"
          >
            <LogIn className="h-4 w-4" strokeWidth={1.75} />
            <span>{loading ? "Memproses..." : "Masuk"}</span>
          </button>
        </form>

        {/* Compact Demo Accounts */}
        <div className="mt-6 border-t border-[#EBF2ED] pt-4">
          <p className="text-[11px] font-semibold tracking-[0.04em] text-[#718078] uppercase">
            Akun Demo
          </p>
          <div className="mt-2 space-y-1.5">
            <button
              type="button"
              onClick={() => fillDemoAccount("admin", "admin123")}
              className="flex w-full flex-wrap items-center justify-between gap-2 rounded-[8px] border border-[#E0EAE3] bg-[#F5F8F5] px-3 py-2 text-xs transition-colors hover:border-[#159B68] hover:bg-[#E2F4E8]/70"
            >
              <span className="font-medium text-[#172B24]">
                Pemilik / Admin
              </span>
              <span className="font-mono text-[11px] text-[#718078]">
                admin / admin123
              </span>
            </button>
            <button
              type="button"
              onClick={() => fillDemoAccount("kasir", "kasir123")}
              className="flex w-full flex-wrap items-center justify-between gap-2 rounded-[8px] border border-[#E0EAE3] bg-[#F5F8F5] px-3 py-2 text-xs transition-colors hover:border-[#159B68] hover:bg-[#E2F4E8]/70"
            >
              <span className="font-medium text-[#172B24]">Kasir</span>
              <span className="font-mono text-[11px] text-[#718078]">
                kasir / kasir123
              </span>
            </button>
          </div>
        </div>
      </div>

      <Link
        href="/"
        className="mt-5 text-xs font-medium text-[#718078] transition-colors hover:text-[#087F5B]"
      >
        Kembali ke Beranda
      </Link>
    </main>
  );
}
