import { NextResponse } from "next/server";
import { isPositiveSafeInt, mapPgError, parseJsonBody, query } from "@/lib/db";
import { requireAuth } from "@/lib/auth";

export async function PATCH(request, { params }) {
  const { error } = await requireAuth(["admin"]);
  if (error) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }

  try {
    const { id } = await params;
    if (!isPositiveSafeInt(id)) {
      return NextResponse.json(
        { error: "ID kategori tidak valid." },
        { status: 400 }
      );
    }
    const idKategori = Number(id);

    const { data: body, error: jsonError } = await parseJsonBody(request);
    if (jsonError) {
      return NextResponse.json({ error: jsonError }, { status: 400 });
    }
    const nama_kategori = String(body?.nama_kategori || "").trim();
    const deskripsi = String(body?.deskripsi ?? "").trim() || null;

    if (!nama_kategori) {
      return NextResponse.json(
        { error: "Nama kategori wajib diisi." },
        { status: 400 }
      );
    }

    const res = await query(
      `UPDATE kategori
       SET nama_kategori = $1, deskripsi = $2
       WHERE id_kategori = $3
       RETURNING id_kategori, nama_kategori, deskripsi`,
      [nama_kategori, deskripsi, idKategori]
    );

    if (res.rowCount === 0) {
      return NextResponse.json(
        { error: "Kategori tidak ditemukan." },
        { status: 404 }
      );
    }

    return NextResponse.json({
      message: "Kategori berhasil diperbarui.",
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
    console.error("PATCH /api/kategori/[id] error:", err);
    return NextResponse.json(
      { error: "Gagal memperbarui kategori." },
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
        { error: "ID kategori tidak valid." },
        { status: 400 }
      );
    }
    const idKategori = Number(id);

    const res = await query(
      `DELETE FROM kategori WHERE id_kategori = $1 RETURNING id_kategori`,
      [idKategori]
    );
    if (res.rowCount === 0) {
      return NextResponse.json(
        { error: "Kategori tidak ditemukan." },
        { status: 404 }
      );
    }

    return NextResponse.json({ message: "Kategori berhasil dihapus." });
  } catch (err) {
    if (err?.code === "23503") {
      return NextResponse.json(
        {
          error:
            "Kategori tidak dapat dihapus karena masih digunakan oleh produk.",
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
    console.error("DELETE /api/kategori/[id] error:", err);
    return NextResponse.json(
      { error: "Gagal menghapus kategori." },
      { status: 500 }
    );
  }
}
