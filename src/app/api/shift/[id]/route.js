import { NextResponse } from "next/server";
import { isPositiveSafeInt, parseJsonBody, query } from "@/lib/db";
import { requireAuth } from "@/lib/auth";
import { BusinessError } from "@/lib/fefo";
import { correctClosedShift } from "@/lib/shift";

export async function GET(_request, { params }) {
  const { error, session } = await requireAuth(["admin", "kasir"]);
  if (error) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }

  try {
    const { id } = await params;
    if (!isPositiveSafeInt(id)) {
      return NextResponse.json(
        { error: "ID shift tidak valid." },
        { status: 400 }
      );
    }
    const idShift = Number(id);

    const shiftRes = await query(
      `SELECT
         s.*,
         pgn.username,
         pgn.nama_lengkap AS nama_kasir,
         COALESCE(pcor.nama_lengkap, '') AS corrected_by_nama
       FROM shift_kasir s
       JOIN pengguna pgn ON pgn.id_pengguna = s.id_pengguna
       LEFT JOIN pengguna pcor ON pcor.id_pengguna = s.corrected_by
       WHERE s.id_shift = $1`,
      [idShift]
    );

    if (shiftRes.rowCount === 0) {
      return NextResponse.json(
        { error: "Data shift tidak ditemukan." },
        { status: 404 }
      );
    }

    const shift = shiftRes.rows[0];
    if (
      session.peran === "kasir" &&
      Number(shift.id_pengguna) !== Number(session.id_pengguna)
    ) {
      return NextResponse.json(
        { error: "Anda tidak memiliki izin melihat detail shift ini." },
        { status: 403 }
      );
    }

    const hideLiveCash =
      session.peran === "kasir" &&
      shift.status === "buka" &&
      shift.actual_cash_locked === null;

    const [trxRes, methodRes, kasRes, auditRes] = await Promise.all([
      query(
        `SELECT
           t.id_transaksi,
           t.tanggal_transaksi,
           COALESCE(pel.nama_pelanggan, 'Pelanggan Umum') AS nama_pelanggan,
           t.total_harga,
           t.metode_pembayaran,
           t.uang_dibayar,
           t.kembalian,
           t.status,
           t.jenis_pembatalan,
           t.alasan_pembatalan
         FROM transaksi t
         LEFT JOIN pelanggan pel ON pel.id_pelanggan = t.id_pelanggan
         WHERE t.id_shift = $1
         ORDER BY t.tanggal_transaksi DESC, t.id_transaksi DESC`,
        [idShift]
      ),
      hideLiveCash
        ? Promise.resolve({ rows: [] })
        : query(
            `SELECT
               metode_pembayaran,
               COUNT(*) FILTER (WHERE status = 'berhasil')::int AS jumlah_berhasil,
               COALESCE(SUM(total_harga) FILTER (WHERE status = 'berhasil'), 0)::numeric(14,2) AS total_berhasil
             FROM transaksi
             WHERE id_shift = $1
             GROUP BY metode_pembayaran
             ORDER BY metode_pembayaran ASC`,
            [idShift]
          ),
      query(
        `SELECT
           pk.id_kas,
           pk.jenis,
           pk.nominal,
           pk.keterangan,
           pk.created_at,
           pgn.nama_lengkap AS nama_pengguna
         FROM pergerakan_kas_shift pk
         JOIN pengguna pgn ON pgn.id_pengguna = pk.id_pengguna
         WHERE pk.id_shift = $1
         ORDER BY pk.created_at DESC`,
        [idShift]
      ),
      session.peran === "admin"
        ? query(
            `SELECT
               a.id_audit,
               a.kategori,
               a.aksi,
               a.keterangan,
               a.metadata,
               a.created_at,
               COALESCE(p1.nama_lengkap, '-') AS pelaku_nama,
               COALESCE(p2.nama_lengkap, '-') AS otorisator_nama
             FROM audit_aktivitas a
             LEFT JOIN pengguna p1 ON p1.id_pengguna = a.id_pelaku
             LEFT JOIN pengguna p2 ON p2.id_pengguna = a.id_otorisator
             WHERE (a.referensi_tabel = 'shift_kasir' AND a.referensi_id = $1)
                OR (a.referensi_tabel = 'transaksi' AND (a.metadata->>'id_shift')::bigint = $1)
             ORDER BY a.created_at DESC`,
            [idShift]
          )
        : Promise.resolve({ rows: [] }),
    ]);

    const safeHeader = hideLiveCash
      ? {
          id_shift: shift.id_shift,
          id_pengguna: shift.id_pengguna,
          username: shift.username,
          nama_kasir: shift.nama_kasir,
          opening_cash: shift.opening_cash,
          opened_at: shift.opened_at,
          status: shift.status,
          is_locked: shift.is_locked,
          cash_sales: null,
          non_cash_sales: null,
          total_cash_in: null,
          total_cash_out: null,
          expected_cash: null,
          cash_variance: null,
        }
      : shift;

    return NextResponse.json({
      data: {
        shift: safeHeader,
        payment_breakdown: methodRes.rows,
        transactions: hideLiveCash
          ? trxRes.rows.map((t) => ({
              ...t,
              total_harga: null,
              uang_dibayar: null,
              kembalian: null,
            }))
          : trxRes.rows,
        cash_movements: kasRes.rows,
        audit_logs: auditRes.rows,
      },
    });
  } catch (err) {
    console.error("GET /api/shift/[id] error:", err);
    return NextResponse.json(
      { error: "Gagal memuat detail shift." },
      { status: 500 }
    );
  }
}

export async function PATCH(request, { params }) {
  const { error, session } = await requireAuth(["admin"]);
  if (error) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }

  try {
    const { id } = await params;
    if (!isPositiveSafeInt(id)) {
      return NextResponse.json(
        { error: "ID shift tidak valid." },
        { status: 400 }
      );
    }

    const { data: body, error: jsonError } = await parseJsonBody(request);
    if (jsonError) {
      return NextResponse.json({ error: jsonError }, { status: 400 });
    }
    if (body?.action !== "correct") {
      return NextResponse.json(
        { error: "Aksi tidak dikenali." },
        { status: 400 }
      );
    }

    const updated = await correctClosedShift({
      id_shift: Number(id),
      id_admin: session.id_pengguna,
      actual_cash: body?.actual_cash ?? null,
      variance_reason: body?.variance_reason ?? null,
      correction_notes: body?.correction_notes,
    });

    return NextResponse.json({
      message: "Koreksi rekonsiliasi shift berhasil disimpan dengan jejak audit.",
      data: updated,
    });
  } catch (err) {
    if (err instanceof BusinessError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("PATCH /api/shift/[id] error:", err);
    return NextResponse.json(
      { error: "Gagal menyimpan koreksi shift." },
      { status: 500 }
    );
  }
}
