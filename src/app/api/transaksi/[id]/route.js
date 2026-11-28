import { NextResponse } from "next/server";
import { parseJsonBody, query } from "@/lib/db";
import { requireAuth } from "@/lib/auth";
import { BusinessError, cancelSaleTransaction } from "@/lib/fefo";

export async function GET(_request, { params }) {
  const { error, session } = await requireAuth(["admin", "kasir"]);
  if (error) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }

  try {
    const { id } = await params;
    const idTransaksi = Number(id);
    if (!Number.isInteger(idTransaksi) || idTransaksi <= 0) {
      return NextResponse.json(
        { error: "ID transaksi tidak valid." },
        { status: 400 }
      );
    }

    const headerRes = await query(
      `SELECT
         t.id_transaksi,
         t.id_pelanggan,
         COALESCE(pel.nama_pelanggan, 'Pelanggan Umum') AS nama_pelanggan,
         pel.no_hp AS no_hp_pelanggan,
         t.id_pengguna,
         COALESCE(pgn.nama_lengkap, '-') AS nama_kasir,
         t.tanggal_transaksi,
         t.total_harga,
         t.metode_pembayaran,
         t.uang_dibayar,
         t.kembalian,
         t.status
       FROM transaksi t
       LEFT JOIN pelanggan pel ON pel.id_pelanggan = t.id_pelanggan
       LEFT JOIN pengguna pgn ON pgn.id_pengguna = t.id_pengguna
       WHERE t.id_transaksi = $1`,
      [idTransaksi]
    );

    if (headerRes.rowCount === 0) {
      return NextResponse.json(
        { error: "Transaksi tidak ditemukan." },
        { status: 404 }
      );
    }

    const header = headerRes.rows[0];
    if (
      session.peran === "kasir" &&
      Number(header.id_pengguna) !== Number(session.id_pengguna)
    ) {
      return NextResponse.json(
        { error: "Anda tidak memiliki izin melihat transaksi ini." },
        { status: 403 }
      );
    }

    const detailRes = await query(
      `SELECT
         dt.id_detail,
         dt.id_batch,
         p.id_produk,
         p.nama_produk,
         p.satuan,
         TO_CHAR(bs.tanggal_masuk, 'YYYY-MM-DD') AS tanggal_masuk,
         TO_CHAR(bs.tanggal_kedaluwarsa, 'YYYY-MM-DD') AS tanggal_kedaluwarsa,
         dt.jumlah,
         dt.harga_satuan,
         dt.subtotal
       FROM detail_transaksi dt
       JOIN batch_stok bs ON bs.id_batch = dt.id_batch
       JOIN produk p ON p.id_produk = bs.id_produk
       WHERE dt.id_transaksi = $1
       ORDER BY dt.id_detail ASC`,
      [idTransaksi]
    );

    return NextResponse.json({
      data: {
        ...header,
        details: detailRes.rows,
      },
    });
  } catch (err) {
    console.error("GET /api/transaksi/[id] error:", err);
    return NextResponse.json(
      { error: "Gagal memuat detail transaksi." },
      { status: 500 }
    );
  }
}

export async function PATCH(request, { params }) {
  const { error, session } = await requireAuth(["admin"]);
  if (error) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }

  try {
    const { id } = await params;
    const { data: body, error: jsonError } = await parseJsonBody(request);
    if (jsonError) {
      return NextResponse.json({ error: jsonError }, { status: 400 });
    }
    if (body?.action !== "cancel") {
      return NextResponse.json(
        { error: "Aksi tidak dikenali." },
        { status: 400 }
      );
    }

    const updated = await cancelSaleTransaction(id, session.id_pengguna);
    return NextResponse.json({
      message:
        "Transaksi berhasil dibatalkan dan stok dikembalikan ke batch asal.",
      data: updated,
    });
  } catch (err) {
    if (err instanceof BusinessError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("PATCH /api/transaksi/[id] error:", err);
    return NextResponse.json(
      { error: "Gagal membatalkan transaksi." },
      { status: 500 }
    );
  }
}
