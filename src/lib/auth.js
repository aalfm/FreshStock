import { cookies } from "next/headers";
import { query } from "./db";
import {
  COOKIE_NAME,
  SESSION_MAX_AGE_SECONDS,
  createSessionToken,
  hashPassword,
  verifyPassword,
  verifySessionToken,
} from "./authCrypto";

export {
  hashPassword,
  verifyPassword,
  createSessionToken,
  verifySessionToken,
};

export async function setSessionCookie(user) {
  const token = createSessionToken(user);
  const cookieStore = await cookies();
  const isSecure =
    process.env.COOKIE_SECURE !== undefined
      ? process.env.COOKIE_SECURE === "true"
      : process.env.NODE_ENV === "production";
  cookieStore.set(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
    secure: isSecure,
  });
}

export async function clearSessionCookie() {
  const cookieStore = await cookies();
  cookieStore.delete(COOKIE_NAME);
}

/**
 * Mengambil sesi pengguna aktif dari cookie sekaligus memastikan akun masih aktif di DB.
 * Mengembalikan null jika belum login atau akun sudah dinonaktifkan.
 */
export async function getSession() {
  const cookieStore = await cookies();
  const token = cookieStore.get(COOKIE_NAME)?.value;
  const payload = verifySessionToken(token);
  const userId = Number(payload?.id_pengguna);
  if (!payload || !Number.isInteger(userId) || userId <= 0) return null;

  try {
    const res = await query(
      `SELECT id_pengguna, username, nama_lengkap, peran, is_active
       FROM pengguna
       WHERE id_pengguna = $1`,
      [userId]
    );
    if (res.rowCount === 0 || !res.rows[0].is_active) {
      return null;
    }
    const dbUser = res.rows[0];
    return {
      ...payload,
      id_pengguna: Number(dbUser.id_pengguna),
      username: dbUser.username,
      nama_lengkap: dbUser.nama_lengkap,
      peran: dbUser.peran,
    };
  } catch {
    return null;
  }
}

/**
 * Helper otorisasi untuk API Route.
 * @param {string[]} [allowedRoles]
 */
export async function requireAuth(allowedRoles) {
  const session = await getSession();
  if (!session) {
    return {
      error: { status: 401, message: "Silakan masuk terlebih dahulu." },
      session: null,
    };
  }
  if (
    Array.isArray(allowedRoles) &&
    allowedRoles.length > 0 &&
    !allowedRoles.includes(session.peran)
  ) {
    return {
      error: {
        status: 403,
        message: "Anda tidak memiliki izin untuk mengakses fitur ini.",
      },
      session: null,
    };
  }
  return { error: null, session };
}
