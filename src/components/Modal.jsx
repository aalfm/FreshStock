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
      className={`fixed inset-0 ${zIndexClass} flex items-center justify-center bg-black/40 p-4 ${overlayClassName}`}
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
        className={`w-full ${maxWidthClass} rounded-[16px] border border-[#E4EAE2] bg-white p-6 shadow-md max-h-[90vh] overflow-y-auto ${cardClassName}`}
      >
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-lg font-semibold text-[#1F2D23]">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            disabled={preventClose}
            aria-label={`Tutup ${title}`}
            className="no-print rounded-lg p-1 text-[#68756B] hover:bg-[#F7F9F5] hover:text-[#1F2D23] disabled:opacity-50"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="mt-4">{children}</div>
      </div>
    </div>
  );
}
