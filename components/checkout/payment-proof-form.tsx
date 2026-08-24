"use client";

import { useRef, useState } from "react";
import axios from "axios";
import toast from "react-hot-toast";
import { Loader2, Upload } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { apiErrorMessage } from "@/lib/api-error";

/**
 * Manual-payment proof form (Bank / JazzCash / Easypaisa). Payer name + phone
 * are required; reference + receipt image are optional. Posts multipart to
 * /api/orders/[id]/payment-proof (server validates the image + uploads to
 * Cloudinary). Ownership is enforced server-side.
 */
export default function PaymentProofForm({
  orderId,
  defaultName = "",
  defaultPhone = "",
  onSubmitted,
}: {
  orderId: string;
  defaultName?: string;
  defaultPhone?: string;
  onSubmitted?: () => void;
}) {
  const [payerName, setPayerName] = useState(defaultName);
  const [payerPhone, setPayerPhone] = useState(defaultPhone);
  const [reference, setReference] = useState("");
  const [fileName, setFileName] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payerName.trim() || payerPhone.trim().length < 7) {
      toast.error("Enter the payer name and phone.");
      return;
    }
    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append("payerName", payerName.trim());
      fd.append("payerPhone", payerPhone.trim());
      if (reference.trim()) fd.append("reference", reference.trim());
      const file = fileRef.current?.files?.[0];
      if (file) fd.append("file", file);

      await axios.post(`/api/orders/${orderId}/payment-proof`, fd);
      toast.success("Payment details submitted. We'll verify shortly.");
      setDone(true);
      onSubmitted?.();
    } catch (err) {
      toast.error(apiErrorMessage(err, "Could not submit payment details"));
    } finally {
      setSubmitting(false);
    }
  };

  if (done) {
    return (
      <div className="rounded-md bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
        Thank you — your payment is pending verification. You&apos;ll be updated once it&apos;s
        confirmed.
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-3">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-xs font-medium text-neutral-600">Payer name</label>
          <Input value={payerName} onChange={(e) => setPayerName(e.target.value)} required />
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-neutral-600">
            Payer phone / account
          </label>
          <Input value={payerPhone} onChange={(e) => setPayerPhone(e.target.value)} required />
        </div>
      </div>
      <div>
        <label className="mb-1 block text-xs font-medium text-neutral-600">
          Reference / transaction ID (optional)
        </label>
        <Input value={reference} onChange={(e) => setReference(e.target.value)} />
      </div>
      <div>
        <label className="mb-1 block text-xs font-medium text-neutral-600">
          Receipt image (optional)
        </label>
        <label className="flex cursor-pointer items-center gap-2 rounded-md border border-dashed border-neutral-300 px-3 py-2 text-sm text-neutral-600 hover:border-neutral-400">
          <Upload className="h-4 w-4" />
          {fileName || "Choose an image"}
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => setFileName(e.target.files?.[0]?.name ?? "")}
          />
        </label>
      </div>
      <Button type="submit" disabled={submitting} className="w-full sm:w-auto">
        {submitting ? (
          <span className="flex items-center gap-2">
            <Loader2 className="h-4 w-4 animate-spin" /> Submitting…
          </span>
        ) : (
          "Submit payment details"
        )}
      </Button>
    </form>
  );
}
