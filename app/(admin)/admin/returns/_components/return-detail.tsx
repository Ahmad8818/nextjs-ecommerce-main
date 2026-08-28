"use client";

import { useQuery } from "@tanstack/react-query";
import axios from "axios";
import Link from "next/link";
import { ArrowLeft, ExternalLink, Loader2, MapPin, Package, RefreshCw, ShieldAlert, User } from "lucide-react";
import { Button } from "@/components/ui/button";
import AdminBadge from "@/components/admin/ui/admin-badge";
import { formatCurrency } from "@/lib/currency";
import formatDate from "@/app/utils/formateDate";

type ReturnDetailData = {
  id: string;
  orderId: string;
  reason: string;
  note: string | null;
  imageUrl: string | null;
  status: string;
  requestedAt: string;
  user: { id: string; name: string | null; email: string; phone: string | null } | null;
  order: {
    id: string;
    orderNumber: string | null;
    orderStatus: string | null;
    paymentStatus: string | null;
    totalAmount: number | null;
    currency: string | null;
    customerName: string | null;
    customerEmail: string | null;
    customerPhone: string | null;
    shippingAddress: Record<string, string> | null;
    orderItems: Array<{
      id: string;
      productName: string;
      image: string | null;
      size: string | null;
      color: string | null;
      sku: string | null;
      unitPrice: number | null;
      quantity: number | null;
      subtotal: number | null;
    }>;
    payment: { method: string; status: string; payerName: string | null; payerPhone: string | null } | null;
  } | null;
};

const badgeVariant = (status: string): "warning" | "info" | "danger" | "success" | "neutral" => {
  if (status === "REQUESTED") return "warning";
  if (status === "APPROVED") return "info";
  if (status === "REJECTED") return "danger";
  if (status === "REFUNDED") return "success";
  return "neutral";
};

export default function ReturnDetail({ id }: { id: string }) {
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["admin", "return", id],
    queryFn: async () => (await axios.get<ReturnDetailData>(`/api/admin/returns/${id}`)).data,
  });

  if (isLoading) {
    return <div className="flex min-h-[40vh] items-center justify-center rounded-2xl border bg-white"><Loader2 className="h-7 w-7 animate-spin" /></div>;
  }

  if (isError || !data) {
    return (
      <div className="flex flex-col items-center gap-4 rounded-2xl border border-red-200 bg-red-50/50 py-14 text-center">
        <ShieldAlert size={36} className="text-red-400" />
        <p className="text-sm font-semibold text-red-900">We couldn&apos;t load this return request.</p>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => refetch()} className="rounded-full gap-2"><RefreshCw size={14} />Try again</Button>
          <Button asChild className="rounded-full"><Link href="/admin/returns">Back to returns</Link></Button>
        </div>
      </div>
    );
  }

  const order = data.order;
  const address = order?.shippingAddress;
  const phone = data.user?.phone || order?.customerPhone;

  return (
    <div className="space-y-6">
      <Link href="/admin/returns" className="inline-flex items-center gap-1.5 text-sm font-semibold text-neutral-500 hover:text-neutral-900">
        <ArrowLeft size={16} /> Back to Returns
      </Link>

      <div className="rounded-2xl border border-amber-200 bg-amber-50/60 p-6 shadow-subtle">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-amber-700">Return request</p>
            <h1 className="mt-1 text-xl font-extrabold text-neutral-900">{order?.orderNumber || data.orderId}</h1>
            <p className="mt-1 text-sm text-neutral-500">Requested {formatDate(data.requestedAt)}</p>
          </div>
          <AdminBadge variant={badgeVariant(data.status)}>{data.status}</AdminBadge>
        </div>
        <div className="mt-5 border-t border-amber-200/70 pt-4 space-y-2">
          <h2 className="text-sm font-extrabold text-neutral-900">Customer reason</h2>
          <p className="whitespace-pre-wrap text-sm leading-relaxed text-neutral-700">{data.reason}</p>
          {data.note && <p className="whitespace-pre-wrap text-sm leading-relaxed text-neutral-600"><strong>Note:</strong> {data.note}</p>}
          {data.imageUrl && <a href={data.imageUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-sm font-semibold text-sky-700 hover:underline">View return image <ExternalLink size={13} /></a>}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <section className="rounded-2xl border border-neutral-200/80 bg-white shadow-card overflow-hidden">
            <div className="flex items-center gap-2.5 border-b border-neutral-100 px-6 py-4"><Package size={16} className="text-neutral-500" /><h2 className="text-sm font-extrabold uppercase tracking-wider text-neutral-700">Returned order items</h2></div>
            <ul className="divide-y divide-neutral-100">
              {order?.orderItems.map((item) => (
                <li key={item.id} className="flex gap-4 px-6 py-4">
                  <div className="h-16 w-16 shrink-0 overflow-hidden rounded-xl border bg-neutral-50">
                    {item.image ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={item.image} alt={item.productName} className="h-full w-full object-cover" />
                    ) : null}
                  </div>
                  <div className="min-w-0 flex-1"><p className="font-bold text-neutral-900">{item.productName}</p><p className="mt-1 text-xs text-neutral-500">{[item.size, item.color].filter(Boolean).join(" / ") || "—"}{item.sku ? ` · SKU: ${item.sku}` : ""}</p><p className="mt-1 text-xs text-neutral-500">{item.unitPrice != null ? formatCurrency(item.unitPrice) : "—"} × {item.quantity ?? 1}</p></div>
                  <p className="font-extrabold text-neutral-900">{item.subtotal != null ? formatCurrency(item.subtotal) : "—"}</p>
                </li>
              ))}
            </ul>
          </section>

          <section className="rounded-2xl border border-neutral-200/80 bg-white p-6 shadow-card">
            <div className="flex items-center justify-between"><span className="text-sm text-neutral-500">Order total</span><strong className="text-lg text-neutral-900">{order?.totalAmount != null ? formatCurrency(order.totalAmount) : "—"}</strong></div>
            <Link href={`/admin/orders/${data.orderId}`} className="mt-4 inline-flex items-center gap-1.5 text-sm font-bold text-sky-700 hover:underline">Open full order details <ExternalLink size={14} /></Link>
          </section>
        </div>

        <aside className="space-y-6">
          <section className="rounded-2xl border border-neutral-200/80 bg-white p-5 shadow-card"><div className="mb-3 flex items-center gap-2"><User size={16} className="text-neutral-500" /><h2 className="text-sm font-extrabold uppercase tracking-wider text-neutral-700">Customer</h2></div><p className="font-bold text-neutral-900">{data.user?.name || order?.customerName || "—"}</p><p className="text-sm text-neutral-600">{data.user?.email || order?.customerEmail || "—"}</p><p className="text-sm text-neutral-600">{phone || "No phone number"}</p></section>
          {address && <section className="rounded-2xl border border-neutral-200/80 bg-white p-5 shadow-card"><div className="mb-3 flex items-center gap-2"><MapPin size={16} className="text-neutral-500" /><h2 className="text-sm font-extrabold uppercase tracking-wider text-neutral-700">Shipping address</h2></div><p className="font-bold text-neutral-900">{address.fullName || order?.customerName || "—"}</p><p className="text-sm leading-relaxed text-neutral-600">{[address.addressLine, address.area, address.city, address.postalCode, address.country].filter(Boolean).join(", ")}</p><p className="text-sm text-neutral-600">{address.phone || phone || "No phone number"}</p></section>}
          {order?.payment && <section className="rounded-2xl border border-neutral-200/80 bg-white p-5 shadow-card"><h2 className="text-sm font-extrabold uppercase tracking-wider text-neutral-700">Payment</h2><p className="mt-3 text-sm text-neutral-600">Method: <strong>{order.payment.method}</strong></p><p className="text-sm text-neutral-600">Status: <strong>{order.payment.status}</strong></p>{order.payment.payerPhone && <p className="text-sm text-neutral-600">Payer phone: <strong>{order.payment.payerPhone}</strong></p>}</section>}
        </aside>
      </div>
    </div>
  );
}
