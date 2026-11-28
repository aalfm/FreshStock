import { NextResponse } from "next/server";
import { parseJsonBody, query } from "@/lib/db";
import { setSessionCookie, verifyPassword } from "@/lib/auth";

export async function POST(request) {
  try {
    const { data: body, error: jsonError } = await parseJsonBody(request);
    if (jsonError) {
      return NextResponse.json({ error: jsonError }, { status: 400 });
    }
    const username = String(body?.username || "").trim();
    const password = String(body?.password || "");

    if (!username || !password) {
      return NextResponse.json(
        { error: "Username dan password wajib diisi." },
        { status: 400 }
      );
    }
    if (username.length > 50 || password.length > 128) {
      return NextResponse.json(
        { error: "Username atau password tidak valid." },
        { status: 401 }
      );
    }

    const res = await query(
      `SELECT id_pengguna, username, nama_lengkap, password_hash, peran, is_active
       FROM pengguna
       WHERE LOWER(username) = LOWER($1)`,
      [username]
    );

    if (res.rowCount === 0) {
      return NextResponse.json(
        { error: "Username atau password tidak valid." },
        { status: 401 }
      );
    }

    const user = res.rows[0];
    if (!user.is_active || !verifyPassword(password, user.password_hash)) {
      return NextResponse.json(
        { error: "Username atau password tidak valid." },
        { status: 401 }
      );
    }

    await setSessionCookie(user);

    return NextResponse.json({
      message: "Berhasil masuk.",
      data: {
        id_pengguna: Number(user.id_pengguna),
        username: user.username,
        nama_lengkap: user.nama_lengkap,
        peran: user.peran,
      },
    });
  } catch (error) {
    console.error("Login error:", error);
    return NextResponse.json(
      { error: "Gagal memproses login. Silakan coba kembali." },
      { status: 500 }
    );
  }
}
