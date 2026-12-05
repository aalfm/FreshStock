import { NextResponse } from "next/server";
import { getPublicCategories } from "@/lib/publicCatalog";

export async function GET() {
  try {
    const categories = await getPublicCategories();
    return NextResponse.json({ data: categories });
  } catch (err) {
    console.error("GET /api/public/kategori error:", err);
    return NextResponse.json(
      { error: "Gagal memuat kategori katalog." },
      { status: 500 }
    );
  }
}
