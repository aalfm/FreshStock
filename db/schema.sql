-- FreshStock UMKM - PostgreSQL Schema
-- Mengacu pada schema (2).md & prd (2).md (tanpa ORM)

-- Hapus tabel jika ingin reset bersih (urutan anak -> induk)
DROP TABLE IF EXISTS riwayat_stok CASCADE;
DROP TABLE IF EXISTS detail_transaksi CASCADE;
DROP TABLE IF EXISTS batch_stok CASCADE;
DROP TABLE IF EXISTS transaksi CASCADE;
DROP TABLE IF EXISTS pelanggan CASCADE;
DROP TABLE IF EXISTS produk CASCADE;
DROP TABLE IF EXISTS kategori CASCADE;
DROP TABLE IF EXISTS pengguna CASCADE;

-- 0. Tabel pengguna (untuk FR-01 Autentikasi, FR-02 Otorisasi, NFR-03 Keamanan)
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

-- 2. Tabel produk
CREATE TABLE produk (
    id_produk BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    id_kategori BIGINT NOT NULL,
    nama_produk VARCHAR(150) NOT NULL,
    deskripsi TEXT,
    harga_jual NUMERIC(12, 2) NOT NULL,
    satuan VARCHAR(30) NOT NULL,
    stok_minimum INTEGER NOT NULL DEFAULT 0,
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

-- 4. Tabel transaksi
CREATE TABLE transaksi (
    id_transaksi BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    id_pelanggan BIGINT,
    id_pengguna BIGINT,
    tanggal_transaksi TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    total_harga NUMERIC(14, 2) NOT NULL DEFAULT 0,
    metode_pembayaran VARCHAR(30) NOT NULL,
    uang_dibayar NUMERIC(14, 2),
    kembalian NUMERIC(14, 2),
    status VARCHAR(20) NOT NULL,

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

    CONSTRAINT chk_transaksi_total
        CHECK (total_harga >= 0),

    CONSTRAINT chk_transaksi_metode
        CHECK (metode_pembayaran IN ('Tunai', 'QRIS', 'Transfer', 'Kartu')),

    CONSTRAINT chk_transaksi_status
        CHECK (status IN ('berhasil', 'dibatalkan'))
);

-- 5. Tabel batch_stok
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

-- 6. Tabel detail_transaksi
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

-- Indeks untuk performa query (schema (2).md Bagian 10)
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

CREATE INDEX idx_detail_transaksi_header
    ON detail_transaksi(id_transaksi);

CREATE INDEX idx_detail_batch
    ON detail_transaksi(id_batch);

-- 7. Tabel riwayat_stok (audit log pergerakan stok per batch)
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
