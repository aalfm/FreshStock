import { getSession } from "@/lib/auth";
import { getPublicProductDetail } from "@/lib/publicCatalog";
import ProductDetailClient from "@/components/ProductDetailClient";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }) {
  const { id } = await params;
  const detail = await getPublicProductDetail(id);
  if (!detail) {
    return {
      title: "Produk Tidak Ditemukan — FreshStock",
    };
  }
  return {
    title: `${detail.product.nama_produk} — FreshStock`,
    description:
      detail.product.deskripsi ||
      `Detail harga dan ketersediaan ${detail.product.nama_produk} di FreshStock.`,
  };
}

export default async function PublicProductDetailPage({ params }) {
  const { id } = await params;
  const [user, detail] = await Promise.all([
    getSession(),
    getPublicProductDetail(id),
  ]);

  return (
    <ProductDetailClient
      user={user}
      product={detail?.product || null}
      relatedProducts={detail?.related_products || []}
    />
  );
}
