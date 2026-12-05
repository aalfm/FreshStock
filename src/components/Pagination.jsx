"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";

export default function Pagination({ pagination, onPageChange }) {
  if (!pagination || pagination.total <= 0) return null;
  const { page, limit, total, total_pages } = pagination;
  if (total_pages <= 1) return null;

  const start = (page - 1) * limit + 1;
  const end = Math.min(page * limit, total);

  return (
    <div className="fs-tabular flex flex-wrap items-center justify-between gap-3 border-t border-[#E0EAE3] bg-[#F7FAF6] px-5 py-3 text-xs text-[#718078]">
      <span>
        Menampilkan <strong className="text-[#172B24]">{start}-{end}</strong>{" "}
        dari <strong className="text-[#172B24]">{total}</strong> data
      </span>
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => onPageChange(page - 1)}
          disabled={page <= 1}
          aria-label="Halaman sebelumnya"
          className="inline-flex items-center gap-1 rounded-[8px] border border-[#E0EAE3] bg-white px-2.5 py-1.5 font-semibold text-[#172B24] hover:bg-[#F1F6F2] transition-colors disabled:opacity-45"
        >
          <ChevronLeft className="h-3.5 w-3.5" strokeWidth={1.75} />
          <span>Sebelumnya</span>
        </button>
        <span className="px-2.5 font-semibold text-[#172B24]">
          {page} / {total_pages}
        </span>
        <button
          type="button"
          onClick={() => onPageChange(page + 1)}
          disabled={page >= total_pages}
          aria-label="Halaman berikutnya"
          className="inline-flex items-center gap-1 rounded-[8px] border border-[#E0EAE3] bg-white px-2.5 py-1.5 font-semibold text-[#172B24] hover:bg-[#F1F6F2] transition-colors disabled:opacity-45"
        >
          <span>Berikutnya</span>
          <ChevronRight className="h-3.5 w-3.5" strokeWidth={1.75} />
        </button>
      </div>
    </div>
  );
}
