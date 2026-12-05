import { NextResponse } from "next/server";
import { isPositiveSafeInt, mapPgError, parseJsonBody, query } from "@/lib/db";
import { requireAuth } from "@/lib/auth";
import { validateProductImageUrl } from "@/lib/productMediaCore";
import { resolvePublicImage } from "@/lib/publicCatalogCore";

export async function GET(request) {
  const { error } = await requireAuth(["admin", "kasir"]);
  if (error) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }

  try {
    const { searchParams } = new URL(request.url);
    const search = String(searchParams.get("search") || "").trim();
    const idKategori = searchParams.get("id_kategori");
    const activeOnly = searchParams.get("active_only") === "true";

    const conditions = [];
    const params = [];

    if (search) {
      params.push(`%${search}%`);
      conditions.push(`p.nama_produk ILIKE $${params.length}`);
    }
    if (idKategori) {
      if (!isPositiveSafeInt(idKategori)) {
        return NextResponse.json(
          { error: "Filter kategori tidak valid." },
          { status: 400 }
        );
      }
      params.push(Number(idKategori));
      conditions.push(`p.id_kategori = $${params.length}`);
    }
    if (activeOnly) {
      conditions.push(`p.is_active = true`);
    }

    const whereClause =
      conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

    const res = await query(
      `SELECT
         p.id_produk,
         p.id_kategori,
         k.nama_kategori,
         p.nama_produk,
         p.deskripsi,
         p.harga_jual,
         p.satuan,
         p.stok_minimum,
         p.gambar_url,
         p.is_active,
         COALESCE(
           SUM(bs.stok_tersisa) FILTER (WHERE bs.tanggal_kedaluwarsa >= CURRENT_DATE),
           0
         )::int AS stok_tersedia,
         COALESCE(
           SUM(bs.stok_tersisa) FILTER (WHERE bs.tanggal_kedaluwarsa < CURRENT_DATE),
           0
         )::int AS stok_kedaluwarsa
       FROM produk p
       JOIN kategori k ON k.id_kategori = p.id_kategori
       LEFT JOIN batch_stok bs ON bs.id_produk = p.id_produk
       ${whereClause}
       GROUP BY
         p.id_produk, p.id_kategori, k.nama_kategori,
         p.nama_produk, p.deskripsi, p.harga_jual, p.satuan,
         p.stok_minimum, p.gambar_url, p.is_active
       ORDER BY p.is_active DESC, p.nama_produk ASC`,
      params
    );

    const rows = res.rows.map((row) => ({
      ...row,
      gambar_url: row.gambar_url || resolvePublicImage(row.nama_produk),
    }));

    return NextResponse.json({ data: rows });
  } catch (err) {
    console.error("GET /api/produk error:", err);
    return NextResponse.json(
      { error: "Gagal memuat data produk." },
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
    const id_kategori = Number(body?.id_kategori);
    const nama_produk = String(body?.nama_produk || "").trim();
    const deskripsi = String(body?.deskripsi ?? "").trim() || null;
    const harga_jual = Number(body?.harga_jual);
    const satuan = String(body?.satuan || "").trim();
    const stok_minimum =
      body?.stok_minimum === undefined || body?.stok_minimum === ""
        ? 0
        : Number(body.stok_minimum);

    const { url: gambar_url, error: imageError } = validateProductImageUrl(
      body?.gambar_url
    );
    if (imageError) {
      return NextResponse.json({ error: imageError }, { status: 400 });
    }

    if (!isPositiveSafeInt(id_kategori)) {
      return NextResponse.json(
        { error: "Kategori produk wajib dipilih." },
        { status: 400 }
      );
    }
    if (!nama_produk) {
      return NextResponse.json(
        { error: "Nama produk wajib diisi." },
        { status: 400 }
      );
    }
    if (!Number.isFinite(harga_jual) || harga_jual <= 0) {
      return NextResponse.json(
        { error: "Harga jual harus lebih besar dari nol." },
        { status: 400 }
      );
    }
    if (!satuan) {
      return NextResponse.json(
        { error: "Satuan produk wajib diisi." },
        { status: 400 }
      );
    }
    if (!Number.isInteger(stok_minimum) || stok_minimum < 0) {
      return NextResponse.json(
        { error: "Batas minimum stok tidak boleh negatif." },
        { status: 400 }
      );
    }

    const katCheck = await query(
      `SELECT id_kategori FROM kategori WHERE id_kategori = $1`,
      [id_kategori]
    );
    if (katCheck.rowCount === 0) {
      return NextResponse.json(
        { error: "Kategori tidak ditemukan." },
        { status: 404 }
      );
    }

    const res = await query(
      `INSERT INTO produk (id_kategori, nama_produk, deskripsi, harga_jual, satuan, stok_minimum, gambar_url)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING id_produk, id_kategori, nama_produk, deskripsi, harga_jual, satuan, stok_minimum, gambar_url, is_active`,
      [
        id_kategori,
        nama_produk,
        deskripsi,
        harga_jual,
        satuan,
        stok_minimum,
        gambar_url,
      ]
    );

    return NextResponse.json(
      { message: "Produk berhasil ditambahkan.", data: res.rows[0] },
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
    console.error("POST /api/produk error:", err);
    return NextResponse.json(
      { error: "Gagal menambahkan produk." },
      { status: 500 }
    );
  }
}
