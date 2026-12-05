import { NextResponse } from "next/server";
import { COOKIE_NAME, verifySessionToken } from "@/lib/authCrypto";

const KASIR_ALLOWED_PREFIXES = ["/pos", "/transaksi", "/riwayat-transaksi", "/shift"];
const PUBLIC_EXACT_ROUTES = new Set(["/", "/tentang-kami"]);
const PUBLIC_PREFIX_ROUTES = ["/katalog", "/produk/"];
const PUBLIC_API_PREFIXES = ["/api/auth", "/api/public", "/api/uploads/products"];

function getDefaultHome(peran) {
  return peran === "kasir" ? "/pos" : "/dashboard";
}

function isPathMatch(pathname, prefix) {
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

function isPublicPageRoute(pathname) {
  if (PUBLIC_EXACT_ROUTES.has(pathname)) return true;
  return PUBLIC_PREFIX_ROUTES.some((prefix) =>
    prefix.endsWith("/")
      ? pathname.startsWith(prefix) && pathname.length > prefix.length
      : isPathMatch(pathname, prefix)
  );
}

export function proxy(request) {
  const { pathname } = request.nextUrl;
  const token = request.cookies.get(COOKIE_NAME)?.value;
  const session = verifySessionToken(token);

  // Endpoint publik & autentikasi diizinkan tanpa sesi
  if (PUBLIC_API_PREFIXES.some((prefix) => isPathMatch(pathname, prefix))) {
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

  // Proteksi seluruh API internal
  if (isPathMatch(pathname, "/api")) {
    if (!session) {
      return NextResponse.json(
        { error: "Sesi tidak valid atau telah berakhir. Silakan masuk kembali." },
        { status: 401 }
      );
    }
    return NextResponse.next();
  }

  // Rute website publik dapat diakses Guest, Kasir, dan Admin tanpa login
  if (isPublicPageRoute(pathname)) {
    return NextResponse.next();
  }

  // Proteksi seluruh halaman manajemen internal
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
  } else if (session.peran === "admin") {
    if (isPathMatch(pathname, "/pos")) {
      return NextResponse.redirect(new URL("/dashboard", request.url));
    }
  } else {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
