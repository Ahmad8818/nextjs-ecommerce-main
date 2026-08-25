"use client";

import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import axios from "axios";
import { Check, CreditCard, Loader2, Wallet, ShieldCheck, QrCode } from "lucide-react";
import { Input } from "@/components/ui/input";
import QrPaymentDialog from "./qr-payment-dialog";

/**
 * Payment step of checkout. Lists only ENABLED, admin-managed methods
 * (from /api/payment-methods — gateway secrets already stripped server-side).
 * Stripe is a hosted redirect; manual methods (Bank/JazzCash/Easypaisa) show
 * account details and collect payer name + phone (required) up front.
 */

type MethodType = "STRIPE" | "JAZZCASH" | "EASYPAISA" | "BANK_TRANSFER";

interface PublicPaymentMethod {
  id: string;
  name: string;
  type: MethodType;
  logoUrl: string | null;
  qrUrl: string | null;
  accountTitle: string | null;
  accountNumber: string | null;
  instructions: string | null;
  sortOrder: number;
}

export interface PaymentSelection {
  methodId: string | null;
  type: MethodType | null;
  isManual: boolean;
  payerName: string;
  payerPhone: string;
  reference: string;
  complete: boolean;
}

const METHODS_KEY = ["payment-methods"] as const;

const hasPaymentQr = (m: PublicPaymentMethod | null | undefined): boolean => {
  return !!(m && m.qrUrl && m.qrUrl.trim() !== "");
};

export default function PaymentStep({
  onChange,
  amount,
}: {
  onChange: (selection: PaymentSelection) => void;
  amount?: string;
}) {
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: METHODS_KEY,
    queryFn: async () => {
      const res = await axios.get<PublicPaymentMethod[]>("/api/payment-methods");
      return res.data;
    },
  });

  const methods = useMemo(() => data ?? [], [data]);
  const [methodId, setMethodId] = useState<string | null>(null);
  const [payerName, setPayerName] = useState("");
  const [payerPhone, setPayerPhone] = useState("");
  const [reference, setReference] = useState("");
  const [isQrOpen, setIsQrOpen] = useState(false);

  useEffect(() => {
    if (!isLoading && methods.length > 0) {
      setMethodId((prev) => prev ?? methods[0].id);
    }
  }, [isLoading, methods]);

  const selected = methods.find((m) => m.id === methodId) || null;
  const isManual = selected ? selected.type !== "STRIPE" : false;

  useEffect(() => {
    const complete = selected
      ? isManual
        ? payerName.trim().length > 0 && payerPhone.trim().length >= 7
        : true
      : false;
    onChange({
      methodId: selected?.id ?? null,
      type: selected?.type ?? null,
      isManual,
      payerName: payerName.trim(),
      payerPhone: payerPhone.trim(),
      reference: reference.trim(),
      complete,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected, isManual, payerName, payerPhone, reference]);

  return (
    <section className="rounded-2xl border border-neutral-200/80 bg-white p-6 shadow-card space-y-4">
      <div className="flex items-center gap-2.5 border-b border-neutral-100 pb-4">
        <div className="p-2 rounded-xl bg-neutral-100 text-neutral-900">
          <Wallet className="h-5 w-5" />
        </div>
        <div>
          <h2 className="text-lg font-bold text-neutral-900">2. Payment Option</h2>
          <p className="text-xs text-neutral-500">Choose your preferred checkout payment option</p>
        </div>
      </div>

      {isLoading ? (
        <div className="flex items-center gap-2 py-6 text-sm text-neutral-500">
          <Loader2 className="h-4 w-4 animate-spin text-neutral-900" /> Loading payment options…
        </div>
      ) : isError ? (
        <div className="flex items-center justify-between rounded-xl bg-red-50 p-4 text-sm text-red-600 border border-red-200">
          <span>Could not load payment methods.</span>
          <button className="font-semibold underline" onClick={() => refetch()}>
            Retry
          </button>
        </div>
      ) : methods.length === 0 ? (
        <p className="py-6 text-sm text-neutral-500">
          No payment methods are available right now. Please check back shortly.
        </p>
      ) : (
        <div className="space-y-3">
          {methods.map((m) => {
            const active = methodId === m.id;
            const hasQr = hasPaymentQr(m);
            return (
              <div
                key={m.id}
                className={`rounded-xl border transition-all duration-150 overflow-hidden ${
                  active
                    ? "border-neutral-900 bg-neutral-50/40 ring-1 ring-neutral-900 shadow-sm"
                    : "border-neutral-200 hover:border-neutral-300 bg-white"
                }`}
              >
                <button
                  type="button"
                  onClick={() => setMethodId(m.id)}
                  className="flex w-full items-center gap-3.5 p-4 text-left font-semibold text-neutral-900"
                >
                  <span
                    className={`flex h-4 w-4 flex-shrink-0 items-center justify-center rounded-full border transition-all ${
                      active ? "border-neutral-900 bg-neutral-900" : "border-neutral-300"
                    }`}
                  >
                    {active && <Check className="h-3 w-3 text-white" />}
                  </span>
                  {m.type === "STRIPE" ? (
                    <CreditCard className="h-4 w-4 text-neutral-700" />
                  ) : (
                    <Wallet className="h-4 w-4 text-neutral-700" />
                  )}
                  <span className="text-sm flex-1">{m.name}</span>
                  {hasQr && (
                    <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full bg-neutral-100 text-neutral-600 border border-neutral-200/60">
                      QR Code
                    </span>
                  )}
                </button>

                {active && (
                  <div className="border-t border-neutral-200/60 px-4 pb-5 pt-4 bg-white space-y-4 animate-fade-in">
                    {m.instructions && (
                      <p className="text-xs sm:text-sm text-neutral-600 leading-relaxed">{m.instructions}</p>
                    )}

                    {isManual && (
                      <>
                        {(m.accountTitle || m.accountNumber) && (
                          <div className="rounded-xl bg-neutral-50 border border-neutral-200/80 p-3.5 text-xs sm:text-sm space-y-1">
                            {m.accountTitle && (
                              <p className="text-neutral-800">
                                <span className="font-semibold text-neutral-500">Account Title: </span>
                                {m.accountTitle}
                              </p>
                            )}
                            {m.accountNumber && (
                              <p className="text-neutral-800 font-mono">
                                <span className="font-sans font-semibold text-neutral-500">Account / IBAN: </span>
                                {m.accountNumber}
                              </p>
                            )}
                          </div>
                        )}

                        {hasQr && (
                          <div className="pt-1">
                            <button
                              type="button"
                              onClick={() => setIsQrOpen(true)}
                              className="inline-flex items-center gap-2 rounded-xl bg-neutral-900 px-4 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-neutral-800 transition-colors"
                            >
                              <QrCode className="h-4 w-4" />
                              Pay with QR
                            </button>
                          </div>
                        )}

                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 pt-1">
                          <div>
                            <label className="mb-1 block text-xs font-semibold text-neutral-700">
                              Payer Name *
                            </label>
                            <Input
                              value={payerName}
                              onChange={(e) => setPayerName(e.target.value)}
                              placeholder="Name on payment account"
                            />
                          </div>
                          <div>
                            <label className="mb-1 block text-xs font-semibold text-neutral-700">
                              Payer Phone Number *
                            </label>
                            <Input
                              value={payerPhone}
                              onChange={(e) => setPayerPhone(e.target.value)}
                              placeholder="03xx-xxxxxxx"
                            />
                          </div>
                          <div className="sm:col-span-2">
                            <label className="mb-1 block text-xs font-semibold text-neutral-700">
                              Reference / Transaction ID (optional)
                            </label>
                            <Input
                              value={reference}
                              onChange={(e) => setReference(e.target.value)}
                              placeholder="Transaction receipt number"
                            />
                          </div>
                        </div>
                        <p className="text-xs text-neutral-500 flex items-center gap-1.5">
                          <ShieldCheck size={14} className="text-neutral-700" />
                          You can upload your transfer receipt after placing the order.
                        </p>
                      </>
                    )}

                    {!isManual && (
                      <p className="text-xs text-neutral-500">
                        You will be redirected to Stripe hosted checkout to safely complete payment.
                      </p>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {selected && hasPaymentQr(selected) && (
        <QrPaymentDialog
          isOpen={isQrOpen}
          onClose={() => setIsQrOpen(false)}
          paymentMethod={selected}
          amount={amount}
        />
      )}
    </section>
  );
}

