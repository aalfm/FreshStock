export const METODE_PEMBAYARAN_LIST = ["Tunai", "QRIS", "Transfer", "Kartu"];

export class BusinessError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.name = "BusinessError";
    this.status = status;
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
 * Membuat transaksi penjualan secara atomik dengan alokasi batch FEFO
 * (First Expired, First Out) dan penguncian baris FOR UPDATE.
 */
export async function executeSaleTransaction(
  runInTx,
  {
    id_pelanggan = null,
    id_pengguna = null,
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

  // Urutkan berdasarkan id_produk untuk mencegah deadlock antar transaksi paralel
  const sortedItems = Array.from(aggregatedMap.entries())
    .map(([id_produk, jumlah]) => ({ id_produk, jumlah }))
    .sort((a, b) => a.id_produk - b.id_produk);

  return runInTx(async (client) => {
    // Validasi pelanggan jika dipilih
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

    // 1. Buat header transaksi awal
    const trxRes = await client.query(
      `INSERT INTO transaksi (id_pelanggan, id_pengguna, total_harga, metode_pembayaran, status)
       VALUES ($1, $2, 0, $3, 'berhasil')
       RETURNING id_transaksi, id_pelanggan, id_pengguna, tanggal_transaksi, total_harga, metode_pembayaran, uang_dibayar, kembalian, status`,
      [validPelangganId, id_pengguna, metode_pembayaran]
    );
    const transaksi = trxRes.rows[0];

    let grandTotal = 0;
    const allocatedDetails = [];

    for (const item of sortedItems) {
      // Ambil data produk aktif & harga jual saat transaksi
      const prodRes = await client.query(
        `SELECT id_produk, nama_produk, harga_jual, satuan, is_active
         FROM produk
         WHERE id_produk = $1`,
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

      // 2. Kunci & ambil batch layak jual sesuai urutan FEFO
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
        throw new BusinessError(
          `Stok layak jual untuk "${produk.nama_produk}" tidak mencukupi (tersedia: ${totalLayakJual} ${produk.satuan}, diminta: ${item.jumlah} ${produk.satuan}).`,
          400
        );
      }

      // 3. Alokasi FEFO lintas batch jika satu batch tidak mencukupi
      let remainingQty = item.jumlah;
      for (const batch of batchRes.rows) {
        if (remainingQty <= 0) break;
        const available = Number(batch.stok_tersisa);
        const take = Math.min(available, remainingQty);
        const subtotal = Number((take * hargaSatuan).toFixed(2));
        const nextStock = available - take;

        await client.query(
          `UPDATE batch_stok
           SET stok_tersisa = stok_tersisa - $1
           WHERE id_batch = $2`,
          [take, batch.id_batch]
        );

        const detailRes = await client.query(
          `INSERT INTO detail_transaksi (id_transaksi, id_batch, jumlah, harga_satuan, subtotal)
           VALUES ($1, $2, $3, $4, $5)
           RETURNING id_detail, id_transaksi, id_batch, jumlah, harga_satuan, subtotal`,
          [transaksi.id_transaksi, batch.id_batch, take, hargaSatuan, subtotal]
        );

        await recordStockMovement(client, {
          id_batch: batch.id_batch,
          id_pengguna,
          jenis_pergerakan: "penjualan",
          perubahan_stok: -take,
          stok_sebelum: available,
          stok_sesudah: nextStock,
          referensi_id: transaksi.id_transaksi,
          catatan: `Penjualan TRX-${String(transaksi.id_transaksi).padStart(4, "0")}`,
        });

        allocatedDetails.push({
          ...detailRes.rows[0],
          nama_produk: produk.nama_produk,
          satuan: produk.satuan,
          tanggal_kedaluwarsa: batch.tanggal_kedaluwarsa,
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

    // 4. Perbarui total_harga & info pembayaran tunai pada header transaksi
    const updatedRes = await client.query(
      `UPDATE transaksi
       SET total_harga = $1,
           uang_dibayar = $2,
           kembalian = $3
       WHERE id_transaksi = $4
       RETURNING id_transaksi, id_pelanggan, id_pengguna, tanggal_transaksi, total_harga, metode_pembayaran, uang_dibayar, kembalian, status`,
      [finalTotal, finalUangDibayar, finalKembalian, transaksi.id_transaksi]
    );

    return {
      transaksi: updatedRes.rows[0],
      details: allocatedDetails,
    };
  });
}

/**
 * Membatalkan transaksi berhasil dan mengembalikan stok ke batch asal secara atomik.
 */
export async function executeCancelTransaction(
  runInTx,
  idTransaksi,
  idPengguna = null
) {
  const trxId = Number(idTransaksi);
  if (!Number.isSafeInteger(trxId) || trxId <= 0) {
    throw new BusinessError("ID transaksi tidak valid.", 400);
  }

  return runInTx(async (client) => {
    const trxRes = await client.query(
      `SELECT id_transaksi, status
       FROM transaksi
       WHERE id_transaksi = $1
       FOR UPDATE`,
      [trxId]
    );
    if (trxRes.rowCount === 0) {
      throw new BusinessError("Transaksi tidak ditemukan.", 404);
    }
    if (trxRes.rows[0].status === "dibatalkan") {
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
        catatan: `Pembatalan TRX-${String(trxId).padStart(4, "0")}`,
      });
    }

    const updatedRes = await client.query(
      `UPDATE transaksi
       SET status = 'dibatalkan'
       WHERE id_transaksi = $1
       RETURNING id_transaksi, id_pelanggan, id_pengguna, tanggal_transaksi, total_harga, metode_pembayaran, uang_dibayar, kembalian, status`,
      [trxId]
    );

    return updatedRes.rows[0];
  });
}

/**
 * Memusnahkan atau menyesuaikan stok tersisa sebuah batch secara atomik.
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
    await recordStockMovement(client, {
      id_batch: batchId,
      id_pengguna,
      jenis_pergerakan: jenis,
      perubahan_stok: after - before,
      stok_sebelum: before,
      stok_sesudah: after,
      referensi_id: null,
      catatan:
        trimmedNote ||
        (jenis === "pemusnahan"
          ? "Pemusnahan batch kedaluwarsa / rusak"
          : "Penyesuaian stok opname"),
    });

    return updatedRes.rows[0];
  });
}
