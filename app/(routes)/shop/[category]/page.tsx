import { Suspense } from "react";
import ProductGrid, { ProductGridSkeleton } from "@/components/store/product-grid";
import { siteConfig } from "@/config/site";
import { type Metadata } from "next";
import { JsonLd } from "@/components/seo/json-ld";

const titleCase = (s: string) => (s ? s[0].toUpperCase() + s.slice(1) : s);

export async function generateMetadata({
  params,
}: {
  params: { category: string };
}): Promise<Metadata> {
  const name = decodeURIComponent(params.category);
  const title = titleCase(name);
  const description = `Shop ${title.toLowerCase()} essentials and premium home pieces from Dreamora Collections with comfort-first styling and dependable delivery across Pakistan.`;

  return {
    title,
    description,
    alternates: {
      canonical: `${siteConfig.url}/shop/${encodeURIComponent(name)}`,
    },
    openGraph: {
      title: `${title} | ${siteConfig.name}`,
      description,
      url: `${siteConfig.url}/shop/${encodeURIComponent(name)}`,
    },
  };
}

const CategoryPage = ({ params }: { params: { category: string } }) => {
  const category = decodeURIComponent(params.category);
  const formattedCategory = titleCase(category);

  const breadcrumbJsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: `${siteConfig.url}/` },
      { "@type": "ListItem", position: 2, name: formattedCategory, item: `${siteConfig.url}/shop/${encodeURIComponent(category)}` },
    ],
  };

  return (
    <div className="w-full">
      <JsonLd data={breadcrumbJsonLd} />
      <div className="mb-6">
        <h1 className="text-3xl font-extrabold text-neutral-900 tracking-tight sm:text-4xl">
          {formattedCategory}
        </h1>
        <p className="mt-2 text-sm sm:text-base text-neutral-500 max-w-2xl">
          Explore our curated {formattedCategory.toLowerCase()} collection designed for comfort, style, and daily ease.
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

