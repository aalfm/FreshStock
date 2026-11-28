"use client";

import {
  createContext,
  useCallback,
  useContext,
  useState,
} from "react";
import { CheckCircle2, AlertCircle, AlertTriangle, Info, X } from "lucide-react";

const ToastContext = createContext(null);

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error("useToast harus digunakan di dalam ToastProvider.");
  }
  return ctx;
}

const STYLES = {
  success: {
    container: "bg-[#FFFFFF] border-[#27834A] text-[#1F2D23]",
    icon: "text-[#27834A]",
    Icon: CheckCircle2,
  },
  error: {
    container: "bg-[#FFFFFF] border-[#D84B45] text-[#1F2D23]",
    icon: "text-[#D84B45]",
    Icon: AlertCircle,
  },
  warning: {
    container: "bg-[#FFFFFF] border-[#D99122] text-[#1F2D23]",
    icon: "text-[#D99122]",
    Icon: AlertTriangle,
  },
  info: {
    container: "bg-[#FFFFFF] border-[#3D7DB8] text-[#1F2D23]",
    icon: "text-[#3D7DB8]",
    Icon: Info,
  },
};

export default function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const dismiss = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback(
    (message, type = "info") => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev, { id, message, type }]);
      setTimeout(() => {
        dismiss(id);
      }, 4000);
    },
    [dismiss]
  );

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      <div
        aria-live="polite"
        className="no-print fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none px-4 sm:px-0"
      >
        {toasts.map((t) => {
          const cfg = STYLES[t.type] || STYLES.info;
          const IconComp = cfg.Icon;
          return (
            <div
              key={t.id}
              role="status"
              className={`pointer-events-auto flex items-start gap-3 rounded-[12px] border border-l-4 px-4 py-3 shadow-sm ${cfg.container}`}
            >
              <IconComp className={`w-5 h-5 shrink-0 mt-0.5 ${cfg.icon}`} />
              <p className="text-sm font-medium flex-1 leading-snug">
                {t.message}
              </p>
              <button
                type="button"
                onClick={() => dismiss(t.id)}
                aria-label="Tutup notifikasi"
                className="text-[#68756B] hover:text-[#1F2D23] p-0.5 rounded"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}
