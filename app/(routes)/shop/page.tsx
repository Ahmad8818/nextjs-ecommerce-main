import { Suspense } from "react";
import ProductGrid, { ProductGridSkeleton } from "@/components/store/product-grid";
import Container from "@/components/ui/container";
import Footer from "@/components/footer";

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
    <div className="min-h-screen bg-neutral-50/50">
      <Container>
        <div className="py-8 px-4 sm:px-6 lg:px-8">
          <div className="mb-8 border-b border-neutral-200/80 pb-5">
            <h1 className="text-3xl font-extrabold text-neutral-900 tracking-tight sm:text-4xl">
              {q ? "Search Results" : "Shop Catalog"}
            </h1>
            {q ? (
              <p className="mt-2 text-base text-neutral-600">
                Showing items matching &quot;<span className="font-semibold text-neutral-900">{q}</span>&quot;
              </p>
            ) : (
              <p className="mt-2 text-base text-neutral-500">
                Explore our full range of authentic products carefully selected for you.
              </p>
            )}
          </div>

          <Suspense fallback={<ProductGridSkeleton />}>
            <ProductGrid
              emptyMessage={
                q ? `No products found matching "${q}". Try another search term.` : "No products found."
              }
            />
          </Suspense>
        </div>
      </Container>
      <Footer />
    </div>
  );
};

export default ShopPage;

