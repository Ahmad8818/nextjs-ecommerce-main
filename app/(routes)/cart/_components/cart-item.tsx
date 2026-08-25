import Image from "next/image";

import useCart, { type CartLine } from "@/hooks/use-cart";
import { formatCurrency } from "@/lib/currency";
import CloseIcon from "@mui/icons-material/Close";
import AddIcon from "@mui/icons-material/Add";
import RemoveIcon from "@mui/icons-material/Remove";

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
    <li className="flex py-6 border-b">
      <div className="relative h-24 w-24 rounded-md overflow-hidden sm:h-48 sm:w-48 bg-neutral-100">
        {data.image ? (
          <Image
            fill
            src={data.image}
            alt={data.title}
            className="object-cover object-center"
            sizes="(max-width: 640px) 96px, 192px"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-xs text-neutral-400">
            No image
          </div>
        )}
      </div>
      <div className="relative ml-4 flex flex-1 flex-col justify-between sm:ml-6">
        <div className="absolute z-10 right-0 top-0">
          <button
            aria-label="Remove item"
            onClick={() => cart.removeLine(data.key)}
            className="rounded-full flex items-center justify-center bg-white border shadow-md p-2 hover:scale-110 transition"
          >
            <CloseIcon />
          </button>
        </div>
        <div className="relative pr-9 sm:grid sm:grid-cols-2 sm:gap-x-6 sm:pr-0">
          <div className="flex justify-between">
            <p className="text-lg font-semibold text-black">{data.title}</p>
          </div>

          <div className="mt-1 flex text-sm">
            <p className="text-gray-500">{meta || "—"}</p>
          </div>

          <div className="flex flex-col mt-2 gap-y-3 max-md:flex-row max-md:justify-between max-md:items-center">
            <div>
              <p className="text-lg font-semibold text-gray-900">
                {formatCurrency(lineTotal)}
              </p>
              {data.quantity > 1 && (
                <p className="text-xs text-neutral-500">
                  {formatCurrency(data.unitPrice)} each
                </p>
              )}
            </div>
            <div className="flex max-md:justify-end w-full">
              <div className="border w-28 rounded-3xl p-2 gap-2 flex justify-between items-center">
                <button
                  aria-label="Decrease quantity"
                  onClick={() => cart.decrement(data.key)}
                >
                  <RemoveIcon />
                </button>
                <p>{data.quantity}</p>
                <button
                  aria-label="Increase quantity"
                  onClick={() => cart.increment(data.key)}
                  disabled={atMax}
                  className={atMax ? "cursor-not-allowed text-neutral-300" : ""}
                >
                  <AddIcon />
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </li>
  );
};

export default CartItem;
