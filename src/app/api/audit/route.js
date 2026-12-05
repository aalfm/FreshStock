import { NextResponse } from "next/server";
import { parsePagination, query } from "@/lib/db";
import { requireAuth } from "@/lib/auth";

export async function GET(request) {
  const { error } = await requireAuth(["admin"]);
  if (error) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }

  try {
    const { searchParams } = new URL(request.url);
    const kategori = String(searchParams.get("kategori") || "").trim();
    const aksi = String(searchParams.get("aksi") || "").trim();
    const search = String(searchParams.get("search") || "").trim();
    const { page, limit, offset } = parsePagination(searchParams, 20, 100);

    const conditions = [];
    const params = [];

    if (kategori) {
      params.push(kategori);
      conditions.push(`a.kategori = $${params.length}`);
    }
    if (aksi) {
      params.push(aksi);
      conditions.push(`a.aksi = $${params.length}`);
    }
    if (search) {
      params.push(`%${search}%`);
      conditions.push(
        `(a.keterangan ILIKE $${params.length} OR COALESCE(p1.nama_lengkap, '') ILIKE $${params.length})`
      );
    }

    const whereClause =
      conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

    const countRes = await query(
      `SELECT COUNT(*)::int AS total
       FROM audit_aktivitas a
       LEFT JOIN pengguna p1 ON p1.id_pengguna = a.id_pelaku
       ${whereClause}`,
      params
    );
    const total = countRes.rows[0]?.total || 0;

    const listRes = await query(
      `SELECT
         a.id_audit,
         a.id_pelaku,
         a.id_otorisator,
         COALESCE(p1.nama_lengkap, '-') AS pelaku_nama,
         COALESCE(p2.nama_lengkap, '-') AS otorisator_nama,
         a.kategori,
         a.aksi,
         a.referensi_tabel,
         a.referensi_id,
         a.keterangan,
         a.metadata,
         a.created_at
       FROM audit_aktivitas a
       LEFT JOIN pengguna p1 ON p1.id_pengguna = a.id_pelaku
       LEFT JOIN pengguna p2 ON p2.id_pengguna = a.id_otorisator
       ${whereClause}
       ORDER BY a.created_at DESC, a.id_audit DESC
       LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
      [...params, limit, offset]
    );

    return NextResponse.json({
      data: listRes.rows,
      pagination: {
        page,
        limit,
        total,
        total_pages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  } catch (err) {
    console.error("GET /api/audit error:", err);
    return NextResponse.json(
      { error: "Gagal memuat riwayat audit aktivitas." },
      { status: 500 }
    );
  }
}
