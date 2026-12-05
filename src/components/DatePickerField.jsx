"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import { Calendar, ChevronLeft, ChevronRight } from "lucide-react";
import { formatTanggal, getLocalDateString, isValidIsoDate } from "@/lib/format";
import {
  CALENDAR_MONTHS,
  CALENDAR_WEEKDAYS,
  buildCalendarDays,
  isDateDisabled,
} from "@/lib/calendarCore";

function parseInitialView(value, min) {
  const fallback = isValidIsoDate(min) ? min : getLocalDateString();
  const base = isValidIsoDate(value) ? value : fallback;
  const [y, m] = base.split("-").map(Number);
  return { year: y, month: m - 1 };
}

export default function DatePickerField({
  id,
  value = "",
  onChange,
  placeholder = "Pilih tanggal",
  ariaLabel,
  title,
  min = "",
  max = "",
  disabled = false,
  required = false,
  error = false,
  clearable = true,
  size = "default",
  className = "",
}) {
  const triggerRef = useRef(null);
  const popupRef = useRef(null);

  const normalizedValue = isValidIsoDate(value) ? value : "";
  const [open, setOpen] = useState(false);
  const [viewMode, setViewMode] = useState("days"); // days | years
  const [view, setView] = useState(() => parseInitialView(normalizedValue, min));
  const [popupStyle, setPopupStyle] = useState(null);

  const todayIso = useMemo(() => getLocalDateString(), []);

  const updatePosition = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) return;
    const rect = trigger.getBoundingClientRect();
    const viewportHeight = window.innerHeight;
    const viewportWidth = window.innerWidth;
    const popupWidth = 284;
    const estHeight = 328;

    const spaceBelow = viewportHeight - rect.bottom;
    const spaceAbove = rect.top;
    const openUpward = spaceBelow < estHeight && spaceAbove > spaceBelow;
    const left = Math.max(
      12,
      Math.min(rect.left, viewportWidth - popupWidth - 12)
    );

    setPopupStyle({
      position: "fixed",
      left: `${left}px`,
      width: `${popupWidth}px`,
      top: openUpward ? "auto" : `${rect.bottom + 4}px`,
      bottom: openUpward ? `${viewportHeight - rect.top + 4}px` : "auto",
      zIndex: 90,
    });
  }, []);

  const openCalendar = useCallback(() => {
    if (disabled) return;
    setView(parseInitialView(normalizedValue, min));
    setViewMode("days");
    updatePosition();
    setOpen(true);
  }, [disabled, normalizedValue, min, updatePosition]);

  const closeCalendar = useCallback((returnFocus = false) => {
    setOpen(false);
    if (returnFocus) {
      triggerRef.current?.focus();
    }
  }, []);

  useEffect(() => {
    if (!open) return;

    function handlePointerDown(e) {
      if (
        triggerRef.current?.contains(e.target) ||
        popupRef.current?.contains(e.target)
      ) {
        return;
      }
      setOpen(false);
    }

    function handleKeyDown(e) {
      if (e.key === "Escape") {
        e.preventDefault();
        closeCalendar(true);
      }
    }

    function handleScroll(e) {
      if (popupRef.current?.contains(e.target)) return;
      updatePosition();
    }

    document.addEventListener("mousedown", handlePointerDown);
    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("scroll", handleScroll, true);
    window.addEventListener("resize", updatePosition);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("scroll", handleScroll, true);
      window.removeEventListener("resize", updatePosition);
    };
  }, [open, updatePosition, closeCalendar]);

  const calendarDays = useMemo(
    () => buildCalendarDays(view.year, view.month),
    [view.year, view.month]
  );

  const yearRange = useMemo(() => {
    const startYear = view.year - 5;
    return Array.from({ length: 12 }, (_, idx) => startYear + idx);
  }, [view.year]);

  function stepMonth(delta) {
    setView((prev) => {
      const nextDate = new Date(prev.year, prev.month + delta, 1);
      return { year: nextDate.getFullYear(), month: nextDate.getMonth() };
    });
  }

  function handleSelectDate(dateStr) {
    if (isDateDisabled(dateStr, min, max)) return;
    onChange?.(dateStr);
    closeCalendar(true);
  }

  function handleToday() {
    if (!isDateDisabled(todayIso, min, max)) {
      onChange?.(todayIso);
      closeCalendar(true);
    }
  }

  function handleClear() {
    onChange?.("");
    closeCalendar(true);
  }

  const sizeClasses =
    size === "compact" ? "fs-input-compact px-2.5" : "fs-input-form px-3.5";
  const todayAllowed = !isDateDisabled(todayIso, min, max);

  return (
    <div className={`relative ${className}`}>
      {required && (
        <input
          tabIndex={-1}
          aria-hidden="true"
          required
          value={normalizedValue}
          onChange={() => {}}
          className="pointer-events-none absolute bottom-0 left-0 h-px w-full opacity-0"
        />
      )}

      <button
        ref={triggerRef}
        id={id}
        type="button"
        aria-label={ariaLabel || placeholder}
        aria-expanded={open}
        aria-haspopup="dialog"
        title={title}
        disabled={disabled}
        data-open={open ? "true" : undefined}
        data-disabled={disabled ? "true" : undefined}
        onClick={() => (open ? closeCalendar(false) : openCalendar())}
        onKeyDown={(e) => {
          if (!disabled && (e.key === "ArrowDown" || e.key === "Enter" || e.key === " ")) {
            e.preventDefault();
            if (!open) openCalendar();
          }
        }}
        className={`fs-input fs-tabular flex w-full items-center justify-between gap-2 text-left ${sizeClasses} ${
          error ? "fs-input-error" : ""
        }`}
      >
        <span
          className={`truncate ${
            normalizedValue ? "text-[#172B24]" : "text-[#91A097]"
          }`}
        >
          {normalizedValue ? formatTanggal(normalizedValue) : placeholder}
        </span>
        <Calendar
          className={`h-3.5 w-3.5 shrink-0 transition-colors ${
            open ? "text-[#087F5B]" : "text-[#718078]"
          }`}
          strokeWidth={1.75}
        />
      </button>

      {open &&
        popupStyle &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            ref={popupRef}
            role="dialog"
            aria-label={ariaLabel || "Pilih tanggal"}
            style={popupStyle}
            className="fs-popover-enter rounded-[10px] border border-[#DCE8DF] bg-white p-3 shadow-[0_14px_34px_-8px_rgba(6,78,59,0.18)]"
          >
            {/* Header Month & Year Navigation */}
            <div className="flex items-center justify-between gap-1 pb-2.5 border-b border-[#E0EAE3]">
              <button
                type="button"
                onClick={() =>
                  viewMode === "years"
                    ? setView((v) => ({ ...v, year: v.year - 12 }))
                    : stepMonth(-1)
                }
                aria-label="Bulan sebelumnya"
                className="rounded-[6px] p-1.5 text-[#718078] hover:bg-[#F0F8F2] hover:text-[#172B24] transition-colors"
              >
                <ChevronLeft className="h-4 w-4" strokeWidth={1.75} />
              </button>

              <button
                type="button"
                onClick={() =>
                  setViewMode((prev) => (prev === "days" ? "years" : "days"))
                }
                className="rounded-[6px] px-2.5 py-1 text-[13px] font-semibold text-[#172B24] hover:bg-[#F0F8F2] hover:text-[#087F5B] transition-colors"
              >
                {viewMode === "years"
                  ? "Pilih Tahun"
                  : `${CALENDAR_MONTHS[view.month]} ${view.year}`}
              </button>

              <button
                type="button"
                onClick={() =>
                  viewMode === "years"
                    ? setView((v) => ({ ...v, year: v.year + 12 }))
                    : stepMonth(1)
                }
                aria-label="Bulan berikutnya"
                className="rounded-[6px] p-1.5 text-[#718078] hover:bg-[#F0F8F2] hover:text-[#172B24] transition-colors"
              >
                <ChevronRight className="h-4 w-4" strokeWidth={1.75} />
              </button>
            </div>

            {viewMode === "years" ? (
              <div className="mt-2.5 grid grid-cols-3 gap-1.5">
                {yearRange.map((yr) => {
                  const isCurrentYear = yr === view.year;
                  return (
                    <button
                      key={yr}
                      type="button"
                      onClick={() => {
                        setView((v) => ({ ...v, year: yr }));
                        setViewMode("days");
                      }}
                      className={`fs-tabular rounded-[6px] py-2 text-xs font-semibold transition-colors ${
                        isCurrentYear
                          ? "bg-[#087F5B] text-white"
                          : "text-[#172B24] hover:bg-[#F0F8F2]"
                      }`}
                    >
                      {yr}
                    </button>
                  );
                })}
              </div>
            ) : (
              <>
                {/* Weekday Header */}
                <div className="mt-2.5 grid grid-cols-7 gap-0.5 text-center">
                  {CALENDAR_WEEKDAYS.map((dayName) => (
                    <span
                      key={dayName}
                      className="py-1 text-[11px] font-semibold text-[#718078]"
                    >
                      {dayName}
                    </span>
                  ))}
                </div>

                {/* Days Grid */}
                <div className="mt-1 grid grid-cols-7 gap-0.5 fs-tabular">
                  {calendarDays.map((cell) => {
                    const isSelected = cell.dateStr === normalizedValue;
                    const isToday = cell.dateStr === todayIso;
                    const isOutOfBounds = isDateDisabled(cell.dateStr, min, max);

                    return (
                      <button
                        key={cell.dateStr}
                        type="button"
                        disabled={isOutOfBounds}
                        onClick={() => handleSelectDate(cell.dateStr)}
                        aria-label={formatTanggal(cell.dateStr)}
                        aria-pressed={isSelected}
                        className={`flex h-8 w-full items-center justify-center rounded-[6px] text-xs transition-colors ${
                          isSelected
                            ? "bg-[#087F5B] font-semibold text-white hover:bg-[#064E3B]"
                            : isOutOfBounds
                            ? "cursor-not-allowed text-[#B8C6BE] opacity-40"
                            : isToday
                            ? "bg-[#DDF5E8] font-semibold text-[#064E3B] ring-1 ring-inset ring-[#159B68]/35 hover:bg-[#C8EEDB]"
                            : cell.inMonth
                            ? "font-medium text-[#172B24] hover:bg-[#F0F8F2]"
                            : "text-[#A7B6AD] hover:bg-[#F0F8F2]"
                        }`}
                      >
                        {cell.day}
                      </button>
                    );
                  })}
                </div>
              </>
            )}

            {/* Footer Controls */}
            <div className="mt-2.5 flex items-center justify-between border-t border-[#E0EAE3] pt-2">
              <button
                type="button"
                disabled={!todayAllowed}
                onClick={handleToday}
                className="text-xs font-semibold text-[#087F5B] underline decoration-[#087F5B]/40 underline-offset-4 hover:text-[#064E3B] disabled:opacity-40 disabled:no-underline"
              >
                Hari Ini
              </button>
              {clearable && !required && normalizedValue && (
                <button
                  type="button"
                  onClick={handleClear}
                  className="text-xs font-medium text-[#718078] hover:text-[#B9322D] transition-colors"
                >
                  Hapus
                </button>
              )}
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
