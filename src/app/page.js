import { getSession } from "@/lib/auth";
import {
  getPublicCategories,
  getPublicFeaturedProducts,
} from "@/lib/publicCatalog";
import PublicHomeClient from "@/components/PublicHomeClient";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [user, categories, featuredProducts] = await Promise.all([
    getSession(),
    getPublicCategories(),
    getPublicFeaturedProducts(4),
  ]);

  return (
    <PublicHomeClient
      user={user}
      categories={categories}
      featuredProducts={featuredProducts}
    />
  );
}
