"use client";

import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import axios from "axios";
import { Check, CreditCard, Loader2, Wallet } from "lucide-react";
import { Input } from "@/components/ui/input";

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

export default function PaymentStep({
  onChange,
}: {
  onChange: (selection: PaymentSelection) => void;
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
    <section className="rounded-lg border border-neutral-200 bg-white p-5">
      <div className="mb-4 flex items-center gap-2">
        <Wallet className="h-5 w-5 text-neutral-700" />
        <h2 className="text-base font-semibold text-neutral-900">Payment method</h2>
      </div>

      {isLoading ? (
        <div className="flex items-center gap-2 py-6 text-sm text-neutral-500">
          <Loader2 className="h-4 w-4 animate-spin" /> Loading payment options…
        </div>
      ) : isError ? (
        <div className="flex items-center justify-between rounded-md bg-red-50 px-3 py-2 text-sm text-red-600">
          <span>Could not load payment methods.</span>
          <button className="font-medium underline" onClick={() => refetch()}>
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
            return (
              <div
                key={m.id}
                className={`rounded-md border transition-colors ${
                  active ? "border-neutral-900 ring-1 ring-neutral-900" : "border-neutral-200"
                }`}
              >
                <button
                  type="button"
                  onClick={() => setMethodId(m.id)}
                  className="flex w-full items-center gap-3 p-3 text-left"
                >
                  <span
                    className={`flex h-4 w-4 flex-shrink-0 items-center justify-center rounded-full border ${
                      active ? "border-neutral-900 bg-neutral-900" : "border-neutral-300"
                    }`}
                  >
                    {active && <Check className="h-3 w-3 text-white" />}
                  </span>
                  {m.type === "STRIPE" ? (
                    <CreditCard className="h-4 w-4 text-neutral-500" />
                  ) : (
                    <Wallet className="h-4 w-4 text-neutral-500" />
                  )}
                  <span className="text-sm font-medium text-neutral-900">{m.name}</span>
                </button>

                {active && (
                  <div className="border-t border-neutral-100 px-3 pb-4 pt-3">
                    {m.instructions && (
                      <p className="text-sm text-neutral-600">{m.instructions}</p>
                    )}

                    {isManual && (
                      <>
                        {(m.accountTitle || m.accountNumber) && (
                          <div className="mt-3 rounded-md bg-neutral-50 p-3 text-sm">
                            {m.accountTitle && (
                              <p className="text-neutral-700">
                                <span className="text-neutral-500">Account title: </span>
                                {m.accountTitle}
                              </p>
                            )}
                            {m.accountNumber && (
                              <p className="text-neutral-700">
                                <span className="text-neutral-500">Account #: </span>
                                {m.accountNumber}
                              </p>
                            )}
                          </div>
                        )}
                        {m.qrUrl && (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={m.qrUrl}
                            alt={`${m.name} QR`}
                            className="mt-3 h-32 w-32 rounded border object-contain"
                          />
                        )}

                        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                          <div className="sm:col-span-1">
                            <label className="mb-1 block text-xs font-medium text-neutral-600">
                              Payer name
                            </label>
                            <Input
                              value={payerName}
                              onChange={(e) => setPayerName(e.target.value)}
                              placeholder="Name on the payment"
                            />
                          </div>
                          <div className="sm:col-span-1">
                            <label className="mb-1 block text-xs font-medium text-neutral-600">
                              Payer phone / account
                            </label>
                            <Input
                              value={payerPhone}
                              onChange={(e) => setPayerPhone(e.target.value)}
                              placeholder="03xx-xxxxxxx"
                            />
                          </div>
                          <div className="sm:col-span-2">
                            <label className="mb-1 block text-xs font-medium text-neutral-600">
                              Reference / transaction ID (optional)
                            </label>
                            <Input
                              value={reference}
                              onChange={(e) => setReference(e.target.value)}
                            />
                          </div>
                        </div>
                        <p className="mt-2 text-xs text-neutral-500">
                          You can upload your receipt after placing the order. Payments are
                          verified manually before dispatch.
                        </p>
                      </>
                    )}

                    {!isManual && (
                      <p className="mt-1 text-xs text-neutral-500">
                        You&apos;ll be redirected to a secure page to complete payment.
                      </p>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
