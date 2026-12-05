import fs from "fs";
import { NextResponse } from "next/server";
import { resolveUploadedImageDiskPath } from "@/lib/productMediaCore";

export async function GET(_request, { params }) {
  const { filename } = await params;
  const resolved = resolveUploadedImageDiskPath(filename);
  if (!resolved) {
    return NextResponse.json(
      { error: "Foto produk tidak ditemukan." },
      { status: 404 }
    );
  }

  try {
    const fileBuffer = fs.readFileSync(resolved.diskPath);
    return new NextResponse(fileBuffer, {
      status: 200,
      headers: {
        "Content-Type": resolved.mimeType,
        "Content-Length": String(fileBuffer.length),
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "public, max-age=86400",
      },
    });
  } catch {
    return NextResponse.json(
      { error: "Gagal membaca foto produk." },
      { status: 500 }
    );
  }
}
