import { NextResponse } from "next/server";
import { query } from "@/lib/db";
import { requireAuth } from "@/lib/auth";
import { getLocalDateString } from "@/lib/format";

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export async function GET(request) {
  const { error } = await requireAuth(["admin"]);
  if (error) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }

  try {
    const { searchParams } = new URL(request.url);
    const now = new Date();
    const today = getLocalDateString(now);
    const thirtyDaysAgoDate = new Date(now);
    thirtyDaysAgoDate.setDate(thirtyDaysAgoDate.getDate() - 29);
    const thirtyDaysAgo = getLocalDateString(thirtyDaysAgoDate);

    const dateFrom = searchParams.get("date_from") || thirtyDaysAgo;
    const dateTo = searchParams.get("date_to") || today;

    if (!ISO_DATE_RE.test(dateFrom) || !ISO_DATE_RE.test(dateTo)) {
      return NextResponse.json(
        { error: "Format tanggal laporan tidak valid." },
        { status: 400 }
      );
    }

    if (dateTo < dateFrom) {
      return NextResponse.json(
        { error: "Tanggal akhir tidak boleh lebih awal dari tanggal mulai." },
        { status: 400 }
      );
    }

    const [summaryRes, dailyRes, topProductsRes] = await Promise.all([
      query(
        `SELECT
           (
             SELECT COALESCE(SUM(t.total_harga), 0)::numeric(14,2)
             FROM transaksi t
             WHERE t.status = 'berhasil'
               AND t.tanggal_transaksi::date >= $1::date
               AND t.tanggal_transaksi::date <= $2::date
           ) AS total_pendapatan,
           (
             SELECT COUNT(*)::int
             FROM transaksi t
             WHERE t.status = 'berhasil'
               AND t.tanggal_transaksi::date >= $1::date
               AND t.tanggal_transaksi::date <= $2::date
           ) AS jumlah_transaksi,
           (
             SELECT COALESCE(SUM(dt.jumlah), 0)::int
             FROM detail_transaksi dt
             JOIN transaksi t ON t.id_transaksi = dt.id_transaksi
             WHERE t.status = 'berhasil'
               AND t.tanggal_transaksi::date >= $1::date
               AND t.tanggal_transaksi::date <= $2::date
           ) AS total_unit_terjual`,
        [dateFrom, dateTo]
      ),
      query(
        `SELECT
           TO_CHAR(t.tanggal_transaksi::date, 'YYYY-MM-DD') AS tanggal,
           COUNT(t.id_transaksi)::int AS jumlah_transaksi,
           COALESCE(SUM(t.total_harga), 0)::numeric(14,2) AS pendapatan
         FROM transaksi t
         WHERE t.status = 'berhasil'
           AND t.tanggal_transaksi::date >= $1::date
           AND t.tanggal_transaksi::date <= $2::date
         GROUP BY t.tanggal_transaksi::date
         ORDER BY t.tanggal_transaksi::date ASC`,
        [dateFrom, dateTo]
      ),
      query(
        `SELECT
           p.id_produk,
           p.nama_produk,
           k.nama_kategori,
           p.satuan,
           SUM(dt.jumlah)::int AS total_terjual,
           SUM(dt.subtotal)::numeric(14,2) AS total_pendapatan
         FROM detail_transaksi dt
         JOIN transaksi t ON t.id_transaksi = dt.id_transaksi
         JOIN batch_stok bs ON bs.id_batch = dt.id_batch
         JOIN produk p ON p.id_produk = bs.id_produk
         JOIN kategori k ON k.id_kategori = p.id_kategori
         WHERE t.status = 'berhasil'
           AND t.tanggal_transaksi::date >= $1::date
           AND t.tanggal_transaksi::date <= $2::date
         GROUP BY p.id_produk, p.nama_produk, k.nama_kategori, p.satuan
         ORDER BY total_terjual DESC, total_pendapatan DESC`,
        [dateFrom, dateTo]
      ),
    ]);

    return NextResponse.json({
      data: {
        date_from: dateFrom,
        date_to: dateTo,
        summary: summaryRes.rows[0],
        daily_sales: dailyRes.rows,
        top_products: topProductsRes.rows,
      },
    });
  } catch (err) {
    console.error("GET /api/laporan error:", err);
    return NextResponse.json(
      { error: "Gagal memuat laporan penjualan." },
      { status: 500 }
    );
  }
}
