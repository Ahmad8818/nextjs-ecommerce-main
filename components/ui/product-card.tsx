"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { StoreProduct } from "@/types";
import { formatCurrency } from "@/lib/currency";

interface ProductCardProps {
  data: StoreProduct;
  /**
   * Mark the image as high-priority (eager + preload) for above-the-fold cards.
   * Grids pass this for the first row so the LCP image isn't lazy-loaded.
   */
  priority?: boolean;
}

const titleCase = (s: string) => (s ? s[0].toUpperCase() + s.slice(1) : s);

const ProductCard: React.FC<ProductCardProps> = ({ data, priority = false }) => {
  const router = useRouter();

  const handleClick = () => router.push(`/product/${data?.id}`);

  const outOfStock = data.stockStatus === "OUT_OF_STOCK";
  const lowStock = data.stockStatus === "LOW_STOCK";
  const dealBadge = data.badges?.[0];
  const hasRange =
    data.hasVariants && data.priceRange.max - data.priceRange.min > 0.001;

  return (
    <div
      onClick={handleClick}
      className="bg-white group cursor-pointer rounded-xl border p-3 space-y-4 relative transition-shadow hover:shadow-md"
    >
      <div className="aspect-square rounded-xl bg-gray-100 relative overflow-hidden">
        {data.image ? (
          <Image
            src={data.image}
            alt={data.title}
            fill
            priority={priority}
            className="object-cover rounded-md opacity-0 transition-all duration-300 group-hover:scale-105"
            onLoad={(event) =>
              event.currentTarget.classList.remove("opacity-0")
            }
            sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
          />
        ) : (
          <div className="h-full w-full grid place-items-center text-gray-400 text-sm">
            No image
          </div>
        )}

        {/* Deal badge */}
        {dealBadge && (
          <div className="absolute top-2.5 right-2 bg-red-600 text-xs sm:text-sm text-white py-1 px-2.5 font-semibold rounded-md shadow-sm">
            {dealBadge.label}
          </div>
        )}

        {/* Stock overlay / badge */}
        {outOfStock && (
          <div className="absolute inset-0 bg-white/60 grid place-items-center">
            <span className="bg-neutral-900 text-white text-xs font-semibold px-3 py-1 rounded-full">
              Out of stock
            </span>
          </div>
        )}
        {!outOfStock && lowStock && (
          <div className="absolute bottom-2 left-2 bg-amber-500 text-white text-[11px] font-semibold px-2 py-0.5 rounded-full">
            Low stock
          </div>
        )}
      </div>

      <div>
        <p className="font-semibold text-lg line-clamp-1">{data.title}</p>
        <p className="text-sm text-gray-500">{titleCase(data.category)}</p>
      </div>

      <div className="flex items-center justify-between">
        {hasRange ? (
          <div className="font-semibold">
            {formatCurrency(data.priceRange.min)} –{" "}
            {formatCurrency(data.priceRange.max)}
          </div>
        ) : data.onSale ? (
          <div className="font-semibold flex items-center gap-2">
            <span>{formatCurrency(data.effectivePrice)}</span>
            <span className="text-gray-500 line-through text-sm font-normal">
              {formatCurrency(data.price)}
            </span>
          </div>
        ) : (
          <div className="font-semibold">{formatCurrency(data.effectivePrice)}</div>
        )}
      </div>
    </div>
  );
};

export default ProductCard;
