import { create } from "zustand";
import { toast } from "react-hot-toast";
import { persist, createJSONStorage } from "zustand/middleware";

/**
 * Variant-aware cart (Phase 2). A line is keyed by product + variant so the
 * same product in different size/color is tracked independently. Prices stored
 * here are a client-side snapshot for display only — checkout (Phase 3)
 * re-computes authoritative totals server-side (Security Rules).
 */
export interface CartLine {
  key: string; // `${productId}:${variantId}`
  productId: string;
  variantId: string;
  title: string;
  image: string | null;
  category: string;
  sku: string;
  sizeName: string | null;
  color: string | null;
  unitPrice: number; // effective price at add time
  quantity: number;
  availableStock: number; // cap for quantity increments
}

export interface AddToCartArgs {
  productId: string;
  variantId: string;
  title: string;
  image: string | null;
  category: string;
  sku: string;
  sizeName?: string | null;
  color?: string | null;
  unitPrice: number;
  availableStock: number;
  quantity?: number;
  toastMessage?: string;
}

interface CartStore {
  items: CartLine[];
  addItem: (data: AddToCartArgs) => void;
  increment: (key: string) => void;
  decrement: (key: string) => void;
  removeLine: (key: string) => void;
  clear: () => void;
}

const lineKey = (productId: string, variantId: string) => `${productId}:${variantId}`;

const useCart = create(
  persist<CartStore>(
    (set, get) => ({
      items: [],

      addItem: (data: AddToCartArgs) => {
        const key = lineKey(data.productId, data.variantId);
        const currentItems = get().items;
        const idx = currentItems.findIndex((item) => item.key === key);
        const addQty = data.quantity && data.quantity > 0 ? data.quantity : 1;

        if (idx !== -1) {
          const existing = currentItems[idx];
          const nextQty = Math.min(existing.quantity + addQty, data.availableStock);
          if (nextQty === existing.quantity) {
            toast.error("No more stock available for this item.");
            return;
          }
          const updated = [...currentItems];
          updated[idx] = {
            ...existing,
            quantity: nextQty,
            unitPrice: data.unitPrice,
            availableStock: data.availableStock,
          };
          set({ items: updated });
          toast.success(data.toastMessage ?? "Cart updated.");
          return;
        }

        if (data.availableStock <= 0) {
          toast.error("This item is out of stock.");
          return;
        }

        set({
          items: [
            ...currentItems,
            {
              key,
              productId: data.productId,
              variantId: data.variantId,
              title: data.title,
              image: data.image,
              category: data.category,
              sku: data.sku,
              sizeName: data.sizeName ?? null,
              color: data.color ?? null,
              unitPrice: data.unitPrice,
              quantity: Math.min(addQty, data.availableStock),
              availableStock: data.availableStock,
            },
          ],
        });
        toast.success(data.toastMessage ?? "Item added to cart.");
      },

      increment: (key: string) => {
        const currentItems = get().items;
        const idx = currentItems.findIndex((item) => item.key === key);
        if (idx === -1) return;
        const existing = currentItems[idx];
        if (existing.quantity >= existing.availableStock) {
          toast.error("No more stock available for this item.");
          return;
        }
        const updated = [...currentItems];
        updated[idx] = { ...existing, quantity: existing.quantity + 1 };
        set({ items: updated });
      },

      decrement: (key: string) => {
        const currentItems = get().items;
        const idx = currentItems.findIndex((item) => item.key === key);
        if (idx === -1) return;
        const existing = currentItems[idx];
        const updated = [...currentItems];
        if (existing.quantity > 1) {
          updated[idx] = { ...existing, quantity: existing.quantity - 1 };
        } else {
          updated.splice(idx, 1);
        }
        set({ items: updated });
      },

      removeLine: (key: string) => {
        set({ items: get().items.filter((item) => item.key !== key) });
        toast.success("Item removed from cart.");
      },

      clear: () => set({ items: [] }),
    }),
    {
      name: "cart-storage-v2",
      storage: createJSONStorage(() => localStorage),
    }
  )
);

export default useCart;
