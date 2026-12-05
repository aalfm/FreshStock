export const CALENDAR_WEEKDAYS = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];

export const CALENDAR_MONTHS = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
];

function pad2(n) {
  return String(n).padStart(2, "0");
}

export function toIsoDate(year, monthIndex, day) {
  const d = new Date(year, monthIndex, day);
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

/**
 * Menghasilkan grid kalender Senin–Minggu untuk bulan (0-11) dan tahun tertentu.
 */
export function buildCalendarDays(year, monthIndex) {
  const firstDay = new Date(year, monthIndex, 1);
  // Konversi Minggu=0..Sabtu=6 menjadi Senin=0..Minggu=6
  const startOffset = (firstDay.getDay() + 6) % 7;
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const totalCells = startOffset + daysInMonth > 35 ? 42 : 35;

  const cells = [];
  for (let i = 0; i < totalCells; i++) {
    const dayNum = i - startOffset + 1;
    const cellDate = new Date(year, monthIndex, dayNum);
    const cellYear = cellDate.getFullYear();
    const cellMonth = cellDate.getMonth();
    const cellDay = cellDate.getDate();
    cells.push({
      dateStr: `${cellYear}-${pad2(cellMonth + 1)}-${pad2(cellDay)}`,
      day: cellDay,
      inMonth: cellYear === year && cellMonth === monthIndex,
    });
  }
  return cells;
}

export function isDateDisabled(dateStr, min, max) {
  if (min && dateStr < min) return true;
  if (max && dateStr > max) return true;
  return false;
}
