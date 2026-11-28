import { NextResponse } from "next/server";
import { isPositiveSafeInt, mapPgError, parseJsonBody, query } from "@/lib/db";
import { hashPassword, requireAuth } from "@/lib/auth";

export async function PATCH(request, { params }) {
  const { error, session } = await requireAuth(["admin"]);
  if (error) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }

  try {
    const { id } = await params;
    if (!isPositiveSafeInt(id)) {
      return NextResponse.json(
        { error: "ID pengguna tidak valid." },
        { status: 400 }
      );
    }
    const idPengguna = Number(id);

    const { data: body, error: jsonError } = await parseJsonBody(request);
    if (jsonError) {
      return NextResponse.json({ error: jsonError }, { status: 400 });
    }

    const existingRes = await query(
      `SELECT id_pengguna, username, nama_lengkap, peran, is_active
       FROM pengguna
       WHERE id_pengguna = $1`,
      [idPengguna]
    );
    if (existingRes.rowCount === 0) {
      return NextResponse.json(
        { error: "Pengguna tidak ditemukan." },
        { status: 404 }
      );
    }
    const current = existingRes.rows[0];

    const nextActive =
      typeof body?.is_active === "boolean" ? body.is_active : current.is_active;
    const nextNama =
      body?.nama_lengkap !== undefined
        ? String(body.nama_lengkap).trim()
        : current.nama_lengkap;
    const nextPeran =
      body?.peran !== undefined ? String(body.peran).trim() : current.peran;
    const rawPassword = body?.password ? String(body.password) : "";

    if (!nextNama) {
      return NextResponse.json(
        { error: "Nama lengkap wajib diisi." },
        { status: 400 }
      );
    }
    if (nextPeran !== "admin" && nextPeran !== "kasir") {
      return NextResponse.json(
        { error: "Peran harus admin atau kasir." },
        { status: 400 }
      );
    }
    if (rawPassword && (rawPassword.trim().length < 6 || rawPassword.length > 128)) {
      return NextResponse.json(
        { error: "Password baru wajib 6-128 karakter dan tidak boleh hanya spasi." },
        { status: 400 }
      );
    }

    if (Number(session.id_pengguna) === idPengguna) {
      if (!nextActive) {
        return NextResponse.json(
          { error: "Anda tidak dapat menonaktifkan akun yang sedang dipakai." },
          { status: 400 }
        );
      }
      if (nextPeran !== "admin") {
        return NextResponse.json(
          { error: "Anda tidak dapat menurunkan peran akun Anda sendiri." },
          { status: 400 }
        );
      }
    }

    const updatedRes = rawPassword
      ? await query(
          `UPDATE pengguna
           SET nama_lengkap = $1, peran = $2, is_active = $3, password_hash = $4
           WHERE id_pengguna = $5
           RETURNING id_pengguna, username, nama_lengkap, peran, is_active, created_at`,
          [
            nextNama,
            nextPeran,
            nextActive,
            hashPassword(rawPassword),
            idPengguna,
          ]
        )
      : await query(
          `UPDATE pengguna
           SET nama_lengkap = $1, peran = $2, is_active = $3
           WHERE id_pengguna = $4
           RETURNING id_pengguna, username, nama_lengkap, peran, is_active, created_at`,
          [nextNama, nextPeran, nextActive, idPengguna]
        );

    return NextResponse.json({
      message: "Data pengguna berhasil diperbarui.",
      data: updatedRes.rows[0],
    });
  } catch (err) {
    const mapped = mapPgError(err);
    if (mapped) {
      return NextResponse.json(
        { error: mapped.message },
        { status: mapped.status }
      );
    }
    console.error("PATCH /api/pengguna/[id] error:", err);
    return NextResponse.json(
      { error: "Gagal memperbarui data pengguna." },
      { status: 500 }
    );
  }
}
