"use client";

import Image from "next/image";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Plus } from "lucide-react";
import { StoreProduct } from "@/types";
import { formatCurrency } from "@/lib/currency";
import useCart from "@/hooks/use-cart";

interface ProductCardProps {
  data: StoreProduct;
  priority?: boolean;
}

const titleCase = (s: string) => (s ? s[0].toUpperCase() + s.slice(1) : s);
const MAX_SWATCHES = 4;

/**
 * Product card — footprint unchanged (rounded-2xl p-4, aspect-square image).
 * Colour icons sit BELOW the image in the text area: hover (large screen)
 * previews that colour, click/tap locks it. The + button opens a size
 * picker overlay ON the image; choosing a size turns + into Add, and a
 * second click adds the exact variant (colour + size) to cart.
 */
const ProductCard: React.FC<ProductCardProps> = ({ data, priority = false }) => {
  const router = useRouter();
  const cart = useCart();
  const colors = useMemo(() => data.colors ?? [], [data.colors]);

  const [selectedColor, setSelectedColor] = useState(() => {
    const i = colors.findIndex((c) => c.inStock);
    return i >= 0 ? i : 0;
  });
  const [previewColor, setPreviewColor] = useState<number | null>(null);
  const [expanded, setExpanded] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [selectedVariantId, setSelectedVariantId] = useState<string | null>(null);
  const [shake, setShake] = useState(false);
  const [added, setAdded] = useState(false);

  const color = colors[selectedColor];
  const shownColor = colors[previewColor ?? selectedColor];
  const shownImage = shownColor?.image ?? data.image;
  const outOfStock = data.stockStatus === "OUT_OF_STOCK";
  const lowStock = data.stockStatus === "LOW_STOCK";
  const dealBadge = data.badges?.[0];
  const hasRange =
    data.hasVariants && data.priceRange.max - data.priceRange.min > 0.001;

  const selectedSize = color?.sizes.find((s) => s.variantId === selectedVariantId);

  const openProduct = () => {
    const variantId = selectedVariantId ?? color?.sizes.find((s) => s.inStock)?.variantId;
    router.push(variantId ? `/product/${data.id}?variant=${variantId}` : `/product/${data.id}`);
  };

  const pickColor = (i: number) => {
    if (!colors[i]?.inStock) return;
    setSelectedColor(i);
    setSelectedVariantId(null);
    setAdded(false);
  };

  const onPlus = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (outOfStock) return;
    if (!color) return openProduct();
    if (!pickerOpen) return setPickerOpen(true);
    if (!selectedSize) {
      setShake(true);
      setTimeout(() => setShake(false), 450);
      return;
    }
    cart.addItem({
      productId: data.id,
      variantId: selectedSize.variantId,
      title: data.title,
      image: color.image ?? data.image,
      category: data.category,
      sku: selectedSize.sku,
      sizeName: selectedSize.sizeName,
      color: color.name,
      unitPrice: selectedSize.effectivePrice,
      availableStock: selectedSize.availableQuantity,
      toastMessage: `Added to cart — ${data.title} · ${color.name}${selectedSize.sizeName ? ` · Size ${selectedSize.sizeName}` : ""}`,
    });
    setAdded(true);
    setPickerOpen(false);
    setSelectedVariantId(null);
    setTimeout(() => setAdded(false), 1600);
  };

  const visibleColors = expanded ? colors : colors.slice(0, MAX_SWATCHES);
  const hiddenCount = colors.length - visibleColors.length;

  return (
    <div
      onClick={openProduct}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openProduct(); }
      }}
      tabIndex={0}
      role="button"
      aria-label={`View details for ${data.title}`}
      className="group cursor-pointer rounded-2xl border border-neutral-200/80 bg-white p-4 space-y-3 relative transition-all duration-300 hover:-translate-y-1 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-950"
    >
      <div className="aspect-square rounded-xl bg-neutral-100 relative overflow-hidden">
        {shownImage ? (
          <Image
            key={shownImage}
            src={shownImage}
            alt={shownColor ? `${data.title} in ${shownColor.name}` : data.title}
            fill
            priority={priority}
            className="object-cover rounded-xl transition-all duration-500 ease-out group-hover:scale-[1.04]"
            sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
          />
        ) : (
          <div className="h-full w-full grid place-items-center text-neutral-400 text-sm">No image</div>
        )}
        {dealBadge && (
          <div className="absolute top-3 right-3 bg-red-600 text-white text-[11px] font-bold px-3 py-1 rounded-full shadow-sm z-10">{dealBadge.label}</div>
        )}
        {outOfStock && (
          <div className="absolute inset-0 bg-white/70 backdrop-blur-[2px] grid place-items-center z-10">
            <span className="bg-neutral-900 text-white text-xs font-medium px-3.5 py-1.5 rounded-full shadow">Out of stock</span>
          </div>
        )}
        {!outOfStock && lowStock && !pickerOpen && (
          <div className="absolute bottom-2.5 left-2.5 bg-amber-500 text-white text-[11px] font-semibold px-2.5 py-0.5 rounded-full shadow-sm z-10">Low stock</div>
        )}

        {/* Size picker overlay ON the image (quick-add) */}
        {pickerOpen && color && (
          <div
            onClick={(e) => e.stopPropagation()}
            className={`absolute inset-x-2 bottom-2 z-20 rounded-xl bg-white/90 backdrop-blur px-3 py-2.5 shadow ${shake ? "animate-[shake_0.4s_ease-in-out] ring-2 ring-orange-500" : ""}`}
          >
            <p className="text-[11px] font-semibold text-neutral-700 mb-1.5">
              {selectedSize ? `${color.name} · Size ${selectedSize.sizeName ?? ""} — tap Add` : `Choose size · ${color.name}`}
            </p>
            <div className="flex flex-wrap gap-1.5">
              {color.sizes.map((s) => (
                <button
                  key={s.variantId}
                  type="button"
                  disabled={!s.inStock}
                  onClick={(e) => { e.stopPropagation(); setSelectedVariantId(s.variantId); }}
                  className={`min-w-[38px] rounded-lg border px-2 py-1.5 text-xs font-semibold transition ${
                    selectedVariantId === s.variantId
                      ? "bg-neutral-900 text-white border-neutral-900"
                      : "bg-white text-neutral-900 border-neutral-300 hover:border-neutral-900"
                  } ${!s.inStock ? "cursor-not-allowed line-through opacity-40" : ""}`}
                >
                  {s.sizeName ?? "One size"}
                </button>
              ))}
            </div>
          </div>
        )}
        <style jsx>{`@keyframes shake { 0%,100%{transform:translateX(0)} 25%{transform:translateX(-4px)} 75%{transform:translateX(4px)} }`}</style>
      </div>

      <div className="space-y-1">
        <p className="text-xs font-semibold uppercase tracking-wider text-neutral-400">{titleCase(data.category)}</p>
        <h3 className="font-bold text-base text-neutral-900 line-clamp-1 group-hover:text-black transition-colors">{data.title}</h3>
      </div>

      {/* Colour icons BELOW image; fixed-height row keeps card footprint */}
      {colors.length > 0 && (
        <div className="flex h-7 items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
          {visibleColors.map((c) => {
            const i = colors.indexOf(c);
            const active = i === selectedColor;
            return (
              <button
                key={c.name}
                type="button"
                title={c.name}
                aria-label={`Colour ${c.name}${c.inStock ? "" : " (out of stock)"}`}
                aria-pressed={active}
                disabled={!c.inStock}
                onMouseEnter={() => { if (window.matchMedia("(hover: hover) and (pointer: fine)").matches) setPreviewColor(i); }}
                onMouseLeave={() => setPreviewColor(null)}
                onFocus={() => setPreviewColor(i)}
                onBlur={() => setPreviewColor(null)}
                onClick={(e) => { e.stopPropagation(); pickColor(i); }}
                className={`relative h-6 w-6 shrink-0 overflow-hidden rounded-full border transition ${
                  active ? "ring-2 ring-orange-600 ring-offset-1 border-transparent" : "border-neutral-300 hover:border-neutral-900"
                } ${!c.inStock ? "cursor-not-allowed opacity-40 after:absolute after:inset-0 after:bg-[linear-gradient(to_top_right,transparent_46%,#999_46%,#999_54%,transparent_54%)]" : ""}`}
                style={c.image ? undefined : { backgroundColor: c.hex ?? "#e5e5e5" }}
              >
                {c.image && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={c.image} alt="" className="h-full w-full object-cover" loading="lazy" />
                )}
              </button>
            );
          })}
          {hiddenCount > 0 && (
            <button type="button" onClick={(e) => { e.stopPropagation(); setExpanded(true); }} className="text-[11px] font-semibold text-neutral-500 hover:text-neutral-900">
              +{hiddenCount} more
            </button>
          )}
          <span className="ml-1 truncate text-[11px] font-medium capitalize text-neutral-500">
            {(shownColor ?? color)?.name}
          </span>
        </div>
      )}

      <div className="flex items-center justify-between pt-0.5">
        {hasRange && !pickerOpen ? (
          <div className="font-bold text-neutral-900 text-base">
            {formatCurrency(data.priceRange.min)} – {formatCurrency(data.priceRange.max)}
          </div>
        ) : data.onSale ? (
          <div className="font-bold flex items-center gap-2 text-base">
            <span className="text-red-600 font-bold">{formatCurrency(selectedSize?.effectivePrice ?? data.effectivePrice)}</span>
            <span className="text-neutral-400 line-through text-xs font-normal">{formatCurrency(data.price)}</span>
          </div>
        ) : (
          <div className="font-bold text-neutral-900 text-base">{formatCurrency(selectedSize?.effectivePrice ?? data.effectivePrice)}</div>
        )}
        <button
          type="button"
          onClick={onPlus}
          disabled={outOfStock}
          aria-label={pickerOpen ? (selectedSize ? "Add to cart" : "Choose a size first") : "Quick add — choose size"}
          className={`flex h-9 shrink-0 items-center justify-center gap-1 rounded-full text-white shadow transition ${
            added ? "w-9 bg-green-600" : pickerOpen && selectedSize ? "bg-orange-600 px-3 text-xs font-bold" : "w-9 bg-neutral-900 hover:bg-neutral-700"
          } ${outOfStock ? "cursor-not-allowed opacity-40" : ""}`}
        >
          {added ? <Check size={16} /> : pickerOpen && selectedSize ? <>Add <Check size={14} /></> : <Plus size={18} />}
        </button>
      </div>
    </div>
  );
};

export default ProductCard;
