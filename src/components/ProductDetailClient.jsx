import Link from "next/link";
import PublicShell from "./PublicShell";
import ProductImage from "./ProductImage";
import PublicProductCard from "./PublicProductCard";
import StatusBadge from "./StatusBadge";
import { formatRupiah } from "@/lib/format";

function getAvailabilityCopy(status) {
  if (status === "tersedia") {
    return {
      border: "border-l-[#087F5B]",
      text: "Persediaan layak jual tersedia dan siap untuk pembelian langsung di toko.",
    };
  }
  if (status === "terbatas") {
    return {
      border: "border-l-[#D98218]",
      text: "Persediaan layak jual menipis dan mendekati batas minimum. Ketersediaan dapat berubah cepat.",
    };
  }
  return {
    border: "border-l-[#D84B45]",
    text: "Persediaan layak jual sedang kosong untuk saat ini.",
  };
}

export default function ProductDetailClient({
  user = null,
  product = null,
  relatedProducts = [],
}) {
  if (!product) {
    return (
      <PublicShell user={user}>
        <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6 lg:px-8">
          <div className="fs-card p-8 text-center">
            <h1 className="text-xl font-bold text-[#172B24]">
              Produk Tidak Ditemukan
            </h1>
            <p className="mt-2 text-sm text-[#718078]">
              Produk yang Anda cari tidak tersedia atau telah dinonaktifkan dari
              katalog publik.
            </p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <Link
                href="/#katalog"
                className="fs-btn-primary inline-flex items-center px-5 py-2.5 text-sm"
              >
                Kembali ke Katalog
              </Link>
              <Link href="/" className="fs-link text-sm">
                Ke Beranda
              </Link>
            </div>
          </div>
        </div>
      </PublicShell>
    );
  }

  const availabilityInfo = getAvailabilityCopy(product.availability_status);

  return (
    <PublicShell user={user}>
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
        {/* Breadcrumb */}
        <nav
          aria-label="Breadcrumb"
          className="mb-6 flex flex-wrap items-center gap-2 text-xs text-[#718078]"
        >
          <Link href="/" className="fs-link text-xs font-medium">
            Beranda
          </Link>
          <span>/</span>
          <Link href="/#katalog" className="fs-link text-xs font-medium">
            Katalog Produk
          </Link>
          <span>/</span>
          <span className="truncate font-medium text-[#172B24]">
            {product.nama_produk}
          </span>
        </nav>

        {/* Main Detail Card */}
        <section className="fs-card grid grid-cols-1 overflow-hidden lg:grid-cols-12">
          <div className="border-b border-[#E0EAE3] bg-[#EEF5F0] lg:col-span-5 lg:border-b-0 lg:border-r">
            <ProductImage
              src={product.gambar_url}
              alt={product.nama_produk}
              category={product.nama_kategori}
              unit={product.satuan}
              aspectClass="aspect-[4/3] lg:h-full lg:min-h-[380px]"
            />
          </div>

          <div className="flex flex-col justify-between gap-6 p-6 sm:p-8 lg:col-span-7">
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Link
                  href={`/?kategori=${product.id_kategori}#katalog`}
                  className="fs-link text-xs"
                >
                  {product.nama_kategori}
                </Link>
                <StatusBadge variant={product.availability_status} />
              </div>

              <h1 className="text-2xl font-bold tracking-[-0.025em] text-[#172B24] sm:text-3xl">
                {product.nama_produk}
              </h1>

              <div className="flex items-baseline gap-2 border-b border-[#E0EAE3] pb-4">
                <span className="fs-tabular text-2xl font-extrabold text-[#087F5B] sm:text-3xl">
                  {formatRupiah(product.harga_jual)}
                </span>
                <span className="text-sm text-[#718078]">
                  per {product.satuan}
                </span>
              </div>

              <div
                className={`rounded-[8px] border border-[#E0EAE3] border-l-[3px] ${availabilityInfo.border} bg-[#F7FAF6] px-4 py-3`}
              >
                <p className="text-xs font-semibold text-[#172B24]">
                  Status Ketersediaan: {product.availability_label}
                </p>
                <p className="mt-0.5 text-xs leading-relaxed text-[#718078]">
                  {availabilityInfo.text}
                </p>
              </div>

              <div>
                <h2 className="text-xs font-semibold text-[#718078]">
                  Deskripsi Produk
                </h2>
                <p className="mt-1.5 text-sm leading-relaxed text-[#172B24]">
                  {product.deskripsi ||
                    "Produk pilihan FreshStock yang kualitas dan kesegarannya dipantau melalui manajemen stok terstruktur."}
                </p>
              </div>

              <dl className="grid grid-cols-1 gap-3 border-t border-[#E0EAE3] pt-4 sm:grid-cols-3">
                <div>
                  <dt className="text-[11px] font-semibold text-[#718078]">
                    Kategori
                  </dt>
                  <dd className="mt-0.5 text-sm font-medium text-[#172B24]">
                    {product.nama_kategori}
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] font-semibold text-[#718078]">
                    Satuan Penjualan
                  </dt>
                  <dd className="mt-0.5 text-sm font-medium text-[#172B24]">
                    {product.satuan}
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] font-semibold text-[#718078]">
                    Ketersediaan
                  </dt>
                  <dd className="mt-0.5 text-sm font-medium text-[#172B24]">
                    {product.availability_label}
                  </dd>
                </div>
              </dl>
            </div>

            <div className="flex flex-wrap items-center gap-4 border-t border-[#E0EAE3] pt-5">
              <Link
                href="/#katalog"
                className="fs-btn-secondary inline-flex items-center px-4 py-2 text-sm"
              >
                Kembali ke Katalog
              </Link>
              <Link
                href={`/?kategori=${product.id_kategori}#katalog`}
                className="fs-link text-sm"
              >
                Lihat Kategori {product.nama_kategori}
              </Link>
            </div>
          </div>
        </section>

        {/* Related Products */}
        {relatedProducts.length > 0 && (
          <section className="mt-12">
            <div className="flex items-end justify-between gap-3 border-b border-[#E0EAE3] pb-4">
              <div>
                <h2 className="text-xl font-bold tracking-[-0.02em] text-[#172B24]">
                  Produk Terkait
                </h2>
                <p className="mt-0.5 text-sm text-[#718078]">
                  Pilihan produk lain yang mungkin sesuai dengan kebutuhan Anda.
                </p>
              </div>
              <Link href="/#katalog" className="fs-link text-xs sm:text-sm">
                Jelajahi Katalog
              </Link>
            </div>

            <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {relatedProducts.map((item) => (
                <PublicProductCard key={item.id_produk} product={item} />
              ))}
            </div>
          </section>
        )}
      </div>
    </PublicShell>
  );
}
