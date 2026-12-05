import Link from "next/link";
import ProductImage from "./ProductImage";
import StatusBadge from "./StatusBadge";
import { formatRupiah } from "@/lib/format";

export default function PublicProductCard({ product }) {
  return (
    <article className="fs-card group flex h-full flex-col overflow-hidden transition-colors hover:border-[#159B68]">
      <Link
        href={`/produk/${product.id_produk}`}
        className="block border-b border-[#E0EAE3]"
      >
        <ProductImage
          src={product.gambar_url}
          alt={product.nama_produk}
          category={product.nama_kategori}
          unit={product.satuan}
        />
      </Link>

      <div className="flex flex-1 flex-col justify-between gap-3 p-4">
        <div>
          <div className="flex items-center justify-between gap-2">
            <span className="truncate text-[11.5px] font-medium text-[#718078]">
              {product.nama_kategori}
            </span>
            <StatusBadge variant={product.availability_status} />
          </div>

          <Link
            href={`/produk/${product.id_produk}`}
            className="mt-2 block text-[15px] font-semibold leading-snug text-[#172B24] line-clamp-2 transition-colors group-hover:text-[#087F5B]"
          >
            {product.nama_produk}
          </Link>
        </div>

        <div className="flex items-baseline justify-between gap-2 border-t border-[#F1F6F2] pt-3">
          <div className="min-w-0">
            <span className="fs-tabular text-base font-bold text-[#172B24]">
              {formatRupiah(product.harga_jual)}
            </span>
            <span className="ml-1 text-xs text-[#718078]">
              / {product.satuan}
            </span>
          </div>
          <Link
            href={`/produk/${product.id_produk}`}
            className="fs-link shrink-0 text-xs"
          >
            Lihat Detail
          </Link>
        </div>
      </div>
    </article>
  );
}
