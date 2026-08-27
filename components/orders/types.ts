/** Client-side shapes for orders returned by the /api/account/orders* routes. */

export type OrderStatus =
  | "PENDING"
  | "PAYMENT_PENDING"
  | "PAYMENT_VERIFIED"
  | "CONFIRMED"
  | "PROCESSING"
  | "PACKED"
  | "SHIPPED"
  | "OUT_FOR_DELIVERY"
  | "DELIVERED"
  | "CANCELLED"
  | "PAYMENT_FAILED"
  | "RETURN_REQUESTED"
  | "RETURN_APPROVED"
  | "RETURN_REJECTED"
  | "REFUNDED";

export type PaymentStatus =
  | "PENDING"
  | "SUBMITTED"
  | "VERIFIED"
  | "REJECTED"
  | "PAID"
  | "FAILED"
  | "REFUNDED";

export type MethodType = "COD" | "JAZZCASH" | "EASYPAISA" | "BANK_TRANSFER";

export interface ClientOrderItem {
  id: string;
  productName: string;
  sku: string | null;
  size: string | null;
  color: string | null;
  unitPrice: number | null;
  quantity: number | null;
  subtotal: number | null;
  image: string | null;
}

export interface ClientPayment {
  id: string;
  method: MethodType;
  status: PaymentStatus;
  amount: number;
  currency: string;
  reference: string | null;
  payerName: string | null;
  payerPhone: string | null;
  proofUrl: string | null;
}

export interface ClientStatusHistory {
  id: string;
  status: OrderStatus;
  message: string | null;
  changedBy: string | null;
  createdAt: string;
}

export interface ClientReturnRequest {
  id: string;
  status: string;
  reason: string;
  note: string | null;
  imageUrl?: string | null;
  createdAt: string;
}

export interface ClientAddressSnapshot {
  fullName?: string;
  phone?: string;
  country?: string;
  city?: string;
  area?: string | null;
  addressLine?: string;
  postalCode?: string | null;
}

export interface ClientOrder {
  id: string;
  orderNumber: string | null;
  totalAmount: number | null;
  subtotal: number | null;
  discountAmount: number | null;
  deliveryCharge: number | null;
  currency: string | null;
  orderStatus: OrderStatus | null;
  paymentStatus: PaymentStatus | null;
  paymentMethodType: MethodType | null;
  customerName: string | null;
  customerEmail: string | null;
  customerPhone: string | null;
  shippingAddress: ClientAddressSnapshot | null;
  createdAt: string;
  orderItems: ClientOrderItem[];
  payment: ClientPayment | null;
  statusHistory?: ClientStatusHistory[];
  returnRequest?: ClientReturnRequest | null;
}

/** Human-readable label for a status enum value. */
export function statusLabel(status: string): string {
  if (status === "COD") return "Cash on Delivery";
  return status
    .toLowerCase()
    .split("_")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}
