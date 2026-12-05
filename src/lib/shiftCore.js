import { BusinessError, recordAuditLog } from "./fefoCore.js";

/**
 * Menghitung expected cash & variance rekonsiliasi shift secara deterministik:
 *   Expected Cash = Opening Cash + Cash Sales + Cash In - Cash Out
 *   Cash Variance = Actual Cash - Expected Cash
 */
export function calculateReconciliation({
  opening_cash = 0,
  cash_sales = 0,
  total_cash_in = 0,
  total_cash_out = 0,
  actual_cash = 0,
}) {
  const round2 = (v) => Number((Number(v) || 0).toFixed(2));
  const open = round2(opening_cash);
  const sales = round2(cash_sales);
  const cashIn = round2(total_cash_in);
  const cashOut = round2(total_cash_out);
  const actual = round2(actual_cash);

  const expected_cash = round2(open + sales + cashIn - cashOut);
  const cash_variance = round2(actual - expected_cash);

  let reconciliation_status = "sesuai";
  if (cash_variance < 0) {
    reconciliation_status = "kurang";
  } else if (cash_variance > 0) {
    reconciliation_status = "lebih";
  }

  return {
    opening_cash: open,
    cash_sales: sales,
    total_cash_in: cashIn,
    total_cash_out: cashOut,
    expected_cash,
    actual_cash: actual,
    cash_variance,
    reconciliation_status,
  };
}

/**
 * Menghitung agregat penjualan & pergerakan kas untuk suatu shift dalam transaksi aktif.
 */
async function computeShiftLiveFigures(client, idShift) {
  const salesRes = await client.query(
    `SELECT
       COALESCE(SUM(total_harga) FILTER (WHERE status = 'berhasil' AND metode_pembayaran = 'Tunai'), 0)::numeric(14,2) AS cash_sales,
       COALESCE(SUM(total_harga) FILTER (WHERE status = 'berhasil' AND metode_pembayaran <> 'Tunai'), 0)::numeric(14,2) AS non_cash_sales,
       COUNT(*) FILTER (WHERE status = 'berhasil')::int AS berhasil_count,
       COUNT(*) FILTER (WHERE status = 'dibatalkan')::int AS batal_count
     FROM transaksi
     WHERE id_shift = $1`,
    [idShift]
  );

  const cashRes = await client.query(
    `SELECT
       COALESCE(SUM(nominal) FILTER (WHERE jenis = 'kas_masuk'), 0)::numeric(14,2) AS total_cash_in,
       COALESCE(SUM(nominal) FILTER (WHERE jenis = 'kas_keluar'), 0)::numeric(14,2) AS total_cash_out
     FROM pergerakan_kas_shift
     WHERE id_shift = $1`,
    [idShift]
  );

  return {
    cash_sales: Number(salesRes.rows[0]?.cash_sales || 0),
    non_cash_sales: Number(salesRes.rows[0]?.non_cash_sales || 0),
    berhasil_count: Number(salesRes.rows[0]?.berhasil_count || 0),
    batal_count: Number(salesRes.rows[0]?.batal_count || 0),
    total_cash_in: Number(cashRes.rows[0]?.total_cash_in || 0),
    total_cash_out: Number(cashRes.rows[0]?.total_cash_out || 0),
  };
}

/**
 * Membuka shift kasir baru. Mencegah satu kasir memiliki dua shift aktif bersamaan.
 */
export async function executeOpenShift(
  runInTx,
  { id_pengguna, opening_cash }
) {
  const userId = Number(id_pengguna);
  if (!Number.isSafeInteger(userId) || userId <= 0) {
    throw new BusinessError("Identitas kasir tidak valid.", 401);
  }
  const openAmt = Number(opening_cash);
  if (!Number.isFinite(openAmt) || openAmt < 0) {
    throw new BusinessError("Saldo awal kas tidak boleh negatif.", 400);
  }
  const roundedOpen = Number(openAmt.toFixed(2));

  return runInTx(async (client) => {
    const existingRes = await client.query(
      `SELECT id_shift, status
       FROM shift_kasir
       WHERE id_pengguna = $1
         AND status IN ('buka', 'menunggu_alasan')
       FOR UPDATE`,
      [userId]
    );
    if (existingRes.rowCount > 0) {
      throw new BusinessError(
        "Anda masih memiliki shift aktif yang belum ditutup.",
        409,
        "SHIFT_ALREADY_OPEN"
      );
    }

    const insertRes = await client.query(
      `INSERT INTO shift_kasir (id_pengguna, opening_cash, status)
       VALUES ($1, $2, 'buka')
       RETURNING id_shift, id_pengguna, opening_cash, opened_at, status, is_locked`,
      [userId, roundedOpen]
    );
    const shift = insertRes.rows[0];

    await recordAuditLog(client, {
      id_pelaku: userId,
      id_otorisator: userId,
      kategori: "shift",
      aksi: "buka_shift",
      referensi_tabel: "shift_kasir",
      referensi_id: shift.id_shift,
      keterangan: `Buka shift #${shift.id_shift} dengan modal awal Rp${roundedOpen}`,
      metadata: { opening_cash: roundedOpen },
    });

    return shift;
  });
}

/**
 * Mencatat pergerakan kas (kas masuk / kas keluar) pada shift aktif yang belum dikunci.
 */
export async function executeShiftCashMovement(
  runInTx,
  { id_shift, id_pengguna, jenis, nominal, keterangan }
) {
  const shiftId = Number(id_shift);
  const userId = Number(id_pengguna);
  if (!Number.isSafeInteger(shiftId) || shiftId <= 0) {
    throw new BusinessError("ID shift tidak valid.", 400);
  }
  if (jenis !== "kas_masuk" && jenis !== "kas_keluar") {
    throw new BusinessError("Jenis pergerakan kas harus kas_masuk atau kas_keluar.", 400);
  }
  const amount = Number(nominal);
  if (!Number.isFinite(amount) || amount <= 0) {
    throw new BusinessError("Nominal kas harus lebih besar dari nol.", 400);
  }
  const cleanNote = String(keterangan || "").trim();
  if (cleanNote.length < 3) {
    throw new BusinessError("Keterangan pergerakan kas wajib diisi minimal 3 karakter.", 400);
  }
  const roundedNominal = Number(amount.toFixed(2));

  return runInTx(async (client) => {
    const shiftRes = await client.query(
      `SELECT id_shift, id_pengguna, status, actual_cash_locked
       FROM shift_kasir
       WHERE id_shift = $1
       FOR UPDATE`,
      [shiftId]
    );
    if (shiftRes.rowCount === 0) {
      throw new BusinessError("Shift tidak ditemukan.", 404);
    }
    const shift = shiftRes.rows[0];
    if (Number(shift.id_pengguna) !== userId) {
      throw new BusinessError("Anda tidak berhak mencatat kas pada shift kasir lain.", 403);
    }
    if (shift.status !== "buka" || shift.actual_cash_locked !== null) {
      throw new BusinessError(
        "Pergerakan kas tidak dapat dicatat karena shift sudah masuk tahap penutupan/terkunci.",
        409
      );
    }

    const insertRes = await client.query(
      `INSERT INTO pergerakan_kas_shift (id_shift, id_pengguna, jenis, nominal, keterangan)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id_kas, id_shift, id_pengguna, jenis, nominal, keterangan, created_at`,
      [shiftId, userId, jenis, roundedNominal, cleanNote]
    );
    const movement = insertRes.rows[0];

    await recordAuditLog(client, {
      id_pelaku: userId,
      id_otorisator: userId,
      kategori: "kas_shift",
      aksi: jenis,
      referensi_tabel: "shift_kasir",
      referensi_id: shiftId,
      keterangan: `${
        jenis === "kas_masuk" ? "Kas Masuk" : "Kas Keluar"
      } Shift #${shiftId}: Rp${roundedNominal} — ${cleanNote}`,
      metadata: { id_kas: movement.id_kas, jenis, nominal: roundedNominal },
    });

    return movement;
  });
}

/**
 * Penutupan shift blind reconciliation:
 * 1. Saat status = 'buka', kasir menginput dan mengunci actual_cash (belum melihat expected_cash sebelumnya).
 *    - Jika variance == 0: langsung menutup shift.
 *    - Jika variance != 0 dan alasan belum diisi: mengunci actual_cash (status = 'menunggu_alasan'),
 *      menampilkan expected_cash & selisih, dan mewajibkan keterangan selisih.
 * 2. Saat status = 'menunggu_alasan': tidak mengizinkan perubahan actual_cash;
 *    mewajibkan variance_reason >= 5 karakter lalu mengunci shift final ('tutup').
 */
export async function executeCloseShift(
  runInTx,
  {
    id_shift,
    id_pengguna,
    actual_cash,
    variance_reason = "",
    closing_notes = "",
  }
) {
  const shiftId = Number(id_shift);
  const userId = Number(id_pengguna);
  if (!Number.isSafeInteger(shiftId) || shiftId <= 0) {
    throw new BusinessError("ID shift tidak valid.", 400);
  }

  const cleanReason = String(variance_reason || "").trim();
  const cleanNotes = String(closing_notes || "").trim();

  return runInTx(async (client) => {
    const shiftRes = await client.query(
      `SELECT *
       FROM shift_kasir
       WHERE id_shift = $1
       FOR UPDATE`,
      [shiftId]
    );
    if (shiftRes.rowCount === 0) {
      throw new BusinessError("Shift tidak ditemukan.", 404);
    }
    const shift = shiftRes.rows[0];
    if (Number(shift.id_pengguna) !== userId) {
      throw new BusinessError("Anda tidak berhak menutup shift kasir lain.", 403);
    }
    if (shift.status === "tutup" || shift.is_locked) {
      throw new BusinessError(
        "Shift ini sudah ditutup dan terkunci.",
        409,
        "SHIFT_LOCKED"
      );
    }

    // Tahap 2: kas aktual sudah dikunci sebelumnya karena selisih -> hanya melengkapi alasan
    if (shift.status === "menunggu_alasan") {
      const lockedActual = Number(shift.actual_cash_locked);
      if (
        actual_cash !== undefined &&
        actual_cash !== null &&
        actual_cash !== "" &&
        Number(Number(actual_cash).toFixed(2)) !== Number(lockedActual.toFixed(2))
      ) {
        throw new BusinessError(
          "Jumlah uang aktual sudah dikunci dan tidak dapat diubah setelah expected cash ditampilkan.",
          409,
          "ACTUAL_CASH_LOCKED"
        );
      }
      if (cleanReason.length < 5) {
        throw new BusinessError(
          "Alasan / keterangan selisih kas wajib diisi minimal 5 karakter.",
          400,
          "VARIANCE_REASON_REQUIRED"
        );
      }

      const finalRes = await client.query(
        `UPDATE shift_kasir
         SET status = 'tutup',
             is_locked = true,
             variance_reason = $2,
             closing_notes = COALESCE(NULLIF($3, ''), closing_notes),
             closed_at = CURRENT_TIMESTAMP
         WHERE id_shift = $1
         RETURNING *`,
        [shiftId, cleanReason, cleanNotes]
      );
      const closedShift = finalRes.rows[0];

      await recordAuditLog(client, {
        id_pelaku: userId,
        id_otorisator: userId,
        kategori: "shift",
        aksi: "tutup_shift",
        referensi_tabel: "shift_kasir",
        referensi_id: shiftId,
        keterangan: `Shift #${shiftId} ditutup (${closedShift.reconciliation_status}, selisih Rp${closedShift.cash_variance}). Alasan: ${cleanReason}`,
        metadata: {
          opening_cash: Number(closedShift.opening_cash),
          cash_sales: Number(closedShift.cash_sales),
          non_cash_sales: Number(closedShift.non_cash_sales),
          total_cash_in: Number(closedShift.total_cash_in),
          total_cash_out: Number(closedShift.total_cash_out),
          expected_cash: Number(closedShift.expected_cash),
          actual_cash: Number(closedShift.actual_cash),
          cash_variance: Number(closedShift.cash_variance),
          reconciliation_status: closedShift.reconciliation_status,
          variance_reason: cleanReason,
        },
      });

      return { closed: true, needs_reason: false, shift: closedShift };
    }

    // Tahap 1: kunci actual_cash dari input blind counting
    const parsedActual = Number(actual_cash);
    if (
      actual_cash === undefined ||
      actual_cash === null ||
      actual_cash === "" ||
      !Number.isFinite(parsedActual) ||
      parsedActual < 0
    ) {
      throw new BusinessError(
        "Jumlah uang tunai aktual di laci kas wajib diisi (>= 0).",
        400
      );
    }

    const figures = await computeShiftLiveFigures(client, shiftId);
    const recon = calculateReconciliation({
      opening_cash: shift.opening_cash,
      cash_sales: figures.cash_sales,
      total_cash_in: figures.total_cash_in,
      total_cash_out: figures.total_cash_out,
      actual_cash: parsedActual,
    });

    const hasVariance = recon.cash_variance !== 0;

    // Jika tidak ada selisih, atau alasan selisih sudah valid >= 5 karakter saat kirim langsung: tutup final
    if (!hasVariance || cleanReason.length >= 5) {
      const closeRes = await client.query(
        `UPDATE shift_kasir
         SET actual_cash_locked = $2,
             actual_cash_locked_at = CURRENT_TIMESTAMP,
             actual_cash = $2,
             cash_sales = $3,
             non_cash_sales = $4,
             total_cash_in = $5,
             total_cash_out = $6,
             expected_cash = $7,
             cash_variance = $8,
             reconciliation_status = $9,
             variance_reason = $10,
             closing_notes = $11,
             status = 'tutup',
             is_locked = true,
             closed_at = CURRENT_TIMESTAMP
         WHERE id_shift = $1
         RETURNING *`,
        [
          shiftId,
          recon.actual_cash,
          recon.cash_sales,
          figures.non_cash_sales,
          recon.total_cash_in,
          recon.total_cash_out,
          recon.expected_cash,
          recon.cash_variance,
          recon.reconciliation_status,
          hasVariance ? cleanReason : null,
          cleanNotes || null,
        ]
      );
      const closedShift = closeRes.rows[0];

      await recordAuditLog(client, {
        id_pelaku: userId,
        id_otorisator: userId,
        kategori: "shift",
        aksi: "tutup_shift",
        referensi_tabel: "shift_kasir",
        referensi_id: shiftId,
        keterangan: `Shift #${shiftId} ditutup (${recon.reconciliation_status}, aktual Rp${recon.actual_cash}, expected Rp${recon.expected_cash}, selisih Rp${recon.cash_variance})${
          hasVariance ? `. Alasan: ${cleanReason}` : ""
        }`,
        metadata: {
          ...recon,
          non_cash_sales: figures.non_cash_sales,
          variance_reason: hasVariance ? cleanReason : null,
        },
      });

      return { closed: true, needs_reason: false, shift: closedShift };
    }

    // Jika terdapat selisih dan alasan belum ada: KUNCI actual_cash + buka hasil rekonsiliasi agar kasir mengisi alasan
    const lockRes = await client.query(
      `UPDATE shift_kasir
       SET actual_cash_locked = $2,
           actual_cash_locked_at = CURRENT_TIMESTAMP,
           actual_cash = $2,
           cash_sales = $3,
           non_cash_sales = $4,
           total_cash_in = $5,
           total_cash_out = $6,
           expected_cash = $7,
           cash_variance = $8,
           reconciliation_status = $9,
           closing_notes = $10,
           status = 'menunggu_alasan'
       WHERE id_shift = $1
       RETURNING *`,
      [
        shiftId,
        recon.actual_cash,
        recon.cash_sales,
        figures.non_cash_sales,
        recon.total_cash_in,
        recon.total_cash_out,
        recon.expected_cash,
        recon.cash_variance,
        recon.reconciliation_status,
        cleanNotes || null,
      ]
    );
    const pendingShift = lockRes.rows[0];

    await recordAuditLog(client, {
      id_pelaku: userId,
      id_otorisator: userId,
      kategori: "rekonsiliasi",
      aksi: "kunci_kas_aktual",
      referensi_tabel: "shift_kasir",
      referensi_id: shiftId,
      keterangan: `Kas aktual Shift #${shiftId} dikunci sebesar Rp${recon.actual_cash} (expected Rp${recon.expected_cash}, status ${recon.reconciliation_status}, menunggu alasan selisih).`,
      metadata: {
        ...recon,
        non_cash_sales: figures.non_cash_sales,
      },
    });

    return { closed: false, needs_reason: true, shift: pendingShift };
  });
}

/**
 * Prosedur koreksi admin yang tercatat (audit trail) terhadap shift yang sudah ditutup & terkunci.
 */
export async function executeCorrectClosedShift(
  runInTx,
  { id_shift, id_admin, actual_cash = null, variance_reason = null, correction_notes }
) {
  const shiftId = Number(id_shift);
  const adminId = Number(id_admin);
  if (!Number.isSafeInteger(shiftId) || shiftId <= 0) {
    throw new BusinessError("ID shift tidak valid.", 400);
  }
  const cleanCorrectionNotes = String(correction_notes || "").trim();
  if (cleanCorrectionNotes.length < 5) {
    throw new BusinessError(
      "Catatan koreksi wajib diisi minimal 5 karakter sebagai jejak audit.",
      400
    );
  }

  return runInTx(async (client) => {
    const shiftRes = await client.query(
      `SELECT * FROM shift_kasir WHERE id_shift = $1 FOR UPDATE`,
      [shiftId]
    );
    if (shiftRes.rowCount === 0) {
      throw new BusinessError("Shift tidak ditemukan.", 404);
    }
    const prev = shiftRes.rows[0];
    if (prev.status !== "tutup" || !prev.is_locked) {
      throw new BusinessError(
        "Hanya shift yang sudah ditutup dan terkunci yang memerlukan prosedur koreksi.",
        409
      );
    }

    const nextActual =
      actual_cash !== null && actual_cash !== undefined && actual_cash !== ""
        ? Number(actual_cash)
        : Number(prev.actual_cash);
    if (!Number.isFinite(nextActual) || nextActual < 0) {
      throw new BusinessError("Nominal kas aktual koreksi tidak valid.", 400);
    }

    const recon = calculateReconciliation({
      opening_cash: prev.opening_cash,
      cash_sales: prev.cash_sales,
      total_cash_in: prev.total_cash_in,
      total_cash_out: prev.total_cash_out,
      actual_cash: nextActual,
    });

    const nextReason =
      variance_reason !== null && variance_reason !== undefined
        ? String(variance_reason).trim() || prev.variance_reason
        : prev.variance_reason;

    if (recon.cash_variance !== 0 && (!nextReason || nextReason.length < 3)) {
      throw new BusinessError(
        "Alasan selisih tetap wajib tersedia ketika hasil koreksi masih berselisih.",
        400
      );
    }

    const updRes = await client.query(
      `UPDATE shift_kasir
       SET actual_cash = $2,
           cash_variance = $3,
           reconciliation_status = $4,
           variance_reason = $5,
           corrected_at = CURRENT_TIMESTAMP,
           corrected_by = $6,
           correction_notes = $7
       WHERE id_shift = $1
       RETURNING *`,
      [
        shiftId,
        recon.actual_cash,
        recon.cash_variance,
        recon.reconciliation_status,
        recon.cash_variance === 0 ? nextReason || null : nextReason,
        adminId,
        cleanCorrectionNotes,
      ]
    );

    await recordAuditLog(client, {
      id_pelaku: adminId,
      id_otorisator: adminId,
      kategori: "rekonsiliasi",
      aksi: "koreksi_shift",
      referensi_tabel: "shift_kasir",
      referensi_id: shiftId,
      keterangan: `Koreksi resmi Shift #${shiftId}: kas aktual Rp${Number(prev.actual_cash)} -> Rp${recon.actual_cash}, selisih Rp${Number(prev.cash_variance)} -> Rp${recon.cash_variance}. Catatan: ${cleanCorrectionNotes}`,
      metadata: {
        sebelum: {
          actual_cash: Number(prev.actual_cash),
          cash_variance: Number(prev.cash_variance),
          reconciliation_status: prev.reconciliation_status,
        },
        sesudah: {
          actual_cash: recon.actual_cash,
          cash_variance: recon.cash_variance,
          reconciliation_status: recon.reconciliation_status,
        },
        correction_notes: cleanCorrectionNotes,
      },
    });

    return updRes.rows[0];
  });
}
