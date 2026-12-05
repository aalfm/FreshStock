import { getPool } from "./db.js";

const globalForSchema = globalThis;

const MIGRATION_STATEMENTS = [
  `ALTER TABLE produk ADD COLUMN IF NOT EXISTS gambar_url TEXT`,
  `CREATE TABLE IF NOT EXISTS shift_kasir (
    id_shift BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    id_pengguna BIGINT NOT NULL REFERENCES pengguna(id_pengguna) ON UPDATE CASCADE ON DELETE RESTRICT,
    opening_cash NUMERIC(14, 2) NOT NULL CHECK (opening_cash >= 0),
    opened_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    actual_cash_locked NUMERIC(14, 2) CHECK (actual_cash_locked IS NULL OR actual_cash_locked >= 0),
    actual_cash_locked_at TIMESTAMPTZ,
    actual_cash NUMERIC(14, 2) CHECK (actual_cash IS NULL OR actual_cash >= 0),
    cash_sales NUMERIC(14, 2) NOT NULL DEFAULT 0,
    non_cash_sales NUMERIC(14, 2) NOT NULL DEFAULT 0,
    total_cash_in NUMERIC(14, 2) NOT NULL DEFAULT 0,
    total_cash_out NUMERIC(14, 2) NOT NULL DEFAULT 0,
    expected_cash NUMERIC(14, 2),
    cash_variance NUMERIC(14, 2),
    reconciliation_status VARCHAR(20) CHECK (reconciliation_status IS NULL OR reconciliation_status IN ('sesuai', 'kurang', 'lebih')),
    variance_reason TEXT,
    closing_notes TEXT,
    status VARCHAR(25) NOT NULL DEFAULT 'buka' CHECK (status IN ('buka', 'menunggu_alasan', 'tutup')),
    is_locked BOOLEAN NOT NULL DEFAULT false,
    closed_at TIMESTAMPTZ,
    corrected_at TIMESTAMPTZ,
    corrected_by BIGINT REFERENCES pengguna(id_pengguna) ON UPDATE CASCADE ON DELETE SET NULL,
    correction_notes TEXT
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS uq_shift_kasir_aktif ON shift_kasir(id_pengguna) WHERE status IN ('buka', 'menunggu_alasan')`,
  `CREATE INDEX IF NOT EXISTS idx_shift_kasir_pengguna_status ON shift_kasir(id_pengguna, status, opened_at DESC)`,
  `CREATE TABLE IF NOT EXISTS pergerakan_kas_shift (
    id_kas BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    id_shift BIGINT NOT NULL REFERENCES shift_kasir(id_shift) ON UPDATE CASCADE ON DELETE RESTRICT,
    id_pengguna BIGINT NOT NULL REFERENCES pengguna(id_pengguna) ON UPDATE CASCADE ON DELETE RESTRICT,
    jenis VARCHAR(20) NOT NULL CHECK (jenis IN ('kas_masuk', 'kas_keluar')),
    nominal NUMERIC(14, 2) NOT NULL CHECK (nominal > 0),
    keterangan TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE INDEX IF NOT EXISTS idx_pergerakan_kas_shift ON pergerakan_kas_shift(id_shift, created_at ASC)`,
  `ALTER TABLE transaksi
    ADD COLUMN IF NOT EXISTS id_shift BIGINT REFERENCES shift_kasir(id_shift) ON UPDATE CASCADE ON DELETE RESTRICT,
    ADD COLUMN IF NOT EXISTS idempotency_key VARCHAR(80),
    ADD COLUMN IF NOT EXISTS jenis_pembatalan VARCHAR(20) CHECK (jenis_pembatalan IS NULL OR jenis_pembatalan IN ('pembatalan', 'void', 'refund')),
    ADD COLUMN IF NOT EXISTS alasan_pembatalan TEXT,
    ADD COLUMN IF NOT EXISTS dibatalkan_oleh BIGINT REFERENCES pengguna(id_pengguna) ON UPDATE CASCADE ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS dibatalkan_pada TIMESTAMPTZ`,
  `CREATE INDEX IF NOT EXISTS idx_transaksi_shift ON transaksi(id_shift)`,
  `CREATE UNIQUE INDEX IF NOT EXISTS uq_transaksi_idempotency ON transaksi(id_pengguna, idempotency_key) WHERE idempotency_key IS NOT NULL`,
  `CREATE TABLE IF NOT EXISTS audit_aktivitas (
    id_audit BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    id_pelaku BIGINT REFERENCES pengguna(id_pengguna) ON UPDATE CASCADE ON DELETE SET NULL,
    id_otorisator BIGINT REFERENCES pengguna(id_pengguna) ON UPDATE CASCADE ON DELETE SET NULL,
    kategori VARCHAR(40) NOT NULL,
    aksi VARCHAR(50) NOT NULL,
    referensi_tabel VARCHAR(40),
    referensi_id BIGINT,
    keterangan TEXT NOT NULL,
    metadata JSONB,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE INDEX IF NOT EXISTS idx_audit_aktivitas_created ON audit_aktivitas(created_at DESC)`,
  `CREATE INDEX IF NOT EXISTS idx_audit_aktivitas_ref ON audit_aktivitas(referensi_tabel, referensi_id)`,
];

export async function ensureSchema() {
  const url = process.env.DATABASE_URL;
  if (!url) return;
  if (globalForSchema.__freshstockSchemaPromise && globalForSchema.__freshstockSchemaUrl === url) {
    return globalForSchema.__freshstockSchemaPromise;
  }

  const run = async () => {
    const client = await getPool().connect();
    try {
      for (const sql of MIGRATION_STATEMENTS) {
        await client.query(sql);
      }
    } finally {
      client.release();
    }
  };

  globalForSchema.__freshstockSchemaUrl = url;
  globalForSchema.__freshstockSchemaPromise = run().catch((err) => {
    globalForSchema.__freshstockSchemaPromise = null;
    throw err;
  });

  return globalForSchema.__freshstockSchemaPromise;
}
