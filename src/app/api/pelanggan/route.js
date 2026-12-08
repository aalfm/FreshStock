import { NextResponse } from "next/server";
import { mapPgError, parseJsonBody, query } from "@/lib/db";
import { requireAuth } from "@/lib/auth";
import { validateIndonesianPhoneNumber } from "@/lib/format";

export async function GET(request) {
  const { error } = await requireAuth(["admin", "kasir"]);
  if (error) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }

  try {
    const { searchParams } = new URL(request.url);
    const search = String(searchParams.get("search") || "").trim();

    let sql = `
      SELECT
        pel.id_pelanggan,
        pel.nama_pelanggan,
        pel.no_hp,
        pel.alamat,
        COUNT(t.id_transaksi)::int AS jumlah_transaksi
      FROM pelanggan pel
      LEFT JOIN transaksi t ON t.id_pelanggan = pel.id_pelanggan
    `;
    const params = [];
    if (search) {
      params.push(`%${search}%`);
      sql += ` WHERE pel.nama_pelanggan ILIKE $1 OR COALESCE(pel.no_hp, '') ILIKE $1`;
    }
    sql += `
      GROUP BY pel.id_pelanggan, pel.nama_pelanggan, pel.no_hp, pel.alamat
      ORDER BY pel.nama_pelanggan ASC
    `;

    const res = await query(sql, params);
    return NextResponse.json({ data: res.rows });
  } catch (err) {
    console.error("GET /api/pelanggan error:", err);
    return NextResponse.json(
      { error: "Gagal memuat data pelanggan." },
      { status: 500 }
    );
  }
}

export async function POST(request) {
  const { error } = await requireAuth(["admin", "kasir"]);
  if (error) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }

  try {
    const { data: body, error: jsonError } = await parseJsonBody(request);
    if (jsonError) {
      return NextResponse.json({ error: jsonError }, { status: 400 });
    }
    const nama_pelanggan = String(body?.nama_pelanggan || "").trim();
    const phoneCheck = validateIndonesianPhoneNumber(body?.no_hp);
    const alamat = String(body?.alamat ?? "").trim() || null;

    if (!nama_pelanggan) {
      return NextResponse.json(
        { error: "Nama pelanggan wajib diisi." },
        { status: 400 }
      );
    }
    if (!phoneCheck.valid) {
      return NextResponse.json({ error: phoneCheck.error }, { status: 400 });
    }
    const no_hp = phoneCheck.value;

    const res = await query(
      `INSERT INTO pelanggan (nama_pelanggan, no_hp, alamat)
       VALUES ($1, $2, $3)
       RETURNING id_pelanggan, nama_pelanggan, no_hp, alamat`,
      [nama_pelanggan, no_hp, alamat]
    );

    return NextResponse.json(
      { message: "Pelanggan berhasil ditambahkan.", data: res.rows[0] },
      { status: 201 }
    );
  } catch (err) {
    const mapped = mapPgError(err);
    if (mapped) {
      return NextResponse.json(
        { error: mapped.message },
        { status: mapped.status }
      );
    }
    console.error("POST /api/pelanggan error:", err);
    return NextResponse.json(
      { error: "Gagal menambahkan pelanggan." },
      { status: 500 }
    );
  }
}
