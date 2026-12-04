import { NextResponse } from "next/server";
import {
  isPositiveSafeInt,
  mapPgError,
  parseJsonBody,
  parsePagination,
  query,
  withTransaction,
} from "@/lib/db";
import { requireAuth } from "@/lib/auth";
import { EXPIRY_WARNING_DAYS, isValidIsoDate } from "@/lib/format";
import { recordStockMovement } from "@/lib/fefo";

export async function GET(request) {
  const { error } = await requireAuth(["admin"]);
  if (error) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }

  try {
    const { searchParams } = new URL(request.url);
    const search = String(searchParams.get("search") || "").trim();
    const idKategori = searchParams.get("id_kategori");
    const status = searchParams.get("status"); // semua | aman | mendekati | kedaluwarsa
    const expFrom = searchParams.get("exp_from");
    const expTo = searchParams.get("exp_to");
    const sort = searchParams.get("sort"); // fefo (default) | newest
    const fetchAll = searchParams.get("all") === "true";
    const { page, limit, offset } = parsePagination(searchParams, 20, 100);

    if (expFrom && !isValidIsoDate(expFrom)) {
      return NextResponse.json(
        { error: "Format tanggal awal kedaluwarsa tidak valid." },
        { status: 400 }
      );
    }
    if (expTo && !isValidIsoDate(expTo)) {
      return NextResponse.json(
        { error: "Format tanggal akhir kedaluwarsa tidak valid." },
        { status: 400 }
      );
    }
    if (expFrom && expTo && expTo < expFrom) {
      return NextResponse.json(
        { error: "Tanggal akhir kedaluwarsa tidak boleh lebih awal dari tanggal mulai." },
        { status: 400 }
      );
    }

    const filterConditions = [];
    const filterParams = [];

    if (search) {
      filterParams.push(`%${search}%`);
      filterConditions.push(`p.nama_produk ILIKE $${filterParams.length}`);
    }
    if (idKategori) {
      if (!isPositiveSafeInt(idKategori)) {
        return NextResponse.json(
          { error: "Filter kategori tidak valid." },
          { status: 400 }
        );
      }
      filterParams.push(Number(idKategori));
      filterConditions.push(`p.id_kategori = $${filterParams.length}`);
    }
    if (expFrom) {
      filterParams.push(expFrom);
      filterConditions.push(
        `bs.tanggal_kedaluwarsa >= $${filterParams.length}::date`
      );
    }
    if (expTo) {
      filterParams.push(expTo);
      filterConditions.push(
        `bs.tanggal_kedaluwarsa <= $${filterParams.length}::date`
      );
    }

    if (status === "kedaluwarsa") {
      filterConditions.push(`bs.tanggal_kedaluwarsa < CURRENT_DATE`);
    } else if (status === "mendekati") {
      filterParams.push(EXPIRY_WARNING_DAYS);
      filterConditions.push(
        `bs.tanggal_kedaluwarsa >= CURRENT_DATE AND bs.tanggal_kedaluwarsa <= CURRENT_DATE + ($${filterParams.length} || ' days')::interval`
      );
    } else if (status === "aman") {
      filterParams.push(EXPIRY_WARNING_DAYS);
      filterConditions.push(
        `bs.tanggal_kedaluwarsa > CURRENT_DATE + ($${filterParams.length} || ' days')::interval`
      );
    }

    const whereClause =
      filterConditions.length > 0
        ? `WHERE ${filterConditions.join(" AND ")}`
        : "";

    const countRes = await query(
      `SELECT COUNT(*)::int AS total
       FROM batch_stok bs
       JOIN produk p ON p.id_produk = bs.id_produk
       JOIN kategori k ON k.id_kategori = p.id_kategori
       ${whereClause}`,
      filterParams
    );
    const total = countRes.rows[0]?.total || 0;

    const warningParamIdx = filterParams.length + 1;
    const baseListParams = [...filterParams, EXPIRY_WARNING_DAYS];
    const listParams = fetchAll
      ? baseListParams
      : [...baseListParams, limit, offset];
    const limitClause = fetchAll
      ? ""
      : `LIMIT $${baseListParams.length + 1} OFFSET $${baseListParams.length + 2}`;
    const orderClause =
      sort === "newest"
        ? "ORDER BY bs.id_batch DESC"
        : "ORDER BY bs.tanggal_kedaluwarsa ASC, bs.tanggal_masuk ASC, bs.id_batch DESC";

    const batchRes = await query(
      `SELECT
         bs.id_batch,
         bs.id_produk,
         p.nama_produk,
         p.satuan,
         k.nama_kategori,
         bs.jumlah_masuk,
         bs.stok_tersisa,
         TO_CHAR(bs.tanggal_masuk, 'YYYY-MM-DD') AS tanggal_masuk,
         TO_CHAR(bs.tanggal_kedaluwarsa, 'YYYY-MM-DD') AS tanggal_kedaluwarsa,
         CASE
           WHEN bs.tanggal_kedaluwarsa < CURRENT_DATE THEN 'kedaluwarsa'
           WHEN bs.tanggal_kedaluwarsa <= CURRENT_DATE + ($${warningParamIdx} || ' days')::interval THEN 'mendekati'
           ELSE 'aman'
         END AS status_batch
       FROM batch_stok bs
       JOIN produk p ON p.id_produk = bs.id_produk
       JOIN kategori k ON k.id_kategori = p.id_kategori
       ${whereClause}
       ${orderClause}
       ${limitClause}`,
      listParams
    );

    const summaryRes = await query(
      `SELECT
         COALESCE(SUM(bs.stok_tersisa) FILTER (WHERE p.is_active = true AND bs.tanggal_kedaluwarsa >= CURRENT_DATE), 0)::int AS total_stok_layak,
         COUNT(*) FILTER (WHERE bs.stok_tersisa > 0 AND bs.tanggal_kedaluwarsa >= CURRENT_DATE AND bs.tanggal_kedaluwarsa <= CURRENT_DATE + ($1 || ' days')::interval)::int AS batch_mendekati,
         COUNT(*) FILTER (WHERE bs.stok_tersisa > 0 AND bs.tanggal_kedaluwarsa < CURRENT_DATE)::int AS batch_kedaluwarsa,
         (
           SELECT COUNT(*)::int FROM (
             SELECT p2.id_produk
             FROM produk p2
             LEFT JOIN batch_stok b2 ON b2.id_produk = p2.id_produk
             WHERE p2.is_active = true
             GROUP BY p2.id_produk, p2.stok_minimum
             HAVING COALESCE(SUM(b2.stok_tersisa) FILTER (WHERE b2.tanggal_kedaluwarsa >= CURRENT_DATE), 0) > 0
                AND COALESCE(SUM(b2.stok_tersisa) FILTER (WHERE b2.tanggal_kedaluwarsa >= CURRENT_DATE), 0) <= p2.stok_minimum
           ) sub
         ) AS produk_stok_menipis,
         (
           SELECT COUNT(*)::int FROM (
             SELECT p2.id_produk
             FROM produk p2
             LEFT JOIN batch_stok b2 ON b2.id_produk = p2.id_produk
             WHERE p2.is_active = true
             GROUP BY p2.id_produk
             HAVING COALESCE(SUM(b2.stok_tersisa) FILTER (WHERE b2.tanggal_kedaluwarsa >= CURRENT_DATE), 0) <= 0
           ) sub
         ) AS produk_stok_habis
       FROM batch_stok bs
       JOIN produk p ON p.id_produk = bs.id_produk`,
      [EXPIRY_WARNING_DAYS]
    );

    return NextResponse.json({
      data: batchRes.rows,
      summary: summaryRes.rows[0],
      pagination: {
        page: fetchAll ? 1 : page,
        limit: fetchAll ? total || limit : limit,
        total,
        total_pages: fetchAll ? 1 : Math.max(1, Math.ceil(total / limit)),
      },
    });
  } catch (err) {
    console.error("GET /api/batch-stok error:", err);
    return NextResponse.json(
      { error: "Gagal memuat data inventori batch." },
      { status: 500 }
    );
  }
}

export async function POST(request) {
  const { error, session } = await requireAuth(["admin"]);
  if (error) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }

  try {
    const { data: body, error: jsonError } = await parseJsonBody(request);
    if (jsonError) {
      return NextResponse.json({ error: jsonError }, { status: 400 });
    }
    const id_produk = Number(body?.id_produk);
    const jumlah_masuk = Number(body?.jumlah_masuk);
    const tanggal_masuk = String(body?.tanggal_masuk || "").trim();
    const tanggal_kedaluwarsa = String(body?.tanggal_kedaluwarsa || "").trim();

    if (!isPositiveSafeInt(id_produk)) {
      return NextResponse.json(
        { error: "Produk wajib dipilih." },
        { status: 400 }
      );
    }
    if (!Number.isSafeInteger(jumlah_masuk) || jumlah_masuk <= 0) {
      return NextResponse.json(
        { error: "Jumlah stok masuk harus bilangan bulat lebih besar dari nol." },
        { status: 400 }
      );
    }
    if (!isValidIsoDate(tanggal_masuk) || !isValidIsoDate(tanggal_kedaluwarsa)) {
      return NextResponse.json(
        { error: "Tanggal masuk dan tanggal kedaluwarsa wajib diisi dengan tanggal kalender yang valid." },
        { status: 400 }
      );
    }
    if (tanggal_kedaluwarsa < tanggal_masuk) {
      return NextResponse.json(
        {
          error:
            "Tanggal kedaluwarsa tidak boleh lebih awal dari tanggal masuk.",
        },
        { status: 400 }
      );
    }

    const prodRes = await query(
      `SELECT id_produk, nama_produk, is_active FROM produk WHERE id_produk = $1`,
      [id_produk]
    );
    if (prodRes.rowCount === 0) {
      return NextResponse.json(
        { error: "Produk tidak ditemukan." },
        { status: 404 }
      );
    }
    if (!prodRes.rows[0].is_active) {
      return NextResponse.json(
        { error: "Produk sedang nonaktif dan tidak dapat menerima stok masuk." },
        { status: 400 }
      );
    }

    const createdBatch = await withTransaction(async (client) => {
      const res = await client.query(
        `INSERT INTO batch_stok (id_produk, jumlah_masuk, stok_tersisa, tanggal_masuk, tanggal_kedaluwarsa)
         VALUES ($1, $2, $2, $3::date, $4::date)
         RETURNING
           id_batch,
           id_produk,
           jumlah_masuk,
           stok_tersisa,
           TO_CHAR(tanggal_masuk, 'YYYY-MM-DD') AS tanggal_masuk,
           TO_CHAR(tanggal_kedaluwarsa, 'YYYY-MM-DD') AS tanggal_kedaluwarsa`,
        [id_produk, jumlah_masuk, tanggal_masuk, tanggal_kedaluwarsa]
      );
      const batch = res.rows[0];
      await recordStockMovement(client, {
        id_batch: batch.id_batch,
        id_pengguna: session.id_pengguna,
        jenis_pergerakan: "stok_masuk",
        perubahan_stok: jumlah_masuk,
        stok_sebelum: 0,
        stok_sesudah: jumlah_masuk,
        catatan: `Stok masuk ${prodRes.rows[0].nama_produk}`,
      });
      return batch;
    });

    return NextResponse.json(
      { message: "Batch stok berhasil ditambahkan.", data: createdBatch },
      { status: 201 }
    );
  } catch (err) {
    const mapped = mapPgError(err);
    if (mapped) {
      return NextResponse.json(
        { error: mapped.message },
        { status: mapped.status }
      );
    }
    console.error("POST /api/batch-stok error:", err);
    return NextResponse.json(
      { error: "Gagal mencatat stok masuk." },
      { status: 500 }
    );
  }
}
