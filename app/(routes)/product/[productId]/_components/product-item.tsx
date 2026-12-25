"use client";

import { Suspense } from "react";

import Gallery from "@/components/gallery/gallery";
import Info from "@/components/gallery/info";
import Container from "@/components/ui/container";
import ProductCard from "@/components/ui/product-card";
import { useQuery } from "@tanstack/react-query";
import { useParams } from "next/navigation";
import LoadingSkeleton from "./loading-skeleton";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { getCategoryProducts, getProduct } from "@/lib/apiCalls";
import type { ProductDetail } from "@/types";

const ProductItem = () => {
  const params = useParams();
  const productId = Array.isArray(params.productId)
    ? params.productId[0]
    : (params.productId as string);

  const productQuery = useQuery<ProductDetail>({
    queryKey: ["product", productId],
    queryFn: () => getProduct(productId),
    enabled: !!productId,
  });

  const product = productQuery.data;

  const relatedQuery = useQuery({
    queryKey: ["related", product?.category, product?.id],
    queryFn: () => getCategoryProducts(product!.category, { limit: 8 }),
    enabled: !!product?.category,
  });

  if (productQuery.isLoading) {
    return (
      <Container>
        <LoadingSkeleton />
      </Container>
    );
  }

  if (productQuery.isError || !product) {
    return (
      <Container>
        <div className="flex flex-col items-center gap-3 py-24 text-center">
          <p className="text-neutral-600">
            {(productQuery.error as Error)?.message ||
              "This product could not be loaded."}
          </p>
          <Button asChild variant="outline">
            <Link href="/shop">Back to shop</Link>
          </Button>
        </div>
      </Container>
    );
  }

  const related = (relatedQuery.data?.items ?? []).filter((p) => p.id !== product.id);

  return (
    <div className="bg-white">
      <Container>
        <div className="px-4 py-10 sm:px-6 lg:px-16">
          <Link href="/shop" className="flex items-center mb-5 gap-x-1">
            <ArrowBackIcon style={{ width: "20px", height: "20px" }} />
            <p className="text-md font-semibold">Back to shop</p>
          </Link>
          <div className="lg:grid lg:grid-cols-2 lg:items-start lg:gap-x-8">
            <Gallery images={product.imageURLs} />
            <div className="mt-10 px-4 sm:mt-16 sm:px-0 lg:mt-0">
              <Suspense fallback={null}><Info data={product} /></Suspense>
            </div>
          </div>

          <hr className="my-10" />
          <div className="space-y-4">
            {related.length > 0 && (
              <h3 className="text-3xl font-semibold">Recommended</h3>
            )}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
              {related.map((item) => (
                <ProductCard key={item.id} data={item} />
              ))}
            </div>
          </div>
        </div>
      </Container>
    </div>
  );
};

export default ProductItem;
