import Image from "next/image";
import { X, Plus, Minus } from "lucide-react";

import useCart, { type CartLine } from "@/hooks/use-cart";
import { formatCurrency } from "@/lib/currency";

interface CartItemProps {
  data: CartLine;
}

const CartItem: React.FC<CartItemProps> = ({ data }) => {
  const cart = useCart();

  const meta = [
    data.category
      ? data.category[0].toUpperCase() + data.category.slice(1)
      : null,
    data.sizeName,
    data.color,
  ]
    .filter(Boolean)
    .join(" / ");

  const lineTotal = data.unitPrice * data.quantity;
  const atMax = data.quantity >= data.availableStock;

  return (
    <li className="flex py-6 border-b border-neutral-200/60 last:border-0 gap-4 sm:gap-6">
      {/* Thumbnail */}
      <div className="relative h-24 w-24 sm:h-32 sm:w-32 flex-shrink-0 rounded-2xl overflow-hidden bg-neutral-100 border border-neutral-200/80">
        {data.image ? (
          <Image
            fill
            src={data.image}
            alt={data.title}
            className="object-cover object-center"
            sizes="(max-width: 640px) 96px, 128px"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-xs text-neutral-400">
            No image
          </div>
        )}
      </div>

      {/* Info & Actions */}
      <div className="relative flex flex-1 flex-col justify-between min-w-0">
        <div className="flex items-start justify-between gap-2">
          <div className="space-y-1 min-w-0 pr-6">
            <h3 className="text-base font-bold text-neutral-900 truncate">{data.title}</h3>
            <p className="text-xs font-medium text-neutral-500">{meta || "—"}</p>
          </div>
          <button
            type="button"
            aria-label="Remove item"
            onClick={() => cart.removeLine(data.key)}
            className="p-1.5 rounded-full text-neutral-400 hover:text-neutral-900 hover:bg-neutral-100 transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        <div className="mt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-1 border border-neutral-200 bg-white rounded-full p-1 w-fit shadow-subtle">
            <button
              type="button"
              aria-label="Decrease quantity"
              onClick={() => cart.decrement(data.key)}
              className="h-7 w-7 rounded-full flex items-center justify-center text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900 transition-colors"
            >
              <Minus size={14} />
            </button>
            <span className="w-8 text-center text-xs font-bold text-neutral-900">{data.quantity}</span>
            <button
              type="button"
              aria-label="Increase quantity"
              onClick={() => cart.increment(data.key)}
              disabled={atMax}
              className={`h-7 w-7 rounded-full flex items-center justify-center text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900 transition-colors ${
                atMax ? "opacity-30 cursor-not-allowed hover:bg-transparent" : ""
              }`}
            >
              <Plus size={14} />
            </button>
          </div>

          <div className="text-right sm:text-right">
            <p className="text-base font-extrabold text-neutral-900">
              {formatCurrency(lineTotal)}
            </p>
            {data.quantity > 1 && (
              <p className="text-[11px] text-neutral-500">
                {formatCurrency(data.unitPrice)} each
              </p>
            )}
          </div>
        </div>
      </div>
    </li>
  );
};

export default CartItem;

