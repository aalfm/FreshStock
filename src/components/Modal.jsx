"use client";

import { useEffect } from "react";
import { X } from "lucide-react";

export default function Modal({
  open,
  title,
  onClose,
  children,
  maxWidthClass = "max-w-lg",
  zIndexClass = "z-50",
  preventClose = false,
  overlayClassName = "",
  cardClassName = "",
}) {
  useEffect(() => {
    if (!open) return;
    function handleKeyDown(e) {
      if (e.key === "Escape" && !preventClose) {
        onClose?.();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, onClose, preventClose]);

  if (!open) return null;

  return (
    <div
      className={`fixed inset-0 ${zIndexClass} flex items-center justify-center bg-[#043629]/40 backdrop-blur-[2px] p-4 ${overlayClassName}`}
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={(e) => {
        if (e.target === e.currentTarget && !preventClose) {
          onClose?.();
        }
      }}
    >
      <div
        className={`fs-modal-enter w-full ${maxWidthClass} rounded-[12px] border border-[#E0EAE3] bg-white p-6 shadow-lg max-h-[90vh] overflow-y-auto ${cardClassName}`}
      >
        <div className="flex items-center justify-between gap-3 pb-3.5 border-b border-[#E0EAE3]">
          <h2 className="text-[17px] font-bold tracking-[-0.01em] text-[#172B24]">
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            disabled={preventClose}
            aria-label={`Tutup ${title}`}
            className="no-print rounded-[6px] p-1.5 text-[#718078] hover:bg-[#F1F6F2] hover:text-[#172B24] transition-colors disabled:opacity-50"
          >
            <X className="h-4 w-4" strokeWidth={1.75} />
          </button>
        </div>
        <div className="mt-4">{children}</div>
      </div>
    </div>
  );
}
