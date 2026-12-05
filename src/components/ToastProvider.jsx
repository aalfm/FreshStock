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
    container: "bg-white border-[#B2E6CE] border-l-[#159B68] text-[#172B24]",
    icon: "text-[#087F5B]",
    Icon: CheckCircle2,
  },
  error: {
    container: "bg-white border-[#F6C1BF] border-l-[#D84B45] text-[#172B24]",
    icon: "text-[#B9322D]",
    Icon: AlertCircle,
  },
  warning: {
    container: "bg-white border-[#F3D7A0] border-l-[#D98218] text-[#172B24]",
    icon: "text-[#9A5B0C]",
    Icon: AlertTriangle,
  },
  info: {
    container: "bg-white border-[#BCDCF0] border-l-[#15618A] text-[#172B24]",
    icon: "text-[#15618A]",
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

  const showToast = useCallback((message, type = "info") => {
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
  }, []);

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
              className={`fs-modal-enter pointer-events-auto flex items-start gap-3 rounded-[8px] border border-l-4 px-4 py-3 shadow-md ${cfg.container}`}
            >
              <IconComp
                className={`w-4 h-4 shrink-0 mt-0.5 ${cfg.icon}`}
                strokeWidth={1.75}
              />
              <p className="text-sm font-medium flex-1 leading-snug">
                {t.message}
              </p>
              <button
                type="button"
                onClick={() => dismiss(t.id)}
                aria-label="Tutup notifikasi"
                className="text-[#718078] hover:text-[#172B24] p-0.5 rounded transition-colors"
              >
                <X className="w-4 h-4" strokeWidth={1.75} />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}
