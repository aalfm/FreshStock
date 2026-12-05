import { NextResponse } from "next/server";
import {
  isPositiveSafeInt,
  mapPgError,
  parseJsonBody,
  parsePagination,
  query,
} from "@/lib/db";
import { requireAuth } from "@/lib/auth";
import { BusinessError } from "@/lib/fefo";
import { isValidIsoDate } from "@/lib/format";
import { openCashierShift } from "@/lib/shift";

function sanitizeShiftRowForViewer(row, viewerRole) {
  if (viewerRole === "kasir" && row.status === "buka") {
    return {
      ...row,
      cash_sales: null,
      non_cash_sales: null,
      total_cash_in: null,
      total_cash_out: null,
      expected_cash: null,
      cash_variance: null,
    };
  }
  return row;
}

export async function GET(request) {
  const { error, session } = await requireAuth(["admin", "kasir"]);
  if (error) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }

  try {
    const { searchParams } = new URL(request.url);
    const status = String(searchParams.get("status") || "").trim();
    const reconStatus = String(searchParams.get("reconciliation_status") || "").trim();
    const idPengguna = searchParams.get("id_pengguna");
    const dateFrom = searchParams.get("date_from");
    const dateTo = searchParams.get("date_to");
    const { page, limit, offset } = parsePagination(searchParams, 20, 100);

    const conditions = [];
    const params = [];

    if (session.peran === "kasir") {
      params.push(session.id_pengguna);
      conditions.push(`s.id_pengguna = $${params.length}`);
    } else if (idPengguna) {
      if (!isPositiveSafeInt(idPengguna)) {
        return NextResponse.json(
          { error: "Filter kasir tidak valid." },
          { status: 400 }
        );
      }
      params.push(Number(idPengguna));
      conditions.push(`s.id_pengguna = $${params.length}`);
    }

    if (status && ["buka", "menunggu_alasan", "tutup"].includes(status)) {
      params.push(status);
      conditions.push(`s.status = $${params.length}`);
    }
    if (reconStatus && ["sesuai", "kurang", "lebih"].includes(reconStatus)) {
      params.push(reconStatus);
      conditions.push(`s.reconciliation_status = $${params.length}`);
    }
    if (dateFrom) {
      if (!isValidIsoDate(dateFrom)) {
        return NextResponse.json(
          { error: "Format tanggal awal tidak valid." },
          { status: 400 }
        );
      }
      params.push(dateFrom);
      conditions.push(`s.opened_at::date >= $${params.length}::date`);
    }
    if (dateTo) {
      if (!isValidIsoDate(dateTo)) {
        return NextResponse.json(
          { error: "Format tanggal akhir tidak valid." },
          { status: 400 }
        );
      }
      params.push(dateTo);
      conditions.push(`s.opened_at::date <= $${params.length}::date`);
    }
    if (dateFrom && dateTo && dateTo < dateFrom) {
      return NextResponse.json(
        { error: "Tanggal akhir tidak boleh lebih awal dari tanggal mulai." },
        { status: 400 }
      );
    }

    const whereClause =
      conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

    const countRes = await query(
      `SELECT COUNT(*)::int AS total
       FROM shift_kasir s
       ${whereClause}`,
      params
    );
    const total = countRes.rows[0]?.total || 0;

    const listParams = [...params, limit, offset];
    const listRes = await query(
      `SELECT
         s.id_shift,
         s.id_pengguna,
         pgn.username,
         pgn.nama_lengkap AS nama_kasir,
         s.opening_cash,
         s.opened_at,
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
         s.variance_reason,
         s.closing_notes,
         s.status,
         s.is_locked,
         s.closed_at,
         s.corrected_at,
         s.corrected_by,
         COALESCE(pcor.nama_lengkap, '') AS corrected_by_nama,
         s.correction_notes,
         (
           SELECT COUNT(*)::int
           FROM transaksi t
           WHERE t.id_shift = s.id_shift AND t.status = 'berhasil'
         ) AS jumlah_transaksi,
         (
           SELECT COUNT(*)::int
           FROM transaksi t
           WHERE t.id_shift = s.id_shift AND t.status = 'dibatalkan'
         ) AS jumlah_dibatalkan
       FROM shift_kasir s
       JOIN pengguna pgn ON pgn.id_pengguna = s.id_pengguna
       LEFT JOIN pengguna pcor ON pcor.id_pengguna = s.corrected_by
       ${whereClause}
       ORDER BY s.opened_at DESC, s.id_shift DESC
       LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
      listParams
    );

    const summaryRes =
      session.peran === "admin"
        ? await query(
            `SELECT
               COUNT(*) FILTER (WHERE status IN ('buka', 'menunggu_alasan'))::int AS shift_aktif,
               COUNT(*) FILTER (WHERE status = 'tutup')::int AS shift_tertutup,
               COUNT(*) FILTER (WHERE status = 'tutup' AND reconciliation_status = 'sesuai')::int AS shift_sesuai,
               COUNT(*) FILTER (WHERE status = 'tutup' AND reconciliation_status <> 'sesuai')::int AS shift_selisih,
               COALESCE(SUM(cash_variance) FILTER (WHERE status = 'tutup'), 0)::numeric(14,2) AS akumulasi_selisih
             FROM shift_kasir`
          )
        : null;

    return NextResponse.json({
      data: listRes.rows.map((r) => sanitizeShiftRowForViewer(r, session.peran)),
      summary: summaryRes ? summaryRes.rows[0] : null,
      pagination: {
        page,
        limit,
        total,
        total_pages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  } catch (err) {
    console.error("GET /api/shift error:", err);
    return NextResponse.json(
      { error: "Gagal memuat data shift kasir." },
      { status: 500 }
    );
  }
}

export async function POST(request) {
  const { error, session } = await requireAuth(["kasir"]);
  if (error) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }

  try {
    const { data: body, error: jsonError } = await parseJsonBody(request);
    if (jsonError) {
      return NextResponse.json({ error: jsonError }, { status: 400 });
    }

    const shift = await openCashierShift({
      id_pengguna: session.id_pengguna,
      opening_cash: body?.opening_cash,
    });

    return NextResponse.json(
      {
        message: "Shift kasir berhasil dibuka.",
        data: shift,
      },
      { status: 201 }
    );
  } catch (err) {
    if (err instanceof BusinessError) {
      return NextResponse.json(
        { error: err.message, ...(err.code ? { code: err.code } : {}) },
        { status: err.status }
      );
    }
    const mapped = mapPgError(err);
    if (mapped) {
      return NextResponse.json(
        { error: mapped.message },
        { status: mapped.status }
      );
    }
    console.error("POST /api/shift error:", err);
    return NextResponse.json(
      { error: "Gagal membuka shift kasir." },
      { status: 500 }
    );
  }
}
