import { NextResponse } from "next/server";
import { getPublicCatalog, getPublicCategories } from "@/lib/publicCatalog";

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const search = searchParams.get("search") || "";
    const kategori = searchParams.get("kategori") ?? searchParams.get("id_kategori") ?? "";
    const ketersediaan =
      searchParams.get("ketersediaan") ?? searchParams.get("availability") ?? "";
    const minHarga = searchParams.get("min_harga") ?? "";
    const maxHarga = searchParams.get("max_harga") ?? "";
    const sort = searchParams.get("sort") || "default";

    const [products, categories] = await Promise.all([
      getPublicCatalog({
        search,
        kategori,
        ketersediaan,
        minHarga,
        maxHarga,
        sort,
      }),
      getPublicCategories(),
    ]);

    return NextResponse.json({
      data: products,
      categories,
      total: products.length,
    });
  } catch (err) {
    if (err?.status === 400) {
      return NextResponse.json({ error: err.message }, { status: 400 });
    }
    console.error("GET /api/public/katalog error:", err);
    return NextResponse.json(
      { error: "Gagal memuat katalog produk." },
      { status: 500 }
    );
  }
}
