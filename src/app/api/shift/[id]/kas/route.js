import { NextResponse } from "next/server";
import { isPositiveSafeInt, parseJsonBody } from "@/lib/db";
import { requireAuth } from "@/lib/auth";
import { BusinessError } from "@/lib/fefo";
import { addShiftCashMovement } from "@/lib/shift";

export async function POST(request, { params }) {
  const { error, session } = await requireAuth(["kasir"]);
  if (error) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }

  try {
    const { id } = await params;
    if (!isPositiveSafeInt(id)) {
      return NextResponse.json(
        { error: "ID shift tidak valid." },
        { status: 400 }
      );
    }

    const { data: body, error: jsonError } = await parseJsonBody(request);
    if (jsonError) {
      return NextResponse.json({ error: jsonError }, { status: 400 });
    }

    const movement = await addShiftCashMovement({
      id_shift: Number(id),
      id_pengguna: session.id_pengguna,
      jenis: body?.jenis,
      nominal: body?.nominal,
      keterangan: body?.keterangan,
    });

    return NextResponse.json(
      {
        message:
          body?.jenis === "kas_masuk"
            ? "Penambahan kas shift berhasil dicatat."
            : "Pengeluaran kas shift berhasil dicatat.",
        data: movement,
      },
      { status: 201 }
    );
  } catch (err) {
    if (err instanceof BusinessError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("POST /api/shift/[id]/kas error:", err);
    return NextResponse.json(
      { error: "Gagal mencatat pergerakan kas shift." },
      { status: 500 }
    );
  }
}
