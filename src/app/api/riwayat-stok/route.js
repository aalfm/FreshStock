import { NextResponse } from "next/server";
import { parsePagination, query } from "@/lib/db";
import { requireAuth } from "@/lib/auth";
import { isValidIsoDate } from "@/lib/format";

const VALID_TYPES = [
  "stok_masuk",
  "penjualan",
  "pembatalan",
  "pemusnahan",
  "penyesuaian",
];

export async function GET(request) {
  const { error } = await requireAuth(["admin"]);
  if (error) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }

  try {
    const { searchParams } = new URL(request.url);
    const search = String(searchParams.get("search") || "").trim();
    const jenis = searchParams.get("jenis");
    const dateFrom = searchParams.get("date_from");
    const dateTo = searchParams.get("date_to");
    const fetchAll = searchParams.get("all") === "true";
    const { page, limit, offset } = parsePagination(searchParams, 25, 100);

    const conditions = [];
    const params = [];

    if (search) {
      params.push(`%${search}%`);
      conditions.push(
        `(p.nama_produk ILIKE $${params.length} OR COALESCE(rs.catatan, '') ILIKE $${params.length})`
      );
    }
    if (jenis && VALID_TYPES.includes(jenis)) {
      params.push(jenis);
      conditions.push(`rs.jenis_pergerakan = $${params.length}`);
    }
    if (dateFrom) {
      if (!isValidIsoDate(dateFrom)) {
        return NextResponse.json(
          { error: "Format tanggal awal tidak valid." },
          { status: 400 }
        );
      }
      params.push(dateFrom);
      conditions.push(`rs.created_at::date >= $${params.length}::date`);
    }
    if (dateTo) {
      if (!isValidIsoDate(dateTo)) {
        return NextResponse.json(
          { error: "Format tanggal akhir tidak valid." },
          { status: 400 }
        );
      }
      params.push(dateTo);
      conditions.push(`rs.created_at::date <= $${params.length}::date`);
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
       FROM riwayat_stok rs
       JOIN batch_stok bs ON bs.id_batch = rs.id_batch
       JOIN produk p ON p.id_produk = bs.id_produk
       ${whereClause}`,
      params
    );
    const total = countRes.rows[0]?.total || 0;

    const listParams = fetchAll ? params : [...params, limit, offset];
    const limitClause = fetchAll
      ? "LIMIT 5000"
      : `LIMIT $${params.length + 1} OFFSET $${params.length + 2}`;
    const res = await query(
      `SELECT
         rs.id_riwayat,
         rs.id_batch,
         p.id_produk,
         p.nama_produk,
         p.satuan,
         rs.jenis_pergerakan,
         rs.perubahan_stok,
         rs.stok_sebelum,
         rs.stok_sesudah,
         rs.referensi_id,
         rs.catatan,
         COALESCE(pgn.nama_lengkap, 'Sistem') AS nama_pengguna,
         rs.created_at
       FROM riwayat_stok rs
       JOIN batch_stok bs ON bs.id_batch = rs.id_batch
       JOIN produk p ON p.id_produk = bs.id_produk
       LEFT JOIN pengguna pgn ON pgn.id_pengguna = rs.id_pengguna
       ${whereClause}
       ORDER BY rs.created_at DESC, rs.id_riwayat DESC
       ${limitClause}`,
      listParams
    );

    return NextResponse.json({
      data: res.rows,
      pagination: {
        page: fetchAll ? 1 : page,
        limit: fetchAll ? total || limit : limit,
        total,
        total_pages: fetchAll ? 1 : Math.max(1, Math.ceil(total / limit)),
      },
    });
  } catch (err) {
    console.error("GET /api/riwayat-stok error:", err);
    return NextResponse.json(
      { error: "Gagal memuat riwayat pergerakan stok." },
      { status: 500 }
    );
  }
}
