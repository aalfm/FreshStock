import { NextResponse } from "next/server";
import { mapPgError, parseJsonBody } from "@/lib/db";
import { requireAuth } from "@/lib/auth";
import { BusinessError, adjustBatchStock } from "@/lib/fefo";

export async function PATCH(request, { params }) {
  const { error, session } = await requireAuth(["admin"]);
  if (error) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }

  try {
    const { id } = await params;
    const { data: body, error: jsonError } = await parseJsonBody(request);
    if (jsonError) {
      return NextResponse.json({ error: jsonError }, { status: 400 });
    }

    const updated = await adjustBatchStock({
      id_batch: id,
      id_pengguna: session.id_pengguna,
      action: body?.action,
      stok_baru: body?.stok_baru,
      catatan: body?.catatan,
    });

    return NextResponse.json({
      message:
        body?.action === "write_off"
          ? "Sisa stok batch berhasil dimusnahkan."
          : "Stok batch berhasil disesuaikan.",
      data: updated,
    });
  } catch (err) {
    if (err instanceof BusinessError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    const mapped = mapPgError(err);
    if (mapped) {
      return NextResponse.json(
        { error: mapped.message },
        { status: mapped.status }
      );
    }
    console.error("PATCH /api/batch-stok/[id] error:", err);
    return NextResponse.json(
      { error: "Gagal memperbarui stok batch." },
      { status: 500 }
    );
  }
}
