-- FreshStock UMKM - Seed Data Dummy
-- Password akun demo:
--   admin / admin123
--   kasir / kasir123

BEGIN;

INSERT INTO pengguna (username, nama_lengkap, password_hash, peran) VALUES
('admin', 'Budi Santoso (Pemilik)', 'd1a732776bc04d70ff321b1f49f92ae1:68e8339152325a5923058f60871167ffa8691f967131c5c2e10b63ef973da2337b0c913120c953799ae4a89f8184302bf766e643598eee18e39001808ecdeb5f', 'admin'),
('kasir', 'Siti Rahma (Kasir)', '6aa9161757d38f352784eb65c707f2c2:94a712423a00032f501c6d3680493edd3200e9fcf274409a3282a11aeea109ee22b319541f45f73429d70d91b459a27c28c50db61dc5f83782b51ea5f5ad0408', 'kasir'),
('kasir2', 'Rizky Pratama (Kasir 2)', '6aa9161757d38f352784eb65c707f2c2:94a712423a00032f501c6d3680493edd3200e9fcf274409a3282a11aeea109ee22b319541f45f73429d70d91b459a27c28c50db61dc5f83782b51ea5f5ad0408', 'kasir');

INSERT INTO kategori (nama_kategori, deskripsi) VALUES
('Minuman Segar', 'Jus buah, teh seduh, kopi susu, dan minuman kemasan dingin'),
('Roti & Kue', 'Roti tawar, pastry, kue basah, dan bolu harian'),
('Susu & Olahan', 'Susu segar pasteurisasi, yogurt, dan keju kemasan'),
('Makanan Ringan', 'Keripik, biskuit, kacang panggang, dan camilan UMKM');

INSERT INTO produk (id_kategori, nama_produk, deskripsi, harga_jual, satuan, stok_minimum, gambar_url) VALUES
(1, 'Jus Jeruk Peras 250ml', 'Jus jeruk segar tanpa pengawet', 12000.00, 'botol', 15, '/products/jus-jeruk.jpg'),
(1, 'Kopi Susu Gula Aren 250ml', 'Espresso house blend dengan susu segar dan gula aren', 18000.00, 'botol', 10, '/products/kopi-susu.jpg'),
(2, 'Roti Tawar Gandum', 'Roti tawar gandum lembut isi 10 lembar', 22000.00, 'bungkus', 8, '/products/roti-tawar.jpg'),
(2, 'Croissant Butter', 'Pastry renyah dengan mentega asli', 16000.00, 'pcs', 10, '/products/croissant-butter.jpg'),
(3, 'Susu Segar Pasteurisasi 1L', 'Susu sapi murni pasteurisasi siap minum', 28000.00, 'kotak', 12, '/products/susu-segar.jpg'),
(3, 'Yogurt Stroberi 200ml', 'Yogurt probiotik rasa stroberi', 14000.00, 'cup', 10, '/products/yogurt-stroberi.jpg'),
(4, 'Keripik Pisang Cokelat 150g', 'Keripik pisang renyah lapis cokelat lumer', 15000.00, 'bungkus', 10, '/products/keripik-pisang.jpg'),
(4, 'Kacang Mete Panggang 100g', 'Kacang mete panggang gurih kemasan pouch', 25000.00, 'pouch', 5, '/products/kacang-mete.jpg');

INSERT INTO pelanggan (nama_pelanggan, no_hp, alamat) VALUES
('Warung Bu Tini', '081234567801', 'Jl. Melati No. 14, Bandung'),
('Kopi Senja Reseller', '081398765432', 'Jl. Dago Atas No. 88, Bandung'),
('Ibu Ratna', '085611223344', 'Komp. Griya Asri Blok B2');

-- Batch stok dengan tanggal relatif terhadap CURRENT_DATE agar status selalu akurat:
-- Beberapa batch aman (> 7 hari), mendekati kedaluwarsa (0..7 hari), dan 1 batch kedaluwarsa (< CURRENT_DATE)
INSERT INTO batch_stok (id_produk, jumlah_masuk, stok_tersisa, tanggal_masuk, tanggal_kedaluwarsa) VALUES
-- Produk 1: Jus Jeruk (2 batch FEFO: 1 mendekati kedaluwarsa 3 hari lagi, 1 aman 14 hari lagi)
(1, 20, 8, CURRENT_DATE - INTERVAL '4 days', CURRENT_DATE + INTERVAL '3 days'),
(1, 24, 24, CURRENT_DATE - INTERVAL '1 day', CURRENT_DATE + INTERVAL '14 days'),
-- Produk 2: Kopi Susu (stok menipis: total layak jual 6 <= stok_minimum 10)
(2, 15, 6, CURRENT_DATE - INTERVAL '2 days', CURRENT_DATE + INTERVAL '5 days'),
-- Produk 3: Roti Tawar (1 batch kedaluwarsa tidak boleh dijual + 1 batch aman)
(3, 10, 4, CURRENT_DATE - INTERVAL '10 days', CURRENT_DATE - INTERVAL '2 days'),
(3, 12, 12, CURRENT_DATE, CURRENT_DATE + INTERVAL '6 days'),
-- Produk 4: Croissant (aman)
(4, 20, 16, CURRENT_DATE - INTERVAL '1 day', CURRENT_DATE + INTERVAL '10 days'),
-- Produk 5: Susu Segar (stok menipis: total 8 <= 12)
(5, 16, 8, CURRENT_DATE - INTERVAL '3 days', CURRENT_DATE + INTERVAL '4 days'),
-- Produk 6: Yogurt (aman)
(6, 30, 22, CURRENT_DATE - INTERVAL '2 days', CURRENT_DATE + INTERVAL '20 days'),
-- Produk 7: Keripik Pisang (aman jangka panjang)
(7, 40, 35, CURRENT_DATE - INTERVAL '5 days', CURRENT_DATE + INTERVAL '45 days'),
-- Produk 8: Kacang Mete (aman jangka panjang)
(8, 25, 20, CURRENT_DATE - INTERVAL '3 days', CURRENT_DATE + INTERVAL '60 days');

-- Beberapa transaksi historis untuk mengisi Dashboard & Laporan
INSERT INTO transaksi (id_pelanggan, id_pengguna, tanggal_transaksi, total_harga, metode_pembayaran, status) VALUES
(1, 2, CURRENT_TIMESTAMP - INTERVAL '2 days', 120000.00, 'Transfer', 'berhasil'),
(NULL, 2, CURRENT_TIMESTAMP - INTERVAL '1 day', 86000.00, 'QRIS', 'berhasil'),
(2, 1, CURRENT_TIMESTAMP - INTERVAL '3 hours', 140000.00, 'Tunai', 'berhasil');

INSERT INTO detail_transaksi (id_transaksi, id_batch, jumlah, harga_satuan, subtotal) VALUES
(1, 1, 5, 12000.00, 60000.00),
(1, 9, 4, 15000.00, 60000.00),
(2, 3, 3, 18000.00, 54000.00),
(2, 6, 2, 16000.00, 32000.00),
(3, 7, 5, 28000.00, 140000.00);

INSERT INTO riwayat_stok (id_batch, id_pengguna, jenis_pergerakan, perubahan_stok, stok_sebelum, stok_sesudah, referensi_id, catatan) VALUES
(1, 1, 'stok_masuk', 20, 0, 20, NULL, 'Stok masuk awal Jus Jeruk Peras'),
(2, 1, 'stok_masuk', 24, 0, 24, NULL, 'Stok masuk tambahan Jus Jeruk Peras'),
(3, 1, 'stok_masuk', 15, 0, 15, NULL, 'Stok masuk Kopi Susu Gula Aren'),
(4, 1, 'stok_masuk', 10, 0, 10, NULL, 'Stok masuk Roti Tawar Gandum'),
(5, 1, 'stok_masuk', 12, 0, 12, NULL, 'Stok masuk baru Roti Tawar Gandum'),
(6, 1, 'stok_masuk', 20, 0, 20, NULL, 'Stok masuk Croissant Butter'),
(7, 1, 'stok_masuk', 16, 0, 16, NULL, 'Stok masuk Susu Segar Pasteurisasi'),
(8, 1, 'stok_masuk', 30, 0, 30, NULL, 'Stok masuk Yogurt Stroberi'),
(9, 1, 'stok_masuk', 40, 0, 40, NULL, 'Stok masuk Keripik Pisang Cokelat'),
(10, 1, 'stok_masuk', 25, 0, 25, NULL, 'Stok masuk Kacang Mete Panggang'),
(1, 2, 'penjualan', -5, 13, 8, 1, 'Penjualan TRX-0001'),
(9, 2, 'penjualan', -4, 39, 35, 1, 'Penjualan TRX-0001'),
(3, 2, 'penjualan', -3, 9, 6, 2, 'Penjualan TRX-0002'),
(6, 2, 'penjualan', -2, 18, 16, 2, 'Penjualan TRX-0002'),
(7, 1, 'penjualan', -5, 13, 8, 3, 'Penjualan TRX-0003');

COMMIT;
