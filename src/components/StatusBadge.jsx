const BADGE_MAP = {
  tersedia: {
    label: "Tersedia",
    className: "bg-[#DDF5E8] text-[#087F5B] border-[#B2E6CE]",
  },
  terbatas: {
    label: "Stok Terbatas",
    className: "bg-[#FEF5E4] text-[#9A5B0C] border-[#F3D7A0]",
  },
  aman: {
    label: "Stok Aman",
    className: "bg-[#DDF5E8] text-[#087F5B] border-[#B2E6CE]",
  },
  batch_aman: {
    label: "Aman",
    className: "bg-[#DDF5E8] text-[#087F5B] border-[#B2E6CE]",
  },
  menipis: {
    label: "Stok Menipis",
    className: "bg-[#FEF5E4] text-[#9A5B0C] border-[#F3D7A0]",
  },
  habis: {
    label: "Stok Habis",
    className: "bg-[#FDECEC] text-[#B9322D] border-[#F6C1BF]",
  },
  mendekati: {
    label: "Segera Kedaluwarsa",
    className: "bg-[#FEF5E4] text-[#9A5B0C] border-[#F3D7A0]",
  },
  kedaluwarsa: {
    label: "Kedaluwarsa",
    className: "bg-[#FDECEC] text-[#B9322D] border-[#F6C1BF]",
  },
  berhasil: {
    label: "Berhasil",
    className: "bg-[#DDF5E8] text-[#087F5B] border-[#B2E6CE]",
  },
  dibatalkan: {
    label: "Dibatalkan",
    className: "bg-[#FDECEC] text-[#B9322D] border-[#F6C1BF]",
  },
  nonaktif: {
    label: "Nonaktif",
    className: "bg-[#F1F6F2] text-[#5B6B62] border-[#D7E3DC]",
  },
  aktif: {
    label: "Aktif",
    className: "bg-[#DDF5E8] text-[#087F5B] border-[#B2E6CE]",
  },
  stok_masuk: {
    label: "Stok Masuk",
    className: "bg-[#DDF5E8] text-[#087F5B] border-[#B2E6CE]",
  },
  penjualan: {
    label: "Penjualan",
    className: "bg-[#E8F3FA] text-[#15618A] border-[#BCDCF0]",
  },
  pembatalan: {
    label: "Pembatalan",
    className: "bg-[#FEF5E4] text-[#9A5B0C] border-[#F3D7A0]",
  },
  pemusnahan: {
    label: "Pemusnahan",
    className: "bg-[#FDECEC] text-[#B9322D] border-[#F6C1BF]",
  },
  penyesuaian: {
    label: "Penyesuaian",
    className: "bg-[#F1F6F2] text-[#172B24] border-[#D7E3DC]",
  },
  buka: {
    label: "Shift Aktif",
    className: "bg-[#DDF5E8] text-[#087F5B] border-[#B2E6CE]",
  },
  menunggu_alasan: {
    label: "Butuh Alasan Selisih",
    className: "bg-[#FEF5E4] text-[#9A5B0C] border-[#F3D7A0]",
  },
  tutup: {
    label: "Shift Ditutup",
    className: "bg-[#F1F6F2] text-[#172B24] border-[#D7E3DC]",
  },
  sesuai: {
    label: "Sesuai",
    className: "bg-[#DDF5E8] text-[#087F5B] border-[#B2E6CE]",
  },
  kurang: {
    label: "Selisih Kurang",
    className: "bg-[#FDECEC] text-[#B9322D] border-[#F6C1BF]",
  },
  lebih: {
    label: "Selisih Lebih",
    className: "bg-[#FEF5E4] text-[#9A5B0C] border-[#F3D7A0]",
  },
  void: {
    label: "Void",
    className: "bg-[#FEF5E4] text-[#9A5B0C] border-[#F3D7A0]",
  },
  refund: {
    label: "Refund",
    className: "bg-[#FDECEC] text-[#B9322D] border-[#F6C1BF]",
  },
  kas_masuk: {
    label: "Kas Masuk",
    className: "bg-[#DDF5E8] text-[#087F5B] border-[#B2E6CE]",
  },
  kas_keluar: {
    label: "Kas Keluar",
    className: "bg-[#FEF5E4] text-[#9A5B0C] border-[#F3D7A0]",
  },
};

export default function StatusBadge({ variant, labelOverride }) {
  const cfg = BADGE_MAP[variant] || BADGE_MAP.aman;
  return (
    <span
      className={`inline-flex items-center rounded-[5px] border px-2 py-0.5 text-[11.5px] font-semibold whitespace-nowrap ${cfg.className}`}
    >
      {labelOverride || cfg.label}
    </span>
  );
}
