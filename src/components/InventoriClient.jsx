"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { PackagePlus, Search } from "lucide-react";
import AppShell from "./AppShell";
import StatusBadge from "./StatusBadge";
import { EmptyState, ErrorState, LoadingState } from "./DataState";
import { formatTanggal } from "@/lib/format";

export default function InventoriClient({ user, initialStatus = "" }) {
  const [items, setItems] = useState([]);
  const [summary, setSummary] = useState(null);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [search, setSearch] = useState("");
  const [filterKategori, setFilterKategori] = useState("");
  const [filterStatus, setFilterStatus] = useState(initialStatus);
  const [expFrom, setExpFrom] = useState("");
  const [expTo, setExpTo] = useState("");

  useEffect(() => {
    fetch("/api/kategori")
      .then((r) => r.json())
      .then((j) => setCategories(j.data || []))
      .catch(() => {});
  }, []);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set("search", search.trim());
      if (filterKategori) params.set("id_kategori", filterKategori);
      if (filterStatus) params.set("status", filterStatus);
      if (expFrom) params.set("exp_from", expFrom);
      if (expTo) params.set("exp_to", expTo);

      const res = await fetch(`/api/batch-stok?${params.toString()}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Gagal memuat inventori.");
      setItems(json.data);
      setSummary(json.summary);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [search, filterKategori, filterStatus, expFrom, expTo]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadData();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadData]);

  return (
    <AppShell
      user={user}
      title="Inventori Batch"
      description="Pantau stok layak jual dan tanggal kedaluwarsa setiap batch."
      actions={
        <Link
          href="/stok-masuk"
          className="inline-flex items-center gap-1.5 rounded-[10px] bg-[#2F7D45] px-4 py-2 text-sm font-semibold text-white hover:bg-[#256638]"
        >
          <PackagePlus className="h-4 w-4" />
          <span>Catat Stok Masuk</span>
        </Link>
      }
    >
      {/* 4 Kartu Ringkasan */}
      {summary && (
        <div className="mb-5 grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="rounded-[14px] border border-[#E4EAE2] bg-white p-4">
            <p className="text-xs font-medium text-[#68756B]">
              Total Stok Layak Jual
            </p>
            <p className="mt-1.5 text-2xl font-bold text-[#2F7D45]">
              {summary.total_stok_layak}
            </p>
          </div>
          <div className="rounded-[14px] border border-[#E4EAE2] bg-white p-4">
            <p className="text-xs font-medium text-[#68756B]">
              Produk Stok Menipis
            </p>
            <p className="mt-1.5 text-2xl font-bold text-[#D99122]">
              {summary.produk_stok_menipis}
            </p>
          </div>
          <div className="rounded-[14px] border border-[#E4EAE2] bg-white p-4">
            <p className="text-xs font-medium text-[#68756B]">
              Batch Segera Kedaluwarsa
            </p>
            <p className="mt-1.5 text-2xl font-bold text-[#D99122]">
              {summary.batch_mendekati}
            </p>
          </div>
          <div className="rounded-[14px] border border-[#E4EAE2] bg-white p-4">
            <p className="text-xs font-medium text-[#68756B]">
              Batch Kedaluwarsa
            </p>
            <p className="mt-1.5 text-2xl font-bold text-[#D84B45]">
              {summary.batch_kedaluwarsa}
            </p>
          </div>
        </div>
      )}

      {/* Filter Bar */}
      <div className="mb-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="relative lg:col-span-2">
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
          className="rounded-[10px] border border-[#E4EAE2] bg-white px-3 py-2 text-sm focus:border-[#2F7D45] focus:outline-none"
        >
          <option value="">Semua Kategori</option>
          {categories.map((c) => (
            <option key={c.id_kategori} value={c.id_kategori}>
              {c.nama_kategori}
            </option>
          ))}
        </select>
        <select
          value={filterStatus}
          onChange={(e) => setFilterStatus(e.target.value)}
          aria-label="Filter status batch"
          className="rounded-[10px] border border-[#E4EAE2] bg-white px-3 py-2 text-sm focus:border-[#2F7D45] focus:outline-none"
        >
          <option value="">Semua Status</option>
          <option value="aman">Aman</option>
          <option value="mendekati">Segera Kedaluwarsa</option>
          <option value="kedaluwarsa">Kedaluwarsa</option>
        </select>
        <div className="flex items-center gap-1.5">
          <input
            type="date"
            value={expFrom}
            onChange={(e) => setExpFrom(e.target.value)}
            aria-label="Kedaluwarsa dari"
            className="w-full rounded-[10px] border border-[#E4EAE2] bg-white px-2.5 py-2 text-xs focus:border-[#2F7D45] focus:outline-none"
          />
          <span className="text-xs text-[#68756B]">-</span>
          <input
            type="date"
            value={expTo}
            onChange={(e) => setExpTo(e.target.value)}
            aria-label="Kedaluwarsa sampai"
            className="w-full rounded-[10px] border border-[#E4EAE2] bg-white px-2.5 py-2 text-xs focus:border-[#2F7D45] focus:outline-none"
          />
        </div>
      </div>

      {/* Table */}
      <div className="rounded-[14px] border border-[#E4EAE2] bg-white overflow-hidden">
        {loading ? (
          <LoadingState rows={5} />
        ) : error ? (
          <div className="p-4">
            <ErrorState message={error} onRetry={loadData} />
          </div>
        ) : items.length === 0 ? (
          <div className="p-4">
            <EmptyState
              title="Belum ada batch stok"
              description="Catat penerimaan stok masuk untuk mulai memantau batch dan kedaluwarsa."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-[#F7F9F5] border-b border-[#E4EAE2] text-xs font-semibold text-[#68756B]">
                <tr>
                  <th className="px-5 py-3.5">ID Batch</th>
                  <th className="px-5 py-3.5">Nama Produk</th>
                  <th className="px-5 py-3.5 text-right">Jumlah Masuk</th>
                  <th className="px-5 py-3.5 text-right">Stok Tersisa</th>
                  <th className="px-5 py-3.5">Tanggal Masuk</th>
                  <th className="px-5 py-3.5">Kedaluwarsa</th>
                  <th className="px-5 py-3.5">Status Batch</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4EAE2]">
                {items.map((b) => (
                  <tr key={b.id_batch} className="hover:bg-[#F7F9F5]/60">
                    <td className="px-5 py-3.5 font-semibold text-[#1F2D23]">
                      #{b.id_batch}
                    </td>
                    <td className="px-5 py-3.5">
                      <p className="font-semibold text-[#1F2D23]">
                        {b.nama_produk}
                      </p>
                      <p className="text-xs text-[#68756B]">
                        {b.nama_kategori}
                      </p>
                    </td>
                    <td className="px-5 py-3.5 text-right text-[#68756B]">
                      {b.jumlah_masuk} {b.satuan}
                    </td>
                    <td className="px-5 py-3.5 text-right font-semibold text-[#1F2D23]">
                      {b.stok_tersisa} {b.satuan}
                    </td>
                    <td className="px-5 py-3.5 text-[#68756B]">
                      {formatTanggal(b.tanggal_masuk)}
                    </td>
                    <td className="px-5 py-3.5 font-medium text-[#1F2D23]">
                      {formatTanggal(b.tanggal_kedaluwarsa)}
                    </td>
                    <td className="px-5 py-3.5">
                      <StatusBadge
                        variant={
                          b.status_batch === "aman"
                            ? "batch_aman"
                            : b.status_batch
                        }
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </AppShell>
  );
}
