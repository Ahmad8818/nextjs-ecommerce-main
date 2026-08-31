import { Suspense } from "react";
import ProductGrid, { ProductGridSkeleton } from "@/components/store/product-grid";
import { siteConfig } from "@/config/site";

export const metadata = {
  title: "Shop All Products",
  description:
    "Explore the full Dreamora Collections catalog of premium bedding and everyday home essentials, thoughtfully curated for comfort and quality.",
  alternates: {
    canonical: "/shop",
  },
  openGraph: {
    title: `Shop All Products | ${siteConfig.name}`,
    description:
      "Browse premium bedding and home essentials from Dreamora Collections with quality craftsmanship and dependable delivery.",
    url: `${siteConfig.url}/shop`,
  },
};

const ShopPage = ({
  searchParams,
}: {
  searchParams: { [key: string]: string | string[] | undefined };
}) => {
  const q = typeof searchParams.q === "string" ? searchParams.q : undefined;

  return (
    <div className="w-full">
      <div className="mb-6">
        <h1 className="text-3xl font-extrabold text-neutral-900 tracking-tight sm:text-4xl">
          {q ? "Search Results" : "Shop Catalog"}
        </h1>
        {q ? (
          <p className="mt-2 text-sm sm:text-base text-neutral-600">
            Showing items matching &quot;<span className="font-semibold text-neutral-900">{q}</span>&quot;
          </p>
        ) : (
          <p className="mt-2 text-sm sm:text-base text-neutral-500 max-w-2xl">
            Explore our full range of authentic products carefully selected for you.
          </p>
        )}
        <div className="mt-4 border-b border-neutral-200/80" />
      </div>

      <Suspense fallback={<ProductGridSkeleton />}>
        <ProductGrid
          emptyMessage={
            q ? `No products found matching "${q}". Try another search term.` : "No products found."
          }
        />
      </Suspense>
    </div>
  );
};

export default ShopPage;


