import { NextResponse } from "next/server";
import { isPositiveSafeInt, mapPgError, parseJsonBody, query } from "@/lib/db";
import { requireAuth } from "@/lib/auth";
import { EXPIRY_WARNING_DAYS } from "@/lib/format";

export async function GET(_request, { params }) {
  const { error } = await requireAuth(["admin", "kasir"]);
  if (error) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }

  try {
    const { id } = await params;
    if (!isPositiveSafeInt(id)) {
      return NextResponse.json(
        { error: "ID produk tidak valid." },
        { status: 400 }
      );
    }
    const idProduk = Number(id);

    const prodRes = await query(
      `SELECT
         p.*,
         k.nama_kategori,
         COALESCE(
           SUM(bs.stok_tersisa) FILTER (WHERE bs.tanggal_kedaluwarsa >= CURRENT_DATE),
           0
         )::int AS stok_tersedia
       FROM produk p
       JOIN kategori k ON k.id_kategori = p.id_kategori
       LEFT JOIN batch_stok bs ON bs.id_produk = p.id_produk
       WHERE p.id_produk = $1
       GROUP BY p.id_produk, k.nama_kategori`,
      [idProduk]
    );

    if (prodRes.rowCount === 0) {
      return NextResponse.json(
        { error: "Produk tidak ditemukan." },
        { status: 404 }
      );
    }

    const batchRes = await query(
      `SELECT
         id_batch,
         jumlah_masuk,
         stok_tersisa,
         TO_CHAR(tanggal_masuk, 'YYYY-MM-DD') AS tanggal_masuk,
         TO_CHAR(tanggal_kedaluwarsa, 'YYYY-MM-DD') AS tanggal_kedaluwarsa,
         CASE
           WHEN tanggal_kedaluwarsa < CURRENT_DATE THEN 'kedaluwarsa'
           WHEN tanggal_kedaluwarsa <= CURRENT_DATE + ($2 || ' days')::interval THEN 'mendekati'
           ELSE 'aman'
         END AS status_batch
       FROM batch_stok
       WHERE id_produk = $1
       ORDER BY tanggal_kedaluwarsa ASC, tanggal_masuk ASC`,
      [idProduk, EXPIRY_WARNING_DAYS]
    );

    return NextResponse.json({
      data: {
        ...prodRes.rows[0],
        batches: batchRes.rows,
      },
    });
  } catch (err) {
    console.error("GET /api/produk/[id] error:", err);
    return NextResponse.json(
      { error: "Gagal memuat detail produk." },
      { status: 500 }
    );
  }
}

export async function PATCH(request, { params }) {
  const { error } = await requireAuth(["admin"]);
  if (error) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }

  try {
    const { id } = await params;
    if (!isPositiveSafeInt(id)) {
      return NextResponse.json(
        { error: "ID produk tidak valid." },
        { status: 400 }
      );
    }
    const idProduk = Number(id);

    const { data: body, error: jsonError } = await parseJsonBody(request);
    if (jsonError) {
      return NextResponse.json({ error: jsonError }, { status: 400 });
    }

    // Mode toggle status aktif/nonaktif saja
    if (
      typeof body?.is_active === "boolean" &&
      body?.nama_produk === undefined
    ) {
      const res = await query(
        `UPDATE produk
         SET is_active = $1
         WHERE id_produk = $2
         RETURNING id_produk, is_active, nama_produk`,
        [body.is_active, idProduk]
      );
      if (res.rowCount === 0) {
        return NextResponse.json(
          { error: "Produk tidak ditemukan." },
          { status: 404 }
        );
      }
      return NextResponse.json({
        message: body.is_active
          ? "Produk berhasil diaktifkan kembali."
          : "Produk berhasil dinonaktifkan.",
        data: res.rows[0],
      });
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
    const is_active =
      typeof body?.is_active === "boolean" ? body.is_active : null;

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
      `UPDATE produk
       SET id_kategori = $1,
           nama_produk = $2,
           deskripsi = $3,
           harga_jual = $4,
           satuan = $5,
           stok_minimum = $6,
           is_active = COALESCE($7, is_active)
       WHERE id_produk = $8
       RETURNING id_produk, id_kategori, nama_produk, deskripsi, harga_jual, satuan, stok_minimum, is_active`,
      [
        id_kategori,
        nama_produk,
        deskripsi,
        harga_jual,
        satuan,
        stok_minimum,
        is_active,
        idProduk,
      ]
    );

    if (res.rowCount === 0) {
      return NextResponse.json(
        { error: "Produk tidak ditemukan." },
        { status: 404 }
      );
    }

    return NextResponse.json({
      message: "Produk berhasil diperbarui.",
      data: res.rows[0],
    });
  } catch (err) {
    const mapped = mapPgError(err);
    if (mapped) {
      return NextResponse.json(
        { error: mapped.message },
        { status: mapped.status }
      );
    }
    console.error("PATCH /api/produk/[id] error:", err);
    return NextResponse.json(
      { error: "Gagal memperbarui produk." },
      { status: 500 }
    );
  }
}

export async function DELETE(_request, { params }) {
  const { error } = await requireAuth(["admin"]);
  if (error) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }

  try {
    const { id } = await params;
    if (!isPositiveSafeInt(id)) {
      return NextResponse.json(
        { error: "ID produk tidak valid." },
        { status: 400 }
      );
    }
    const idProduk = Number(id);

    const res = await query(
      `DELETE FROM produk WHERE id_produk = $1 RETURNING id_produk`,
      [idProduk]
    );
    if (res.rowCount === 0) {
      return NextResponse.json(
        { error: "Produk tidak ditemukan." },
        { status: 404 }
      );
    }

    return NextResponse.json({ message: "Produk berhasil dihapus." });
  } catch (err) {
    if (err?.code === "23503") {
      return NextResponse.json(
        {
          error:
            "Produk tidak dapat dihapus karena sudah memiliki batch stok atau riwayat transaksi. Gunakan opsi Nonaktifkan.",
        },
        { status: 409 }
      );
    }
    const mapped = mapPgError(err);
    if (mapped) {
      return NextResponse.json(
        { error: mapped.message },
        { status: mapped.status }
      );
    }
    console.error("DELETE /api/produk/[id] error:", err);
    return NextResponse.json(
      { error: "Gagal menghapus produk." },
      { status: 500 }
    );
  }
}
