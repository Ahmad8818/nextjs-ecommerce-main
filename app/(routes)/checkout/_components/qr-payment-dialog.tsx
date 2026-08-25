"use client";

import * as React from "react";
import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogClose,
} from "@/components/ui/dialog";
import { Copy, Check, QrCode, AlertCircle, Loader2 } from "lucide-react";
import toast from "react-hot-toast";
import { Button } from "@/components/ui/button";

interface PublicPaymentMethod {
  id: string;
  name: string;
  type: "STRIPE" | "JAZZCASH" | "EASYPAISA" | "BANK_TRANSFER";
  logoUrl: string | null;
  qrUrl: string | null;
  accountTitle: string | null;
  accountNumber: string | null;
  instructions: string | null;
  sortOrder: number;
}

interface QrPaymentDialogProps {
  isOpen: boolean;
  onClose: () => void;
  paymentMethod: PublicPaymentMethod;
  amount?: string;
}

export default function QrPaymentDialog({
  isOpen,
  onClose,
  paymentMethod,
  amount,
}: QrPaymentDialogProps) {
  const [imageLoaded, setImageLoaded] = useState(false);
  const [imageError, setImageError] = useState(false);
  const [copiedField, setCopiedField] = useState<string | null>(null);

  const handleCopy = (text: string, fieldId: string, label: string) => {
    if (!text) return;
    navigator.clipboard.writeText(text)
      .then(() => {
        setCopiedField(fieldId);
        toast.success(`${label} copied!`);
        setTimeout(() => setCopiedField(null), 2000);
      })
      .catch(() => {
        toast.error("Failed to copy to clipboard");
      });
  };

  const hasQrImage = !!paymentMethod.qrUrl;

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-[92%] sm:max-w-md bg-white text-neutral-900 border border-neutral-200 shadow-xl rounded-2xl p-6 overflow-y-auto max-h-[90vh]">
        <DialogHeader className="text-center sm:text-center space-y-1">
          <DialogTitle className="text-xl font-bold flex items-center justify-center gap-2">
            <QrCode className="h-5 w-5 text-neutral-900" />
            Pay with QR
          </DialogTitle>
          <DialogDescription className="text-xs text-neutral-500">
            Scan the QR code below or use the account details to complete your payment.
          </DialogDescription>
        </DialogHeader>

        {/* QR Code Section */}
        {hasQrImage ? (
          <div className="flex flex-col items-center justify-center py-4">
            <div className="relative flex items-center justify-center bg-white p-4 rounded-xl border border-neutral-100 shadow-sm w-[240px] h-[240px] sm:w-[280px] sm:h-[280px]">
              {!imageLoaded && !imageError && (
                <div className="absolute inset-0 flex flex-col items-center justify-center bg-neutral-50 rounded-xl gap-2">
                  <Loader2 className="h-8 w-8 animate-spin text-neutral-400" />
                  <span className="text-[11px] font-semibold text-neutral-400 tracking-wide">Loading QR Code...</span>
                </div>
              )}
              {imageError ? (
                <div className="absolute inset-0 flex flex-col items-center justify-center p-4 bg-red-50/50 rounded-xl text-center gap-2">
                  <AlertCircle className="h-8 w-8 text-red-500" />
                  <span className="text-xs font-bold text-red-700">Unable to load QR code</span>
                  <span className="text-[10px] text-red-500 leading-normal">
                    Please use the payment details listed below.
                  </span>
                </div>
              ) : null}
              <img
                src={paymentMethod.qrUrl || ""}
                alt={`${paymentMethod.name} QR Code`}
                onLoad={() => setImageLoaded(true)}
                onError={() => setImageError(true)}
                className={`max-w-full max-h-full object-contain ${
                  imageLoaded && !imageError ? "opacity-100" : "opacity-0"
                }`}
                style={{ contentVisibility: "auto" }}
              />
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center py-6 bg-amber-50/50 border border-amber-200/60 rounded-xl my-2 text-center p-4 gap-2">
            <AlertCircle className="h-6 w-6 text-amber-500" />
            <span className="text-xs font-bold text-amber-800">QR Code Unavailable</span>
            <span className="text-[11px] text-amber-600">Please use the payment details below.</span>
          </div>
        )}

        {/* Amount Section */}
        {amount && (
          <div className="bg-neutral-50 rounded-xl border border-neutral-100 p-4 text-center">
            <p className="text-[11px] font-bold uppercase tracking-wider text-neutral-400">Amount to Pay</p>
            <div className="flex items-center justify-center gap-1.5 mt-1">
              <span className="text-2xl font-black text-neutral-900 tracking-tight">{amount}</span>
              <button
                type="button"
                onClick={() => handleCopy(amount, "amount", "Amount")}
                className="p-1 rounded-lg text-neutral-400 hover:text-neutral-950 hover:bg-neutral-150 transition-colors"
                title="Copy amount"
              >
                {copiedField === "amount" ? (
                  <Check className="h-4 w-4 text-emerald-600" />
                ) : (
                  <Copy className="h-4 w-4" />
                )}
              </button>
            </div>
          </div>
        )}

        {/* Payment details list */}
        <div className="space-y-3.5 pt-2">
          <h4 className="text-xs font-extrabold uppercase tracking-widest text-neutral-500 border-b border-neutral-100 pb-1.5">
            Payment Details
          </h4>

          <div className="space-y-3">
            <PaymentDetailRow
              label="Payment Method"
              value={paymentMethod.name}
            />

            {paymentMethod.accountTitle && (
              <PaymentDetailRow
                label="Account Title"
                value={paymentMethod.accountTitle}
                onCopy={() => handleCopy(paymentMethod.accountTitle || "", "title", "Account title")}
                isCopied={copiedField === "title"}
              />
            )}

            {paymentMethod.accountNumber && (
              <PaymentDetailRow
                label="Account / Phone / IBAN"
                value={paymentMethod.accountNumber}
                onCopy={() => handleCopy(paymentMethod.accountNumber || "", "number", "Account number")}
                isCopied={copiedField === "number"}
                isMono
              />
            )}
          </div>
        </div>

        {/* Instructions */}
        {paymentMethod.instructions && (
          <div className="space-y-2 pt-2">
            <h4 className="text-xs font-extrabold uppercase tracking-widest text-neutral-500 border-b border-neutral-100 pb-1.5">
              Instructions
            </h4>
            <p className="text-xs text-neutral-600 leading-relaxed whitespace-pre-line">
              {paymentMethod.instructions}
            </p>
          </div>
        )}

        {/* Safety Alert Message */}
        <div className="flex gap-2.5 items-start bg-blue-50/80 border border-blue-200/50 rounded-xl p-3.5 text-xs text-blue-800">
          <AlertCircle className="h-4 w-4 text-blue-600 flex-shrink-0 mt-0.5" />
          <p className="leading-normal font-medium">
            <strong>Important:</strong> Before paying, confirm that the account name and number shown above match the information in your payment app.
          </p>
        </div>

        {/* Action Footer */}
        <div className="pt-2">
          <DialogClose asChild>
            <Button className="w-full rounded-full py-3 font-bold shadow-md bg-neutral-900 text-white hover:bg-neutral-850">
              Done
            </Button>
          </DialogClose>
        </div>
      </DialogContent>
    </Dialog>
  );
}

interface PaymentDetailRowProps {
  label: string;
  value: string;
  onCopy?: () => void;
  isCopied?: boolean;
  isMono?: boolean;
}

function PaymentDetailRow({
  label,
  value,
  onCopy,
  isCopied,
  isMono,
}: PaymentDetailRowProps) {
  return (
    <div className="flex justify-between items-start text-xs sm:text-sm py-0.5">
      <div className="space-y-0.5">
        <p className="text-[10px] font-bold text-neutral-400 uppercase tracking-wide">{label}</p>
        <p className={`font-semibold text-neutral-800 ${isMono ? "font-mono text-xs sm:text-sm" : ""}`}>
          {value}
        </p>
      </div>
      {onCopy && (
        <button
          type="button"
          onClick={onCopy}
          className="p-1.5 rounded-lg text-neutral-400 hover:text-neutral-950 hover:bg-neutral-100 transition-colors mt-2"
          title={`Copy ${label}`}
        >
          {isCopied ? (
            <Check className="h-3.5 w-3.5 text-emerald-600" />
          ) : (
            <Copy className="h-3.5 w-3.5" />
          )}
        </button>
      )}
    </div>
  );
}
