import { Suspense } from "react";
import ProductGrid, { ProductGridSkeleton } from "@/components/store/product-grid";
import { siteConfig } from "@/config/site";

export const metadata = {
  title: "Featured Collections",
  description:
    "Discover featured Dreamora Collections pieces selected for elevated comfort, style, and everyday living.",
  alternates: {
    canonical: "/featured",
  },
  openGraph: {
    title: `Featured Collections | ${siteConfig.name}`,
    description:
      "Shop curated Dreamora Collections favorites for premium comfort and modern home living.",
    url: `${siteConfig.url}/featured`,
  },
};

const FeaturedPage = () => {
  return (
    <Suspense fallback={<ProductGridSkeleton />}>
      <ProductGrid featured emptyMessage="No featured products yet." />
    </Suspense>
  );
};

export default FeaturedPage;
