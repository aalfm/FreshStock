-- FreshStock UMKM - Pengujian Performa Query (NFR-10 & PRD 13.4)
-- Jalankan dengan: psql -U postgres -d freshstock_umkm -f db/explain_analyze.sql

-- 1. Pencarian produk berdasarkan Primary Key
EXPLAIN (ANALYZE, BUFFERS)
SELECT p.*, k.nama_kategori
FROM produk p
JOIN kategori k ON k.id_kategori = p.id_kategori
WHERE p.id_produk = 1;

-- 2. Daftar produk beserta kategori dan stok layak jual
EXPLAIN (ANALYZE, BUFFERS)
SELECT
    p.id_produk,
    p.nama_produk,
    k.nama_kategori,
    p.harga_jual,
    p.stok_minimum,
    COALESCE(
        SUM(bs.stok_tersisa) FILTER (WHERE bs.tanggal_kedaluwarsa >= CURRENT_DATE),
        0
    ) AS stok_tersedia
FROM produk p
JOIN kategori k ON k.id_kategori = p.id_kategori
LEFT JOIN batch_stok bs ON bs.id_produk = p.id_produk
WHERE p.is_active = true
GROUP BY p.id_produk, p.nama_produk, k.nama_kategori, p.harga_jual, p.stok_minimum
ORDER BY p.nama_produk;

-- 3. Pengambilan batch FEFO untuk satu produk
EXPLAIN (ANALYZE, BUFFERS)
SELECT id_batch, id_produk, stok_tersisa, tanggal_masuk, tanggal_kedaluwarsa
FROM batch_stok
WHERE id_produk = 1
  AND stok_tersisa > 0
  AND tanggal_kedaluwarsa >= CURRENT_DATE
ORDER BY tanggal_kedaluwarsa ASC, tanggal_masuk ASC, id_batch ASC;

-- 4. Riwayat transaksi JOIN detail, batch, produk, pelanggan
EXPLAIN (ANALYZE, BUFFERS)
SELECT
    t.id_transaksi,
    t.tanggal_transaksi,
    COALESCE(pel.nama_pelanggan, 'Pelanggan Umum') AS nama_pelanggan,
    t.total_harga,
    t.metode_pembayaran,
    t.status,
    p.nama_produk,
    dt.jumlah,
    dt.harga_satuan,
    dt.subtotal
FROM transaksi t
LEFT JOIN pelanggan pel ON pel.id_pelanggan = t.id_pelanggan
JOIN detail_transaksi dt ON dt.id_transaksi = t.id_transaksi
JOIN batch_stok bs ON bs.id_batch = dt.id_batch
JOIN produk p ON p.id_produk = bs.id_produk
ORDER BY t.tanggal_transaksi DESC
LIMIT 20;

-- 5. Laporan penjualan & produk terlaris per periode
EXPLAIN (ANALYZE, BUFFERS)
SELECT
    p.id_produk,
    p.nama_produk,
    SUM(dt.jumlah) AS total_terjual,
    SUM(dt.subtotal) AS total_pendapatan
FROM detail_transaksi dt
JOIN transaksi t ON t.id_transaksi = dt.id_transaksi
JOIN batch_stok bs ON bs.id_batch = dt.id_batch
JOIN produk p ON p.id_produk = bs.id_produk
WHERE t.status = 'berhasil'
  AND t.tanggal_transaksi >= CURRENT_DATE - INTERVAL '30 days'
GROUP BY p.id_produk, p.nama_produk
ORDER BY total_terjual DESC;
