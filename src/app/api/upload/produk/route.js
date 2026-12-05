import { NextResponse } from "next/server";
import { parseJsonBody } from "@/lib/db";
import { requireAuth } from "@/lib/auth";
import {
  deleteUploadedProductImage,
  MAX_PRODUCT_IMAGE_BYTES,
  saveProductImageBuffer,
} from "@/lib/productMediaCore";

export async function POST(request) {
  const { error } = await requireAuth(["admin"]);
  if (error) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }

  try {
    const formData = await request.formData();
    const file = formData.get("file");

    if (!file || typeof file === "string" || typeof file.arrayBuffer !== "function") {
      return NextResponse.json(
        { error: "Berkas foto produk wajib dipilih." },
        { status: 400 }
      );
    }

    if (file.size <= 0) {
      return NextResponse.json(
        { error: "Berkas foto tidak boleh kosong." },
        { status: 400 }
      );
    }

    if (file.size > MAX_PRODUCT_IMAGE_BYTES) {
      return NextResponse.json(
        { error: "Ukuran foto produk maksimal 2 MB." },
        { status: 400 }
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const saved = saveProductImageBuffer(buffer);

    return NextResponse.json(
      {
        message: "Foto produk berhasil diunggah.",
        data: saved,
      },
      { status: 201 }
    );
  } catch (err) {
    if (err?.status === 400) {
      return NextResponse.json({ error: err.message }, { status: 400 });
    }
    console.error("POST /api/upload/produk error:", err);
    return NextResponse.json(
      { error: "Gagal mengunggah foto produk." },
      { status: 500 }
    );
  }
}

export async function DELETE(request) {
  const { error } = await requireAuth(["admin"]);
  if (error) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }

  try {
    const { data: body, error: jsonError } = await parseJsonBody(request);
    if (jsonError) {
      return NextResponse.json({ error: jsonError }, { status: 400 });
    }
    const deleted = deleteUploadedProductImage(body?.url);
    return NextResponse.json({ deleted });
  } catch {
    return NextResponse.json(
      { error: "Gagal membersihkan berkas upload." },
      { status: 500 }
    );
  }
}
