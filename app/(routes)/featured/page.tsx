import ProductGrid from "@/components/store/product-grid";

export const metadata = {
  title: "Featured | Kemal Store",
  description: `Featured products at Kemal Store`,
};

const FeaturedPage = () => {
  return (
    <ProductGrid featured emptyMessage="No featured products yet." />
  );
};

export default FeaturedPage;
