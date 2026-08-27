import { Suspense } from "react";
import ProductGrid, { ProductGridSkeleton } from "@/components/store/product-grid";
import { siteConfig } from "@/config/site";
import { type Metadata } from "next";

const titleCase = (s: string) => (s ? s[0].toUpperCase() + s.slice(1) : s);

export async function generateMetadata({
  params,
}: {
  params: { category: string };
}): Promise<Metadata> {
  const name = decodeURIComponent(params.category);
  const title = titleCase(name);
  return {
    title: `${title} | ${siteConfig.name}`,
    description: `Shop ${title} at ${siteConfig.name}.`,
  };
}

const CategoryPage = ({ params }: { params: { category: string } }) => {
  const category = decodeURIComponent(params.category);
  const formattedCategory = titleCase(category);

  return (
    <div className="w-full">
      <div className="mb-6">
        <h1 className="text-3xl font-extrabold text-neutral-900 tracking-tight sm:text-4xl">
          {formattedCategory}
        </h1>
        <p className="mt-2 text-sm sm:text-base text-neutral-500 max-w-2xl">
          Explore our collection of {category.toLowerCase()} products carefully selected for you.
        </p>
        <div className="mt-4 border-b border-neutral-200/80" />
      </div>

      <Suspense fallback={<ProductGridSkeleton />}>
        <ProductGrid
          category={category}
          emptyMessage={`No products in "${formattedCategory}" yet.`}
        />
      </Suspense>
    </div>
  );
};

export default CategoryPage;

