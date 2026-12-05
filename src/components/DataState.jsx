import { AlertCircle, RefreshCw } from "lucide-react";

export function LoadingState({ rows = 4 }) {
  return (
    <div className="space-y-3 p-4" aria-busy="true" aria-label="Memuat data">
      {Array.from({ length: rows }).map((_, i) => (
        <div
          key={i}
          className="h-10 w-full animate-pulse rounded-[8px] bg-[#E8F2EC]"
          style={{ opacity: Math.max(0.45, 1 - i * 0.1) }}
        />
      ))}
    </div>
  );
}

export function EmptyState({ title, description, action }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-[10px] border border-dashed border-[#C5D9CC] bg-[#F7FAF6]/70 px-6 py-12 text-center">
      <h3 className="text-[15px] font-semibold text-[#172B24]">{title}</h3>
      {description && (
        <p className="mt-1 max-w-md text-sm text-[#718078]">{description}</p>
      )}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function ErrorState({ message, onRetry }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-[10px] border border-[#F6C1BF] bg-[#FDECEC]/60 px-6 py-10 text-center">
      <AlertCircle className="h-6 w-6 text-[#B9322D]" strokeWidth={1.75} />
      <h3 className="mt-2.5 text-[15px] font-semibold text-[#172B24]">
        Gagal Memuat Data
      </h3>
      <p className="mt-1 max-w-md text-sm text-[#718078]">
        {message || "Terjadi kendala saat mengambil data. Silakan coba lagi."}
      </p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="mt-4 fs-btn-secondary inline-flex items-center gap-2 px-4 py-2 text-sm"
        >
          <RefreshCw className="h-4 w-4 text-[#087F5B]" strokeWidth={1.75} />
          Coba Lagi
        </button>
      )}
    </div>
  );
}
