/**
 * Menyaring daftar opsi dropdown berdasarkan kata kunci pencarian (case-insensitive).
 */
export function filterSelectOptions(options = [], query = "") {
  const normalized = String(query || "").trim().toLowerCase();
  if (!normalized) return options;
  return options.filter((opt) =>
    String(opt?.label || "")
      .toLowerCase()
      .includes(normalized)
  );
}

/**
 * Menemukan indeks opsi berikutnya yang diawali karakter tertentu (melewati opsi disabled).
 */
export function findTypeaheadMatchIndex(options = [], char = "", startIndex = -1) {
  const needle = String(char || "").trim().toLowerCase();
  if (!needle || options.length === 0) return -1;

  for (let offset = 1; offset <= options.length; offset++) {
    const idx = (startIndex + offset + options.length) % options.length;
    const opt = options[idx];
    if (
      opt &&
      !opt.disabled &&
      String(opt.label || "").trim().toLowerCase().startsWith(needle)
    ) {
      return idx;
    }
  }
  return -1;
}
