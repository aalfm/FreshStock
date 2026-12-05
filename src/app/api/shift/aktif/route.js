import { NextResponse } from "next/server";
import { query } from "@/lib/db";
import { requireAuth } from "@/lib/auth";

export async function GET() {
  const { error, session } = await requireAuth(["kasir"]);
  if (error) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }

  try {
    const shiftRes = await query(
      `SELECT
         s.id_shift,
         s.id_pengguna,
         pgn.username,
         pgn.nama_lengkap AS nama_kasir,
         s.opening_cash,
         s.opened_at,
         s.status,
         s.actual_cash_locked,
         s.actual_cash_locked_at,
         s.actual_cash,
         s.cash_sales,
         s.non_cash_sales,
         s.total_cash_in,
         s.total_cash_out,
         s.expected_cash,
         s.cash_variance,
         s.reconciliation_status,
         s.closing_notes,
         s.is_locked
       FROM shift_kasir s
       JOIN pengguna pgn ON pgn.id_pengguna = s.id_pengguna
       WHERE s.id_pengguna = $1
         AND s.status IN ('buka', 'menunggu_alasan')
       ORDER BY s.opened_at DESC
       LIMIT 1`,
      [session.id_pengguna]
    );

    if (shiftRes.rowCount === 0) {
      return NextResponse.json({ data: null });
    }

    const row = shiftRes.rows[0];
    const statsRes = await query(
      `SELECT
         COUNT(*) FILTER (WHERE status = 'berhasil')::int AS jumlah_transaksi,
         COUNT(*) FILTER (WHERE status = 'berhasil' AND metode_pembayaran = 'Tunai')::int AS jumlah_tunai,
         COUNT(*) FILTER (WHERE status = 'berhasil' AND metode_pembayaran <> 'Tunai')::int AS jumlah_non_tunai,
         COUNT(*) FILTER (WHERE status = 'dibatalkan')::int AS jumlah_dibatalkan
       FROM transaksi
       WHERE id_shift = $1`,
      [row.id_shift]
    );

    const movementsRes = await query(
      `SELECT id_kas, jenis, nominal, keterangan, created_at
       FROM pergerakan_kas_shift
       WHERE id_shift = $1
       ORDER BY created_at DESC`,
      [row.id_shift]
    );

    // Keamanan Blind Reconciliation:
    // Selama status === 'buka' dan actual_cash belum dikunci, JANGAN kirim expected_cash / cash_sales ke kasir.
    const safeShift =
      row.status === "buka" && row.actual_cash_locked === null
        ? {
            id_shift: row.id_shift,
            id_pengguna: row.id_pengguna,
            username: row.username,
            nama_kasir: row.nama_kasir,
            opening_cash: row.opening_cash,
            opened_at: row.opened_at,
            status: row.status,
            is_locked: row.is_locked,
            jumlah_transaksi: statsRes.rows[0]?.jumlah_transaksi || 0,
            jumlah_tunai: statsRes.rows[0]?.jumlah_tunai || 0,
            jumlah_non_tunai: statsRes.rows[0]?.jumlah_non_tunai || 0,
            jumlah_dibatalkan: statsRes.rows[0]?.jumlah_dibatalkan || 0,
            cash_movements: movementsRes.rows,
          }
        : {
            ...row,
            jumlah_transaksi: statsRes.rows[0]?.jumlah_transaksi || 0,
            jumlah_tunai: statsRes.rows[0]?.jumlah_tunai || 0,
            jumlah_non_tunai: statsRes.rows[0]?.jumlah_non_tunai || 0,
            jumlah_dibatalkan: statsRes.rows[0]?.jumlah_dibatalkan || 0,
            cash_movements: movementsRes.rows,
          };

    return NextResponse.json({ data: safeShift });
  } catch (err) {
    console.error("GET /api/shift/aktif error:", err);
    return NextResponse.json(
      { error: "Gagal memeriksa status shift kasir." },
      { status: 500 }
    );
  }
}
