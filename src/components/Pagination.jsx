"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";

export default function Pagination({ pagination, onPageChange }) {
  if (!pagination || pagination.total <= 0) return null;
  const { page, limit, total, total_pages } = pagination;
  if (total_pages <= 1) return null;

  const start = (page - 1) * limit + 1;
  const end = Math.min(page * limit, total);

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E4EAE2] bg-[#F7F9F5]/60 px-5 py-3 text-xs text-[#68756B]">
      <span>
        Menampilkan <strong className="text-[#1F2D23]">{start}-{end}</strong>{" "}
        dari <strong className="text-[#1F2D23]">{total}</strong> data
      </span>
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => onPageChange(page - 1)}
          disabled={page <= 1}
          aria-label="Halaman sebelumnya"
          className="inline-flex items-center gap-1 rounded-lg border border-[#E4EAE2] bg-white px-2.5 py-1.5 font-semibold text-[#1F2D23] hover:bg-[#F7F9F5] disabled:opacity-45"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
          <span>Sebelumnya</span>
        </button>
        <span className="px-2 font-medium text-[#1F2D23]">
          Hal {page} / {total_pages}
        </span>
        <button
          type="button"
          onClick={() => onPageChange(page + 1)}
          disabled={page >= total_pages}
          aria-label="Halaman berikutnya"
          className="inline-flex items-center gap-1 rounded-lg border border-[#E4EAE2] bg-white px-2.5 py-1.5 font-semibold text-[#1F2D23] hover:bg-[#F7F9F5] disabled:opacity-45"
        >
          <span>Berikutnya</span>
          <ChevronRight className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
