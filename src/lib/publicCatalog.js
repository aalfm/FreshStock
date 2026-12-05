import { isPositiveSafeInt, query } from "./db";
import {
  PUBLIC_AVAILABILITY_OPTIONS,
  PUBLIC_SORT_OPTIONS,
  sanitizePublicProduct,
  validatePublicCatalogParams,
} from "./publicCatalogCore";

export {
  PUBLIC_AVAILABILITY_OPTIONS,
  PUBLIC_SORT_OPTIONS,
  sanitizePublicProduct,
  validatePublicCatalogParams,
};

export async function getPublicCategories() {
  const res = await query(
    `SELECT
       k.id_kategori,
       k.nama_kategori,
       k.deskripsi,
       COUNT(p.id_produk) FILTER (WHERE p.is_active = true)::int AS jumlah_produk
     FROM kategori k
     LEFT JOIN produk p ON p.id_kategori = k.id_kategori
     GROUP BY k.id_kategori, k.nama_kategori, k.deskripsi
     ORDER BY k.nama_kategori ASC`
  );
  return res.rows.map((row) => ({
    id_kategori: Number(row.id_kategori),
    nama_kategori: row.nama_kategori,
    deskripsi: row.deskripsi || "",
    jumlah_produk: Number(row.jumlah_produk) || 0,
  }));
}

export async function getPublicCatalogSummary() {
  const res = await query(
    `WITH active_stock AS (
       SELECT
         p.id_produk,
         COALESCE(
           SUM(bs.stok_tersisa) FILTER (
             WHERE bs.tanggal_kedaluwarsa >= CURRENT_DATE AND bs.stok_tersisa > 0
           ),
           0
         )::int AS stok_tersedia
       FROM produk p
       LEFT JOIN batch_stok bs ON bs.id_produk = p.id_produk
       WHERE p.is_active = true
       GROUP BY p.id_produk
     )
     SELECT
       (SELECT COUNT(*)::int FROM active_stock) AS total_produk,
       (SELECT COUNT(*)::int FROM active_stock WHERE stok_tersedia > 0) AS produk_siap_beli,
       (SELECT COUNT(*)::int FROM kategori) AS total_kategori`
  );
  const row = res.rows[0] || {};
  return {
    total_produk: Number(row.total_produk) || 0,
    produk_siap_beli: Number(row.produk_siap_beli) || 0,
    total_kategori: Number(row.total_kategori) || 0,
  };
}

export async function getPublicFeaturedProducts(limit = 4) {
  const safeLimit = Math.max(1, Math.min(12, Number(limit) || 4));
  const res = await query(
    `WITH product_stock AS (
       SELECT
         p.id_produk,
         p.id_kategori,
         k.nama_kategori,
         p.nama_produk,
         p.deskripsi,
         p.harga_jual,
         p.satuan,
         p.stok_minimum,
         p.gambar_url,
         COALESCE(
           SUM(bs.stok_tersisa) FILTER (
             WHERE bs.tanggal_kedaluwarsa >= CURRENT_DATE AND bs.stok_tersisa > 0
           ),
           0
         )::int AS stok_tersedia
       FROM produk p
       JOIN kategori k ON k.id_kategori = p.id_kategori
       LEFT JOIN batch_stok bs ON bs.id_produk = p.id_produk
       WHERE p.is_active = true
       GROUP BY
         p.id_produk, p.id_kategori, k.nama_kategori,
         p.nama_produk, p.deskripsi, p.harga_jual, p.satuan, p.stok_minimum, p.gambar_url
     )
     SELECT *
     FROM product_stock
     ORDER BY
       CASE
         WHEN stok_tersedia > stok_minimum THEN 0
         WHEN stok_tersedia > 0 THEN 1
         ELSE 2
       END ASC,
       id_produk ASC
     LIMIT $1`,
    [safeLimit]
  );
  return res.rows.map(sanitizePublicProduct);
}

export async function getPublicCatalog(rawFilters = {}) {
  const validation = validatePublicCatalogParams(rawFilters);
  if (validation.error) {
    throw Object.assign(new Error(validation.error), { status: 400 });
  }

  const { search, idKategori, ketersediaan, minHarga, maxHarga, sort } =
    validation.filters;

  const conditions = [];
  const params = [];

  if (search) {
    params.push(`%${search}%`);
    conditions.push(`nama_produk ILIKE $${params.length}`);
  }
  if (idKategori !== null) {
    params.push(idKategori);
    conditions.push(`id_kategori = $${params.length}`);
  }
  if (ketersediaan === "tersedia") {
    conditions.push(`stok_tersedia > stok_minimum`);
  } else if (ketersediaan === "terbatas") {
    conditions.push(`stok_tersedia > 0 AND stok_tersedia <= stok_minimum`);
  } else if (ketersediaan === "habis") {
    conditions.push(`stok_tersedia <= 0`);
  }
  if (minHarga !== null) {
    params.push(minHarga);
    conditions.push(`harga_jual >= $${params.length}`);
  }
  if (maxHarga !== null) {
    params.push(maxHarga);
    conditions.push(`harga_jual <= $${params.length}`);
  }

  const whereClause =
    conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

  let orderClause =
    "ORDER BY CASE WHEN stok_tersedia <= 0 THEN 1 ELSE 0 END ASC, id_produk ASC";
  if (sort === "harga_asc") {
    orderClause = "ORDER BY harga_jual ASC, nama_produk ASC";
  } else if (sort === "harga_desc") {
    orderClause = "ORDER BY harga_jual DESC, nama_produk ASC";
  } else if (sort === "nama_asc") {
    orderClause = "ORDER BY nama_produk ASC, id_produk ASC";
  } else if (sort === "nama_desc") {
    orderClause = "ORDER BY nama_produk DESC, id_produk ASC";
  }

  const res = await query(
    `WITH product_stock AS (
       SELECT
         p.id_produk,
         p.id_kategori,
         k.nama_kategori,
         p.nama_produk,
         p.deskripsi,
         p.harga_jual,
         p.satuan,
         p.stok_minimum,
         p.gambar_url,
         COALESCE(
           SUM(bs.stok_tersisa) FILTER (
             WHERE bs.tanggal_kedaluwarsa >= CURRENT_DATE AND bs.stok_tersisa > 0
           ),
           0
         )::int AS stok_tersedia
       FROM produk p
       JOIN kategori k ON k.id_kategori = p.id_kategori
       LEFT JOIN batch_stok bs ON bs.id_produk = p.id_produk
       WHERE p.is_active = true
       GROUP BY
         p.id_produk, p.id_kategori, k.nama_kategori,
         p.nama_produk, p.deskripsi, p.harga_jual, p.satuan, p.stok_minimum, p.gambar_url
     )
     SELECT *
     FROM product_stock
     ${whereClause}
     ${orderClause}`,
    params
  );

  return res.rows.map(sanitizePublicProduct);
}

export async function getPublicProductDetail(id) {
  if (!isPositiveSafeInt(id)) {
    return null;
  }
  const idProduk = Number(id);

  const prodRes = await query(
    `SELECT
       p.id_produk,
       p.id_kategori,
       k.nama_kategori,
       p.nama_produk,
       p.deskripsi,
       p.harga_jual,
       p.satuan,
       p.stok_minimum,
       p.gambar_url,
       COALESCE(
         SUM(bs.stok_tersisa) FILTER (
           WHERE bs.tanggal_kedaluwarsa >= CURRENT_DATE AND bs.stok_tersisa > 0
         ),
         0
       )::int AS stok_tersedia
     FROM produk p
     JOIN kategori k ON k.id_kategori = p.id_kategori
     LEFT JOIN batch_stok bs ON bs.id_produk = p.id_produk
     WHERE p.id_produk = $1 AND p.is_active = true
     GROUP BY
       p.id_produk, p.id_kategori, k.nama_kategori,
       p.nama_produk, p.deskripsi, p.harga_jual, p.satuan, p.stok_minimum, p.gambar_url`,
    [idProduk]
  );

  if (prodRes.rowCount === 0) {
    return null;
  }

  const rawProduct = prodRes.rows[0];
  const product = sanitizePublicProduct(rawProduct);

  const relatedRes = await query(
    `SELECT
       p.id_produk,
       p.id_kategori,
       k.nama_kategori,
       p.nama_produk,
       p.deskripsi,
       p.harga_jual,
       p.satuan,
       p.stok_minimum,
       p.gambar_url,
       COALESCE(
         SUM(bs.stok_tersisa) FILTER (
           WHERE bs.tanggal_kedaluwarsa >= CURRENT_DATE AND bs.stok_tersisa > 0
         ),
         0
       )::int AS stok_tersedia
     FROM produk p
     JOIN kategori k ON k.id_kategori = p.id_kategori
     LEFT JOIN batch_stok bs ON bs.id_produk = p.id_produk
     WHERE p.is_active = true AND p.id_produk <> $1
     GROUP BY
       p.id_produk, p.id_kategori, k.nama_kategori,
       p.nama_produk, p.deskripsi, p.harga_jual, p.satuan, p.stok_minimum, p.gambar_url
     ORDER BY
       CASE WHEN p.id_kategori = $2 THEN 0 ELSE 1 END ASC,
       CASE WHEN COALESCE(SUM(bs.stok_tersisa) FILTER (WHERE bs.tanggal_kedaluwarsa >= CURRENT_DATE AND bs.stok_tersisa > 0), 0) > 0 THEN 0 ELSE 1 END ASC,
       p.nama_produk ASC
     LIMIT 4`,
    [idProduk, rawProduct.id_kategori]
  );

  return {
    product,
    related_products: relatedRes.rows.map(sanitizePublicProduct),
  };
}
