"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { CheckCircle2, AlertCircle, AlertTriangle, Info, X } from "lucide-react";

const ToastContext = createContext(null);
const MAX_TOASTS = 4;
const TOAST_DURATION_MS = 4000;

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
  const timersRef = useRef(new Map());

  const dismiss = useCallback((id) => {
    const timer = timersRef.current.get(id);
    if (timer) {
      clearTimeout(timer);
      timersRef.current.delete(id);
    }
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback(
    (message, type = "info") => {
      const safeMessage = String(message || "").trim();
      if (!safeMessage) return;

      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => {
        const next = [...prev, { id, message: safeMessage, type }];
        if (next.length > MAX_TOASTS) {
          const removed = next.slice(0, next.length - MAX_TOASTS);
          for (const item of removed) {
            const oldTimer = timersRef.current.get(item.id);
            if (oldTimer) {
              clearTimeout(oldTimer);
              timersRef.current.delete(item.id);
            }
          }
          return next.slice(-MAX_TOASTS);
        }
        return next;
      });

      const timer = setTimeout(() => {
        timersRef.current.delete(id);
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, TOAST_DURATION_MS);
      timersRef.current.set(id, timer);
    },
    []
  );

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      for (const timer of timers.values()) {
        clearTimeout(timer);
      }
      timers.clear();
    };
  }, []);

  const contextValue = useMemo(() => ({ showToast }), [showToast]);

  return (
    <ToastContext.Provider value={contextValue}>
      {children}
      <div
        aria-live="polite"
        className="no-print fixed bottom-4 inset-x-4 sm:inset-x-auto sm:right-4 z-[70] flex flex-col gap-2 sm:w-full sm:max-w-sm pointer-events-none"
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
