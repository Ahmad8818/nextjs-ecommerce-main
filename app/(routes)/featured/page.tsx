import { Suspense } from "react";
import ProductGrid, { ProductGridSkeleton } from "@/components/store/product-grid";

export const metadata = {
  title: "Featured | Kemal Store",
  description: `Featured products at Kemal Store`,
};

const FeaturedPage = () => {
  return (
    <Suspense fallback={<ProductGridSkeleton />}>
      <ProductGrid featured emptyMessage="No featured products yet." />
    </Suspense>
  );
};

export default FeaturedPage;
