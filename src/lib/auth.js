import crypto from "crypto";
import { cookies } from "next/headers";

const COOKIE_NAME = "freshstock_session";
const SESSION_MAX_AGE_SECONDS = 60 * 60 * 12; // 12 jam

function getAuthSecret() {
  return (
    process.env.AUTH_SECRET ||
    "freshstock-umkm-fallback-secret-do-not-use-in-prod"
  );
}

/**
 * Menghasilkan hash password menggunakan scrypt + salt acak 16-byte.
 */
export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

/**
 * Memverifikasi password teks biasa terhadap hash `salt:derived`.
 */
export function verifyPassword(password, storedHash) {
  if (!storedHash || !storedHash.includes(":")) return false;
  const [salt, keyHex] = storedHash.split(":");
  if (!salt || !keyHex) return false;
  const keyBuf = Buffer.from(keyHex, "hex");
  const derivedBuf = crypto.scryptSync(password, salt, 64);
  if (keyBuf.length !== derivedBuf.length) return false;
  return crypto.timingSafeEqual(keyBuf, derivedBuf);
}

/**
 * Membuat token sesi ter-sign HMAC-SHA256.
 */
export function createSessionToken(user) {
  const payload = {
    id_pengguna: Number(user.id_pengguna),
    username: user.username,
    nama_lengkap: user.nama_lengkap,
    peran: user.peran,
    exp: Math.floor(Date.now() / 1000) + SESSION_MAX_AGE_SECONDS,
  };
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString(
    "base64url"
  );
  const sig = crypto
    .createHmac("sha256", getAuthSecret())
    .update(encoded)
    .digest("base64url");
  return `${encoded}.${sig}`;
}

/**
 * Memverifikasi token sesi dan mengembalikan payload jika valid & belum kedaluwarsa.
 */
export function verifySessionToken(token) {
  if (!token || typeof token !== "string" || !token.includes(".")) return null;
  const [encoded, sig] = token.split(".");
  if (!encoded || !sig) return null;

  const expectedSig = crypto
    .createHmac("sha256", getAuthSecret())
    .update(encoded)
    .digest("base64url");

  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (
    sigBuf.length !== expectedBuf.length ||
    !crypto.timingSafeEqual(sigBuf, expectedBuf)
  ) {
    return null;
  }

  try {
    const payload = JSON.parse(
      Buffer.from(encoded, "base64url").toString("utf8")
    );
    if (!payload.exp || payload.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }
    return payload;
  } catch {
    return null;
  }
}

export async function setSessionCookie(user) {
  const token = createSessionToken(user);
  const cookieStore = await cookies();
  cookieStore.set(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
    secure: process.env.NODE_ENV === "production",
  });
}

export async function clearSessionCookie() {
  const cookieStore = await cookies();
  cookieStore.delete(COOKIE_NAME);
}

/**
 * Mengambil sesi pengguna aktif dari cookie. Mengembalikan null jika belum login.
 */
export async function getSession() {
  const cookieStore = await cookies();
  const token = cookieStore.get(COOKIE_NAME)?.value;
  return verifySessionToken(token);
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
