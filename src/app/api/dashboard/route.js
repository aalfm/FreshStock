import { NextResponse } from "next/server";
import { query } from "@/lib/db";
import { requireAuth } from "@/lib/auth";
import { EXPIRY_WARNING_DAYS } from "@/lib/format";
import { resolvePublicImage } from "@/lib/publicCatalogCore";

export async function GET() {
  const { error } = await requireAuth(["admin"]);
  if (error) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }

  try {
    const [
      metricsRes,
      outOfStockRes,
      lowStockRes,
      expiringRes,
      expiredRes,
      topProductsRes,
      recentTrxRes,
      salesTrendRes,
      shiftAlertRes,
    ] = await Promise.all([
      query(
        `WITH active_stock AS (
           SELECT
             p.id_produk,
             p.stok_minimum,
             COALESCE(
               SUM(bs.stok_tersisa) FILTER (WHERE bs.tanggal_kedaluwarsa >= CURRENT_DATE),
               0
             )::int AS stok_tersedia
           FROM produk p
           LEFT JOIN batch_stok bs ON bs.id_produk = p.id_produk
           WHERE p.is_active = true
           GROUP BY p.id_produk, p.stok_minimum
         )
         SELECT
           (SELECT COUNT(*)::int FROM active_stock) AS total_produk,
           (SELECT COALESCE(SUM(stok_tersedia), 0)::int FROM active_stock) AS stok_tersedia,
           (SELECT COUNT(*)::int FROM active_stock WHERE stok_tersedia <= 0) AS stok_habis,
           (SELECT COUNT(*)::int FROM active_stock WHERE stok_tersedia > 0 AND stok_tersedia <= stok_minimum) AS stok_menipis,
           (SELECT COUNT(*)::int FROM active_stock WHERE stok_tersedia > stok_minimum) AS stok_aman,
           (
             SELECT COALESCE(SUM(total_harga), 0)::numeric(14,2)
             FROM transaksi
             WHERE status = 'berhasil'
               AND tanggal_transaksi::date >= CURRENT_DATE - INTERVAL '29 days'
           ) AS pendapatan_30_hari`
      ),
      query(
        `SELECT
           p.id_produk,
           p.nama_produk,
           k.nama_kategori,
           p.satuan,
           p.stok_minimum,
           p.gambar_url,
           COALESCE(
             SUM(bs.stok_tersisa) FILTER (WHERE bs.tanggal_kedaluwarsa >= CURRENT_DATE),
             0
           )::int AS stok_tersedia,
           COALESCE(
             SUM(bs.stok_tersisa) FILTER (WHERE bs.tanggal_kedaluwarsa < CURRENT_DATE),
             0
           )::int AS stok_kedaluwarsa
         FROM produk p
         JOIN kategori k ON k.id_kategori = p.id_kategori
         LEFT JOIN batch_stok bs ON bs.id_produk = p.id_produk
         WHERE p.is_active = true
         GROUP BY p.id_produk, p.nama_produk, k.nama_kategori, p.satuan, p.stok_minimum, p.gambar_url
         HAVING COALESCE(SUM(bs.stok_tersisa) FILTER (WHERE bs.tanggal_kedaluwarsa >= CURRENT_DATE), 0) <= 0
         ORDER BY p.nama_produk ASC
         LIMIT 10`
      ),
      query(
        `SELECT
           p.id_produk,
           p.nama_produk,
           k.nama_kategori,
           p.satuan,
           p.stok_minimum,
           p.gambar_url,
           COALESCE(
             SUM(bs.stok_tersisa) FILTER (WHERE bs.tanggal_kedaluwarsa >= CURRENT_DATE),
             0
           )::int AS stok_tersedia
         FROM produk p
         JOIN kategori k ON k.id_kategori = p.id_kategori
         LEFT JOIN batch_stok bs ON bs.id_produk = p.id_produk
         WHERE p.is_active = true
         GROUP BY p.id_produk, p.nama_produk, k.nama_kategori, p.satuan, p.stok_minimum, p.gambar_url
         HAVING COALESCE(SUM(bs.stok_tersisa) FILTER (WHERE bs.tanggal_kedaluwarsa >= CURRENT_DATE), 0) > 0
            AND COALESCE(SUM(bs.stok_tersisa) FILTER (WHERE bs.tanggal_kedaluwarsa >= CURRENT_DATE), 0) <= p.stok_minimum
         ORDER BY stok_tersedia ASC, p.nama_produk ASC
         LIMIT 8`
      ),
      query(
        `SELECT
           bs.id_batch,
           p.nama_produk,
           p.satuan,
           bs.stok_tersisa,
           TO_CHAR(bs.tanggal_kedaluwarsa, 'YYYY-MM-DD') AS tanggal_kedaluwarsa
         FROM batch_stok bs
         JOIN produk p ON p.id_produk = bs.id_produk
         WHERE bs.stok_tersisa > 0
           AND bs.tanggal_kedaluwarsa >= CURRENT_DATE
           AND bs.tanggal_kedaluwarsa <= CURRENT_DATE + ($1 || ' days')::interval
         ORDER BY bs.tanggal_kedaluwarsa ASC
         LIMIT 6`,
        [EXPIRY_WARNING_DAYS]
      ),
      query(
        `SELECT
           bs.id_batch,
           p.nama_produk,
           p.satuan,
           bs.stok_tersisa,
           TO_CHAR(bs.tanggal_kedaluwarsa, 'YYYY-MM-DD') AS tanggal_kedaluwarsa
         FROM batch_stok bs
         JOIN produk p ON p.id_produk = bs.id_produk
         WHERE bs.stok_tersisa > 0
           AND bs.tanggal_kedaluwarsa < CURRENT_DATE
         ORDER BY bs.tanggal_kedaluwarsa DESC
         LIMIT 6`
      ),
      query(
        `SELECT
           p.id_produk,
           p.nama_produk,
           p.satuan,
           SUM(dt.jumlah)::int AS total_terjual,
           SUM(dt.subtotal)::numeric(14,2) AS total_pendapatan
         FROM detail_transaksi dt
         JOIN transaksi t ON t.id_transaksi = dt.id_transaksi
         JOIN batch_stok bs ON bs.id_batch = dt.id_batch
         JOIN produk p ON p.id_produk = bs.id_produk
         WHERE t.status = 'berhasil'
         GROUP BY p.id_produk, p.nama_produk, p.satuan
         ORDER BY total_terjual DESC
         LIMIT 5`
      ),
      query(
        `SELECT
           t.id_transaksi,
           COALESCE(pel.nama_pelanggan, 'Pelanggan Umum') AS nama_pelanggan,
           COALESCE(pgn.nama_lengkap, '-') AS nama_kasir,
           t.tanggal_transaksi,
           t.total_harga,
           t.metode_pembayaran,
           t.status
         FROM transaksi t
         LEFT JOIN pelanggan pel ON pel.id_pelanggan = t.id_pelanggan
         LEFT JOIN pengguna pgn ON pgn.id_pengguna = t.id_pengguna
         ORDER BY t.tanggal_transaksi DESC
         LIMIT 5`
      ),
      query(
        `SELECT
           TO_CHAR(d::date, 'YYYY-MM-DD') AS tanggal,
           COALESCE(SUM(t.total_harga), 0)::numeric(14,2) AS pendapatan,
           COUNT(t.id_transaksi)::int AS jumlah_transaksi
         FROM generate_series(CURRENT_DATE - INTERVAL '6 days', CURRENT_DATE, '1 day') d
         LEFT JOIN transaksi t
           ON t.tanggal_transaksi::date = d::date
          AND t.status = 'berhasil'
         GROUP BY d
         ORDER BY d ASC`
      ),
      query(
        `SELECT
           COUNT(*) FILTER (WHERE status IN ('buka', 'menunggu_alasan'))::int AS shift_aktif,
           COUNT(*) FILTER (WHERE status = 'tutup' AND reconciliation_status <> 'sesuai')::int AS shift_selisih
         FROM shift_kasir`
      ),
    ]);

    const normalizeImg = (rows) =>
      rows.map((r) => ({
        ...r,
        gambar_url: r.gambar_url || resolvePublicImage(r.nama_produk),
      }));

    return NextResponse.json({
      data: {
        warning_days: EXPIRY_WARNING_DAYS,
        metrics: metricsRes.rows[0],
        out_of_stock: normalizeImg(outOfStockRes.rows),
        low_stock: normalizeImg(lowStockRes.rows),
        expiring_soon: expiringRes.rows,
        expired_batches: expiredRes.rows,
        top_products: topProductsRes.rows,
        recent_transactions: recentTrxRes.rows,
        sales_trend: salesTrendRes.rows,
        shift_summary: shiftAlertRes.rows[0] || {
          shift_aktif: 0,
          shift_selisih: 0,
        },
      },
    });
  } catch (err) {
    console.error("GET /api/dashboard error:", err);
    return NextResponse.json(
      { error: "Gagal memuat ringkasan dashboard." },
      { status: 500 }
    );
  }
}
