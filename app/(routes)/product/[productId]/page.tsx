import { type Metadata } from "next";
import { notFound } from "next/navigation";
import ProductItem from "./_components/product-item";
import Footer from "@/components/footer";
import { siteConfig } from "@/config/site";
import { getProductDetail } from "@/lib/services/product-service";
import { JsonLd } from "@/components/seo/json-ld";
import { formatCurrency } from "@/lib/currency";

export async function generateMetadata({
  params,
}: {
  params: { productId: string };
}): Promise<Metadata> {
  const product = await getProductDetail(params.productId);

  if (!product) {
    return {
      title: "Product not found",
      description: "The requested Dreamora Collections product could not be found.",
      alternates: { canonical: "/shop" },
    };
  }

  const description = product.description?.trim() || `Shop ${product.title} from Dreamora Collections.`;

  return {
    title: product.title,
    description,
    alternates: {
      canonical: `${siteConfig.url}/product/${product.id}`,
    },
    openGraph: {
      title: product.title,
      description,
      url: `${siteConfig.url}/product/${product.id}`,
      images: product.image ? [{ url: product.image, alt: product.title }] : undefined,
    },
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

  const productJsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.title,
    image: product.imageURLs.length ? product.imageURLs : undefined,
    description: product.description,
    category: product.category,
    brand: {
      "@type": "Brand",
      name: siteConfig.name,
    },
    sku: product.variants[0]?.sku || product.id,
    offers: {
      "@type": "Offer",
      url: `${siteConfig.url}/product/${product.id}`,
      priceCurrency: "PKR",
      price: String(product.effectivePrice),
      availability: product.stockStatus === "OUT_OF_STOCK" ? "https://schema.org/OutOfStock" : "https://schema.org/InStock",
      itemCondition: "https://schema.org/NewCondition",
    },
  };

  return (
    <div>
      <JsonLd data={productJsonLd} />
      <ProductItem />
      <Footer />
    </div>
  );
};

export default ProductPage;
