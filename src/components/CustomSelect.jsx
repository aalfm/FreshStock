"use client";

import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown, Search, X } from "lucide-react";
import { filterSelectOptions, findTypeaheadMatchIndex } from "@/lib/selectCore";

export default function CustomSelect({
  id,
  name,
  value,
  defaultValue = "",
  onChange,
  options = [],
  placeholder = "Pilih opsi",
  ariaLabel,
  disabled = false,
  required = false,
  clearable = false,
  searchable = false,
  searchPlaceholder = "Cari...",
  error = false,
  size = "default",
  className = "",
}) {
  const autoId = useId();
  const listboxId = `fs-listbox-${autoId}`;
  const triggerRef = useRef(null);
  const menuRef = useRef(null);
  const searchInputRef = useRef(null);
  const suppressClickRef = useRef(false);
  const suppressTimerRef = useRef(null);

  const armClickSuppress = useCallback(() => {
    suppressClickRef.current = true;
    if (suppressTimerRef.current) clearTimeout(suppressTimerRef.current);
    suppressTimerRef.current = setTimeout(() => {
      suppressClickRef.current = false;
    }, 250);
  }, []);

  useEffect(() => {
    return () => {
      if (suppressTimerRef.current) clearTimeout(suppressTimerRef.current);
    };
  }, []);

  const isControlled = value !== undefined;
  const [internalValue, setInternalValue] = useState(() =>
    String(defaultValue ?? "")
  );
  const currentValue = isControlled
    ? String(value ?? "")
    : String(internalValue ?? "");

  const [open, setOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [highlightedIndex, setHighlightedIndex] = useState(-1);
  const [menuStyle, setMenuStyle] = useState(null);

  const isOpen = open && !disabled;

  const selectedOption = useMemo(
    () => options.find((opt) => String(opt.value) === currentValue) || null,
    [options, currentValue]
  );

  const filteredOptions = useMemo(
    () => (searchable ? filterSelectOptions(options, searchQuery) : options),
    [options, searchable, searchQuery]
  );

  const emitChange = useCallback(
    (nextVal) => {
      if (!isControlled) {
        setInternalValue(nextVal);
      }
      onChange?.(nextVal);
    },
    [isControlled, onChange]
  );

  const updatePosition = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) return false;
    const rect = trigger.getBoundingClientRect();
    const viewportHeight = window.innerHeight;
    const viewportWidth = window.innerWidth;

    // Tutup otomatis jika trigger sudah tergulung keluar dari viewport
    if (rect.bottom < 0 || rect.top > viewportHeight) {
      return false;
    }

    const searchExtra = searchable ? 46 : 0;
    const estHeight = Math.min(
      268 + searchExtra,
      Math.max(88 + searchExtra, options.length * 36 + 12 + searchExtra)
    );
    const spaceBelow = viewportHeight - rect.bottom;
    const spaceAbove = rect.top;
    const openUpward = spaceBelow < estHeight && spaceAbove > spaceBelow;

    const menuWidth = Math.min(Math.max(rect.width, 160), viewportWidth - 24);
    const left = Math.max(
      12,
      Math.min(rect.left, viewportWidth - menuWidth - 12)
    );

    setMenuStyle({
      position: "fixed",
      left: `${left}px`,
      width: `${menuWidth}px`,
      top: openUpward ? "auto" : `${rect.bottom + 4}px`,
      bottom: openUpward ? `${viewportHeight - rect.top + 4}px` : "auto",
      zIndex: 90,
    });
    return true;
  }, [options.length, searchable]);

  const openMenu = useCallback(() => {
    if (disabled) return;
    setSearchQuery("");
    const selectedIdx = options.findIndex(
      (opt) => String(opt.value) === currentValue && !opt.disabled
    );
    const firstEnabledIdx = options.findIndex((opt) => !opt.disabled);
    setHighlightedIndex(selectedIdx >= 0 ? selectedIdx : firstEnabledIdx);
    updatePosition();
    setOpen(true);
  }, [disabled, options, currentValue, updatePosition]);

  const closeMenu = useCallback((returnFocus = false) => {
    setOpen(false);
    setSearchQuery("");
    if (returnFocus) {
      requestAnimationFrame(() => {
        triggerRef.current?.focus();
      });
    }
  }, []);

  const selectOption = useCallback(
    (opt) => {
      if (!opt || opt.disabled) return;
      emitChange(String(opt.value));
      closeMenu(true);
    },
    [emitChange, closeMenu]
  );

  useEffect(() => {
    if (!isOpen) return;

    if (searchable) {
      const raf = requestAnimationFrame(() => {
        searchInputRef.current?.focus();
      });
      return () => cancelAnimationFrame(raf);
    }
  }, [isOpen, searchable]);

  useEffect(() => {
    if (!isOpen) return;

    function handlePointerDown(e) {
      const target = e.target;
      if (
        triggerRef.current?.contains(target) ||
        menuRef.current?.contains(target)
      ) {
        return;
      }
      setOpen(false);
      setSearchQuery("");
    }

    function handleScroll(e) {
      if (menuRef.current?.contains(e.target)) return;
      const visible = updatePosition();
      if (!visible) {
        setOpen(false);
        setSearchQuery("");
      }
    }

    function handleResize() {
      updatePosition();
    }

    document.addEventListener("mousedown", handlePointerDown);
    window.addEventListener("scroll", handleScroll, true);
    window.addEventListener("resize", handleResize);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      window.removeEventListener("scroll", handleScroll, true);
      window.removeEventListener("resize", handleResize);
    };
  }, [isOpen, updatePosition]);

  useEffect(() => {
    if (!isOpen || highlightedIndex < 0) return;
    const item = menuRef.current?.querySelector(
      `[data-option-index="${highlightedIndex}"]`
    );
    item?.scrollIntoView?.({ block: "nearest" });
  }, [isOpen, highlightedIndex]);

  function moveHighlight(step) {
    if (filteredOptions.length === 0) return;
    let idx = highlightedIndex;
    for (let i = 0; i < filteredOptions.length; i++) {
      idx = (idx + step + filteredOptions.length) % filteredOptions.length;
      if (!filteredOptions[idx].disabled) {
        setHighlightedIndex(idx);
        return;
      }
    }
  }

  function handleKeyboardNav(e, allowTypeahead = false) {
    if (disabled) return;
    if (!isOpen) {
      if (
        e.key === "ArrowDown" ||
        e.key === "ArrowUp" ||
        e.key === "Enter" ||
        e.key === " "
      ) {
        e.preventDefault();
        e.stopPropagation();
        if (e.key === "Enter" || e.key === " ") {
          armClickSuppress();
        }
        openMenu();
      }
      return;
    }

    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      closeMenu(true);
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      moveHighlight(1);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      moveHighlight(-1);
    } else if (e.key === "Home" && !searchable) {
      e.preventDefault();
      const first = filteredOptions.findIndex((o) => !o.disabled);
      if (first >= 0) setHighlightedIndex(first);
    } else if (e.key === "End" && !searchable) {
      e.preventDefault();
      for (let i = filteredOptions.length - 1; i >= 0; i--) {
        if (!filteredOptions[i].disabled) {
          setHighlightedIndex(i);
          break;
        }
      }
    } else if (e.key === "Enter" || (e.key === " " && !searchable)) {
      e.preventDefault();
      e.stopPropagation();
      armClickSuppress();
      const target =
        highlightedIndex >= 0 && filteredOptions[highlightedIndex]
          ? filteredOptions[highlightedIndex]
          : filteredOptions.find((o) => !o.disabled);
      if (target) {
        selectOption(target);
      }
    } else if (e.key === "Tab") {
      setOpen(false);
      setSearchQuery("");
    } else if (
      allowTypeahead &&
      e.key.length === 1 &&
      !e.ctrlKey &&
      !e.metaKey &&
      !e.altKey
    ) {
      const nextIdx = findTypeaheadMatchIndex(
        filteredOptions,
        e.key,
        highlightedIndex
      );
      if (nextIdx >= 0) {
        setHighlightedIndex(nextIdx);
      }
    }
  }

  const showClearBtn = Boolean(
    clearable && !required && currentValue !== "" && !disabled
  );
  const sizeClasses =
    size === "compact"
      ? `fs-input-compact ${showClearBtn ? "pl-2.5 pr-12" : "px-2.5"}`
      : `fs-input-form ${showClearBtn ? "pl-3.5 pr-14" : "px-3.5"}`;
  const errorText = typeof error === "string" && error.length > 0 ? error : "";

  return (
    <div className={`relative ${className}`}>
      {(name || required) && (
        <input
          type="text"
          name={name}
          tabIndex={-1}
          aria-hidden="true"
          required={required}
          value={currentValue}
          onChange={() => {}}
          className="pointer-events-none absolute bottom-0 left-0 h-px w-full opacity-0"
        />
      )}

      <div className="relative flex items-center">
        <button
          ref={triggerRef}
          id={id}
          type="button"
          role="combobox"
          aria-label={ariaLabel}
          aria-expanded={isOpen}
          aria-haspopup="listbox"
          aria-controls={isOpen ? listboxId : undefined}
          aria-invalid={error ? "true" : undefined}
          disabled={disabled}
          data-open={isOpen ? "true" : undefined}
          data-disabled={disabled ? "true" : undefined}
          onClick={() => {
            if (suppressClickRef.current) {
              suppressClickRef.current = false;
              return;
            }
            if (isOpen) {
              closeMenu(false);
            } else {
              openMenu();
            }
          }}
          onKeyDown={(e) => handleKeyboardNav(e, !searchable)}
          className={`fs-input flex w-full items-center justify-between gap-2 text-left ${sizeClasses} ${
            error ? "fs-input-error" : ""
          }`}
        >
          <span
            className={`truncate ${
              selectedOption ? "text-[#172B24]" : "text-[#91A097]"
            }`}
          >
            {selectedOption ? selectedOption.label : placeholder}
          </span>
          <ChevronDown
            className={`h-3.5 w-3.5 shrink-0 text-[#718078] transition-transform duration-150 ${
              isOpen ? "rotate-180 text-[#087F5B]" : ""
            }`}
            strokeWidth={1.75}
          />
        </button>

        {showClearBtn && (
          <button
            type="button"
            onClick={() => {
              emitChange("");
              triggerRef.current?.focus();
            }}
            aria-label="Hapus pilihan"
            className="absolute right-7 top-1/2 -translate-y-1/2 rounded-[4px] p-0.5 text-[#718078] hover:bg-[#F0F8F2] hover:text-[#172B24] transition-colors"
          >
            <X className="h-3.5 w-3.5" strokeWidth={1.75} />
          </button>
        )}
      </div>

      {errorText && (
        <p role="alert" className="mt-1 text-xs font-medium text-[#B9322D]">
          {errorText}
        </p>
      )}

      {isOpen &&
        menuStyle &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            ref={menuRef}
            style={menuStyle}
            onKeyDown={(e) => handleKeyboardNav(e, false)}
            className="fs-popover-enter overflow-hidden rounded-[10px] border border-[#DCE8DF] bg-white shadow-[0_12px_30px_-8px_rgba(6,78,59,0.16)]"
          >
            {searchable && (
              <div className="border-b border-[#E0EAE3] p-1.5">
                <div className="relative">
                  <Search
                    className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#718078]"
                    strokeWidth={1.75}
                  />
                  <input
                    ref={searchInputRef}
                    type="text"
                    value={searchQuery}
                    onChange={(e) => {
                      setSearchQuery(e.target.value);
                      setHighlightedIndex(0);
                    }}
                    placeholder={searchPlaceholder}
                    className="fs-input h-8 w-full pl-8 pr-2.5 text-xs"
                  />
                </div>
              </div>
            )}

            <div
              id={listboxId}
              role="listbox"
              aria-label={ariaLabel || placeholder}
              className="max-h-60 space-y-0.5 overflow-y-auto p-1"
            >
              {filteredOptions.length === 0 ? (
                <p className="px-3 py-2 text-xs text-[#718078]">
                  {searchable && searchQuery.trim()
                    ? "Tidak ada opsi yang cocok."
                    : "Tidak ada opsi tersedia."}
                </p>
              ) : (
                filteredOptions.map((opt, index) => {
                  const optVal = String(opt.value);
                  const isSelected = optVal === currentValue;
                  const isHighlighted = index === highlightedIndex;
                  return (
                    <button
                      key={`${optVal}-${index}`}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      disabled={opt.disabled}
                      data-option-index={index}
                      onMouseEnter={() => {
                        if (!opt.disabled) setHighlightedIndex(index);
                      }}
                      onClick={() => selectOption(opt)}
                      className={`flex min-h-[34px] w-full items-center justify-between gap-2 rounded-[6px] px-3 py-1.5 text-left text-[13px] leading-snug transition-colors ${
                        opt.disabled
                          ? "cursor-not-allowed text-[#91A097] opacity-60"
                          : isSelected
                          ? "bg-[#E2F4E8] font-semibold text-[#087F5B]"
                          : isHighlighted
                          ? "bg-[#F0F8F2] text-[#172B24]"
                          : "text-[#172B24] hover:bg-[#F0F8F2]"
                      }`}
                    >
                      <span className="min-w-0 break-words">{opt.label}</span>
                      {isSelected && (
                        <Check
                          className="h-3.5 w-3.5 shrink-0 text-[#087F5B]"
                          strokeWidth={2}
                        />
                      )}
                    </button>
                  );
                })
              )}
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
