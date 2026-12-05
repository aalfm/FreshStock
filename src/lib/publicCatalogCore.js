import fs from "fs";
import path from "path";
import { getPublicAvailabilityStatus } from "./format.js";

export const PUBLIC_AVAILABILITY_OPTIONS = ["tersedia", "terbatas", "habis"];
export const PUBLIC_SORT_OPTIONS = [
  "default",
  "harga_asc",
  "harga_desc",
  "nama_asc",
  "nama_desc",
];

const PRODUCT_IMAGE_KEYWORDS = [
  ["jus jeruk", "/products/jus-jeruk.jpg"],
  ["kopi susu", "/products/kopi-susu.jpg"],
  ["roti tawar", "/products/roti-tawar.jpg"],
  ["croissant", "/products/croissant-butter.jpg"],
  ["susu segar", "/products/susu-segar.jpg"],
  ["yogurt stroberi", "/products/yogurt-stroberi.jpg"],
  ["keripik pisang", "/products/keripik-pisang.jpg"],
  ["kacang mete", "/products/kacang-mete.jpg"],
];

function isValidPositiveIntString(val) {
  const str = String(val ?? "").trim();
  if (!/^\d+$/.test(str)) return false;
  const num = Number(str);
  return Number.isSafeInteger(num) && num > 0;
}

export function resolvePublicImage(productName) {
  const normalized = String(productName || "").toLowerCase();
  const match = PRODUCT_IMAGE_KEYWORDS.find(([keyword]) =>
    normalized.includes(keyword)
  );
  if (!match) return null;

  const relPath = match[1];
  const diskPath = path.join(
    process.cwd(),
    "public",
    relPath.replace(/^\//, "")
  );
  return fs.existsSync(diskPath) ? relPath : null;
}

/**
 * Mengubah baris produk DB menjadi representasi publik yang aman tanpa mengekspos
 * ID batch, tanggal kedaluwarsa, jumlah stok internal, atau harga pokok.
 */
export function sanitizePublicProduct(row) {
  const availability = getPublicAvailabilityStatus(
    row.stok_tersedia,
    row.stok_minimum
  );
  const storedImg =
    typeof row.gambar_url === "string" && row.gambar_url.trim()
      ? row.gambar_url.trim()
      : null;
  return {
    id_produk: Number(row.id_produk),
    id_kategori: Number(row.id_kategori),
    nama_kategori: row.nama_kategori,
    nama_produk: row.nama_produk,
    deskripsi: row.deskripsi || "",
    harga_jual: Number(row.harga_jual),
    satuan: row.satuan,
    availability_status: availability.code,
    availability_label: availability.label,
    gambar_url: storedImg || resolvePublicImage(row.nama_produk),
  };
}

export function validatePublicCatalogParams(rawParams = {}) {
  const search = String(rawParams.search || "").trim().slice(0, 100);
  const rawKategori = String(
    rawParams.kategori ?? rawParams.id_kategori ?? ""
  ).trim();
  const rawAvailability = String(
    rawParams.ketersediaan ?? rawParams.availability ?? ""
  ).trim();
  const rawMin = String(rawParams.min_harga ?? rawParams.minHarga ?? "").trim();
  const rawMax = String(rawParams.max_harga ?? rawParams.maxHarga ?? "").trim();
  const rawSort = String(rawParams.sort || "default").trim();

  let idKategori = null;
  if (rawKategori && rawKategori !== "semua" && rawKategori !== "all") {
    if (!isValidPositiveIntString(rawKategori)) {
      return { error: "Filter kategori tidak valid." };
    }
    idKategori = Number(rawKategori);
  }

  let ketersediaan = "";
  if (rawAvailability && rawAvailability !== "semua" && rawAvailability !== "all") {
    if (!PUBLIC_AVAILABILITY_OPTIONS.includes(rawAvailability)) {
      return { error: "Filter ketersediaan tidak valid." };
    }
    ketersediaan = rawAvailability;
  }

  let minHarga = null;
  if (rawMin !== "") {
    const parsed = Number(rawMin);
    if (!Number.isFinite(parsed) || parsed < 0) {
      return { error: "Harga minimum harus berupa angka positif." };
    }
    minHarga = parsed;
  }

  let maxHarga = null;
  if (rawMax !== "") {
    const parsed = Number(rawMax);
    if (!Number.isFinite(parsed) || parsed < 0) {
      return { error: "Harga maksimum harus berupa angka positif." };
    }
    maxHarga = parsed;
  }

  if (minHarga !== null && maxHarga !== null && minHarga > maxHarga) {
    return {
      error: "Harga maksimum tidak boleh lebih kecil dari harga minimum.",
    };
  }

  const sort = PUBLIC_SORT_OPTIONS.includes(rawSort) ? rawSort : "default";

  return {
    error: null,
    filters: {
      search,
      idKategori,
      ketersediaan,
      minHarga,
      maxHarga,
      sort,
    },
  };
}
