import { AlertCircle, Inbox, RefreshCw } from "lucide-react";

export function LoadingState({ rows = 4 }) {
  return (
    <div className="space-y-3 p-4" aria-busy="true" aria-label="Memuat data">
      {Array.from({ length: rows }).map((_, i) => (
        <div
          key={i}
          className="h-11 w-full animate-pulse rounded-[10px] bg-[#EAF4E8]/70"
        />
      ))}
    </div>
  );
}

export function EmptyState({ title, description, action }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-[14px] border border-dashed border-[#E4EAE2] bg-white px-6 py-12 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#EAF4E8] text-[#2F7D45]">
        <Inbox className="h-6 w-6" />
      </div>
      <h3 className="mt-3 text-base font-semibold text-[#1F2D23]">{title}</h3>
      {description && (
        <p className="mt-1 max-w-md text-sm text-[#68756B]">{description}</p>
      )}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function ErrorState({ message, onRetry }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-[14px] border border-[#F6C5C3] bg-[#FDECEC]/40 px-6 py-10 text-center">
      <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[#FDECEC] text-[#D84B45]">
        <AlertCircle className="h-6 w-6" />
      </div>
      <h3 className="mt-3 text-base font-semibold text-[#1F2D23]">
        Gagal Memuat Data
      </h3>
      <p className="mt-1 max-w-md text-sm text-[#68756B]">
        {message || "Terjadi kendala saat mengambil data. Silakan coba lagi."}
      </p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="mt-4 inline-flex items-center gap-2 rounded-[10px] border border-[#E4EAE2] bg-white px-4 py-2 text-sm font-semibold text-[#1F2D23] hover:bg-[#F7F9F5]"
        >
          <RefreshCw className="h-4 w-4" />
          Coba Lagi
        </button>
      )}
    </div>
  );
}
