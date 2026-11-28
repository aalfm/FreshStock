import { NextResponse } from "next/server";
import { mapPgError, parseJsonBody, query } from "@/lib/db";
import { requireAuth } from "@/lib/auth";

export async function GET() {
  const { error } = await requireAuth(["admin", "kasir"]);
  if (error) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }

  try {
    const res = await query(
      `SELECT
         k.id_kategori,
         k.nama_kategori,
         k.deskripsi,
         COUNT(p.id_produk)::int AS jumlah_produk
       FROM kategori k
       LEFT JOIN produk p ON p.id_kategori = k.id_kategori
       GROUP BY k.id_kategori, k.nama_kategori, k.deskripsi
       ORDER BY k.nama_kategori ASC`
    );
    return NextResponse.json({ data: res.rows });
  } catch (err) {
    console.error("GET /api/kategori error:", err);
    return NextResponse.json(
      { error: "Gagal memuat data kategori." },
      { status: 500 }
    );
  }
}

export async function POST(request) {
  const { error } = await requireAuth(["admin"]);
  if (error) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }

  try {
    const { data: body, error: jsonError } = await parseJsonBody(request);
    if (jsonError) {
      return NextResponse.json({ error: jsonError }, { status: 400 });
    }
    const nama_kategori = String(body?.nama_kategori || "").trim();
    const deskripsi = body?.deskripsi ? String(body.deskripsi).trim() : null;

    if (!nama_kategori) {
      return NextResponse.json(
        { error: "Nama kategori wajib diisi." },
        { status: 400 }
      );
    }

    const res = await query(
      `INSERT INTO kategori (nama_kategori, deskripsi)
       VALUES ($1, $2)
       RETURNING id_kategori, nama_kategori, deskripsi`,
      [nama_kategori, deskripsi]
    );

    return NextResponse.json(
      { message: "Kategori berhasil ditambahkan.", data: res.rows[0] },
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
    console.error("POST /api/kategori error:", err);
    return NextResponse.json(
      { error: "Gagal menambahkan kategori." },
      { status: 500 }
    );
  }
}
