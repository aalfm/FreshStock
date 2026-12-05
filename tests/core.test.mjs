import test from "node:test";
import assert from "node:assert/strict";
import {
  formatNoTransaksi,
  formatRupiah,
  formatTanggal,
  getBatchExpiryStatus,
  getLocalDateString,
  getPublicAvailabilityStatus,
  isValidIsoDate,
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

test("format helpers: formatRupiah, formatNoTransaksi, getLocalDateString, formatTanggal, isValidIsoDate", () => {
  assert.equal(formatRupiah(15000), "Rp15.000");
  assert.equal(formatRupiah("tidak-valid"), "Rp0");
  assert.equal(formatNoTransaksi(7), "TRX-0007");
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

test("executeSaleTransaction: allocates across FEFO batches, calculates cash change, and logs movements", async () => {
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
  const movements = [];
  let trxTotal = 0;

  const mockRunInTx = async (cb) => {
    const client = {
      async query(sql, params) {
        if (sql.includes("INSERT INTO transaksi")) {
          return {
            rows: [
              {
                id_transaksi: 42,
                id_pelanggan: null,
                id_pengguna: 2,
                tanggal_transaksi: "2026-11-28T10:00:00Z",
                total_harga: 0,
                metode_pembayaran: params[2],
                uang_dibayar: null,
                kembalian: null,
                status: "berhasil",
              },
            ],
          };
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
          const b = batches.find((x) => x.id_batch === params[1]);
          b.stok_tersisa -= params[0];
          return { rowCount: 1 };
        }
        if (sql.includes("INSERT INTO detail_transaksi")) {
          return {
            rows: [
              {
                id_detail: movements.length + 1,
                id_transaksi: params[0],
                id_batch: params[1],
                jumlah: params[2],
                harga_satuan: params[3],
                subtotal: params[4],
              },
            ],
          };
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
        if (sql.includes("UPDATE transaksi")) {
          trxTotal = params[0];
          return {
            rows: [
              {
                id_transaksi: 42,
                total_harga: params[0],
                metode_pembayaran: "Tunai",
                uang_dibayar: params[1],
                kembalian: params[2],
                status: "berhasil",
              },
            ],
          };
        }
        throw new Error(`Unexpected SQL: ${sql}`);
      },
    };
    return cb(client);
  };

  const result = await executeSaleTransaction(mockRunInTx, {
    id_pengguna: 2,
    metode_pembayaran: "Tunai",
    uang_dibayar: 100000,
    items: [
      { id_produk: 1, jumlah: 2 },
      { id_produk: 1, jumlah: 3 },
    ],
  });

  assert.equal(trxTotal, 60000);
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
});

test("executeSaleTransaction: rejects insufficient cash or stock", async () => {
  const mockRunInTx = async (cb) => {
    const client = {
      async query(sql) {
        if (sql.includes("INSERT INTO transaksi")) {
          return { rows: [{ id_transaksi: 1 }] };
        }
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
      metode_pembayaran: "Tunai",
      items: [{ id_produk: 1, jumlah: 5 }],
    }),
    (err) => err instanceof BusinessError && err.status === 400
  );

  await assert.rejects(
    executeSaleTransaction(mockRunInTx, {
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
