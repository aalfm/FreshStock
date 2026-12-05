import Link from "next/link";
import PublicShell from "./PublicShell";
import PublicProductCard from "./PublicProductCard";
import FreshStockMascot from "./FreshStockMascot";

const HIGHLIGHTS = [
  {
    code: "01",
    title: "Ketersediaan Berbasis Stok Nyata",
    description:
      "Status Tersedia, Stok Terbatas, dan Stok Habis dihitung langsung dari batch layak jual yang belum melewati kedaluwarsa.",
  },
  {
    code: "02",
    title: "Harga Jual Sinkron dengan Kasir",
    description:
      "Setiap harga produk pada katalog publik diambil langsung dari master produk yang sama dengan sistem penjualan toko.",
  },
  {
    code: "03",
    title: "Pencarian & Filter Terstruktur",
    description:
      "Temukan kebutuhan makanan dan minuman UMKM berdasarkan kategori, rentang harga, dan kesiapan stok dalam hitungan detik.",
  },
];

export default function PublicHomeClient({
  user = null,
  categories = [],
  featuredProducts = [],
}) {
  return (
    <PublicShell user={user}>
      {/* Section 1: Hero */}
      <section className="border-b border-[#E0EAE3] bg-white">
        <div className="mx-auto grid max-w-7xl grid-cols-1 items-center gap-8 px-4 py-12 sm:px-6 sm:py-16 lg:grid-cols-12 lg:gap-10 lg:px-8">
          <div className="lg:col-span-7 space-y-5">
            <span className="inline-block rounded-[6px] border border-[#B2E6CE] bg-[#DDF5E8]/70 px-3 py-1 text-xs font-semibold text-[#087F5B]">
              Platform Katalog & Ketersediaan Produk UMKM
            </span>

            <h1 className="text-3xl font-extrabold tracking-[-0.03em] text-[#172B24] sm:text-4xl lg:text-[44px] lg:leading-[1.12]">
              Belanja Produk Segar dengan Status Stok yang Selalu Akurat.
            </h1>

            <p className="max-w-2xl text-[15px] leading-relaxed text-[#718078] sm:text-base">
              FreshStock menghubungkan etalase produk publik langsung dengan
              sistem inventori batch toko. Pantau pilihan minuman segar, roti,
              olahan susu, dan camilan beserta harga transparan dan status
              ketersediaan nyata sebelum berkunjung.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                href="/katalog"
                className="fs-btn-primary inline-flex items-center px-5 py-2.5 text-sm"
              >
                Jelajahi Katalog
              </Link>
              <Link
                href="/tentang-kami"
                className="fs-btn-secondary inline-flex items-center px-5 py-2.5 text-sm"
              >
                Pelajari FreshStock
              </Link>
            </div>
          </div>

          <div className="lg:col-span-5 flex items-center justify-center">
            <FreshStockMascot size="hero" />
          </div>
        </div>
      </section>

      {/* Section 2: Product Categories */}
      <section className="mx-auto max-w-7xl px-4 pt-12 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 border-b border-[#E0EAE3] pb-4">
          <div>
            <h2 className="text-xl font-bold tracking-[-0.02em] text-[#172B24] sm:text-2xl">
              Kategori Produk
            </h2>
            <p className="mt-1 text-sm text-[#718078]">
              Pilih kategori untuk melihat daftar produk yang sesuai di katalog.
            </p>
          </div>
          <Link href="/katalog" className="fs-link shrink-0 text-xs sm:text-sm">
            Semua Kategori
          </Link>
        </div>

        {categories.length === 0 ? (
          <p className="mt-6 text-sm text-[#718078]">
            Belum ada kategori produk tersedia saat ini.
          </p>
        ) : (
          <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {categories.map((cat) => (
              <Link
                key={cat.id_kategori}
                href={`/katalog?kategori=${cat.id_kategori}`}
                className="fs-card group flex flex-col justify-between border-l-[3px] border-l-[#159B68] p-5 transition-colors hover:border-[#159B68]"
              >
                <div>
                  <div className="flex items-baseline justify-between gap-2">
                    <h3 className="text-base font-semibold text-[#172B24] transition-colors group-hover:text-[#087F5B]">
                      {cat.nama_kategori}
                    </h3>
                    <span className="fs-tabular shrink-0 text-xs font-semibold text-[#087F5B]">
                      {cat.jumlah_produk} produk
                    </span>
                  </div>
                  <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-[#718078]">
                    {cat.deskripsi ||
                      `Telusuri seluruh produk pada kategori ${cat.nama_kategori}.`}
                  </p>
                </div>

                <span className="fs-link mt-4 inline-block w-fit text-xs">
                  Lihat Kategori
                </span>
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* Section 3: Featured Products */}
      <section className="mx-auto max-w-7xl px-4 pt-14 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 border-b border-[#E0EAE3] pb-4">
          <div>
            <h2 className="text-xl font-bold tracking-[-0.02em] text-[#172B24] sm:text-2xl">
              Produk Pilihan
            </h2>
            <p className="mt-1 text-sm text-[#718078]">
              Produk aktif dari basis data FreshStock lengkap dengan harga jual
              dan status ketersediaan terkini.
            </p>
          </div>
          <Link href="/katalog" className="fs-link shrink-0 text-xs sm:text-sm">
            Lihat Semua Produk
          </Link>
        </div>

        {featuredProducts.length === 0 ? (
          <p className="mt-6 text-sm text-[#718078]">
            Belum ada produk aktif yang ditampilkan saat ini.
          </p>
        ) : (
          <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {featuredProducts.map((product) => (
              <PublicProductCard key={product.id_produk} product={product} />
            ))}
          </div>
        )}
      </section>

      {/* Section 4: Why FreshStock */}
      <section className="mx-auto max-w-7xl px-4 pt-14 sm:px-6 lg:px-8">
        <div className="fs-card p-6 sm:p-8">
          <div className="max-w-2xl">
            <h2 className="text-xl font-bold tracking-[-0.02em] text-[#172B24] sm:text-2xl">
              Mengapa Memeriksa Ketersediaan di FreshStock
            </h2>
            <p className="mt-1.5 text-sm text-[#718078]">
              Dirancang agar pelanggan mendapatkan informasi produk yang rapi,
              jujur, dan selaras dengan kondisi stok nyata di toko.
            </p>
          </div>

          <div className="mt-6 grid grid-cols-1 gap-6 border-t border-[#E0EAE3] pt-6 md:grid-cols-3">
            {HIGHLIGHTS.map((item) => (
              <div key={item.code} className="space-y-2">
                <span className="fs-tabular inline-block text-xs font-bold text-[#087F5B]">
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
        </div>
      </section>
    </PublicShell>
  );
}
