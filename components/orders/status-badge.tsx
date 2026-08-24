import { statusLabel, type OrderStatus } from "./types";

/** Colour treatment per order status (Tailwind classes). */
const TONE: Record<OrderStatus, string> = {
  PENDING: "bg-amber-50 text-amber-700 ring-amber-200",
  PAYMENT_PENDING: "bg-amber-50 text-amber-700 ring-amber-200",
  PAYMENT_VERIFIED: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  CONFIRMED: "bg-blue-50 text-blue-700 ring-blue-200",
  PROCESSING: "bg-blue-50 text-blue-700 ring-blue-200",
  PACKED: "bg-indigo-50 text-indigo-700 ring-indigo-200",
  SHIPPED: "bg-indigo-50 text-indigo-700 ring-indigo-200",
  OUT_FOR_DELIVERY: "bg-indigo-50 text-indigo-700 ring-indigo-200",
  DELIVERED: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  CANCELLED: "bg-red-50 text-red-700 ring-red-200",
  PAYMENT_FAILED: "bg-red-50 text-red-700 ring-red-200",
  RETURN_REQUESTED: "bg-amber-50 text-amber-700 ring-amber-200",
  RETURN_APPROVED: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  RETURN_REJECTED: "bg-red-50 text-red-700 ring-red-200",
  REFUNDED: "bg-neutral-100 text-neutral-600 ring-neutral-200",
};

export default function StatusBadge({
  status,
  className = "",
}: {
  status: OrderStatus | string | null;
  className?: string;
}) {
  const s = (status || "PENDING") as OrderStatus;
  const tone = TONE[s] ?? "bg-neutral-100 text-neutral-600 ring-neutral-200";
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${tone} ${className}`}
    >
      {statusLabel(s)}
    </span>
  );
}
