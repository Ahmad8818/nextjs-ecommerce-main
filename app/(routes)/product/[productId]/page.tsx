import { type Metadata } from "next";
import { notFound } from "next/navigation";
import ProductItem from "./_components/product-item";
import Footer from "@/components/footer";
import { siteConfig } from "@/config/site";
import { getProductDetail } from "@/lib/services/product-service";

export async function generateMetadata({
  params,
}: {
  params: { productId: string };
}): Promise<Metadata> {
  const product = await getProductDetail(params.productId);

  if (!product) {
    return {
      title: "Kemal Store",
      description: "E-ecommerce, selling products, and new productivity",
    };
  }

  return {
    title: `${product.title} | ${siteConfig.name}`,
    description: product.description,
  };
}

const ProductPage = async ({
  params,
}: {
  params: { productId: string };
}) => {
  const product = await getProductDetail(params.productId);

  if (!product) {
    notFound();
  }

  return (
    <div>
      <ProductItem />
      <Footer />
    </div>
  );
};

export default ProductPage;
