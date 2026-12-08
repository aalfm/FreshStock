import { NextResponse } from "next/server";
import { isPositiveSafeInt, mapPgError, parseJsonBody, query } from "@/lib/db";
import { requireAuth } from "@/lib/auth";
import { validateIndonesianPhoneNumber } from "@/lib/format";

export async function PATCH(request, { params }) {
  const { error } = await requireAuth(["admin"]);
  if (error) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }

  try {
    const { id } = await params;
    if (!isPositiveSafeInt(id)) {
      return NextResponse.json(
        { error: "ID pelanggan tidak valid." },
        { status: 400 }
      );
    }
    const idPelanggan = Number(id);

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
      `UPDATE pelanggan
       SET nama_pelanggan = $1, no_hp = $2, alamat = $3
       WHERE id_pelanggan = $4
       RETURNING id_pelanggan, nama_pelanggan, no_hp, alamat`,
      [nama_pelanggan, no_hp, alamat, idPelanggan]
    );

    if (res.rowCount === 0) {
      return NextResponse.json(
        { error: "Pelanggan tidak ditemukan." },
        { status: 404 }
      );
    }

    return NextResponse.json({
      message: "Data pelanggan berhasil diperbarui.",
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
    console.error("PATCH /api/pelanggan/[id] error:", err);
    return NextResponse.json(
      { error: "Gagal memperbarui data pelanggan." },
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
        { error: "ID pelanggan tidak valid." },
        { status: 400 }
      );
    }
    const idPelanggan = Number(id);

    const res = await query(
      `DELETE FROM pelanggan WHERE id_pelanggan = $1 RETURNING id_pelanggan`,
      [idPelanggan]
    );

    if (res.rowCount === 0) {
      return NextResponse.json(
        { error: "Pelanggan tidak ditemukan." },
        { status: 404 }
      );
    }

    return NextResponse.json({ message: "Pelanggan berhasil dihapus." });
  } catch (err) {
    if (err?.code === "23503") {
      return NextResponse.json(
        {
          error:
            "Pelanggan tidak dapat dihapus karena sudah memiliki riwayat transaksi.",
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
    console.error("DELETE /api/pelanggan/[id] error:", err);
    return NextResponse.json(
      { error: "Gagal menghapus pelanggan." },
      { status: 500 }
    );
  }
}
