import { Suspense } from "react";
import ProductGrid, { ProductGridSkeleton } from "@/components/store/product-grid";


export const metadata = {
  title: "Shop All Products",
  description: "Browse our complete catalog of high quality products with fast shipping.",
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


