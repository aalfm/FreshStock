const parsedWarningDays = Number(process.env.EXPIRY_WARNING_DAYS);
export const EXPIRY_WARNING_DAYS =
  Number.isFinite(parsedWarningDays) && parsedWarningDays >= 0
    ? parsedWarningDays
    : 7;

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Memvalidasi string tanggal berformat YYYY-MM-DD dan merupakan tanggal kalender yang sah
 * (menolak tanggal tidak valid seperti 2026-02-31).
 */
export function isValidIsoDate(value) {
  if (typeof value !== "string" || !ISO_DATE_RE.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(year, month - 1, day);
  return (
    date.getFullYear() === year &&
    date.getMonth() === month - 1 &&
    date.getDate() === day
  );
}

/**
 * Mengembalikan string tanggal lokal berformat YYYY-MM-DD tanpa pergeseran UTC.
 */
export function getLocalDateString(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function parseDateValue(value) {
  if (!value) return null;
  if (typeof value === "string" && ISO_DATE_RE.test(value)) {
    if (!isValidIsoDate(value)) return null;
    const [year, month, day] = value.split("-").map(Number);
    return new Date(year, month - 1, day);
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date;
}

/**
 * Format angka menjadi mata uang Rupiah Indonesia, contoh: Rp10.000
 */
export function formatRupiah(value) {
  const parsed = Number(value);
  const num = Number.isFinite(parsed) ? parsed : 0;
  const formatted = new Intl.NumberFormat("id-ID", {
    maximumFractionDigits: 0,
  }).format(num);
  return `Rp${formatted}`;
}

/**
 * Format tanggal menjadi format Indonesia ringkas, contoh: 27 Nov 2026
 */
export function formatTanggal(value) {
  const date = parseDateValue(value);
  if (!date) return "-";
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
}

/**
 * Format tanggal dan waktu transaksi, contoh: 27 Nov 2026, 22:30
 */
export function formatTanggalWaktu(value) {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

/**
 * Format nomor transaksi yang konsisten dan mudah dibaca, contoh: TRX-0001
 */
export function formatNoTransaksi(id) {
  return `TRX-${String(id).padStart(4, "0")}`;
}

/**
 * Menentukan status batch berdasarkan tanggal kedaluwarsa relatif terhadap hari ini.
 */
export function getBatchExpiryStatus(
  tanggalKedaluwarsa,
  warningDays = EXPIRY_WARNING_DAYS
) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const exp = parseDateValue(tanggalKedaluwarsa);
  if (!exp) {
    return { code: "aman", label: "Aman", diffDays: 0 };
  }
  exp.setHours(0, 0, 0, 0);

  const diffDays = Math.round((exp - today) / (1000 * 60 * 60 * 24));
  if (diffDays < 0) {
    return { code: "kedaluwarsa", label: "Kedaluwarsa", diffDays };
  }
  if (diffDays <= warningDays) {
    return {
      code: "mendekati",
      label: "Segera Kedaluwarsa",
      diffDays,
    };
  }
  return { code: "aman", label: "Aman", diffDays };
}

/**
 * Menentukan status ketersediaan produk di katalog publik berdasarkan stok layak jual
 * (batch aktif non-kedaluwarsa, selaras dengan alokasi FEFO POS) dan batas minimum.
 */
export function getPublicAvailabilityStatus(sellableStock, minStock = 0) {
  const stock = Number(sellableStock) || 0;
  const min = Number(minStock) || 0;
  if (stock <= 0) {
    return { code: "habis", label: "Stok Habis" };
  }
  if (stock <= min) {
    return { code: "terbatas", label: "Stok Terbatas" };
  }
  return { code: "tersedia", label: "Tersedia" };
}

/**
 * Mengekstrak ID transaksi numerik jika input pencarian berupa nomor struk atau ID persis
 * (misalnya "TRX-0012", "trx-12", atau "12"). Mengembalikan null untuk pencarian teks lain.
 */
export function parseExactTransactionId(rawSearch) {
  const trimmed = String(rawSearch ?? "").trim();
  if (!trimmed) return null;
  const match = trimmed.match(/^(?:TRX-)?0*([1-9]\d*)$/i);
  if (!match) return null;
  const parsed = Number(match[1]);
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : null;
}

/**
 * Memotong array item sesuai halaman dan menghasilkan metadata pagination
 * yang kompatibel dengan komponen Pagination.
 */
export function paginateItems(items, page = 1, limit = 12) {
  const list = Array.isArray(items) ? items : [];
  const safeLimit = Math.max(1, Math.floor(Number(limit) || 12));
  const total = list.length;
  const total_pages = Math.max(1, Math.ceil(total / safeLimit));
  const safePage = Math.min(Math.max(1, Math.floor(Number(page) || 1)), total_pages);
  const offset = (safePage - 1) * safeLimit;
  return {
    items: list.slice(offset, offset + safeLimit),
    pagination: {
      page: safePage,
      limit: safeLimit,
      total,
      total_pages,
    },
  };
}

export const INDONESIAN_PHONE_REGEX = /^(?:08|\+628)\d{8,11}$/;

/**
 * Memvalidasi nomor HP Indonesia (opsional jika kosong, atau diawali 08 / +628
 * dengan panjang 10–13 digit lokal).
 */
export function validateIndonesianPhoneNumber(rawPhone) {
  const trimmed = String(rawPhone ?? "").trim();
  if (!trimmed) {
    return { valid: true, value: null, error: null };
  }
  if (!INDONESIAN_PHONE_REGEX.test(trimmed)) {
    return {
      valid: false,
      value: trimmed,
      error:
        "Nomor HP harus diawali 08 (10–13 digit) atau +628 (12–15 karakter) dan hanya berisi angka.",
    };
  }
  return { valid: true, value: trimmed, error: null };
}
