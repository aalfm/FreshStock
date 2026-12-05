import { Pool } from "pg";
import { ensureSchema } from "./ensureSchema.js";

const globalForPg = globalThis;

function createPool(connectionString) {
  return new Pool({
    connectionString,
    max: 10,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 5000,
  });
}

export function getPool() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL belum dikonfigurasi pada environment.");
  }

  // Recreate pool when DATABASE_URL changes (e.g. .env.local reload in next dev)
  if (
    !globalForPg.__freshstockPgPool ||
    globalForPg.__freshstockPgUrl !== connectionString
  ) {
    const prevPool = globalForPg.__freshstockPgPool;
    globalForPg.__freshstockPgPool = createPool(connectionString);
    globalForPg.__freshstockPgUrl = connectionString;
    if (prevPool) {
      prevPool.end().catch(() => {});
    }
  }
  return globalForPg.__freshstockPgPool;
}

/**
 * Menjalankan parameterized SQL query pada pool.
 * @param {string} text
 * @param {any[]} [params]
 */
export async function query(text, params = []) {
  await ensureSchema();
  return getPool().query(text, params);
}

/**
 * Menjalankan operasi database secara atomik dalam satu transaksi (BEGIN ... COMMIT / ROLLBACK).
 * @template T
 * @param {(client: import("pg").PoolClient) => Promise<T>} callback
 * @returns {Promise<T>}
 */
export async function withTransaction(callback) {
  await ensureSchema();
  const client = await getPool().connect();
  try {
    await client.query("BEGIN");
    const result = await callback(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    try {
      await client.query("ROLLBACK");
    } catch {
      // Abaikan error rollback sekunder agar error utama tetap dilempar
    }
    throw error;
  } finally {
    client.release();
  }
}

/**
 * Membaca body JSON secara aman, mengembalikan error 400 jika format JSON tidak valid.
 */
export async function parseJsonBody(request) {
  try {
    const data = await request.json();
    if (!data || typeof data !== "object" || Array.isArray(data)) {
      return { data: null, error: "Body JSON harus berupa objek." };
    }
    return { data, error: null };
  } catch {
    return { data: null, error: "Format body JSON tidak valid." };
  }
}

/**
 * Memeriksa apakah nilai merupakan bilangan bulat positif dalam batas aman BIGINT/JS.
 */
export function isPositiveSafeInt(value) {
  const num = Number(value);
  return Number.isSafeInteger(num) && num > 0;
}

/**
 * Mem-parsing parameter paginasi (page & limit) dari URLSearchParams.
 */
export function parsePagination(
  searchParams,
  defaultLimit = 20,
  maxLimit = 100
) {
  const rawPage = Number(searchParams.get("page") || 1);
  const rawLimit = Number(searchParams.get("limit") || defaultLimit);
  const page = Number.isInteger(rawPage) && rawPage > 0 ? rawPage : 1;
  const limit =
    Number.isInteger(rawLimit) && rawLimit > 0
      ? Math.min(rawLimit, maxLimit)
      : defaultLimit;
  const offset = (page - 1) * limit;
  return { page, limit, offset };
}

/**
 * Menerjemahkan error constraint PostgreSQL menjadi pesan ramah pengguna.
 */
export function mapPgError(error) {
  if (!error || !error.code) return null;
  switch (error.code) {
    case "23505":
      return {
        status: 409,
        message: "Data duplikat: nilai tersebut sudah terdaftar.",
      };
    case "23503":
      return {
        status: 409,
        message:
          "Operasi ditolak karena relasi data tidak ditemukan atau masih digunakan oleh data lain.",
      };
    case "23514":
      return {
        status: 400,
        message: "Data tidak memenuhi aturan validasi database.",
      };
    case "23502":
      return {
        status: 400,
        message: "Ada kolom wajib yang belum diisi.",
      };
    case "22001":
      return {
        status: 400,
        message: "Input melebihi batas panjang karakter yang diizinkan.",
      };
    case "22003":
      return {
        status: 400,
        message: "Nilai angka melebihi batas yang diizinkan.",
      };
    case "22007":
    case "22008":
    case "22P02":
      return {
        status: 400,
        message: "Format atau rentang nilai input tidak valid.",
      };
    default:
      return null;
  }
}
