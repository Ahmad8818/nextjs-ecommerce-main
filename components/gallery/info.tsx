"use client";

import { ShoppingCart } from "lucide-react";
import { useMemo, useState } from "react";

import { Button } from "../ui/button";
import useCart from "@/hooks/use-cart";
import { formatCurrency } from "@/lib/currency";
import type { ProductDetail, StoreVariant } from "@/types";

interface InfoProps {
  data: ProductDetail;
}

/** Unique, order-preserving list of non-empty strings. */
function uniq(values: (string | null)[]): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  values.forEach((v) => {
    if (v && !seen.has(v)) {
      seen.add(v);
      out.push(v);
    }
  });
  return out;
}

const Info: React.FC<InfoProps> = ({ data }) => {
  const cart = useCart();

  const activeVariants = useMemo(
    () => data.variants.filter((v) => v.active),
    [data.variants]
  );

  // Variant dimensions available for this product.
  const sizes = useMemo(() => uniq(activeVariants.map((v) => v.sizeName)), [activeVariants]);
  const colors = useMemo(() => uniq(activeVariants.map((v) => v.color)), [activeVariants]);
  const hasSizeDim = sizes.length > 0;
  const hasColorDim = colors.length > 0;

  // Legacy products (no real variants) may list sizes for display only; picking
  // one just annotates the cart line — it does not select a variant.
  const legacySizes = !data.hasVariants ? data.legacySizes : [];

  const [selectedSize, setSelectedSize] = useState<string | null>(null);
  const [selectedColor, setSelectedColor] = useState<string | null>(null);
  const [legacySize, setLegacySize] = useState<string | null>(null);

  // The variant matching the current selection (real variants only).
  const selectedVariant: StoreVariant | null = useMemo(() => {
    if (!data.hasVariants) return activeVariants[0] ?? data.variants[0] ?? null;
    return (
      activeVariants.find(
        (v) =>
          (!hasSizeDim || v.sizeName === selectedSize) &&
          (!hasColorDim || v.color === selectedColor)
      ) ?? null
    );
  }, [data, activeVariants, hasSizeDim, hasColorDim, selectedSize, selectedColor]);

  // A size/color option is selectable only if some in-stock active variant
  // matches it (respecting the other, already-chosen dimension) — invalid or
  // out-of-stock combinations are disabled (Phase 2 variant UX).
  const sizeEnabled = (size: string) =>
    activeVariants.some(
      (v) =>
        v.sizeName === size &&
        v.availableQuantity > 0 &&
        (!hasColorDim || !selectedColor || v.color === selectedColor)
    );

  const colorEnabled = (color: string) =>
    activeVariants.some(
      (v) =>
        v.color === color &&
        v.availableQuantity > 0 &&
        (!hasSizeDim || !selectedSize || v.sizeName === selectedSize)
    );

  const outOfStock = data.stockStatus === "OUT_OF_STOCK";
  const selectionComplete =
    (!hasSizeDim || !!selectedSize) && (!hasColorDim || !!selectedColor);
  const legacyComplete = legacySizes.length === 0 || !!legacySize;

  const canAdd = data.hasVariants
    ? selectionComplete && !!selectedVariant && selectedVariant.availableQuantity > 0
    : legacyComplete && !!selectedVariant && !outOfStock;

  const onAddToCart = () => {
    const v = selectedVariant;
    if (!v || !canAdd) return;
    cart.addItem({
      productId: data.id,
      variantId: v.id,
      title: data.title,
      image: data.image,
      category: data.category,
      sku: v.sku,
      sizeName: data.hasVariants ? v.sizeName : legacySize,
      color: v.color,
      unitPrice: v.effectivePrice,
      availableStock: v.availableQuantity,
    });
  };

  // ── Price node ────────────────────────────────────────────────────────
  const showRange =
    data.hasVariants &&
    !selectedVariant &&
    data.priceRange.max - data.priceRange.min > 0.001;

  const priceVariant = selectedVariant;
  const priceNode = showRange ? (
    <p className="text-2xl font-semibold text-gray-900">
      {formatCurrency(data.priceRange.min)} – {formatCurrency(data.priceRange.max)}
    </p>
  ) : priceVariant ? (
    priceVariant.onSale ? (
      <div className="font-semibold">
        <span className="text-gray-500 line-through">
          {formatCurrency(priceVariant.price)}
        </span>
        <p className="mt-1 text-2xl font-semibold text-gray-900">
          {formatCurrency(priceVariant.effectivePrice)}
        </p>
      </div>
    ) : (
      <p className="text-2xl font-semibold text-gray-900">
        {formatCurrency(priceVariant.effectivePrice)}
      </p>
    )
  ) : (
    <p className="text-2xl font-semibold text-gray-900">
      {formatCurrency(data.effectivePrice)}
    </p>
  );

  const lowStock =
    selectedVariant &&
    selectedVariant.stockStatus === "LOW_STOCK" &&
    selectedVariant.availableQuantity > 0 &&
    !selectedVariant.isSynthetic;

  return (
    <div>
      <h1 className="text-3xl font-bold text-gray-900">{data.title}</h1>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        {priceNode}
        {data.badges.slice(0, 2).map((b) => (
          <span
            key={b.dealId}
            className="rounded-sm bg-red-600 px-1.5 py-0.5 text-xs font-semibold text-white"
          >
            {b.label}
          </span>
        ))}
      </div>

      {outOfStock && (
        <p className="mt-2 inline-block rounded bg-neutral-800 px-2 py-1 text-sm font-medium text-white">
          Out of stock
        </p>
      )}

      <div className="mt-3">
        <span className="font-serif text-sm text-[#4a4a4a]">{data.description}</span>
      </div>

      {/* Size (variant-backed) */}
      {hasSizeDim && (
        <div className="mt-4 flex flex-col gap-2">
          <span className="py-1 text-lg font-semibold text-gray-900">Size</span>
          <div className="flex flex-wrap gap-2">
            {sizes.map((size) => {
              const enabled = sizeEnabled(size);
              const active = selectedSize === size;
              return (
                <Button
                  type="button"
                  key={size}
                  disabled={!enabled}
                  onClick={() => setSelectedSize(size)}
                  className={`flex min-w-[48px] items-center justify-center rounded-full border px-3 py-1 text-sm ${
                    active ? "ring-2 ring-neutral-800" : ""
                  } ${
                    !enabled
                      ? "cursor-not-allowed bg-neutral-100 text-neutral-400 line-through ring-1 ring-neutral-200 hover:bg-neutral-100"
                      : ""
                  }`}
                >
                  {size}
                </Button>
              );
            })}
          </div>
        </div>
      )}

      {/* Color (variant-backed) */}
      {hasColorDim && (
        <div className="mt-4 flex flex-col gap-2">
          <span className="py-1 text-lg font-semibold text-gray-900">Color</span>
          <div className="flex flex-wrap gap-2">
            {colors.map((color) => {
              const enabled = colorEnabled(color);
              const active = selectedColor === color;
              return (
                <Button
                  type="button"
                  key={color}
                  disabled={!enabled}
                  onClick={() => setSelectedColor(color)}
                  className={`flex items-center justify-center rounded-full border px-3 py-1 text-sm capitalize ${
                    active ? "ring-2 ring-neutral-800" : ""
                  } ${
                    !enabled
                      ? "cursor-not-allowed bg-neutral-100 text-neutral-400 line-through ring-1 ring-neutral-200 hover:bg-neutral-100"
                      : ""
                  }`}
                >
                  {color}
                </Button>
              );
            })}
          </div>
        </div>
      )}

      {/* Legacy sizes (display-only products with no real variants) */}
      {legacySizes.length > 0 && (
        <div className="mt-4 flex flex-col gap-2">
          <span className="py-1 text-lg font-semibold text-gray-900">Size</span>
          <div className="flex flex-wrap gap-2">
            {legacySizes.map((s) => (
              <Button
                type="button"
                key={s.id}
                onClick={() => setLegacySize(s.name)}
                className={`flex min-w-[48px] items-center justify-center rounded-full border px-3 py-1 text-sm ${
                  legacySize === s.name ? "ring-2 ring-neutral-800" : ""
                }`}
              >
                {s.name}
              </Button>
            ))}
          </div>
        </div>
      )}

      {lowStock && (
        <p className="mt-3 text-sm font-medium text-amber-600">
          Only {selectedVariant!.availableQuantity} left in stock.
        </p>
      )}

      <hr className="my-4" />

      <div className="mt-6 flex items-center gap-x-3">
        <Button
          disabled={!canAdd}
          onClick={onAddToCart}
          className={`flex items-center gap-x-2 ${
            !canAdd ? "cursor-not-allowed opacity-60" : ""
          }`}
        >
          Add To Cart
          <ShoppingCart size={20} />
        </Button>
      </div>

      {!outOfStock && !selectionComplete && data.hasVariants && (
        <p className="mt-2 text-sm text-neutral-500">
          {hasSizeDim && !selectedSize
            ? "Select a size"
            : hasColorDim && !selectedColor
              ? "Select a color"
              : "Select options"}
          {hasColorDim && !selectedColor && hasSizeDim && !selectedSize
            ? " and color"
            : ""}{" "}
          to continue.
        </p>
      )}
    </div>
  );
};

export default Info;
