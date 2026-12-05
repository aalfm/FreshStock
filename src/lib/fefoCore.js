export const METODE_PEMBAYARAN_LIST = ["Tunai", "QRIS", "Transfer", "Kartu"];
export const CANCEL_TYPES = ["pembatalan", "void", "refund"];

export class BusinessError extends Error {
  constructor(message, status = 400, code = null, details = null) {
    super(message);
    this.name = "BusinessError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

/**
 * Mencatat audit log pergerakan stok ke tabel riwayat_stok dalam transaksi aktif.
 */
export async function recordStockMovement(
  client,
  {
    id_batch,
    id_pengguna = null,
    jenis_pergerakan,
    perubahan_stok,
    stok_sebelum,
    stok_sesudah,
    referensi_id = null,
    catatan = null,
  }
) {
  await client.query(
    `INSERT INTO riwayat_stok (
       id_batch, id_pengguna, jenis_pergerakan,
       perubahan_stok, stok_sebelum, stok_sesudah,
       referensi_id, catatan
     )
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
    [
      id_batch,
      id_pengguna,
      jenis_pergerakan,
      perubahan_stok,
      stok_sebelum,
      stok_sesudah,
      referensi_id,
      catatan,
    ]
  );
}

/**
 * Mencatat log audit aktivitas operasional (shift, kas, void/refund, stok, rekonsiliasi).
 */
export async function recordAuditLog(
  client,
  {
    id_pelaku = null,
    id_otorisator = null,
    kategori,
    aksi,
    referensi_tabel = null,
    referensi_id = null,
    keterangan,
    metadata = null,
  }
) {
  await client.query(
    `INSERT INTO audit_aktivitas (
       id_pelaku, id_otorisator, kategori, aksi,
       referensi_tabel, referensi_id, keterangan, metadata
     )
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
    [
      id_pelaku,
      id_otorisator,
      kategori,
      aksi,
      referensi_tabel,
      referensi_id,
      String(keterangan || aksi),
      metadata ? JSON.stringify(metadata) : null,
    ]
  );
}

function normalizeIdempotencyKey(rawKey) {
  if (rawKey === null || rawKey === undefined) return null;
  const trimmed = String(rawKey).trim();
  if (!trimmed) return null;
  if (trimmed.length > 80 || !/^[a-zA-Z0-9._:-]+$/.test(trimmed)) {
    throw new BusinessError("Idempotency key transaksi tidak valid.", 400);
  }
  return trimmed;
}

async function fetchExistingTransactionByIdempotency(
  client,
  idPengguna,
  idempotencyKey
) {
  const existingRes = await client.query(
    `SELECT
       id_transaksi, id_pelanggan, id_pengguna, id_shift, idempotency_key,
       tanggal_transaksi, total_harga, metode_pembayaran, uang_dibayar, kembalian, status
     FROM transaksi
     WHERE id_pengguna = $1 AND idempotency_key = $2
     FOR UPDATE`,
    [idPengguna, idempotencyKey]
  );
  if (existingRes.rowCount === 0) return null;

  const transaksi = existingRes.rows[0];
  const detailRes = await client.query(
    `SELECT
       dt.id_detail,
       dt.id_transaksi,
       dt.id_batch,
       dt.jumlah,
       dt.harga_satuan,
       dt.subtotal,
       p.nama_produk,
       p.satuan,
       TO_CHAR(bs.tanggal_kedaluwarsa, 'YYYY-MM-DD') AS tanggal_kedaluwarsa
     FROM detail_transaksi dt
     JOIN batch_stok bs ON bs.id_batch = dt.id_batch
     JOIN produk p ON p.id_produk = bs.id_produk
     WHERE dt.id_transaksi = $1
     ORDER BY dt.id_detail ASC`,
    [transaksi.id_transaksi]
  );

  return {
    transaksi,
    details: detailRes.rows,
    idempotent_replay: true,
  };
}

/**
 * Membuat transaksi penjualan secara atomik dengan:
 * - Penguncian shift aktif kasir
 * - Idempotency check mencegah transaksi ganda
 * - Penguncian produk & batch layak jual FEFO (FOR UPDATE) secara terurut untuk cegah deadlock
 * - Pemotongan stok kondisional (stok_tersisa >= qty) agar stok tidak pernah negatif
 */
export async function executeSaleTransaction(
  runInTx,
  {
    id_pelanggan = null,
    id_pengguna = null,
    id_shift = null,
    idempotency_key = null,
    require_active_shift = true,
    metode_pembayaran,
    uang_dibayar = null,
    items,
  }
) {
  if (!METODE_PEMBAYARAN_LIST.includes(metode_pembayaran)) {
    throw new BusinessError("Metode pembayaran tidak valid.", 400);
  }
  if (!Array.isArray(items) || items.length === 0) {
    throw new BusinessError(
      "Transaksi harus memiliki minimal satu produk.",
      400
    );
  }

  const cleanIdempotencyKey = normalizeIdempotencyKey(idempotency_key);

  let parsedUangDibayar = null;
  if (
    metode_pembayaran === "Tunai" &&
    uang_dibayar !== null &&
    uang_dibayar !== undefined &&
    uang_dibayar !== ""
  ) {
    parsedUangDibayar = Number(uang_dibayar);
    if (!Number.isFinite(parsedUangDibayar) || parsedUangDibayar < 0) {
      throw new BusinessError("Nominal uang dibayar tidak valid.", 400);
    }
  }

  // Gabungkan kuantitas jika produk yang sama muncul lebih dari sekali di payload
  const aggregatedMap = new Map();
  for (const item of items) {
    const idProduk = Number(item.id_produk);
    const jumlah = Number(item.jumlah);
    if (!Number.isSafeInteger(idProduk) || idProduk <= 0) {
      throw new BusinessError("ID produk tidak valid.", 400);
    }
    if (!Number.isSafeInteger(jumlah) || jumlah <= 0) {
      throw new BusinessError(
        "Jumlah pembelian harus lebih besar dari nol.",
        400
      );
    }
    aggregatedMap.set(idProduk, (aggregatedMap.get(idProduk) || 0) + jumlah);
  }

  // Urutkan berdasarkan id_produk untuk mencegah deadlock antar kasir paralel
  const sortedItems = Array.from(aggregatedMap.entries())
    .map(([id_produk, jumlah]) => ({ id_produk, jumlah }))
    .sort((a, b) => a.id_produk - b.id_produk);

  return runInTx(async (client) => {
    // 1. Kunci shift aktif kasir terlebih dahulu agar request dari kasir sama terurut aman,
    // sekaligus mencegah shift ditutup saat transaksi masih diproses.
    let resolvedShiftId = null;
    if (require_active_shift) {
      if (!id_pengguna) {
        throw new BusinessError(
          "Identitas kasir wajib terhubung dengan shift aktif.",
          401
        );
      }
      const shiftRes = await client.query(
        `SELECT id_shift, id_pengguna, status, actual_cash_locked
         FROM shift_kasir
         WHERE id_pengguna = $1
           AND status IN ('buka', 'menunggu_alasan')
         FOR UPDATE`,
        [id_pengguna]
      );
      if (shiftRes.rowCount === 0) {
        throw new BusinessError(
          "Shift kasir belum dibuka. Buka shift dengan saldo kas awal terlebih dahulu sebelum bertransaksi.",
          409,
          "SHIFT_REQUIRED"
        );
      }
      const activeShift = shiftRes.rows[0];
      if (activeShift.status !== "buka" || activeShift.actual_cash_locked !== null) {
        throw new BusinessError(
          "Shift kasir sedang dalam proses penutupan dan kas sudah dikunci. Selesaikan penutupan shift sebelum membuka shift baru.",
          409,
          "SHIFT_CLOSING"
        );
      }
      if (
        id_shift !== null &&
        id_shift !== undefined &&
        Number(id_shift) !== Number(activeShift.id_shift)
      ) {
        throw new BusinessError(
          "Shift transaksi tidak sesuai dengan shift aktif Anda saat ini.",
          409,
          "SHIFT_MISMATCH"
        );
      }
      resolvedShiftId = Number(activeShift.id_shift);
    } else if (id_shift !== null && id_shift !== undefined) {
      resolvedShiftId = Number(id_shift);
    }

    // 2. Cek idempotency SETELAH mengunci baris shift agar request kembar paralel
    // melihat commit request pertama dan tidak menduplikasi pengurangan stok.
    if (cleanIdempotencyKey && id_pengguna) {
      const replay = await fetchExistingTransactionByIdempotency(
        client,
        id_pengguna,
        cleanIdempotencyKey
      );
      if (replay) {
        return replay;
      }
    }

    // 3. Validasi pelanggan jika dipilih
    let validPelangganId = null;
    if (
      id_pelanggan !== null &&
      id_pelanggan !== undefined &&
      id_pelanggan !== ""
    ) {
      const pelId = Number(id_pelanggan);
      if (!Number.isSafeInteger(pelId) || pelId <= 0) {
        throw new BusinessError("Pelanggan tidak valid.", 400);
      }
      const pelRes = await client.query(
        "SELECT id_pelanggan FROM pelanggan WHERE id_pelanggan = $1",
        [pelId]
      );
      if (pelRes.rowCount === 0) {
        throw new BusinessError("Data pelanggan tidak ditemukan.", 404);
      }
      validPelangganId = pelId;
    }

    // 3. Kunci & validasi seluruh produk serta batch FEFO SEBELUM menulis transaksi
    const allocations = [];
    let grandTotal = 0;

    for (const item of sortedItems) {
      const prodRes = await client.query(
        `SELECT id_produk, nama_produk, harga_jual, satuan, is_active
         FROM produk
         WHERE id_produk = $1
         FOR UPDATE`,
        [item.id_produk]
      );
      if (prodRes.rowCount === 0) {
        throw new BusinessError("Produk tidak ditemukan.", 404);
      }
      const produk = prodRes.rows[0];
      if (!produk.is_active) {
        throw new BusinessError(
          `Produk "${produk.nama_produk}" sedang nonaktif dan tidak dapat dijual.`,
          400
        );
      }
      const hargaSatuan = Number(produk.harga_jual);

      const batchRes = await client.query(
        `SELECT
           id_batch,
           id_produk,
           stok_tersisa,
           TO_CHAR(tanggal_masuk, 'YYYY-MM-DD') AS tanggal_masuk,
           TO_CHAR(tanggal_kedaluwarsa, 'YYYY-MM-DD') AS tanggal_kedaluwarsa
         FROM batch_stok
         WHERE id_produk = $1
           AND stok_tersisa > 0
           AND tanggal_kedaluwarsa >= CURRENT_DATE
         ORDER BY
           tanggal_kedaluwarsa ASC,
           tanggal_masuk ASC,
           id_batch ASC
         FOR UPDATE`,
        [item.id_produk]
      );

      const totalLayakJual = batchRes.rows.reduce(
        (acc, b) => acc + Number(b.stok_tersisa),
        0
      );

      if (totalLayakJual < item.jumlah) {
        if (cleanIdempotencyKey && id_pengguna) {
          const replay = await fetchExistingTransactionByIdempotency(
            client,
            id_pengguna,
            cleanIdempotencyKey
          );
          if (replay) {
            return replay;
          }
        }
        throw new BusinessError(
          `Stok layak jual untuk "${produk.nama_produk}" tidak mencukupi (tersedia: ${totalLayakJual} ${produk.satuan}, diminta: ${item.jumlah} ${produk.satuan}). Perbarui transaksi Anda.`,
          400,
          "INSUFFICIENT_STOCK",
          {
            id_produk: item.id_produk,
            nama_produk: produk.nama_produk,
            tersedia: totalLayakJual,
            diminta: item.jumlah,
          }
        );
      }

      let remainingQty = item.jumlah;
      for (const batch of batchRes.rows) {
        if (remainingQty <= 0) break;
        const available = Number(batch.stok_tersisa);
        const take = Math.min(available, remainingQty);
        const subtotal = Number((take * hargaSatuan).toFixed(2));
        allocations.push({
          id_batch: batch.id_batch,
          nama_produk: produk.nama_produk,
          satuan: produk.satuan,
          tanggal_kedaluwarsa: batch.tanggal_kedaluwarsa,
          available,
          take,
          hargaSatuan,
          subtotal,
        });
        grandTotal += subtotal;
        remainingQty -= take;
      }
    }

    const finalTotal = Number(grandTotal.toFixed(2));
    let finalUangDibayar = null;
    let finalKembalian = null;

    if (metode_pembayaran === "Tunai" && parsedUangDibayar !== null) {
      if (parsedUangDibayar < finalTotal) {
        throw new BusinessError(
          "Uang diterima tidak mencukupi total transaksi.",
          400
        );
      }
      finalUangDibayar = Number(parsedUangDibayar.toFixed(2));
      finalKembalian = Number((finalUangDibayar - finalTotal).toFixed(2));
    }

    // 4. Buat header transaksi dengan nilai total, shift, & idempotency key final
    const trxRes = await client.query(
      `INSERT INTO transaksi (
         id_pelanggan, id_pengguna, id_shift, idempotency_key,
         total_harga, metode_pembayaran, uang_dibayar, kembalian, status
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'berhasil')
       RETURNING
         id_transaksi, id_pelanggan, id_pengguna, id_shift, idempotency_key,
         tanggal_transaksi, total_harga, metode_pembayaran, uang_dibayar, kembalian, status`,
      [
        validPelangganId,
        id_pengguna,
        resolvedShiftId,
        cleanIdempotencyKey,
        finalTotal,
        metode_pembayaran,
        finalUangDibayar,
        finalKembalian,
      ]
    );
    const transaksi = trxRes.rows[0];

    // 5. Potong batch secara atomik dengan syarat stok_tersisa >= take
    const allocatedDetails = [];
    for (const alloc of allocations) {
      const updRes = await client.query(
        `UPDATE batch_stok
         SET stok_tersisa = stok_tersisa - $1
         WHERE id_batch = $2
           AND stok_tersisa >= $1`,
        [alloc.take, alloc.id_batch]
      );
      if (updRes.rowCount !== 1) {
        throw new BusinessError(
          `Stok untuk "${alloc.nama_produk}" berubah saat transaksi diproses. Perbarui keranjang transaksi Anda.`,
          409,
          "INSUFFICIENT_STOCK"
        );
      }

      const nextStock = alloc.available - alloc.take;
      const detailRes = await client.query(
        `INSERT INTO detail_transaksi (id_transaksi, id_batch, jumlah, harga_satuan, subtotal)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING id_detail, id_transaksi, id_batch, jumlah, harga_satuan, subtotal`,
        [
          transaksi.id_transaksi,
          alloc.id_batch,
          alloc.take,
          alloc.hargaSatuan,
          alloc.subtotal,
        ]
      );

      await recordStockMovement(client, {
        id_batch: alloc.id_batch,
        id_pengguna,
        jenis_pergerakan: "penjualan",
        perubahan_stok: -alloc.take,
        stok_sebelum: alloc.available,
        stok_sesudah: nextStock,
        referensi_id: transaksi.id_transaksi,
        catatan: `Penjualan TRX-${String(transaksi.id_transaksi).padStart(4, "0")}`,
      });

      allocatedDetails.push({
        ...detailRes.rows[0],
        nama_produk: alloc.nama_produk,
        satuan: alloc.satuan,
        tanggal_kedaluwarsa: alloc.tanggal_kedaluwarsa,
      });
    }

    return {
      transaksi,
      details: allocatedDetails,
      idempotent_replay: false,
    };
  });
}

/**
 * Membatalkan / void / refund transaksi berhasil melalui otorisasi,
 * mengembalikan stok ke batch asal secara atomik, dan mencatat audit trail.
 */
export async function executeCancelTransaction(
  runInTx,
  idTransaksi,
  idPengguna = null,
  options = {}
) {
  const trxId = Number(idTransaksi);
  if (!Number.isSafeInteger(trxId) || trxId <= 0) {
    throw new BusinessError("ID transaksi tidak valid.", 400);
  }

  const jenis = String(options?.jenis || "pembatalan").trim().toLowerCase();
  if (!CANCEL_TYPES.includes(jenis)) {
    throw new BusinessError(
      "Jenis pembatalan harus pembatalan, void, atau refund.",
      400
    );
  }
  const alasan = String(options?.alasan || "").trim();
  const idOtorisator = options?.id_otorisator ?? idPengguna;

  return runInTx(async (client) => {
    const trxRes = await client.query(
      `SELECT id_transaksi, id_pengguna, id_shift, total_harga, metode_pembayaran, status
       FROM transaksi
       WHERE id_transaksi = $1
       FOR UPDATE`,
      [trxId]
    );
    if (trxRes.rowCount === 0) {
      throw new BusinessError("Transaksi tidak ditemukan.", 404);
    }
    const trx = trxRes.rows[0];
    if (trx.status === "dibatalkan") {
      throw new BusinessError(
        "Transaksi ini sudah dibatalkan sebelumnya.",
        400
      );
    }

    const detailRes = await client.query(
      `SELECT id_batch, jumlah
       FROM detail_transaksi
       WHERE id_transaksi = $1
       ORDER BY id_batch ASC`,
      [trxId]
    );

    for (const detail of detailRes.rows) {
      const batchRes = await client.query(
        `SELECT id_batch, jumlah_masuk, stok_tersisa
         FROM batch_stok
         WHERE id_batch = $1
         FOR UPDATE`,
        [detail.id_batch]
      );
      if (batchRes.rowCount === 0) continue;
      const batch = batchRes.rows[0];
      const before = Number(batch.stok_tersisa);
      const after = Math.min(
        Number(batch.jumlah_masuk),
        before + Number(detail.jumlah)
      );

      await client.query(
        `UPDATE batch_stok
         SET stok_tersisa = $1
         WHERE id_batch = $2`,
        [after, detail.id_batch]
      );

      await recordStockMovement(client, {
        id_batch: detail.id_batch,
        id_pengguna: idPengguna,
        jenis_pergerakan: "pembatalan",
        perubahan_stok: after - before,
        stok_sebelum: before,
        stok_sesudah: after,
        referensi_id: trxId,
        catatan: `${
          jenis === "refund"
            ? "Refund"
            : jenis === "void"
            ? "Void"
            : "Pembatalan"
        } TRX-${String(trxId).padStart(4, "0")}${alasan ? `: ${alasan}` : ""}`,
      });
    }

    const updatedRes = await client.query(
      `UPDATE transaksi
       SET status = 'dibatalkan',
           jenis_pembatalan = $2,
           alasan_pembatalan = $3,
           dibatalkan_oleh = $4,
           dibatalkan_pada = CURRENT_TIMESTAMP
       WHERE id_transaksi = $1
       RETURNING
         id_transaksi, id_pelanggan, id_pengguna, id_shift, tanggal_transaksi,
         total_harga, metode_pembayaran, uang_dibayar, kembalian, status,
         jenis_pembatalan, alasan_pembatalan, dibatalkan_oleh, dibatalkan_pada`,
      [trxId, jenis, alasan || null, idOtorisator]
    );

    await recordAuditLog(client, {
      id_pelaku: idPengguna,
      id_otorisator: idOtorisator,
      kategori: "transaksi",
      aksi: jenis,
      referensi_tabel: "transaksi",
      referensi_id: trxId,
      keterangan: `${
        jenis === "refund" ? "Refund" : jenis === "void" ? "Void" : "Pembatalan"
      } transaksi TRX-${String(trxId).padStart(4, "0")} (${
        trx.metode_pembayaran
      }, Rp${Number(trx.total_harga || 0)})${alasan ? ` — Alasan: ${alasan}` : ""}`,
      metadata: {
        id_shift: trx.id_shift,
        metode_pembayaran: trx.metode_pembayaran,
        total_harga: Number(trx.total_harga || 0),
        alasan: alasan || null,
      },
    });

    return updatedRes.rows[0];
  });
}

/**
 * Memusnahkan atau menyesuaikan stok tersisa sebuah batch secara atomik + mencatat audit.
 */
export async function executeBatchStockAdjustment(
  runInTx,
  { id_batch, id_pengguna = null, action, stok_baru = null, catatan = "" }
) {
  const batchId = Number(id_batch);
  if (!Number.isSafeInteger(batchId) || batchId <= 0) {
    throw new BusinessError("ID batch tidak valid.", 400);
  }
  if (action !== "write_off" && action !== "adjust") {
    throw new BusinessError("Aksi penyesuaian batch tidak valid.", 400);
  }

  return runInTx(async (client) => {
    const batchRes = await client.query(
      `SELECT id_batch, id_produk, jumlah_masuk, stok_tersisa
       FROM batch_stok
       WHERE id_batch = $1
       FOR UPDATE`,
      [batchId]
    );
    if (batchRes.rowCount === 0) {
      throw new BusinessError("Batch stok tidak ditemukan.", 404);
    }

    const batch = batchRes.rows[0];
    const before = Number(batch.stok_tersisa);
    const maxAllowed = Number(batch.jumlah_masuk);
    let after;
    let jenis;

    if (action === "write_off") {
      if (before === 0) {
        throw new BusinessError("Stok tersisa batch ini sudah nol.", 400);
      }
      after = 0;
      jenis = "pemusnahan";
    } else {
      const target = Number(stok_baru);
      if (!Number.isInteger(target) || target < 0 || target > maxAllowed) {
        throw new BusinessError(
          `Stok baru harus bilangan bulat antara 0 sampai ${maxAllowed}.`,
          400
        );
      }
      if (target === before) {
        throw new BusinessError(
          "Stok baru sama dengan stok tersisa saat ini.",
          400
        );
      }
      after = target;
      jenis = "penyesuaian";
    }

    const updatedRes = await client.query(
      `UPDATE batch_stok
       SET stok_tersisa = $1
       WHERE id_batch = $2
       RETURNING
         id_batch,
         id_produk,
         jumlah_masuk,
         stok_tersisa,
         TO_CHAR(tanggal_masuk, 'YYYY-MM-DD') AS tanggal_masuk,
         TO_CHAR(tanggal_kedaluwarsa, 'YYYY-MM-DD') AS tanggal_kedaluwarsa`,
      [after, batchId]
    );

    const trimmedNote = String(catatan || "").trim();
    const movementNote =
      trimmedNote ||
      (jenis === "pemusnahan"
        ? "Pemusnahan batch kedaluwarsa / rusak"
        : "Penyesuaian stok opname");

    await recordStockMovement(client, {
      id_batch: batchId,
      id_pengguna,
      jenis_pergerakan: jenis,
      perubahan_stok: after - before,
      stok_sebelum: before,
      stok_sesudah: after,
      referensi_id: null,
      catatan: movementNote,
    });

    await recordAuditLog(client, {
      id_pelaku: id_pengguna,
      id_otorisator: id_pengguna,
      kategori: "stok",
      aksi: jenis,
      referensi_tabel: "batch_stok",
      referensi_id: batchId,
      keterangan: `${
        jenis === "pemusnahan" ? "Pemusnahan" : "Penyesuaian"
      } batch #${batchId}: stok ${before} -> ${after} (${movementNote})`,
      metadata: {
        id_produk: batch.id_produk,
        stok_sebelum: before,
        stok_sesudah: after,
        perubahan_stok: after - before,
      },
    });

    return updatedRes.rows[0];
  });
}
