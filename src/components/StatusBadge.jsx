import {
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Clock,
} from "lucide-react";

const BADGE_MAP = {
  aman: {
    label: "Stok Aman",
    className: "bg-[#EAF4E8] text-[#27834A] border-[#C6E3C2]",
    Icon: CheckCircle2,
  },
  batch_aman: {
    label: "Aman",
    className: "bg-[#EAF4E8] text-[#27834A] border-[#C6E3C2]",
    Icon: CheckCircle2,
  },
  menipis: {
    label: "Stok Menipis",
    className: "bg-[#FEF6E7] text-[#B87410] border-[#F6DFB3]",
    Icon: AlertTriangle,
  },
  habis: {
    label: "Stok Habis",
    className: "bg-[#FDECEC] text-[#D84B45] border-[#F6C5C3]",
    Icon: XCircle,
  },
  mendekati: {
    label: "Segera Kedaluwarsa",
    className: "bg-[#FEF6E7] text-[#B87410] border-[#F6DFB3]",
    Icon: Clock,
  },
  kedaluwarsa: {
    label: "Kedaluwarsa",
    className: "bg-[#FDECEC] text-[#D84B45] border-[#F6C5C3]",
    Icon: XCircle,
  },
  berhasil: {
    label: "Berhasil",
    className: "bg-[#EAF4E8] text-[#27834A] border-[#C6E3C2]",
    Icon: CheckCircle2,
  },
  dibatalkan: {
    label: "Dibatalkan",
    className: "bg-[#FDECEC] text-[#D84B45] border-[#F6C5C3]",
    Icon: XCircle,
  },
  nonaktif: {
    label: "Nonaktif",
    className: "bg-[#F2F4F1] text-[#68756B] border-[#E4EAE2]",
    Icon: XCircle,
  },
  aktif: {
    label: "Aktif",
    className: "bg-[#EAF4E8] text-[#27834A] border-[#C6E3C2]",
    Icon: CheckCircle2,
  },
  stok_masuk: {
    label: "Stok Masuk",
    className: "bg-[#EAF4E8] text-[#27834A] border-[#C6E3C2]",
    Icon: CheckCircle2,
  },
  penjualan: {
    label: "Penjualan",
    className: "bg-[#EDF4FB] text-[#3D7DB8] border-[#C3DCF2]",
    Icon: CheckCircle2,
  },
  pembatalan: {
    label: "Pembatalan",
    className: "bg-[#FEF6E7] text-[#B87410] border-[#F6DFB3]",
    Icon: AlertTriangle,
  },
  pemusnahan: {
    label: "Pemusnahan",
    className: "bg-[#FDECEC] text-[#D84B45] border-[#F6C5C3]",
    Icon: XCircle,
  },
  penyesuaian: {
    label: "Penyesuaian",
    className: "bg-[#F2F4F1] text-[#1F2D23] border-[#E4EAE2]",
    Icon: Clock,
  },
};

export default function StatusBadge({ variant, labelOverride }) {
  const cfg = BADGE_MAP[variant] || BADGE_MAP.aman;
  const IconComp = cfg.Icon;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap ${cfg.className}`}
    >
      <IconComp className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>{labelOverride || cfg.label}</span>
    </span>
  );
}
