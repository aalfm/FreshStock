import { NextResponse } from "next/server";
import { isPositiveSafeInt, parseJsonBody, query } from "@/lib/db";
import { requireAuth, verifyPassword } from "@/lib/auth";
import { BusinessError, cancelSaleTransaction } from "@/lib/fefo";

export async function GET(_request, { params }) {
  const { error, session } = await requireAuth(["admin", "kasir"]);
  if (error) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }

  try {
    const { id } = await params;
    if (!isPositiveSafeInt(id)) {
      return NextResponse.json(
        { error: "ID transaksi tidak valid." },
        { status: 400 }
      );
    }
    const idTransaksi = Number(id);

    const headerRes = await query(
      `SELECT
         t.id_transaksi,
         t.id_pelanggan,
         COALESCE(pel.nama_pelanggan, 'Pelanggan Umum') AS nama_pelanggan,
         pel.no_hp AS no_hp_pelanggan,
         t.id_pengguna,
         t.id_shift,
         COALESCE(pgn.nama_lengkap, '-') AS nama_kasir,
         t.tanggal_transaksi,
         t.total_harga,
         t.metode_pembayaran,
         t.uang_dibayar,
         t.kembalian,
         t.status,
         t.jenis_pembatalan,
         t.alasan_pembatalan,
         t.dibatalkan_pada,
         COALESCE(pcan.nama_lengkap, '') AS dibatalkan_oleh_nama
       FROM transaksi t
       LEFT JOIN pelanggan pel ON pel.id_pelanggan = t.id_pelanggan
       LEFT JOIN pengguna pgn ON pgn.id_pengguna = t.id_pengguna
       LEFT JOIN pengguna pcan ON pcan.id_pengguna = t.dibatalkan_oleh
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
  const { error, session } = await requireAuth(["admin", "kasir"]);
  if (error) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }

  try {
    const { id } = await params;
    if (!isPositiveSafeInt(id)) {
      return NextResponse.json(
        { error: "ID transaksi tidak valid." },
        { status: 400 }
      );
    }
    const idTransaksi = Number(id);

    const { data: body, error: jsonError } = await parseJsonBody(request);
    if (jsonError) {
      return NextResponse.json({ error: jsonError }, { status: 400 });
    }

    const rawAction = String(body?.action || "").trim().toLowerCase();
    const actionMap = {
      cancel: "pembatalan",
      pembatalan: "pembatalan",
      void: "void",
      refund: "refund",
    };
    const jenis = actionMap[rawAction];
    if (!jenis) {
      return NextResponse.json(
        { error: "Aksi tidak dikenali. Gunakan pembatalan, void, atau refund." },
        { status: 400 }
      );
    }

    const alasan = String(body?.alasan || "").trim();
    if (alasan.length < 3) {
      return NextResponse.json(
        { error: "Alasan pembatalan / void / refund wajib diisi minimal 3 karakter." },
        { status: 400 }
      );
    }

    let idOtorisator = session.id_pengguna;

    // Jika diajukan oleh kasir, wajib verifikasi pemilik/admin dan pastikan transaksi miliknya
    if (session.peran === "kasir") {
      const trxCheck = await query(
        `SELECT id_pengguna FROM transaksi WHERE id_transaksi = $1`,
        [idTransaksi]
      );
      if (trxCheck.rowCount === 0) {
        return NextResponse.json(
          { error: "Transaksi tidak ditemukan." },
          { status: 404 }
        );
      }
      if (Number(trxCheck.rows[0].id_pengguna) !== Number(session.id_pengguna)) {
        return NextResponse.json(
          { error: "Anda tidak berhak mengajukan void/refund transaksi kasir lain." },
          { status: 403 }
        );
      }

      const adminUsername = String(body?.admin_username || "")
        .trim()
        .toLowerCase();
      const adminPassword = String(body?.admin_password || "");
      if (!adminUsername || !adminPassword) {
        return NextResponse.json(
          {
            error:
              "Void/refund oleh kasir memerlukan otorisasi username dan password Pemilik/Admin.",
          },
          { status: 403 }
        );
      }

      const adminRes = await query(
        `SELECT id_pengguna, username, password_hash, peran, is_active
         FROM pengguna
         WHERE username = $1`,
        [adminUsername]
      );
      if (adminRes.rowCount === 0) {
        return NextResponse.json(
          { error: "Akun otorisasi Pemilik/Admin tidak valid." },
          { status: 403 }
        );
      }
      const adminRow = adminRes.rows[0];
      if (
        !adminRow.is_active ||
        adminRow.peran !== "admin" ||
        !verifyPassword(adminPassword, adminRow.password_hash)
      ) {
        return NextResponse.json(
          { error: "Otorisasi Pemilik/Admin ditolak: kredensial tidak valid." },
          { status: 403 }
        );
      }
      idOtorisator = Number(adminRow.id_pengguna);
    }

    const updated = await cancelSaleTransaction(idTransaksi, session.id_pengguna, {
      jenis,
      alasan,
      id_otorisator: idOtorisator,
    });
    return NextResponse.json({
      message:
        "Transaksi berhasil dibatalkan, stok dikembalikan ke batch asal, dan tercatat pada audit trail.",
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

export async function DELETE() {
  return NextResponse.json(
    {
      error:
        "Transaksi yang sudah tercatat tidak dapat dihapus langsung. Gunakan pembatalan/void/refund berotorisasi.",
    },
    { status: 405 }
  );
}
