import { NextResponse } from "next/server";
import { isPositiveSafeInt, parseJsonBody } from "@/lib/db";
import { requireAuth } from "@/lib/auth";
import { BusinessError } from "@/lib/fefo";
import { closeCashierShift } from "@/lib/shift";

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

    const result = await closeCashierShift({
      id_shift: Number(id),
      id_pengguna: session.id_pengguna,
      actual_cash: body?.actual_cash,
      variance_reason: body?.variance_reason ?? "",
      closing_notes: body?.closing_notes ?? "",
    });

    return NextResponse.json({
      message: result.closed
        ? "Shift berhasil ditutup dan rekonsiliasi kas telah dikunci."
        : "Kas aktual terkunci. Ditemukan selisih kas; silakan isi alasan selisih untuk menyelesaikan penutupan shift.",
      data: result,
    });
  } catch (err) {
    if (err instanceof BusinessError) {
      return NextResponse.json(
        {
          error: err.message,
          ...(err.code ? { code: err.code } : {}),
        },
        { status: err.status }
      );
    }
    console.error("POST /api/shift/[id]/tutup error:", err);
    return NextResponse.json(
      { error: "Gagal menutup shift kasir." },
      { status: 500 }
    );
  }
}
