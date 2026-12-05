import { NextResponse } from "next/server";
import { isPositiveSafeInt } from "@/lib/db";
import { getPublicProductDetail } from "@/lib/publicCatalog";

export async function GET(_request, { params }) {
  try {
    const { id } = await params;
    if (!isPositiveSafeInt(id)) {
      return NextResponse.json(
        { error: "ID produk tidak valid." },
        { status: 400 }
      );
    }

    const detail = await getPublicProductDetail(id);
    if (!detail) {
      return NextResponse.json(
        { error: "Produk tidak ditemukan atau sedang tidak tersedia di katalog." },
        { status: 404 }
      );
    }

    return NextResponse.json({ data: detail });
  } catch (err) {
    console.error("GET /api/public/produk/[id] error:", err);
    return NextResponse.json(
      { error: "Gagal memuat detail produk." },
      { status: 500 }
    );
  }
}
