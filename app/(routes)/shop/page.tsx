import { Suspense } from "react";
import ProductGrid, { ProductGridSkeleton } from "@/components/store/product-grid";

export const metadata = {
  title: "Shop | Kemal Store",
  description: `Shop for e-ecommerce, selling products, and new productivity`,
};

const ShopPage = ({
  searchParams,
}: {
  searchParams: { [key: string]: string | string[] | undefined };
}) => {
  const q = typeof searchParams.q === "string" ? searchParams.q : undefined;

  return (
    <>
      {q && (
        <p className="font-serif text-lg mb-3">
          Showing results for <span className="font-bold">{`"${q}"`}</span>
        </p>
      )}
      <Suspense fallback={<ProductGridSkeleton />}>
        <ProductGrid
          emptyMessage={
            q ? `There are no products that match "${q}"` : "No products found."
          }
        />
      </Suspense>
    </>
  );
};

export default ShopPage;
