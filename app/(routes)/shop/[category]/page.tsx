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
  return (
    <Suspense fallback={<ProductGridSkeleton />}>
      <ProductGrid
        category={category}
        emptyMessage={`No products in "${titleCase(category)}" yet.`}
      />
    </Suspense>
  );
};

export default CategoryPage;
