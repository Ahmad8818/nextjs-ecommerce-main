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
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          handleClick();
        }
      }}
      tabIndex={0}
      role="button"
      aria-label={`View details for ${data.title}`}
      className="group cursor-pointer rounded-2xl border border-neutral-200/80 bg-white p-3.5 space-y-3.5 relative transition-all duration-300 hover:-translate-y-1 hover:shadow-card hover:border-neutral-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-950"
    >
      <div className="aspect-square rounded-xl bg-neutral-100 relative overflow-hidden">
        {data.image ? (
          <Image
            src={data.image}
            alt={data.title}
            fill
            priority={priority}
            className="object-cover rounded-xl opacity-0 transition-all duration-500 ease-out group-hover:scale-[1.04]"
            onLoad={(event) =>
              event.currentTarget.classList.remove("opacity-0")
            }
            sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
          />
        ) : (
          <div className="h-full w-full grid place-items-center text-neutral-400 text-sm">
            No image
          </div>
        )}

        {/* Deal badge */}
        {dealBadge && (
          <div className="absolute top-2.5 right-2.5 bg-red-600 text-white text-xs font-semibold px-2.5 py-1 rounded-full shadow-sm">
            {dealBadge.label}
          </div>
        )}

        {/* Stock overlay / badge */}
        {outOfStock && (
          <div className="absolute inset-0 bg-white/70 backdrop-blur-[2px] grid place-items-center">
            <span className="bg-neutral-900 text-white text-xs font-medium px-3.5 py-1.5 rounded-full shadow">
              Out of stock
            </span>
          </div>
        )}
        {!outOfStock && lowStock && (
          <div className="absolute bottom-2.5 left-2.5 bg-amber-500 text-white text-[11px] font-semibold px-2.5 py-0.5 rounded-full shadow-sm">
            Low stock
          </div>
        )}
      </div>

      <div className="space-y-1">
        <p className="text-xs font-medium uppercase tracking-wider text-neutral-500">
          {titleCase(data.category)}
        </p>
        <h3 className="font-semibold text-base text-neutral-900 line-clamp-1 group-hover:text-black transition-colors">
          {data.title}
        </h3>
      </div>

      <div className="flex items-center justify-between pt-1">
        {hasRange ? (
          <div className="font-semibold text-neutral-900 text-sm sm:text-base">
            {formatCurrency(data.priceRange.min)} –{" "}
            {formatCurrency(data.priceRange.max)}
          </div>
        ) : data.onSale ? (
          <div className="font-semibold flex items-center gap-2 text-neutral-900 text-sm sm:text-base">
            <span className="text-red-600 font-bold">{formatCurrency(data.effectivePrice)}</span>
            <span className="text-neutral-400 line-through text-xs sm:text-sm font-normal">
              {formatCurrency(data.price)}
            </span>
          </div>
        ) : (
          <div className="font-semibold text-neutral-900 text-sm sm:text-base">
            {formatCurrency(data.effectivePrice)}
          </div>
        )}
      </div>
    </div>
  );
};

export default ProductCard;

