import Link from "next/link";
import { getSession } from "@/lib/auth";
import { getPublicCatalogSummary } from "@/lib/publicCatalog";
import PublicShell from "@/components/PublicShell";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Tentang Kami — FreshStock",
  description:
    "Mengenal platform FreshStock dalam menjaga kesegaran stok UMKM, keterbukaan harga, dan akurasi ketersediaan produk.",
};

const PRINCIPLES = [
  {
    code: "01",
    title: "Standar Pengawasan Kesegaran",
    description:
      "Setiap produk dikelola menggunakan sistem pencatatan batch dengan prioritas produk paling dekat masa simpannya agar kualitas yang sampai ke pelanggan selalu terjaga.",
  },
  {
    code: "02",
    title: "Status Ketersediaan yang Jujur",
    description:
      "Produk yang melewati tanggal layak konsumsi otomatis diblokir dari perhitungan stok tersedia di katalog maupun sistem kasir toko.",
  },
  {
    code: "03",
    title: "Akses Terpisah Publik & Operasional",
    description:
      "Pengunjung dapat menelusuri katalog dan harga tanpa login, sementara pengelola toko dan kasir beroperasi dalam ruang manajemen terproteksi.",
  },
];

export default async function TentangKamiPage() {
  const [user, summary] = await Promise.all([
    getSession(),
    getPublicCatalogSummary(),
  ]);

  return (
    <PublicShell user={user}>
      <section className="border-b border-[#E0EAE3] bg-white">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
          <p className="text-xs font-semibold text-[#087F5B]">
            Tentang FreshStock
          </p>
          <h1 className="mt-2 max-w-3xl text-3xl font-extrabold tracking-[-0.03em] text-[#172B24] sm:text-4xl">
            Menyatukan Kualitas Persediaan Toko dan Keterbukaan Informasi
            Produk.
          </h1>
          <p className="mt-4 max-w-2xl text-[15px] leading-relaxed text-[#718078]">
            FreshStock dikembangkan untuk membantu UMKM makanan dan minuman
            menjaga kesegaran persediaan secara disiplin sekaligus menghadirkan
            katalog publik yang informatif bagi pelanggan sebelum berbelanja.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 space-y-8">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 fs-tabular">
          <div className="fs-card p-5 border-l-[3px] border-l-[#159B68]">
            <p className="text-xs font-semibold text-[#718078]">
              Produk Aktif di Katalog
            </p>
            <p className="mt-2 text-3xl font-bold text-[#172B24]">
              {summary.total_produk}
            </p>
          </div>
          <div className="fs-card p-5 border-l-[3px] border-l-[#087F5B]">
            <p className="text-xs font-semibold text-[#718078]">
              Produk Siap Tersedia
            </p>
            <p className="mt-2 text-3xl font-bold text-[#087F5B]">
              {summary.produk_siap_beli}
            </p>
          </div>
          <div className="fs-card p-5 border-l-[3px] border-l-[#B7E36A]">
            <p className="text-xs font-semibold text-[#718078]">
              Kategori Pilihan
            </p>
            <p className="mt-2 text-3xl font-bold text-[#172B24]">
              {summary.total_kategori}
            </p>
          </div>
        </div>

        <div className="fs-card p-6 sm:p-8">
          <h2 className="text-xl font-bold tracking-[-0.02em] text-[#172B24]">
            Komitmen Pengelolaan FreshStock
          </h2>
          <div className="mt-6 grid grid-cols-1 gap-6 border-t border-[#E0EAE3] pt-6 md:grid-cols-3">
            {PRINCIPLES.map((item) => (
              <div key={item.code} className="space-y-2">
                <span className="fs-tabular text-xs font-bold text-[#087F5B]">
                  {item.code}
                </span>
                <h3 className="text-[15px] font-semibold text-[#172B24]">
                  {item.title}
                </h3>
                <p className="text-xs leading-relaxed text-[#718078]">
                  {item.description}
                </p>
              </div>
            ))}
          </div>

          <div className="mt-8 flex flex-wrap items-center gap-4 border-t border-[#E0EAE3] pt-6">
            <Link
              href="/katalog"
              className="fs-btn-primary inline-flex items-center px-5 py-2.5 text-sm"
            >
              Jelajahi Katalog Produk
            </Link>
            <Link href="/" className="fs-link text-sm">
              Kembali ke Beranda
            </Link>
          </div>
        </div>
      </section>
    </PublicShell>
  );
}
