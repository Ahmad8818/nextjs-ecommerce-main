"use client";

import { ShoppingBag, ShieldCheck, Truck, RotateCcw } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import toast from "react-hot-toast";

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

const titleCase = (s: string) => (s ? s[0].toUpperCase() + s.slice(1) : s);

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

  const searchParams = useSearchParams();
  const preselectVariantId = searchParams.get("variant");
  const [selectedSize, setSelectedSize] = useState<string | null>(null);
  const [selectedColor, setSelectedColor] = useState<string | null>(null);
  // Card quick-add / colour click carries the exact variant over.
  useEffect(() => {
    if (!preselectVariantId) return;
    const v = activeVariants.find((x) => x.id === preselectVariantId);
    if (v) { setSelectedSize(v.sizeName); setSelectedColor(v.color); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [preselectVariantId, data.id]);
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
      image: v.colorImage ?? data.image,
      category: data.category,
      sku: v.sku,
      sizeName: data.hasVariants ? v.sizeName : legacySize,
      color: v.color,
      unitPrice: v.effectivePrice,
      availableStock: v.availableQuantity,
    });
    toast.success("Added to your shopping cart");
  };

  // ── Price node ────────────────────────────────────────────────────────
  const showRange =
    data.hasVariants &&
    !selectedVariant &&
    data.priceRange.max - data.priceRange.min > 0.001;

  const priceVariant = selectedVariant;
  const priceNode = showRange ? (
    <p className="text-3xl font-extrabold text-neutral-900 tracking-tight">
      {formatCurrency(data.priceRange.min)} – {formatCurrency(data.priceRange.max)}
    </p>
  ) : priceVariant ? (
    priceVariant.onSale ? (
      <div className="flex items-baseline gap-3">
        <p className="text-3xl font-extrabold text-red-600 tracking-tight">
          {formatCurrency(priceVariant.effectivePrice)}
        </p>
        <span className="text-lg text-neutral-400 line-through">
          {formatCurrency(priceVariant.price)}
        </span>
      </div>
    ) : (
      <p className="text-3xl font-extrabold text-neutral-900 tracking-tight">
        {formatCurrency(priceVariant.effectivePrice)}
      </p>
    )
  ) : (
    <p className="text-3xl font-extrabold text-neutral-900 tracking-tight">
      {formatCurrency(data.effectivePrice)}
    </p>
  );

  const lowStock =
    selectedVariant &&
    selectedVariant.stockStatus === "LOW_STOCK" &&
    selectedVariant.availableQuantity > 0 &&
    !selectedVariant.isSynthetic;

  return (
    <div className="space-y-6">
      {/* Category & Title */}
      <div>
        <span className="text-xs font-bold uppercase tracking-wider text-neutral-500">
          {titleCase(data.category)}
        </span>
        <h1 className="text-3xl sm:text-4xl font-extrabold text-neutral-900 tracking-tight mt-1">
          {data.title}
        </h1>
      </div>

      {/* Price & Badges
      <div className="flex flex-wrap items-center gap-3">
        {priceNode}
        {data.badges.slice(0, 2).map((b) => (
          <span
            key={b.dealId}
            className="rounded-full bg-red-600 px-3 py-1 text-xs font-bold text-white shadow-sm uppercase tracking-wide"
          >
            {b.label}
          </span>
        ))}
      </div> */}

      {outOfStock && (
        <span className="inline-block rounded-full bg-neutral-900 px-3.5 py-1 text-xs font-semibold text-white">
          Out of stock
        </span>
      )}

      {/* Description */}
      <div className="border-t border-b border-neutral-200/80 py-4">
        <p className="text-sm text-neutral-600 leading-relaxed">{data.description}</p>
      </div>
  {/* Price & Badges */}
      <div className="flex flex-wrap items-center gap-3">
        {priceNode}
        {data.badges.slice(0, 2).map((b) => (
          <span
            key={b.dealId}
            className="rounded-full bg-red-600 px-3 py-1 text-xs font-bold text-white shadow-sm uppercase tracking-wide"
          >
            {b.label}
          </span>
        ))}
      </div>

      {/* Size (variant-backed) */}
      {hasSizeDim && (
        <div className="space-y-2.5">
          <div className="flex items-center justify-between text-sm">
            <span className="font-semibold text-neutral-900">Select Size</span>
            {selectedSize && <span className="text-neutral-500 font-medium">{selectedSize}</span>}
          </div>
          <div className="flex flex-wrap gap-2.5">
            {sizes.map((size) => {
              const enabled = sizeEnabled(size);
              const active = selectedSize === size;
              return (
                <button
                  type="button"
                  key={size}
                  disabled={!enabled}
                  onClick={() => setSelectedSize(size)}
                  className={`flex min-w-[54px] items-center justify-center rounded-xl border px-4 py-2.5 text-sm font-semibold transition-all duration-150 ${
                    active
                      ? "bg-neutral-900 text-white border-neutral-900 shadow-sm"
                      : "bg-white text-neutral-900 border-neutral-200 hover:border-neutral-400"
                  } ${
                    !enabled
                      ? "cursor-not-allowed bg-neutral-100 text-neutral-400 border-neutral-200 line-through opacity-50"
                      : ""
                  }`}
                >
                  {size}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Color (variant-backed) */}
      {hasColorDim && (
        <div className="space-y-2.5">
          <div className="flex items-center justify-between text-sm">
            <span className="font-semibold text-neutral-900">Select Color</span>
            {selectedColor && <span className="text-neutral-500 font-medium capitalize">{selectedColor}</span>}
          </div>
          <div className="flex flex-wrap gap-2.5">
            {colors.map((color) => {
              const enabled = colorEnabled(color);
              const active = selectedColor === color;
              return (
                <button
                  type="button"
                  key={color}
                  disabled={!enabled}
                  onClick={() => setSelectedColor(color)}
                  className={`flex items-center justify-center rounded-xl border px-4 py-2.5 text-sm font-semibold capitalize transition-all duration-150 ${
                    active
                      ? "bg-neutral-900 text-white border-neutral-900 shadow-sm"
                      : "bg-white text-neutral-900 border-neutral-200 hover:border-neutral-400"
                  } ${
                    !enabled
                      ? "cursor-not-allowed bg-neutral-100 text-neutral-400 border-neutral-200 line-through opacity-50"
                      : ""
                  }`}
                >
                  {color}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Legacy sizes (display-only products with no real variants) */}
      {legacySizes.length > 0 && (
        <div className="space-y-2.5">
          <span className="font-semibold text-neutral-900 text-sm">Select Size</span>
          <div className="flex flex-wrap gap-2.5">
            {legacySizes.map((s) => (
              <button
                type="button"
                key={s.id}
                onClick={() => setLegacySize(s.name)}
                className={`flex min-w-[54px] items-center justify-center rounded-xl border px-4 py-2.5 text-sm font-semibold transition-all duration-150 ${
                  legacySize === s.name
                    ? "bg-neutral-900 text-white border-neutral-900 shadow-sm"
                    : "bg-white text-neutral-900 border-neutral-200 hover:border-neutral-400"
                }`}
              >
                {s.name}
              </button>
            ))}
          </div>
        </div>
      )}

      {lowStock && (
        <p className="text-sm font-semibold text-amber-600 bg-amber-50 px-3.5 py-2 rounded-xl border border-amber-200/60 inline-block">
          Low stock: Only {selectedVariant!.availableQuantity} left available.
        </p>
      )}

      {/* Purchase CTA */}
      <div className="pt-2">
        <Button
          size="lg"
          disabled={!canAdd}
          onClick={onAddToCart}
          className={`w-full sm:w-auto min-w-[240px] rounded-full gap-2.5 shadow-md ${
            !canAdd ? "cursor-not-allowed opacity-50" : ""
          }`}
        >
          <span>Add to Shopping Cart</span>
          <ShoppingBag size={20} />
        </Button>

        {!outOfStock && !selectionComplete && data.hasVariants && (
          <p className="mt-2.5 text-xs text-neutral-500 font-medium">
            * Please select your preferred{" "}
            {hasSizeDim && !selectedSize ? "size" : ""}
            {hasSizeDim && !selectedSize && hasColorDim && !selectedColor ? " and " : ""}
            {hasColorDim && !selectedColor ? "color" : ""} before adding to cart.
          </p>
        )}
      </div>

      {/* Trust Badges */}
      <div className="grid grid-cols-3 gap-3 border-t border-neutral-200/80 pt-6">
        <div className="flex flex-col items-center text-center gap-1.5 p-3 rounded-xl bg-neutral-50 border border-neutral-100">
          <Truck size={18} className="text-neutral-700" />
          <span className="text-xs font-semibold text-neutral-900">Fast Shipping</span>
        </div>
        <div className="flex flex-col items-center text-center gap-1.5 p-3 rounded-xl bg-neutral-50 border border-neutral-100">
          <ShieldCheck size={18} className="text-neutral-700" />
          <span className="text-xs font-semibold text-neutral-900">Authentic Item</span>
        </div>
        <div className="flex flex-col items-center text-center gap-1.5 p-3 rounded-xl bg-neutral-50 border border-neutral-100">
          <RotateCcw size={18} className="text-neutral-700" />
          <span className="text-xs font-semibold text-neutral-900">Easy Return</span>
        </div>
      </div>
    </div>
  );
};

export default Info;

