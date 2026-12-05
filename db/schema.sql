-- FreshStock UMKM - PostgreSQL Schema
-- Mengacu pada arsitektur manajemen inventori batch FEFO, shift kasir, & rekonsiliasi kas (tanpa ORM)

-- Hapus tabel jika ingin reset bersih (urutan anak -> induk)
DROP TABLE IF EXISTS audit_aktivitas CASCADE;
DROP TABLE IF EXISTS pergerakan_kas_shift CASCADE;
DROP TABLE IF EXISTS riwayat_stok CASCADE;
DROP TABLE IF EXISTS detail_transaksi CASCADE;
DROP TABLE IF EXISTS batch_stok CASCADE;
DROP TABLE IF EXISTS transaksi CASCADE;
DROP TABLE IF EXISTS shift_kasir CASCADE;
DROP TABLE IF EXISTS pelanggan CASCADE;
DROP TABLE IF EXISTS produk CASCADE;
DROP TABLE IF EXISTS kategori CASCADE;
DROP TABLE IF EXISTS pengguna CASCADE;

-- 0. Tabel pengguna (Autentikasi, Otorisasi admin & kasir, Keamanan)
CREATE TABLE pengguna (
    id_pengguna BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    username VARCHAR(50) NOT NULL UNIQUE,
    nama_lengkap VARCHAR(120) NOT NULL,
    password_hash TEXT NOT NULL,
    peran VARCHAR(20) NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT chk_pengguna_peran
        CHECK (peran IN ('admin', 'kasir'))
);

-- 1. Tabel kategori
CREATE TABLE kategori (
    id_kategori BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    nama_kategori VARCHAR(100) NOT NULL UNIQUE,
    deskripsi TEXT
);

-- 2. Tabel produk (termasuk foto produk gambar_url)
CREATE TABLE produk (
    id_produk BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    id_kategori BIGINT NOT NULL,
    nama_produk VARCHAR(150) NOT NULL,
    deskripsi TEXT,
    harga_jual NUMERIC(12, 2) NOT NULL,
    satuan VARCHAR(30) NOT NULL,
    stok_minimum INTEGER NOT NULL DEFAULT 0,
    gambar_url TEXT,
    is_active BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT fk_produk_kategori
        FOREIGN KEY (id_kategori)
        REFERENCES kategori(id_kategori)
        ON UPDATE CASCADE
        ON DELETE RESTRICT,

    CONSTRAINT chk_produk_harga
        CHECK (harga_jual > 0),

    CONSTRAINT chk_produk_stok_minimum
        CHECK (stok_minimum >= 0)
);

-- 3. Tabel pelanggan
CREATE TABLE pelanggan (
    id_pelanggan BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    nama_pelanggan VARCHAR(150) NOT NULL,
    no_hp VARCHAR(20),
    alamat TEXT
);

-- 4. Tabel shift_kasir (pembukaan, blind cash count, penutupan, & rekonsiliasi)
CREATE TABLE shift_kasir (
    id_shift BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    id_pengguna BIGINT NOT NULL,
    opening_cash NUMERIC(14, 2) NOT NULL,
    opened_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    actual_cash_locked NUMERIC(14, 2),
    actual_cash_locked_at TIMESTAMPTZ,
    actual_cash NUMERIC(14, 2),
    cash_sales NUMERIC(14, 2) NOT NULL DEFAULT 0,
    non_cash_sales NUMERIC(14, 2) NOT NULL DEFAULT 0,
    total_cash_in NUMERIC(14, 2) NOT NULL DEFAULT 0,
    total_cash_out NUMERIC(14, 2) NOT NULL DEFAULT 0,
    expected_cash NUMERIC(14, 2),
    cash_variance NUMERIC(14, 2),
    reconciliation_status VARCHAR(20),
    variance_reason TEXT,
    closing_notes TEXT,
    status VARCHAR(25) NOT NULL DEFAULT 'buka',
    is_locked BOOLEAN NOT NULL DEFAULT false,
    closed_at TIMESTAMPTZ,
    corrected_at TIMESTAMPTZ,
    corrected_by BIGINT,
    correction_notes TEXT,

    CONSTRAINT fk_shift_pengguna
        FOREIGN KEY (id_pengguna)
        REFERENCES pengguna(id_pengguna)
        ON UPDATE CASCADE
        ON DELETE RESTRICT,

    CONSTRAINT fk_shift_corrected_by
        FOREIGN KEY (corrected_by)
        REFERENCES pengguna(id_pengguna)
        ON UPDATE CASCADE
        ON DELETE SET NULL,

    CONSTRAINT chk_shift_opening_cash
        CHECK (opening_cash >= 0),

    CONSTRAINT chk_shift_actual_cash_locked
        CHECK (actual_cash_locked IS NULL OR actual_cash_locked >= 0),

    CONSTRAINT chk_shift_actual_cash
        CHECK (actual_cash IS NULL OR actual_cash >= 0),

    CONSTRAINT chk_shift_reconciliation_status
        CHECK (
            reconciliation_status IS NULL
            OR reconciliation_status IN ('sesuai', 'kurang', 'lebih')
        ),

    CONSTRAINT chk_shift_status
        CHECK (status IN ('buka', 'menunggu_alasan', 'tutup'))
);

-- Satu kasir hanya boleh memiliki maksimal satu shift aktif ('buka' / 'menunggu_alasan')
CREATE UNIQUE INDEX uq_shift_kasir_aktif
    ON shift_kasir(id_pengguna)
    WHERE status IN ('buka', 'menunggu_alasan');

CREATE INDEX idx_shift_kasir_pengguna_status
    ON shift_kasir(id_pengguna, status, opened_at DESC);

-- 5. Tabel pergerakan_kas_shift (Cash In / Cash Out selama shift berlangsung)
CREATE TABLE pergerakan_kas_shift (
    id_kas BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    id_shift BIGINT NOT NULL,
    id_pengguna BIGINT NOT NULL,
    jenis VARCHAR(20) NOT NULL,
    nominal NUMERIC(14, 2) NOT NULL,
    keterangan TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_kas_shift
        FOREIGN KEY (id_shift)
        REFERENCES shift_kasir(id_shift)
        ON UPDATE CASCADE
        ON DELETE RESTRICT,

    CONSTRAINT fk_kas_pengguna
        FOREIGN KEY (id_pengguna)
        REFERENCES pengguna(id_pengguna)
        ON UPDATE CASCADE
        ON DELETE RESTRICT,

    CONSTRAINT chk_kas_jenis
        CHECK (jenis IN ('kas_masuk', 'kas_keluar')),

    CONSTRAINT chk_kas_nominal
        CHECK (nominal > 0)
);

CREATE INDEX idx_pergerakan_kas_shift
    ON pergerakan_kas_shift(id_shift, created_at ASC);

-- 6. Tabel transaksi (terhubung shift_kasir, idempotency_key, & jejak pembatalan/void/refund)
CREATE TABLE transaksi (
    id_transaksi BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    id_pelanggan BIGINT,
    id_pengguna BIGINT,
    id_shift BIGINT,
    idempotency_key VARCHAR(80),
    tanggal_transaksi TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    total_harga NUMERIC(14, 2) NOT NULL DEFAULT 0,
    metode_pembayaran VARCHAR(30) NOT NULL,
    uang_dibayar NUMERIC(14, 2),
    kembalian NUMERIC(14, 2),
    status VARCHAR(20) NOT NULL,
    jenis_pembatalan VARCHAR(20),
    alasan_pembatalan TEXT,
    dibatalkan_oleh BIGINT,
    dibatalkan_pada TIMESTAMPTZ,

    CONSTRAINT fk_transaksi_pelanggan
        FOREIGN KEY (id_pelanggan)
        REFERENCES pelanggan(id_pelanggan)
        ON UPDATE CASCADE
        ON DELETE RESTRICT,

    CONSTRAINT fk_transaksi_pengguna
        FOREIGN KEY (id_pengguna)
        REFERENCES pengguna(id_pengguna)
        ON UPDATE CASCADE
        ON DELETE RESTRICT,

    CONSTRAINT fk_transaksi_shift
        FOREIGN KEY (id_shift)
        REFERENCES shift_kasir(id_shift)
        ON UPDATE CASCADE
        ON DELETE RESTRICT,

    CONSTRAINT fk_transaksi_dibatalkan_oleh
        FOREIGN KEY (dibatalkan_oleh)
        REFERENCES pengguna(id_pengguna)
        ON UPDATE CASCADE
        ON DELETE SET NULL,

    CONSTRAINT chk_transaksi_total
        CHECK (total_harga >= 0),

    CONSTRAINT chk_transaksi_metode
        CHECK (metode_pembayaran IN ('Tunai', 'QRIS', 'Transfer', 'Kartu')),

    CONSTRAINT chk_transaksi_status
        CHECK (status IN ('berhasil', 'dibatalkan')),

    CONSTRAINT chk_transaksi_jenis_pembatalan
        CHECK (
            jenis_pembatalan IS NULL
            OR jenis_pembatalan IN ('pembatalan', 'void', 'refund')
        )
);

CREATE UNIQUE INDEX uq_transaksi_idempotency
    ON transaksi(id_pengguna, idempotency_key)
    WHERE idempotency_key IS NOT NULL;

-- 7. Tabel batch_stok
CREATE TABLE batch_stok (
    id_batch BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    id_produk BIGINT NOT NULL,
    jumlah_masuk INTEGER NOT NULL,
    stok_tersisa INTEGER NOT NULL,
    tanggal_masuk DATE NOT NULL,
    tanggal_kedaluwarsa DATE NOT NULL,

    CONSTRAINT fk_batch_produk
        FOREIGN KEY (id_produk)
        REFERENCES produk(id_produk)
        ON UPDATE CASCADE
        ON DELETE RESTRICT,

    CONSTRAINT chk_batch_jumlah_masuk
        CHECK (jumlah_masuk > 0),

    CONSTRAINT chk_batch_stok_tersisa
        CHECK (
            stok_tersisa >= 0
            AND stok_tersisa <= jumlah_masuk
        ),

    CONSTRAINT chk_batch_tanggal
        CHECK (tanggal_kedaluwarsa >= tanggal_masuk)
);

-- 8. Tabel detail_transaksi
CREATE TABLE detail_transaksi (
    id_detail BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    id_transaksi BIGINT NOT NULL,
    id_batch BIGINT NOT NULL,
    jumlah INTEGER NOT NULL,
    harga_satuan NUMERIC(12, 2) NOT NULL,
    subtotal NUMERIC(14, 2) NOT NULL,

    CONSTRAINT fk_detail_transaksi
        FOREIGN KEY (id_transaksi)
        REFERENCES transaksi(id_transaksi)
        ON UPDATE CASCADE
        ON DELETE RESTRICT,

    CONSTRAINT fk_detail_batch
        FOREIGN KEY (id_batch)
        REFERENCES batch_stok(id_batch)
        ON UPDATE CASCADE
        ON DELETE RESTRICT,

    CONSTRAINT chk_detail_jumlah
        CHECK (jumlah > 0),

    CONSTRAINT chk_detail_harga
        CHECK (harga_satuan > 0),

    CONSTRAINT chk_detail_subtotal
        CHECK (subtotal >= 0),

    CONSTRAINT uq_detail_transaksi_batch
        UNIQUE (id_transaksi, id_batch)
);

-- Indeks untuk performa query
CREATE INDEX idx_produk_kategori
    ON produk(id_kategori);

CREATE INDEX idx_batch_produk_fefo
    ON batch_stok(
        id_produk,
        tanggal_kedaluwarsa,
        tanggal_masuk
    )
    WHERE stok_tersisa > 0;

CREATE INDEX idx_transaksi_tanggal
    ON transaksi(tanggal_transaksi);

CREATE INDEX idx_transaksi_pelanggan
    ON transaksi(id_pelanggan);

CREATE INDEX idx_transaksi_shift
    ON transaksi(id_shift);

CREATE INDEX idx_detail_transaksi_header
    ON detail_transaksi(id_transaksi);

CREATE INDEX idx_detail_batch
    ON detail_transaksi(id_batch);

-- 9. Tabel riwayat_stok (audit log pergerakan stok per batch)
CREATE TABLE riwayat_stok (
    id_riwayat BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    id_batch BIGINT NOT NULL,
    id_pengguna BIGINT,
    jenis_pergerakan VARCHAR(30) NOT NULL,
    perubahan_stok INTEGER NOT NULL,
    stok_sebelum INTEGER NOT NULL,
    stok_sesudah INTEGER NOT NULL,
    referensi_id BIGINT,
    catatan TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_riwayat_batch
        FOREIGN KEY (id_batch)
        REFERENCES batch_stok(id_batch)
        ON UPDATE CASCADE
        ON DELETE RESTRICT,

    CONSTRAINT fk_riwayat_pengguna
        FOREIGN KEY (id_pengguna)
        REFERENCES pengguna(id_pengguna)
        ON UPDATE CASCADE
        ON DELETE SET NULL,

    CONSTRAINT chk_riwayat_jenis
        CHECK (jenis_pergerakan IN ('stok_masuk', 'penjualan', 'pembatalan', 'pemusnahan', 'penyesuaian')),

    CONSTRAINT chk_riwayat_stok_sesudah
        CHECK (stok_sesudah >= 0)
);

CREATE INDEX idx_riwayat_stok_batch
    ON riwayat_stok(id_batch);

CREATE INDEX idx_riwayat_stok_created
    ON riwayat_stok(created_at DESC);

-- 10. Tabel audit_aktivitas (jejak audit shift, kas, void/refund, stok, & koreksi rekonsiliasi)
CREATE TABLE audit_aktivitas (
    id_audit BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    id_pelaku BIGINT,
    id_otorisator BIGINT,
    kategori VARCHAR(40) NOT NULL,
    aksi VARCHAR(50) NOT NULL,
    referensi_tabel VARCHAR(40),
    referensi_id BIGINT,
    keterangan TEXT NOT NULL,
    metadata JSONB,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_audit_pelaku
        FOREIGN KEY (id_pelaku)
        REFERENCES pengguna(id_pengguna)
        ON UPDATE CASCADE
        ON DELETE SET NULL,

    CONSTRAINT fk_audit_otorisator
        FOREIGN KEY (id_otorisator)
        REFERENCES pengguna(id_pengguna)
        ON UPDATE CASCADE
        ON DELETE SET NULL
);

CREATE INDEX idx_audit_aktivitas_created
    ON audit_aktivitas(created_at DESC);

CREATE INDEX idx_audit_aktivitas_ref
    ON audit_aktivitas(referensi_tabel, referensi_id);
