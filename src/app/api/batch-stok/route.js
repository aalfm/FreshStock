import { NextResponse } from "next/server";
import {
  mapPgError,
  parseJsonBody,
  parsePagination,
  query,
  withTransaction,
} from "@/lib/db";
import { requireAuth } from "@/lib/auth";
import { EXPIRY_WARNING_DAYS } from "@/lib/format";
import { recordStockMovement } from "@/lib/fefo";

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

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
    const fetchAll = searchParams.get("all") === "true";
    const { page, limit, offset } = parsePagination(searchParams, 20, 100);

    const conditions = [];
    const params = [EXPIRY_WARNING_DAYS];

    if (search) {
      params.push(`%${search}%`);
      conditions.push(`p.nama_produk ILIKE $${params.length}`);
    }
    if (idKategori) {
      const parsedKat = Number(idKategori);
      if (!Number.isInteger(parsedKat) || parsedKat <= 0) {
        return NextResponse.json(
          { error: "Filter kategori tidak valid." },
          { status: 400 }
        );
      }
      params.push(parsedKat);
      conditions.push(`p.id_kategori = $${params.length}`);
    }
    if (expFrom) {
      if (!ISO_DATE_RE.test(expFrom)) {
        return NextResponse.json(
          { error: "Format tanggal awal kedaluwarsa tidak valid." },
          { status: 400 }
        );
      }
      params.push(expFrom);
      conditions.push(`bs.tanggal_kedaluwarsa >= $${params.length}::date`);
    }
    if (expTo) {
      if (!ISO_DATE_RE.test(expTo)) {
        return NextResponse.json(
          { error: "Format tanggal akhir kedaluwarsa tidak valid." },
          { status: 400 }
        );
      }
      params.push(expTo);
      conditions.push(`bs.tanggal_kedaluwarsa <= $${params.length}::date`);
    }

    if (status === "kedaluwarsa") {
      conditions.push(`bs.tanggal_kedaluwarsa < CURRENT_DATE`);
    } else if (status === "mendekati") {
      conditions.push(
        `bs.tanggal_kedaluwarsa >= CURRENT_DATE AND bs.tanggal_kedaluwarsa <= CURRENT_DATE + ($1 || ' days')::interval`
      );
    } else if (status === "aman") {
      conditions.push(
        `bs.tanggal_kedaluwarsa > CURRENT_DATE + ($1 || ' days')::interval`
      );
    }

    const whereClause =
      conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

    const countParams = params.slice(1);
    const countWhere =
      conditions.length > 0
        ? `WHERE ${conditions
            .map((c) => c.replaceAll("$1", `$${countParams.length + 1}`))
            .join(" AND ")}`
        : "";
    const countQueryParams = conditions.some((c) => c.includes("$1"))
      ? [...countParams, EXPIRY_WARNING_DAYS]
      : countParams;
    // Gunakan params yang sama agar indeks $1..$n selalu konsisten
    const countRes = await query(
      `SELECT COUNT(*)::int AS total
       FROM batch_stok bs
       JOIN produk p ON p.id_produk = bs.id_produk
       JOIN kategori k ON k.id_kategori = p.id_kategori
       ${whereClause}`,
      params
    );
    void countWhere;
    void countQueryParams;
    const total = countRes.rows[0]?.total || 0;

    const listParams = fetchAll ? params : [...params, limit, offset];
    const limitClause = fetchAll
      ? ""
      : `LIMIT $${params.length + 1} OFFSET $${params.length + 2}`;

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
           WHEN bs.tanggal_kedaluwarsa <= CURRENT_DATE + ($1 || ' days')::interval THEN 'mendekati'
           ELSE 'aman'
         END AS status_batch
       FROM batch_stok bs
       JOIN produk p ON p.id_produk = bs.id_produk
       JOIN kategori k ON k.id_kategori = p.id_kategori
       ${whereClause}
       ORDER BY bs.tanggal_kedaluwarsa ASC, bs.tanggal_masuk ASC, bs.id_batch DESC
       ${limitClause}`,
      listParams
    );

    const summaryRes = await query(
      `SELECT
         COALESCE(SUM(bs.stok_tersisa) FILTER (WHERE bs.tanggal_kedaluwarsa >= CURRENT_DATE), 0)::int AS total_stok_layak,
         COUNT(*) FILTER (WHERE bs.stok_tersisa > 0 AND bs.tanggal_kedaluwarsa >= CURRENT_DATE AND bs.tanggal_kedaluwarsa <= CURRENT_DATE + ($1 || ' days')::interval)::int AS batch_mendekati,
         COUNT(*) FILTER (WHERE bs.stok_tersisa > 0 AND bs.tanggal_kedaluwarsa < CURRENT_DATE)::int AS batch_kedaluwarsa,
         (
           SELECT COUNT(*)::int FROM (
             SELECT p2.id_produk
             FROM produk p2
             LEFT JOIN batch_stok b2 ON b2.id_produk = p2.id_produk
             WHERE p2.is_active = true
             GROUP BY p2.id_produk, p2.stok_minimum
             HAVING COALESCE(SUM(b2.stok_tersisa) FILTER (WHERE b2.tanggal_kedaluwarsa >= CURRENT_DATE), 0) <= p2.stok_minimum
           ) sub
         ) AS produk_stok_menipis
       FROM batch_stok bs`,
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

    if (!Number.isInteger(id_produk) || id_produk <= 0) {
      return NextResponse.json(
        { error: "Produk wajib dipilih." },
        { status: 400 }
      );
    }
    if (!Number.isInteger(jumlah_masuk) || jumlah_masuk <= 0) {
      return NextResponse.json(
        { error: "Jumlah stok masuk harus bilangan bulat lebih besar dari nol." },
        { status: 400 }
      );
    }
    if (!ISO_DATE_RE.test(tanggal_masuk) || !ISO_DATE_RE.test(tanggal_kedaluwarsa)) {
      return NextResponse.json(
        { error: "Tanggal masuk dan tanggal kedaluwarsa wajib diisi dengan format valid." },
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
