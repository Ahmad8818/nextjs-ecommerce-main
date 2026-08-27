"use client";
import { useEffect, useState } from "react";
import { normalizeNumericInput } from "@/lib/utils";
import axios from "axios";
import { useParams, useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PAYMENT_METHOD_TYPES } from "@/lib/validations/store";

type PaymentType = (typeof PAYMENT_METHOD_TYPES)[number];

const TYPE_OPTIONS: { value: PaymentType; label: string }[] = [
  { value: "STRIPE", label: "Stripe (online card payment)" },
  { value: "JAZZCASH", label: "JazzCash (manual)" },
  { value: "EASYPAISA", label: "Easypaisa (manual)" },
  { value: "BANK_TRANSFER", label: "Bank Transfer (manual)" },
];

const inputClass =
  "flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm";

const PaymentMethodForm = () => {
  const router = useRouter();
  const params = useParams();
  const id = params.id as string | undefined;

  const [form, setForm] = useState({
    name: "",
    type: "BANK_TRANSFER" as PaymentType,
    enabled: true,
    accountTitle: "",
    accountNumber: "",
    instructions: "",
    sortOrder: "0",
  });
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [qrFile, setQrFile] = useState<File | null>(null);
  const [logoPreview, setLogoPreview] = useState<string | null>(null);
  const [qrPreview, setQrPreview] = useState<string | null>(null);
  const [removeLogo, setRemoveLogo] = useState(false);
  const [removeQr, setRemoveQr] = useState(false);

  const [loading, setLoading] = useState(false);
  const [loadingData, setLoadingData] = useState(Boolean(id));
  const [loadError, setLoadError] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadMethod = () => {
    if (!id) return;
    setLoadingData(true);
    setLoadError(false);
    axios
      .get(`/api/admin/payment-methods/${id}`)
      .then((res) => {
        const m = res.data;
        setForm({
          name: m.name ?? "",
          type: m.type ?? "BANK_TRANSFER",
          enabled: m.enabled !== false,
          accountTitle: m.accountTitle ?? "",
          accountNumber: m.accountNumber ?? "",
          instructions: m.instructions ?? "",
          sortOrder: m.sortOrder != null ? String(m.sortOrder) : "0",
        });
        setLogoPreview(m.logoUrl ?? null);
        setQrPreview(m.qrUrl ?? null);
      })
      .catch(() => setLoadError(true))
      .finally(() => setLoadingData(false));
  };

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(loadMethod, [id]);

  const isStripe = form.type === "STRIPE";

  const onLogoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0] ?? null;
    setLogoFile(f);
    if (f) {
      setLogoPreview(URL.createObjectURL(f));
      setRemoveLogo(false);
    }
  };

  const onQrChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0] ?? null;
    setQrFile(f);
    if (f) {
      setQrPreview(URL.createObjectURL(f));
      setRemoveQr(false);
    }
  };

  const onSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);

    if (form.name.trim().length < 1) return setError("Name is required");

    // Manual methods should carry customer-facing account details.
    if (!isStripe && !form.accountTitle.trim() && !form.accountNumber.trim()) {
      return setError(
        "Add an account title or number so customers know where to pay."
      );
    }

    const data: Record<string, unknown> = {
      name: form.name.trim(),
      type: form.type,
      enabled: form.enabled,
      sortOrder: Number(form.sortOrder) || 0,
      // Stripe uses env keys — never persist manual account details for it.
      accountTitle: isStripe ? null : form.accountTitle.trim() || null,
      accountNumber: isStripe ? null : form.accountNumber.trim() || null,
      instructions: form.instructions.trim() || null,
    };
    if (id) {
      data.removeLogo = removeLogo;
      data.removeQr = removeQr || isStripe;
    }

    const fd = new FormData();
    fd.append("data", JSON.stringify(data));
    if (logoFile) fd.append("logo", logoFile);
    if (qrFile && !isStripe) fd.append("qr", qrFile);

    setLoading(true);
    try {
      if (id) {
        await axios.patch(`/api/admin/payment-methods/${id}`, fd);
        toast.success("Payment method updated");
      } else {
        await axios.post("/api/admin/payment-methods", fd);
        toast.success("Payment method created");
      }
      router.push("/admin/payment-methods");
      router.refresh();
    } catch (err) {
      const msg =
        axios.isAxiosError(err) && err.response?.data?.error
          ? err.response.data.error
          : "Something went wrong";
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  if (loadingData) {
    return <p className="py-10 text-center text-neutral-500">Loading…</p>;
  }

  if (loadError) {
    return (
      <div className="flex flex-col items-center gap-3 py-10">
        <p>Could not load this payment method.</p>
        <button
          onClick={loadMethod}
          className="rounded-md bg-neutral-800 px-4 py-2 text-white"
        >
          Retry
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="flex max-w-2xl flex-col gap-4">
      <div className="flex flex-col gap-y-2">
        <label htmlFor="name" className="font-semibold">
          Display Name
        </label>
        <Input
          id="name"
          value={form.name}
          placeholder="e.g. Bank Transfer (HBL)"
          onChange={(e) => setForm({ ...form, name: e.target.value })}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="flex flex-col gap-y-2">
          <label htmlFor="type" className="font-semibold">
            Type
          </label>
          <select
            id="type"
            value={form.type}
            onChange={(e) =>
              setForm({ ...form, type: e.target.value as PaymentType })
            }
            className={inputClass}
          >
            {TYPE_OPTIONS.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-col gap-y-2">
          <label htmlFor="sortOrder" className="font-semibold">
            Sort Order
          </label>
          <Input
            id="sortOrder"
            type="number"
            min={0}
            value={form.sortOrder}
            onChange={(e) => setForm({ ...form, sortOrder: normalizeNumericInput(e.target.value) })}
            className="w-40"
          />
        </div>
      </div>

      {isStripe ? (
        <div className="rounded-md border border-blue-200 bg-blue-50 p-4 text-sm text-blue-800">
          Stripe payments are processed online using your server-side Stripe keys.
          No account details or QR code are needed here — customers are redirected
          to Stripe&apos;s hosted checkout.
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="flex flex-col gap-y-2">
              <label htmlFor="accountTitle" className="font-semibold">
                Account Title
              </label>
              <Input
                id="accountTitle"
                value={form.accountTitle}
                placeholder="Account holder name"
                onChange={(e) =>
                  setForm({ ...form, accountTitle: e.target.value })
                }
              />
            </div>
            <div className="flex flex-col gap-y-2">
              <label htmlFor="accountNumber" className="font-semibold">
                Account / Wallet Number
              </label>
              <Input
                id="accountNumber"
                value={form.accountNumber}
                placeholder="IBAN / account / phone number"
                onChange={(e) =>
                  setForm({ ...form, accountNumber: e.target.value })
                }
              />
            </div>
          </div>

          <div className="flex flex-col gap-y-2">
            <label htmlFor="qr" className="font-semibold">
              QR Code (optional)
            </label>
            {qrPreview && !removeQr && (
              <div className="flex items-center gap-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={qrPreview}
                  alt="QR preview"
                  className="h-24 w-24 rounded border object-contain"
                />
                {id && (
                  <label className="flex items-center gap-2 text-sm text-red-600">
                    <input
                      type="checkbox"
                      checked={removeQr}
                      onChange={(e) => setRemoveQr(e.target.checked)}
                    />
                    Remove current QR
                  </label>
                )}
              </div>
            )}
            <Input id="qr" type="file" accept="image/*" onChange={onQrChange} />
          </div>
        </>
      )}

      <div className="flex flex-col gap-y-2">
        <label htmlFor="instructions" className="font-semibold">
          Instructions (optional)
        </label>
        <textarea
          id="instructions"
          value={form.instructions}
          rows={3}
          placeholder="Shown to the customer at checkout, e.g. how to transfer and share proof."
          onChange={(e) => setForm({ ...form, instructions: e.target.value })}
          className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
        />
      </div>

      <div className="flex flex-col gap-y-2">
        <label htmlFor="logo" className="font-semibold">
          Logo (optional)
        </label>
        {logoPreview && !removeLogo && (
          <div className="flex items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={logoPreview}
              alt="Logo preview"
              className="h-16 w-16 rounded border object-contain"
            />
            {id && (
              <label className="flex items-center gap-2 text-sm text-red-600">
                <input
                  type="checkbox"
                  checked={removeLogo}
                  onChange={(e) => setRemoveLogo(e.target.checked)}
                />
                Remove current logo
              </label>
            )}
          </div>
        )}
        <Input id="logo" type="file" accept="image/*" onChange={onLogoChange} />
      </div>

      <div className="flex items-start gap-3 rounded-md border p-4">
        <input
          type="checkbox"
          id="enabled"
          checked={form.enabled}
          onChange={(e) => setForm({ ...form, enabled: e.target.checked })}
        />
        <div className="leading-none">
          <p className="font-semibold">Enabled</p>
          <p className="text-sm text-neutral-500">
            Only enabled methods are shown to customers at checkout.
          </p>
        </div>
      </div>

      {error && <p className="text-red-500">{error}</p>}

      <div className="mt-2 flex items-center gap-3">
        <Button
          type="submit"
          disabled={loading}
          className="w-fit bg-green-600 px-7"
        >
          {loading ? "Saving…" : id ? "Save Changes" : "Create Method"}
        </Button>
        <Button
          type="button"
          variant="outline"
          onClick={() => router.push("/admin/payment-methods")}
          disabled={loading}
        >
          Cancel
        </Button>
      </div>
    </form>
  );
};

export default PaymentMethodForm;
