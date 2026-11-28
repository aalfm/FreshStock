import { Pool } from "pg";

const globalForPg = globalThis;

function createPool() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL belum dikonfigurasi pada environment.");
  }
  return new Pool({
    connectionString,
    max: 10,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 5000,
  });
}

export const pool = globalForPg.__freshstockPgPool ?? createPool();

if (process.env.NODE_ENV !== "production") {
  globalForPg.__freshstockPgPool = pool;
}

/**
 * Menjalankan parameterized SQL query pada pool.
 * @param {string} text
 * @param {any[]} [params]
 */
export async function query(text, params = []) {
  return pool.query(text, params);
}

/**
 * Menjalankan operasi database secara atomik dalam satu transaksi (BEGIN ... COMMIT / ROLLBACK).
 * @template T
 * @param {(client: import("pg").PoolClient) => Promise<T>} callback
 * @returns {Promise<T>}
 */
export async function withTransaction(callback) {
  const client = await pool.connect();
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
    case "22P02":
      return {
        status: 400,
        message: "Format data input tidak valid.",
      };
    default:
      return null;
  }
}
