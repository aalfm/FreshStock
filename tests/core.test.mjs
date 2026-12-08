import test from "node:test";
import assert from "node:assert/strict";
import fs from "fs";
import os from "os";
import path from "path";
import {
  formatNoTransaksi,
  formatRupiah,
  formatTanggal,
  getBatchExpiryStatus,
  getLocalDateString,
  getPublicAvailabilityStatus,
  isValidIsoDate,
  paginateItems,
  parseExactTransactionId,
  validateIndonesianPhoneNumber,
} from "../src/lib/format.js";
import {
  sanitizePublicProduct,
  validatePublicCatalogParams,
} from "../src/lib/publicCatalogCore.js";
import {
  buildCalendarDays,
  isDateDisabled,
} from "../src/lib/calendarCore.js";
import {
  filterSelectOptions,
  findTypeaheadMatchIndex,
} from "../src/lib/selectCore.js";
import {
  createSessionToken,
  hashPassword,
  verifyPassword,
  verifySessionToken,
} from "../src/lib/authCrypto.js";
import { toCsv } from "../src/lib/csv.js";
import {
  BusinessError,
  executeBatchStockAdjustment,
  executeCancelTransaction,
  executeSaleTransaction,
} from "../src/lib/fefoCore.js";
import {
  calculateReconciliation,
  executeCloseShift,
  executeCorrectClosedShift,
  executeOpenShift,
  executeShiftCashMovement,
} from "../src/lib/shiftCore.js";
import {
  deleteUploadedProductImage,
  detectImageFormatFromBuffer,
  resolveUploadedImageDiskPath,
  saveProductImageBuffer,
  validateProductImageUrl,
} from "../src/lib/productMediaCore.js";
import {
  createPosDraft,
  getPosDraftStorageKey,
  loadPosDraftsFromStorage,
  restorePosDraft,
  savePosDraftsToStorage,
} from "../src/lib/posDraftCore.js";

test("format helpers: formatRupiah, formatNoTransaksi, getLocalDateString, formatTanggal, isValidIsoDate", () => {
  assert.equal(formatRupiah(15000), "Rp15.000");
  assert.equal(formatRupiah("tidak-valid"), "Rp0");
  assert.equal(formatNoTransaksi(7), "TRX-0007");
  assert.equal(parseExactTransactionId("TRX-0007"), 7);
  assert.equal(parseExactTransactionId("trx-42"), 42);
  assert.equal(parseExactTransactionId("15"), 15);
  assert.equal(parseExactTransactionId("TRX-0000"), null);
  assert.equal(parseExactTransactionId("0"), null);
  assert.equal(parseExactTransactionId("Pelanggan Umum"), null);
  assert.equal(parseExactTransactionId(""), null);

  const paged = paginateItems([1, 2, 3, 4, 5], 2, 2);
  assert.deepEqual(paged.items, [3, 4]);
  assert.deepEqual(paged.pagination, {
    page: 2,
    limit: 2,
    total: 5,
    total_pages: 3,
  });
  const clamped = paginateItems([1, 2, 3], 99, 2);
  assert.deepEqual(clamped.items, [3]);
  assert.equal(clamped.pagination.page, 2);

  assert.deepEqual(validateIndonesianPhoneNumber(""), { valid: true, value: null, error: null });
  assert.equal(validateIndonesianPhoneNumber("0812345678").valid, true);
  assert.equal(validateIndonesianPhoneNumber("0812345678901").valid, true);
  assert.equal(validateIndonesianPhoneNumber("+6281234567890").valid, true);
  assert.equal(validateIndonesianPhoneNumber("081234567").valid, false);
  assert.equal(validateIndonesianPhoneNumber("08123456789012").valid, false);
  assert.equal(validateIndonesianPhoneNumber("628123456789").valid, false);
  assert.equal(validateIndonesianPhoneNumber("07123456789").valid, false);
  assert.equal(validateIndonesianPhoneNumber("0812-3456-7890").valid, false);
  assert.equal(getLocalDateString(new Date(2026, 10, 28)), "2026-11-28");
  assert.match(formatTanggal("2026-11-28"), /28.*2026/);
  assert.equal(formatTanggal("2026-02-31"), "-");
  assert.equal(isValidIsoDate("2024-02-29"), true);
  assert.equal(isValidIsoDate("2026-02-29"), false);
  assert.equal(isValidIsoDate("2026-02-31"), false);
  assert.equal(isValidIsoDate("2026-13-01"), false);
});

test("getBatchExpiryStatus: handles expired, warning, and safe dates", () => {
  const today = new Date();
  const addDays = (offset) => {
    const d = new Date(today);
    d.setDate(d.getDate() + offset);
    return getLocalDateString(d);
  };

  assert.equal(getBatchExpiryStatus(addDays(-1), 7).code, "kedaluwarsa");
  assert.equal(getBatchExpiryStatus(addDays(0), 7).code, "mendekati");
  assert.equal(getBatchExpiryStatus(addDays(5), 7).code, "mendekati");
  assert.equal(getBatchExpiryStatus(addDays(15), 7).code, "aman");
});

test("authCrypto: hashes password and verifies session token safely", () => {
  const hash = hashPassword("rahasia123");
  assert.equal(verifyPassword("rahasia123", hash), true);
  assert.equal(verifyPassword("salah", hash), false);

  const token = createSessionToken({
    id_pengguna: 1,
    username: "admin",
    nama_lengkap: "Admin",
    peran: "admin",
  });
  const payload = verifySessionToken(token);
  assert.equal(payload?.id_pengguna, 1);
  assert.equal(payload?.peran, "admin");

  const tampered = `${token.slice(0, -1)}X`;
  assert.equal(verifySessionToken(tampered), null);
});

test("toCsv: escapes commas, quotes, and prepends UTF-8 BOM", () => {
  const csv = toCsv(
    ["Nama", "Catatan"],
    [['Roti "Gandum", 10pcs', "Baris 1\nBaris 2"]]
  );
  assert.ok(csv.startsWith("\uFEFF"));
  assert.ok(csv.includes('"Roti ""Gandum"", 10pcs"'));
  assert.ok(csv.includes('"Baris 1\nBaris 2"'));
});

test("executeSaleTransaction: enforces active shift, allocates FEFO batches, supports idempotency, and logs movements", async () => {
  const batches = [
    {
      id_batch: 10,
      id_produk: 1,
      jumlah_masuk: 10,
      stok_tersisa: 3,
      tanggal_masuk: "2026-11-20",
      tanggal_kedaluwarsa: "2026-12-01",
    },
    {
      id_batch: 11,
      id_produk: 1,
      jumlah_masuk: 20,
      stok_tersisa: 10,
      tanggal_masuk: "2026-11-22",
      tanggal_kedaluwarsa: "2026-12-10",
    },
  ];
  const savedTrx = [];
  const savedDetails = [];
  const movements = [];
  let hasOpenShift = true;

  const mockRunInTx = async (cb) => {
    const client = {
      async query(sql, params) {
        if (sql.includes("FROM transaksi") && sql.includes("idempotency_key = $2")) {
          const hit = savedTrx.find(
            (t) => t.id_pengguna === params[0] && t.idempotency_key === params[1]
          );
          return { rowCount: hit ? 1 : 0, rows: hit ? [hit] : [] };
        }
        if (sql.includes("FROM detail_transaksi") && sql.includes("JOIN batch_stok")) {
          const rows = savedDetails.filter((d) => d.id_transaksi === params[0]);
          return { rowCount: rows.length, rows };
        }
        if (sql.includes("FROM shift_kasir")) {
          if (!hasOpenShift) return { rowCount: 0, rows: [] };
          return {
            rowCount: 1,
            rows: [
              {
                id_shift: 7,
                id_pengguna: 2,
                status: "buka",
                actual_cash_locked: null,
              },
            ],
          };
        }
        if (sql.includes("INSERT INTO transaksi")) {
          const trx = {
            id_transaksi: 42,
            id_pelanggan: params[0],
            id_pengguna: params[1],
            id_shift: params[2],
            idempotency_key: params[3],
            tanggal_transaksi: "2026-11-28T10:00:00Z",
            total_harga: params[4],
            metode_pembayaran: params[5],
            uang_dibayar: params[6],
            kembalian: params[7],
            status: "berhasil",
          };
          savedTrx.push(trx);
          return { rows: [trx] };
        }
        if (sql.includes("FROM produk")) {
          return {
            rowCount: 1,
            rows: [
              {
                id_produk: 1,
                nama_produk: "Jus Jeruk",
                harga_jual: "12000.00",
                satuan: "botol",
                is_active: true,
              },
            ],
          };
        }
        if (sql.includes("FROM batch_stok")) {
          return { rows: batches.filter((b) => b.stok_tersisa > 0) };
        }
        if (sql.includes("UPDATE batch_stok")) {
          const b = batches.find(
            (x) => x.id_batch === params[1] && x.stok_tersisa >= params[0]
          );
          if (!b) return { rowCount: 0 };
          b.stok_tersisa -= params[0];
          return { rowCount: 1 };
        }
        if (sql.includes("INSERT INTO detail_transaksi")) {
          const d = {
            id_detail: savedDetails.length + 1,
            id_transaksi: params[0],
            id_batch: params[1],
            jumlah: params[2],
            harga_satuan: params[3],
            subtotal: params[4],
          };
          savedDetails.push(d);
          return { rows: [d] };
        }
        if (sql.includes("INSERT INTO riwayat_stok")) {
          movements.push({
            id_batch: params[0],
            jenis: params[2],
            delta: params[3],
            before: params[4],
            after: params[5],
          });
          return { rowCount: 1 };
        }
        throw new Error(`Unexpected SQL: ${sql}`);
      },
    };
    return cb(client);
  };

  // Tolak jika shift kasir belum dibuka
  hasOpenShift = false;
  await assert.rejects(
    executeSaleTransaction(mockRunInTx, {
      id_pengguna: 2,
      metode_pembayaran: "Tunai",
      items: [{ id_produk: 1, jumlah: 1 }],
    }),
    (err) => err instanceof BusinessError && err.code === "SHIFT_REQUIRED"
  );

  // Sukses saat shift aktif
  hasOpenShift = true;
  const result = await executeSaleTransaction(mockRunInTx, {
    id_pengguna: 2,
    idempotency_key: "req-abc-123",
    metode_pembayaran: "Tunai",
    uang_dibayar: 100000,
    items: [
      { id_produk: 1, jumlah: 2 },
      { id_produk: 1, jumlah: 3 },
    ],
  });

  assert.equal(result.transaksi.id_shift, 7);
  assert.equal(result.transaksi.total_harga, 60000);
  assert.equal(result.transaksi.uang_dibayar, 100000);
  assert.equal(result.transaksi.kembalian, 40000);
  assert.equal(result.details.length, 2);
  assert.equal(result.details[0].id_batch, 10);
  assert.equal(result.details[0].jumlah, 3);
  assert.equal(result.details[1].id_batch, 11);
  assert.equal(result.details[1].jumlah, 2);
  assert.equal(batches[0].stok_tersisa, 0);
  assert.equal(batches[1].stok_tersisa, 8);
  assert.equal(movements.length, 2);

  // Replay dengan idempotency_key yang sama tidak boleh memotong stok ulang
  const replay = await executeSaleTransaction(mockRunInTx, {
    id_pengguna: 2,
    idempotency_key: "req-abc-123",
    metode_pembayaran: "Tunai",
    uang_dibayar: 100000,
    items: [{ id_produk: 1, jumlah: 5 }],
  });
  assert.equal(replay.idempotent_replay, true);
  assert.equal(batches[1].stok_tersisa, 8);
  assert.equal(savedTrx.length, 1);
});

test("executeSaleTransaction: rejects insufficient cash or stock without creating transaction", async () => {
  const mockRunInTx = async (cb) => {
    const client = {
      async query(sql) {
        if (sql.includes("FROM produk")) {
          return {
            rowCount: 1,
            rows: [
              {
                id_produk: 1,
                nama_produk: "Roti",
                harga_jual: "20000.00",
                satuan: "pcs",
                is_active: true,
              },
            ],
          };
        }
        if (sql.includes("FROM batch_stok")) {
          return { rows: [{ id_batch: 1, stok_tersisa: 2 }] };
        }
        return { rowCount: 1, rows: [] };
      },
    };
    return cb(client);
  };

  await assert.rejects(
    executeSaleTransaction(mockRunInTx, {
      require_active_shift: false,
      metode_pembayaran: "Tunai",
      items: [{ id_produk: 1, jumlah: 5 }],
    }),
    (err) => err instanceof BusinessError && err.status === 400
  );

  await assert.rejects(
    executeSaleTransaction(mockRunInTx, {
      require_active_shift: false,
      metode_pembayaran: "Tunai",
      uang_dibayar: 10000,
      items: [{ id_produk: 1, jumlah: 2 }],
    }),
    (err) =>
      err instanceof BusinessError &&
      err.status === 400 &&
      err.message.includes("Uang diterima")
  );
});

test("executeCancelTransaction & executeBatchStockAdjustment", async () => {
  const batch = { id_batch: 5, jumlah_masuk: 10, stok_tersisa: 4 };
  const movements = [];

  const mockRunInTx = async (cb) => {
    const client = {
      async query(sql, params) {
        if (sql.includes("FROM transaksi")) {
          return { rowCount: 1, rows: [{ id_transaksi: 9, status: "berhasil" }] };
        }
        if (sql.includes("FROM detail_transaksi")) {
          return { rows: [{ id_batch: 5, jumlah: 3 }] };
        }
        if (sql.includes("FROM batch_stok")) {
          return { rowCount: 1, rows: [batch] };
        }
        if (sql.includes("UPDATE batch_stok")) {
          batch.stok_tersisa = params[0];
          return { rowCount: 1, rows: [{ ...batch }] };
        }
        if (sql.includes("INSERT INTO riwayat_stok")) {
          movements.push(params[2]);
          return { rowCount: 1 };
        }
        if (sql.includes("UPDATE transaksi")) {
          return { rows: [{ id_transaksi: 9, status: "dibatalkan" }] };
        }
        return { rowCount: 1, rows: [] };
      },
    };
    return cb(client);
  };

  const cancelled = await executeCancelTransaction(mockRunInTx, 9, 1);
  assert.equal(cancelled.status, "dibatalkan");
  assert.equal(batch.stok_tersisa, 7);

  const opname = await executeBatchStockAdjustment(mockRunInTx, {
    id_batch: 5,
    id_pengguna: 1,
    action: "adjust",
    stok_baru: 6,
    catatan: "Opname fisik",
  });
  assert.equal(opname.stok_tersisa, 6);

  await assert.rejects(
    executeBatchStockAdjustment(mockRunInTx, {
      id_batch: 5,
      id_pengguna: 1,
      action: "adjust",
      stok_baru: 99,
    }),
    (err) => err instanceof BusinessError && err.status === 400
  );

  const adjusted = await executeBatchStockAdjustment(mockRunInTx, {
    id_batch: 5,
    id_pengguna: 1,
    action: "write_off",
  });
  assert.equal(adjusted.stok_tersisa, 0);
  assert.deepEqual(movements, ["pembatalan", "penyesuaian", "pemusnahan"]);

  await assert.rejects(
    executeCancelTransaction(mockRunInTx, "99999999999999999999", 1),
    (err) => err instanceof BusinessError && err.status === 400
  );
});

test("publicCatalog helpers: availability status, filter validation, and data sanitization", () => {
  assert.deepEqual(getPublicAvailabilityStatus(0, 10), {
    code: "habis",
    label: "Stok Habis",
  });
  assert.deepEqual(getPublicAvailabilityStatus(-2, 10), {
    code: "habis",
    label: "Stok Habis",
  });
  assert.deepEqual(getPublicAvailabilityStatus(10, 10), {
    code: "terbatas",
    label: "Stok Terbatas",
  });
  assert.deepEqual(getPublicAvailabilityStatus(6, 10), {
    code: "terbatas",
    label: "Stok Terbatas",
  });
  assert.deepEqual(getPublicAvailabilityStatus(11, 10), {
    code: "tersedia",
    label: "Tersedia",
  });

  const valid = validatePublicCatalogParams({
    search: "  jeruk ",
    kategori: "1",
    ketersediaan: "terbatas",
    min_harga: "10000",
    max_harga: "25000",
    sort: "harga_asc",
  });
  assert.equal(valid.error, null);
  assert.deepEqual(valid.filters, {
    search: "jeruk",
    idKategori: 1,
    ketersediaan: "terbatas",
    minHarga: 10000,
    maxHarga: 25000,
    sort: "harga_asc",
  });

  assert.ok(validatePublicCatalogParams({ kategori: "abc" }).error);
  assert.ok(validatePublicCatalogParams({ ketersediaan: "invalid" }).error);
  assert.ok(validatePublicCatalogParams({ min_harga: "-500" }).error);
  assert.ok(
    validatePublicCatalogParams({ min_harga: "25000", max_harga: "10000" }).error
  );

  const sanitized = sanitizePublicProduct({
    id_produk: 2,
    id_kategori: 1,
    nama_kategori: "Minuman Segar",
    nama_produk: "Kopi Susu Gula Aren 250ml",
    deskripsi: "Espresso & gula aren",
    harga_jual: "18000.00",
    satuan: "botol",
    stok_minimum: 10,
    stok_tersedia: 6,
    stok_kedaluwarsa: 2,
    harga_beli: 9000,
    batches: [{ id_batch: 99 }],
  });

  assert.equal(sanitized.id_produk, 2);
  assert.equal(sanitized.harga_jual, 18000);
  assert.equal(sanitized.availability_status, "terbatas");
  assert.equal(sanitized.availability_label, "Stok Terbatas");
  assert.equal("stok_tersedia" in sanitized, false);
  assert.equal("stok_minimum" in sanitized, false);
  assert.equal("stok_kedaluwarsa" in sanitized, false);
  assert.equal("harga_beli" in sanitized, false);
  assert.equal("batches" in sanitized, false);
});

test("calendarCore helpers: Monday-first calendar grid and min/max bounds", () => {
  const days = buildCalendarDays(2026, 11); // Desember 2026
  assert.ok(days.length === 35 || days.length === 42);
  const firstInMonth = days.find((d) => d.inMonth);
  assert.equal(firstInMonth.dateStr, "2026-12-01");
  // 1 Des 2026 adalah Selasa (indeks 1 setelah Senin=0)
  assert.equal(days[1].dateStr, "2026-12-01");
  assert.equal(days[0].inMonth, false);
  const inMonthCount = days.filter((d) => d.inMonth).length;
  assert.equal(inMonthCount, 31);

  assert.equal(isDateDisabled("2026-12-04", "2026-12-05", ""), true);
  assert.equal(isDateDisabled("2026-12-05", "2026-12-05", ""), false);
  assert.equal(isDateDisabled("2026-12-10", "2026-12-05", "2026-12-09"), true);
  assert.equal(isDateDisabled("2026-12-09", "2026-12-05", "2026-12-09"), false);
});

test("selectCore helpers: searchable option filtering and keyboard typeahead skipping disabled", () => {
  const opts = [
    { value: "", label: "Semua Kategori" },
    { value: "1", label: "Minuman Segar" },
    { value: "2", label: "Makanan Ringan", disabled: true },
    { value: "3", label: "Roti & Kue" },
  ];

  assert.equal(filterSelectOptions(opts, "").length, 4);
  assert.deepEqual(
    filterSelectOptions(opts, "roti").map((o) => o.value),
    ["3"]
  );
  assert.equal(filterSelectOptions(opts, "tidak-ada").length, 0);

  // 'M' melompati 'Makanan Ringan' jika tidak disabled vs jika disabled:
  assert.equal(findTypeaheadMatchIndex(opts, "m", 0), 1);
  // Dari indeks 1 ('Minuman Segar'), ketik 'm' lagi -> melewati 'Makanan Ringan' (disabled) dan kembali ke 1
  assert.equal(findTypeaheadMatchIndex(opts, "m", 1), 1);
  assert.equal(findTypeaheadMatchIndex(opts, "r", 0), 3);
  assert.equal(findTypeaheadMatchIndex(opts, "z", 0), -1);
});

test("shiftCore: reconciliation math, blind close locking, variance reason enforcement, and admin correction", async () => {
  assert.deepEqual(
    calculateReconciliation({
      opening_cash: 200000,
      cash_sales: 150000,
      total_cash_in: 50000,
      total_cash_out: 20000,
      actual_cash: 380000,
    }),
    {
      opening_cash: 200000,
      cash_sales: 150000,
      total_cash_in: 50000,
      total_cash_out: 20000,
      expected_cash: 380000,
      actual_cash: 380000,
      cash_variance: 0,
      reconciliation_status: "sesuai",
    }
  );

  const kurang = calculateReconciliation({
    opening_cash: 100000,
    cash_sales: 50000,
    total_cash_in: 0,
    total_cash_out: 10000,
    actual_cash: 135000,
  });
  assert.equal(kurang.expected_cash, 140000);
  assert.equal(kurang.cash_variance, -5000);
  assert.equal(kurang.reconciliation_status, "kurang");

  let shiftState = null;
  const audits = [];
  const movements = [];

  const mockRunInTx = async (cb) => {
    const client = {
      async query(sql, params) {
        if (sql.includes("FROM shift_kasir") && sql.includes("id_pengguna = $1")) {
          if (shiftState && shiftState.status !== "tutup") {
            return { rowCount: 1, rows: [shiftState] };
          }
          return { rowCount: 0, rows: [] };
        }
        if (sql.includes("FROM shift_kasir") && sql.includes("id_shift = $1")) {
          return shiftState
            ? { rowCount: 1, rows: [{ ...shiftState }] }
            : { rowCount: 0, rows: [] };
        }
        if (sql.includes("INSERT INTO shift_kasir")) {
          shiftState = {
            id_shift: 1,
            id_pengguna: params[0],
            opening_cash: params[1],
            actual_cash_locked: null,
            actual_cash: null,
            cash_sales: 0,
            non_cash_sales: 0,
            total_cash_in: 0,
            total_cash_out: 0,
            expected_cash: null,
            cash_variance: null,
            reconciliation_status: null,
            variance_reason: null,
            closing_notes: null,
            status: "buka",
            is_locked: false,
          };
          return { rows: [{ ...shiftState }] };
        }
        if (sql.includes("INSERT INTO pergerakan_kas_shift")) {
          const mv = {
            id_kas: movements.length + 1,
            id_shift: params[0],
            id_pengguna: params[1],
            jenis: params[2],
            nominal: params[3],
            keterangan: params[4],
          };
          movements.push(mv);
          return { rows: [mv] };
        }
        if (sql.includes("FROM transaksi") && sql.includes("id_shift = $1")) {
          return {
            rows: [
              {
                cash_sales: "100000.00",
                non_cash_sales: "50000.00",
                berhasil_count: 2,
                batal_count: 0,
              },
            ],
          };
        }
        if (sql.includes("FROM pergerakan_kas_shift")) {
          const inAmt = movements
            .filter((m) => m.jenis === "kas_masuk")
            .reduce((s, m) => s + Number(m.nominal), 0);
          const outAmt = movements
            .filter((m) => m.jenis === "kas_keluar")
            .reduce((s, m) => s + Number(m.nominal), 0);
          return {
            rows: [
              {
                total_cash_in: inAmt.toFixed(2),
                total_cash_out: outAmt.toFixed(2),
              },
            ],
          };
        }
        if (sql.includes("UPDATE shift_kasir") && sql.includes("status = 'menunggu_alasan'")) {
          shiftState = {
            ...shiftState,
            actual_cash_locked: params[1],
            actual_cash: params[1],
            cash_sales: params[2],
            non_cash_sales: params[3],
            total_cash_in: params[4],
            total_cash_out: params[5],
            expected_cash: params[6],
            cash_variance: params[7],
            reconciliation_status: params[8],
            closing_notes: params[9],
            status: "menunggu_alasan",
          };
          return { rows: [{ ...shiftState }] };
        }
        if (sql.includes("UPDATE shift_kasir") && sql.includes("status = 'tutup'")) {
          if (params.length === 3) {
            shiftState = {
              ...shiftState,
              variance_reason: params[1],
              closing_notes: params[2] || shiftState.closing_notes,
              status: "tutup",
              is_locked: true,
            };
          } else {
            shiftState = {
              ...shiftState,
              actual_cash_locked: params[1],
              actual_cash: params[1],
              cash_sales: params[2],
              non_cash_sales: params[3],
              total_cash_in: params[4],
              total_cash_out: params[5],
              expected_cash: params[6],
              cash_variance: params[7],
              reconciliation_status: params[8],
              variance_reason: params[9],
              closing_notes: params[10],
              status: "tutup",
              is_locked: true,
            };
          }
          return { rows: [{ ...shiftState }] };
        }
        if (sql.includes("UPDATE shift_kasir") && sql.includes("corrected_by")) {
          shiftState = {
            ...shiftState,
            actual_cash: params[1],
            cash_variance: params[2],
            reconciliation_status: params[3],
            variance_reason: params[4],
            corrected_by: params[5],
            correction_notes: params[6],
          };
          return { rows: [{ ...shiftState }] };
        }
        if (sql.includes("INSERT INTO audit_aktivitas")) {
          audits.push({ kategori: params[2], aksi: params[3] });
          return { rowCount: 1 };
        }
        throw new Error(`Unexpected SQL in shiftCore test: ${sql}`);
      },
    };
    return cb(client);
  };

  await executeOpenShift(mockRunInTx, { id_pengguna: 2, opening_cash: 200000 });
  await assert.rejects(
    executeOpenShift(mockRunInTx, { id_pengguna: 2, opening_cash: 100000 }),
    (err) => err instanceof BusinessError && err.code === "SHIFT_ALREADY_OPEN"
  );

  await executeShiftCashMovement(mockRunInTx, {
    id_shift: 1,
    id_pengguna: 2,
    jenis: "kas_keluar",
    nominal: 20000,
    keterangan: "Beli plastik kemasan",
  });

  // Expected = 200000 + 100000 + 0 - 20000 = 280000. Kasir hitung aktual 275000 (-5000).
  const step1 = await executeCloseShift(mockRunInTx, {
    id_shift: 1,
    id_pengguna: 2,
    actual_cash: 275000,
  });
  assert.equal(step1.closed, false);
  assert.equal(step1.needs_reason, true);
  assert.equal(step1.shift.expected_cash, 280000);
  assert.equal(step1.shift.cash_variance, -5000);
  assert.equal(step1.shift.reconciliation_status, "kurang");

  // Tidak boleh ubah actual_cash setelah expected_cash terlihat
  await assert.rejects(
    executeCloseShift(mockRunInTx, {
      id_shift: 1,
      id_pengguna: 2,
      actual_cash: 280000,
      variance_reason: "Coba ubah",
    }),
    (err) => err instanceof BusinessError && err.code === "ACTUAL_CASH_LOCKED"
  );

  // Selesaikan tutup shift dengan alasan wajib
  const step2 = await executeCloseShift(mockRunInTx, {
    id_shift: 1,
    id_pengguna: 2,
    variance_reason: "Selisih kembalian uang receh",
  });
  assert.equal(step2.closed, true);
  assert.equal(step2.shift.status, "tutup");
  assert.equal(step2.shift.is_locked, true);

  // Koreksi admin resmi tercatat audit
  const corrected = await executeCorrectClosedShift(mockRunInTx, {
    id_shift: 1,
    id_admin: 1,
    actual_cash: 280000,
    variance_reason: "",
    correction_notes: "Uang receh Rp5.000 ditemukan di bawah laci kas",
  });
  assert.equal(corrected.cash_variance, 0);
  assert.equal(corrected.reconciliation_status, "sesuai");
  assert.ok(audits.some((a) => a.aksi === "koreksi_shift"));
});

test("productMediaCore: magic byte validation, safe path checks, and upload lifecycle", () => {
  const pngBuf = Buffer.from([
    0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
  ]);
  const jpgBuf = Buffer.from([
    0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01,
  ]);
  const fakeSvgBuf = Buffer.from("<svg><script>alert(1)</script></svg>");

  assert.deepEqual(detectImageFormatFromBuffer(pngBuf), {
    ext: ".png",
    mime: "image/png",
  });
  assert.deepEqual(detectImageFormatFromBuffer(jpgBuf), {
    ext: ".jpg",
    mime: "image/jpeg",
  });
  assert.equal(detectImageFormatFromBuffer(fakeSvgBuf), null);

  assert.equal(validateProductImageUrl("/api/uploads/products/test.png").error, null);
  assert.ok(validateProductImageUrl("/api/uploads/products/../../etc/passwd").error);
  assert.ok(validateProductImageUrl("javascript:alert(1)").error);

  const tmpBase = fs.mkdtempSync(path.join(os.tmpdir(), "fs-upload-test-"));
  try {
    const saved = saveProductImageBuffer(pngBuf, tmpBase);
    assert.ok(saved.url.startsWith("/api/uploads/products/prod-"));
    assert.equal(saved.mime, "image/png");

    const resolved = resolveUploadedImageDiskPath(saved.filename, tmpBase);
    assert.ok(resolved && fs.existsSync(resolved.diskPath));
    assert.equal(resolveUploadedImageDiskPath("../evil.png", tmpBase), null);

    assert.equal(deleteUploadedProductImage(saved.url, tmpBase), true);
    assert.equal(resolveUploadedImageDiskPath(saved.filename, tmpBase), null);
    assert.equal(deleteUploadedProductImage("/products/jus-jeruk.jpg", tmpBase), false);
  } finally {
    fs.rmSync(tmpBase, { recursive: true, force: true });
  }
});

test("posDraftCore: creates, persists, and restores drafts with live stock checks", () => {
  assert.equal(getPosDraftStorageKey(2, 5), "freshstock_pos_drafts_u2_s5");
  assert.equal(getPosDraftStorageKey(0, 5), null);

  const draft = createPosDraft({
    cart: [
      { id_produk: 1, nama_produk: "Jus Jeruk", satuan: "botol", harga_jual: 12000, jumlah: 3 },
      { id_produk: 2, nama_produk: "Kopi Susu", satuan: "botol", harga_jual: 18000, jumlah: 2 },
    ],
    idPelanggan: "10",
    customerName: "Ibu Ani",
    metode: "QRIS",
    label: "Ibu Ani - lupa dompet",
  });
  assert.equal(draft.total_qty, 5);
  assert.equal(draft.total_preview, 72000);
  assert.equal(draft.label, "Ibu Ani - lupa dompet");

  const store = new Map();
  const mockStorage = {
    getItem: (k) => store.get(k) ?? null,
    setItem: (k, v) => store.set(k, v),
  };
  const key = getPosDraftStorageKey(2, 5);
  assert.equal(savePosDraftsToStorage(mockStorage, key, [draft]), true);
  const loaded = loadPosDraftsFromStorage(mockStorage, key);
  assert.equal(loaded.length, 1);

  const restored = restorePosDraft(loaded[0], [
    { id_produk: 1, nama_produk: "Jus Jeruk", satuan: "botol", harga_jual: 12500, stok_tersedia: 2, is_active: true },
    { id_produk: 2, nama_produk: "Kopi Susu", satuan: "botol", harga_jual: 18000, stok_tersedia: 0, is_active: true },
  ]);
  assert.equal(restored.cart.length, 1);
  assert.equal(restored.cart[0].jumlah, 2);
  assert.equal(restored.cart[0].harga_jual, 12500);
  assert.equal(restored.idPelanggan, "10");
  assert.equal(restored.metode, "QRIS");
  assert.equal(restored.warnings.length, 2);
});
