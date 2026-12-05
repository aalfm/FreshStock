"use client";

import { useId, useRef, useState } from "react";
import { FileText, Upload, X } from "lucide-react";

function formatFileSize(bytes) {
  const num = Number(bytes) || 0;
  if (num < 1024) return `${num} B`;
  if (num < 1024 * 1024) return `${(num / 1024).toFixed(1)} KB`;
  return `${(num / (1024 * 1024)).toFixed(2)} MB`;
}

export default function FileUploadField({
  id,
  label,
  accept = ".png,.jpg,.jpeg,.webp",
  acceptedFormatsText = "PNG, JPG, atau WEBP (maks. 2 MB)",
  maxSizeBytes = 2 * 1024 * 1024,
  value = null,
  onChange,
  error = "",
  disabled = false,
  className = "",
}) {
  const generatedId = useId();
  const inputId = id || `fs-file-${generatedId}`;
  const inputRef = useRef(null);

  const [dragActive, setDragActive] = useState(false);
  const [localError, setLocalError] = useState("");

  const displayError = error || localError;

  function validateAndEmit(file) {
    setLocalError("");
    if (!file) {
      onChange?.(null);
      return;
    }

    if (accept) {
      const allowedList = accept
        .split(",")
        .map((s) => s.trim().toLowerCase())
        .filter(Boolean);
      const lowerName = file.name.toLowerCase();
      const lowerMime = String(file.type || "").toLowerCase();
      const matches = allowedList.some((rule) => {
        if (rule.startsWith(".")) return lowerName.endsWith(rule);
        if (rule.endsWith("/*")) {
          return lowerMime.startsWith(rule.slice(0, -1));
        }
        return lowerMime === rule;
      });
      if (!matches) {
        setLocalError(`Format berkas tidak didukung. Gunakan ${acceptedFormatsText}.`);
        return;
      }
    }

    if (maxSizeBytes && file.size > maxSizeBytes) {
      setLocalError(
        `Ukuran berkas melebihi batas maksimum ${formatFileSize(maxSizeBytes)}.`
      );
      return;
    }

    onChange?.(file);
  }

  function handleClear() {
    setLocalError("");
    if (inputRef.current) {
      inputRef.current.value = "";
    }
    onChange?.(null);
  }

  return (
    <div className={className}>
      {label && (
        <label
          htmlFor={inputId}
          className="mb-1.5 block text-[13px] font-semibold text-[#172B24]"
        >
          {label}
        </label>
      )}

      <input
        ref={inputRef}
        id={inputId}
        type="file"
        accept={accept}
        disabled={disabled}
        onChange={(e) => validateAndEmit(e.target.files?.[0] || null)}
        className="sr-only"
      />

      {value ? (
        <div
          className={`flex items-center justify-between gap-3 rounded-[8px] border bg-white px-3.5 py-2.5 ${
            displayError ? "border-[#D84B45]" : "border-[#DCE8DF]"
          }`}
        >
          <div className="flex min-w-0 items-center gap-2.5">
            <FileText
              className="h-4 w-4 shrink-0 text-[#087F5B]"
              strokeWidth={1.75}
            />
            <div className="min-w-0">
              <p className="truncate text-[13px] font-semibold text-[#172B24]">
                {value.name}
              </p>
              <p className="fs-tabular text-[11.5px] text-[#718078]">
                {formatFileSize(value.size)}
              </p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              disabled={disabled}
              onClick={() => inputRef.current?.click()}
              className="fs-link text-xs disabled:opacity-50"
            >
              Ganti
            </button>
            <button
              type="button"
              disabled={disabled}
              onClick={handleClear}
              aria-label="Hapus berkas"
              className="rounded-[6px] p-1 text-[#718078] hover:bg-[#FDECEC] hover:text-[#B9322D] transition-colors disabled:opacity-50"
            >
              <X className="h-3.5 w-3.5" strokeWidth={1.75} />
            </button>
          </div>
        </div>
      ) : (
        <div
          role="button"
          tabIndex={disabled ? -1 : 0}
          aria-disabled={disabled}
          onClick={() => {
            if (!disabled) inputRef.current?.click();
          }}
          onKeyDown={(e) => {
            if (!disabled && (e.key === "Enter" || e.key === " ")) {
              e.preventDefault();
              inputRef.current?.click();
            }
          }}
          onDragOver={(e) => {
            if (disabled) return;
            e.preventDefault();
            setDragActive(true);
          }}
          onDragLeave={() => setDragActive(false)}
          onDrop={(e) => {
            if (disabled) return;
            e.preventDefault();
            setDragActive(false);
            validateAndEmit(e.dataTransfer.files?.[0] || null);
          }}
          className={`flex cursor-pointer flex-col items-start justify-center rounded-[8px] border border-dashed px-4 py-3 text-left transition-colors focus-visible:outline-2 focus-visible:outline-[#159B68] ${
            disabled
              ? "cursor-not-allowed border-[#DCE8DF] bg-[#F1F6F2] opacity-75"
              : displayError
              ? "border-[#D84B45] bg-[#FDECEC]/30"
              : dragActive
              ? "border-[#159B68] bg-[#DDF5E8]/45"
              : "border-[#C5D9CC] bg-white hover:border-[#159B68] hover:bg-[#F7FAF6]"
          }`}
        >
          <div className="flex items-center gap-2 text-[13px] font-medium text-[#172B24]">
            <Upload
              className="h-4 w-4 shrink-0 text-[#087F5B]"
              strokeWidth={1.75}
            />
            <span>
              <span className="font-semibold text-[#087F5B]">Pilih berkas</span>{" "}
              atau seret ke area ini
            </span>
          </div>
          <p className="mt-1 text-[11.5px] text-[#718078]">
            {acceptedFormatsText}
          </p>
        </div>
      )}

      {displayError && (
        <p role="alert" className="mt-1.5 text-xs font-medium text-[#B9322D]">
          {displayError}
        </p>
      )}
    </div>
  );
}
