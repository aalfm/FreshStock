import { NextResponse } from "next/server";
import { COOKIE_NAME, verifySessionToken } from "@/lib/authCrypto";

const KASIR_ALLOWED_PREFIXES = ["/pos", "/transaksi"];

function getDefaultHome(peran) {
  return peran === "kasir" ? "/pos" : "/";
}

function isPathMatch(pathname, prefix) {
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

export function proxy(request) {
  const { pathname } = request.nextUrl;
  const token = request.cookies.get(COOKIE_NAME)?.value;
  const session = verifySessionToken(token);

  // Izinkan endpoint autentikasi tanpa sesi
  if (isPathMatch(pathname, "/api/auth")) {
    return NextResponse.next();
  }

  // Halaman login: arahkan ke beranda peran jika sudah masuk
  if (isPathMatch(pathname, "/login")) {
    if (session) {
      return NextResponse.redirect(
        new URL(getDefaultHome(session.peran), request.url)
      );
    }
    return NextResponse.next();
  }

  // Proteksi API lainnya
  if (isPathMatch(pathname, "/api")) {
    if (!session) {
      return NextResponse.json(
        { error: "Sesi tidak valid atau telah berakhir. Silakan masuk kembali." },
        { status: 401 }
      );
    }
    return NextResponse.next();
  }

  // Proteksi halaman aplikasi
  if (!session) {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  if (session.peran === "kasir") {
    const allowed = KASIR_ALLOWED_PREFIXES.some((prefix) =>
      isPathMatch(pathname, prefix)
    );
    if (!allowed) {
      return NextResponse.redirect(new URL("/pos", request.url));
    }
  } else if (session.peran === "admin" && isPathMatch(pathname, "/pos")) {
    return NextResponse.redirect(new URL("/", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
