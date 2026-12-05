import { NextResponse } from "next/server";
import { isPositiveSafeInt, mapPgError, parseJsonBody, parsePagination, query } from "@/lib/db";
import { requireAuth } from "@/lib/auth";
import { BusinessError, createSaleTransaction } from "@/lib/fefo";
import { isValidIsoDate, parseExactTransactionId } from "@/lib/format";

export async function GET(request) {
  const { error, session } = await requireAuth(["admin", "kasir"]);
  if (error) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }

  try {
    const { searchParams } = new URL(request.url);
    const search = String(searchParams.get("search") || "").trim();
    const status = searchParams.get("status");
    const metode = searchParams.get("metode");
    const idShift = searchParams.get("id_shift");
    const dateFrom = searchParams.get("date_from");
    const dateTo = searchParams.get("date_to");
    const { page, limit, offset } = parsePagination(searchParams, 20, 100);

    const conditions = [];
    const params = [];
    let activeShiftId = null;

    // Kasir hanya melihat transaksi yang dibuat olehnya.
    // Opsi 2 (Blind Closing Hybrid): jika shift kasir sedang aktif, sembunyikan transaksi
    // pada shift berjalan dari daftar umum, kecuali pencarian persis nomor struk/ID transaksi.
    if (session.peran === "kasir") {
      params.push(session.id_pengguna);
      conditions.push(`t.id_pengguna = $${params.length}`);

      const activeShiftRes = await query(
        `SELECT id_shift
         FROM shift_kasir
         WHERE id_pengguna = $1
           AND status IN ('buka', 'menunggu_alasan')
         ORDER BY opened_at DESC
         LIMIT 1`,
        [session.id_pengguna]
      );
      activeShiftId = activeShiftRes.rows[0]?.id_shift
        ? Number(activeShiftRes.rows[0].id_shift)
        : null;

      if (activeShiftId !== null) {
        const exactSearchId = parseExactTransactionId(search);
        params.push(activeShiftId);
        const activeShiftParam = `$${params.length}`;
        if (exactSearchId !== null) {
          params.push(exactSearchId);
          const exactIdParam = `$${params.length}`;
          conditions.push(
            `(t.id_shift IS DISTINCT FROM ${activeShiftParam} OR t.id_transaksi = ${exactIdParam})`
          );
        } else {
          conditions.push(`t.id_shift IS DISTINCT FROM ${activeShiftParam}`);
        }
      }
    }

    if (idShift) {
      if (!isPositiveSafeInt(idShift)) {
        return NextResponse.json(
          { error: "Filter shift tidak valid." },
          { status: 400 }
        );
      }
      params.push(Number(idShift));
      conditions.push(`t.id_shift = $${params.length}`);
    }

    if (search) {
      const hasTrxPrefix = /^TRX-/i.test(search);
      const numericId = search.replace(/^TRX-0*/i, "");
      const parsedId = Number(numericId);
      const isValidId =
        /^\d+$/.test(numericId) &&
        Number.isSafeInteger(parsedId) &&
        parsedId > 0;

      if (isValidId && hasTrxPrefix) {
        params.push(parsedId);
        conditions.push(`t.id_transaksi = $${params.length}`);
      } else if (isValidId) {
        params.push(parsedId);
        const idIdx = params.length;
        params.push(`%${search}%`);
        const nameIdx = params.length;
        conditions.push(
          `(t.id_transaksi = $${idIdx} OR COALESCE(pel.nama_pelanggan, 'Pelanggan Umum') ILIKE $${nameIdx})`
        );
      } else {
        params.push(`%${search}%`);
        conditions.push(
          `COALESCE(pel.nama_pelanggan, 'Pelanggan Umum') ILIKE $${params.length}`
        );
      }
    }

    if (status && (status === "berhasil" || status === "dibatalkan")) {
      params.push(status);
      conditions.push(`t.status = $${params.length}`);
    }
    if (metode && ["Tunai", "QRIS", "Transfer", "Kartu"].includes(metode)) {
      params.push(metode);
      conditions.push(`t.metode_pembayaran = $${params.length}`);
    }
    if (dateFrom) {
      if (!isValidIsoDate(dateFrom)) {
        return NextResponse.json(
          { error: "Format tanggal awal tidak valid." },
          { status: 400 }
        );
      }
      params.push(dateFrom);
      conditions.push(`t.tanggal_transaksi::date >= $${params.length}::date`);
    }
    if (dateTo) {
      if (!isValidIsoDate(dateTo)) {
        return NextResponse.json(
          { error: "Format tanggal akhir tidak valid." },
          { status: 400 }
        );
      }
      params.push(dateTo);
      conditions.push(`t.tanggal_transaksi::date <= $${params.length}::date`);
    }
    if (dateFrom && dateTo && dateTo < dateFrom) {
      return NextResponse.json(
        { error: "Tanggal akhir tidak boleh lebih awal dari tanggal mulai." },
        { status: 400 }
      );
    }

    const whereClause =
      conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

    const countRes = await query(
      `SELECT COUNT(*)::int AS total
       FROM transaksi t
       LEFT JOIN pelanggan pel ON pel.id_pelanggan = t.id_pelanggan
       ${whereClause}`,
      params
    );
    const total = countRes.rows[0]?.total || 0;

    const listParams = [...params, limit, offset];
    const res = await query(
      `SELECT
         t.id_transaksi,
         t.id_pelanggan,
         COALESCE(pel.nama_pelanggan, 'Pelanggan Umum') AS nama_pelanggan,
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
         COALESCE(pcan.nama_lengkap, '') AS dibatalkan_oleh_nama,
         COUNT(dt.id_detail)::int AS jumlah_baris,
         COALESCE(SUM(dt.jumlah), 0)::int AS total_unit
       FROM transaksi t
       LEFT JOIN pelanggan pel ON pel.id_pelanggan = t.id_pelanggan
       LEFT JOIN pengguna pgn ON pgn.id_pengguna = t.id_pengguna
       LEFT JOIN pengguna pcan ON pcan.id_pengguna = t.dibatalkan_oleh
       LEFT JOIN detail_transaksi dt ON dt.id_transaksi = t.id_transaksi
       ${whereClause}
       GROUP BY
         t.id_transaksi, t.id_pelanggan, pel.nama_pelanggan,
         t.id_pengguna, t.id_shift, pgn.nama_lengkap,
         t.tanggal_transaksi, t.total_harga, t.metode_pembayaran,
         t.uang_dibayar, t.kembalian, t.status,
         t.jenis_pembatalan, t.alasan_pembatalan, t.dibatalkan_pada, pcan.nama_lengkap
       ORDER BY t.tanggal_transaksi DESC, t.id_transaksi DESC
       LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
      listParams
    );

    return NextResponse.json({
      data: res.rows,
      shift_history_restricted: activeShiftId !== null,
      pagination: {
        page,
        limit,
        total,
        total_pages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  } catch (err) {
    console.error("GET /api/transaksi error:", err);
    return NextResponse.json(
      { error: "Gagal memuat riwayat transaksi." },
      { status: 500 }
    );
  }
}

export async function POST(request) {
  const { error, session } = await requireAuth(["kasir"]);
  if (error) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }

  let rawIdempotencyKey = null;
  try {
    const { data: body, error: jsonError } = await parseJsonBody(request);
    if (jsonError) {
      return NextResponse.json({ error: jsonError }, { status: 400 });
    }

    rawIdempotencyKey =
      body?.idempotency_key ?? request.headers.get("x-idempotency-key") ?? null;

    const result = await createSaleTransaction({
      id_pelanggan: body?.id_pelanggan ?? null,
      id_pengguna: session.id_pengguna,
      id_shift: body?.id_shift ?? null,
      idempotency_key: rawIdempotencyKey,
      require_active_shift: true,
      metode_pembayaran: body?.metode_pembayaran,
      uang_dibayar: body?.uang_dibayar ?? null,
      items: body?.items,
    });

    return NextResponse.json(
      {
        message: result.idempotent_replay
          ? "Transaksi sebelumnya sudah tercatat."
          : "Transaksi penjualan berhasil disimpan.",
        data: result,
      },
      { status: result.idempotent_replay ? 200 : 201 }
    );
  } catch (err) {
    // Jika terjadi tabrakan paralel exact idempotency key, kembalikan transaksi yang sudah berhasil tersimpan
    if (err?.code === "23505" && rawIdempotencyKey) {
      try {
        const cleanKey = String(rawIdempotencyKey).trim();
        const existingRes = await query(
          `SELECT
             id_transaksi, id_pelanggan, id_pengguna, id_shift, idempotency_key,
             tanggal_transaksi, total_harga, metode_pembayaran, uang_dibayar, kembalian, status
           FROM transaksi
           WHERE id_pengguna = $1 AND idempotency_key = $2`,
          [session.id_pengguna, cleanKey]
        );
        if (existingRes.rowCount > 0) {
          const trx = existingRes.rows[0];
          const detailRes = await query(
            `SELECT
               dt.id_detail, dt.id_transaksi, dt.id_batch, dt.jumlah, dt.harga_satuan, dt.subtotal,
               p.nama_produk, p.satuan,
               TO_CHAR(bs.tanggal_kedaluwarsa, 'YYYY-MM-DD') AS tanggal_kedaluwarsa
             FROM detail_transaksi dt
             JOIN batch_stok bs ON bs.id_batch = dt.id_batch
             JOIN produk p ON p.id_produk = bs.id_produk
             WHERE dt.id_transaksi = $1
             ORDER BY dt.id_detail ASC`,
            [trx.id_transaksi]
          );
          return NextResponse.json(
            {
              message: "Transaksi sebelumnya sudah tercatat.",
              data: {
                transaksi: trx,
                details: detailRes.rows,
                idempotent_replay: true,
              },
            },
            { status: 200 }
          );
        }
      } catch {
        // lanjutkan ke mapper error standar
      }
    }

    if (err instanceof BusinessError) {
      return NextResponse.json(
        {
          error: err.message,
          ...(err.code ? { code: err.code } : {}),
          ...(err.details ? { details: err.details } : {}),
        },
        { status: err.status }
      );
    }
    const mapped = mapPgError(err);
    if (mapped) {
      return NextResponse.json(
        { error: mapped.message },
        { status: mapped.status }
      );
    }
    console.error("POST /api/transaksi error:", err);
    return NextResponse.json(
      { error: "Gagal menyimpan transaksi. Seluruh perubahan dibatalkan." },
      { status: 500 }
    );
  }
}
