import { NextResponse } from "next/server";
import { mapPgError, parseJsonBody, parsePagination, query } from "@/lib/db";
import { requireAuth } from "@/lib/auth";
import { BusinessError, createSaleTransaction } from "@/lib/fefo";
import { isValidIsoDate } from "@/lib/format";

export async function GET(request) {
  const { error, session } = await requireAuth(["admin", "kasir"]);
  if (error) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }

  try {
    const { searchParams } = new URL(request.url);
    const search = String(searchParams.get("search") || "").trim();
    const status = searchParams.get("status");
    const dateFrom = searchParams.get("date_from");
    const dateTo = searchParams.get("date_to");
    const { page, limit, offset } = parsePagination(searchParams, 20, 100);

    const conditions = [];
    const params = [];

    // Kasir hanya melihat transaksi yang dibuat olehnya
    if (session.peran === "kasir") {
      params.push(session.id_pengguna);
      conditions.push(`t.id_pengguna = $${params.length}`);
    }

    if (search) {
      const hasTrxPrefix = /^TRX-/i.test(search);
      const numericId = search.replace(/^TRX-0*/i, "");
      const parsedId = Number(numericId);
      const isValidId =
        /^\d+$/.test(numericId) &&
        Number.isSafeInteger(parsedId) &&
        parsedId > 0;

      if (isValidId && hasTrxPrefix) {
        params.push(parsedId);
        conditions.push(`t.id_transaksi = $${params.length}`);
      } else if (isValidId) {
        params.push(parsedId);
        const idIdx = params.length;
        params.push(`%${search}%`);
        const nameIdx = params.length;
        conditions.push(
          `(t.id_transaksi = $${idIdx} OR COALESCE(pel.nama_pelanggan, 'Pelanggan Umum') ILIKE $${nameIdx})`
        );
      } else {
        params.push(`%${search}%`);
        conditions.push(
          `COALESCE(pel.nama_pelanggan, 'Pelanggan Umum') ILIKE $${params.length}`
        );
      }
    }

    if (status && (status === "berhasil" || status === "dibatalkan")) {
      params.push(status);
      conditions.push(`t.status = $${params.length}`);
    }
    if (dateFrom) {
      if (!isValidIsoDate(dateFrom)) {
        return NextResponse.json(
          { error: "Format tanggal awal tidak valid." },
          { status: 400 }
        );
      }
      params.push(dateFrom);
      conditions.push(`t.tanggal_transaksi::date >= $${params.length}::date`);
    }
    if (dateTo) {
      if (!isValidIsoDate(dateTo)) {
        return NextResponse.json(
          { error: "Format tanggal akhir tidak valid." },
          { status: 400 }
        );
      }
      params.push(dateTo);
      conditions.push(`t.tanggal_transaksi::date <= $${params.length}::date`);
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
       FROM transaksi t
       LEFT JOIN pelanggan pel ON pel.id_pelanggan = t.id_pelanggan
       ${whereClause}`,
      params
    );
    const total = countRes.rows[0]?.total || 0;

    const listParams = [...params, limit, offset];
    const res = await query(
      `SELECT
         t.id_transaksi,
         t.id_pelanggan,
         COALESCE(pel.nama_pelanggan, 'Pelanggan Umum') AS nama_pelanggan,
         t.id_pengguna,
         COALESCE(pgn.nama_lengkap, '-') AS nama_kasir,
         t.tanggal_transaksi,
         t.total_harga,
         t.metode_pembayaran,
         t.uang_dibayar,
         t.kembalian,
         t.status,
         COUNT(dt.id_detail)::int AS jumlah_baris,
         COALESCE(SUM(dt.jumlah), 0)::int AS total_unit
       FROM transaksi t
       LEFT JOIN pelanggan pel ON pel.id_pelanggan = t.id_pelanggan
       LEFT JOIN pengguna pgn ON pgn.id_pengguna = t.id_pengguna
       LEFT JOIN detail_transaksi dt ON dt.id_transaksi = t.id_transaksi
       ${whereClause}
       GROUP BY
         t.id_transaksi, t.id_pelanggan, pel.nama_pelanggan,
         t.id_pengguna, pgn.nama_lengkap,
         t.tanggal_transaksi, t.total_harga, t.metode_pembayaran,
         t.uang_dibayar, t.kembalian, t.status
       ORDER BY t.tanggal_transaksi DESC, t.id_transaksi DESC
       LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
      listParams
    );

    return NextResponse.json({
      data: res.rows,
      pagination: {
        page,
        limit,
        total,
        total_pages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  } catch (err) {
    console.error("GET /api/transaksi error:", err);
    return NextResponse.json(
      { error: "Gagal memuat riwayat transaksi." },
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
    const result = await createSaleTransaction({
      id_pelanggan: body?.id_pelanggan ?? null,
      id_pengguna: session.id_pengguna,
      metode_pembayaran: body?.metode_pembayaran,
      uang_dibayar: body?.uang_dibayar ?? null,
      items: body?.items,
    });

    return NextResponse.json(
      {
        message: "Transaksi penjualan berhasil disimpan.",
        data: result,
      },
      { status: 201 }
    );
  } catch (err) {
    if (err instanceof BusinessError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    const mapped = mapPgError(err);
    if (mapped) {
      return NextResponse.json(
        { error: mapped.message },
        { status: mapped.status }
      );
    }
    console.error("POST /api/transaksi error:", err);
    return NextResponse.json(
      { error: "Gagal menyimpan transaksi. Seluruh perubahan dibatalkan." },
      { status: 500 }
    );
  }
}
