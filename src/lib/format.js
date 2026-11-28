export const EXPIRY_WARNING_DAYS = Number(
  process.env.EXPIRY_WARNING_DAYS || 7
);

/**
 * Format angka menjadi mata uang Rupiah Indonesia, contoh: Rp10.000
 */
export function formatRupiah(value) {
  const num = Number(value || 0);
  const formatted = new Intl.NumberFormat("id-ID", {
    maximumFractionDigits: 0,
  }).format(num);
  return `Rp${formatted}`;
}

/**
 * Format tanggal menjadi format Indonesia ringkas, contoh: 27 Nov 2026
 */
export function formatTanggal(value) {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";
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

  const exp = new Date(tanggalKedaluwarsa);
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
