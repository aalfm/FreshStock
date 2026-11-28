import { NextResponse } from "next/server";
import { mapPgError, parseJsonBody, query } from "@/lib/db";
import { hashPassword, requireAuth } from "@/lib/auth";

export async function GET() {
  const { error } = await requireAuth(["admin"]);
  if (error) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }

  try {
    const res = await query(
      `SELECT
         id_pengguna,
         username,
         nama_lengkap,
         peran,
         is_active,
         created_at
       FROM pengguna
       ORDER BY is_active DESC, peran ASC, nama_lengkap ASC`
    );
    return NextResponse.json({ data: res.rows });
  } catch (err) {
    console.error("GET /api/pengguna error:", err);
    return NextResponse.json(
      { error: "Gagal memuat daftar pengguna." },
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

    const username = String(body?.username || "").trim().toLowerCase();
    const nama_lengkap = String(body?.nama_lengkap || "").trim();
    const password = String(body?.password || "");
    const peran = String(body?.peran || "").trim();

    if (!username || !/^[a-z0-9_.-]{3,50}$/.test(username)) {
      return NextResponse.json(
        {
          error:
            "Username wajib 3-50 karakter (huruf kecil, angka, titik, garis bawah, atau hubung).",
        },
        { status: 400 }
      );
    }
    if (!nama_lengkap) {
      return NextResponse.json(
        { error: "Nama lengkap wajib diisi." },
        { status: 400 }
      );
    }
    if (password.trim().length < 6 || password.length > 128) {
      return NextResponse.json(
        { error: "Password wajib 6-128 karakter dan tidak boleh hanya spasi." },
        { status: 400 }
      );
    }
    if (peran !== "admin" && peran !== "kasir") {
      return NextResponse.json(
        { error: "Peran harus admin atau kasir." },
        { status: 400 }
      );
    }

    const password_hash = hashPassword(password);
    const res = await query(
      `INSERT INTO pengguna (username, nama_lengkap, password_hash, peran)
       VALUES ($1, $2, $3, $4)
       RETURNING id_pengguna, username, nama_lengkap, peran, is_active, created_at`,
      [username, nama_lengkap, password_hash, peran]
    );

    return NextResponse.json(
      { message: "Pengguna berhasil ditambahkan.", data: res.rows[0] },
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
    console.error("POST /api/pengguna error:", err);
    return NextResponse.json(
      { error: "Gagal menambahkan pengguna." },
      { status: 500 }
    );
  }
}
