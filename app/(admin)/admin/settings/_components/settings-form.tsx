"use client";
import { useEffect, useState } from "react";
import axios from "axios";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import Spinner from "@/components/Spinner";

interface PublicStoreSettings {
  storeName: string;
  description: string | null;
  currencyCode: string;
  currencySymbol: string;
  supportEmail: string | null;
  storePhone: string | null;
  whatsapp: string | null;
  address: string | null;
  supportHours: string | null;
  social: Record<string, string> | null;
  logoUrl: string | null;
}

const SOCIAL_PLATFORMS = [
  { key: "facebook", label: "Facebook" },
  { key: "instagram", label: "Instagram" },
  { key: "twitter", label: "Twitter / X" },
  { key: "tiktok", label: "TikTok" },
  { key: "youtube", label: "YouTube" },
] as const;

const TABS = ["Store", "Currency", "Contact", "Social"] as const;
type Tab = (typeof TABS)[number];

const textareaClass =
  "w-full rounded-md border border-input bg-background px-3 py-2 text-sm";

const SettingsForm = () => {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<Tab>("Store");

  const [form, setForm] = useState({
    storeName: "",
    description: "",
    currencyCode: "PKR",
    currencySymbol: "₨",
    supportEmail: "",
    storePhone: "",
    whatsapp: "",
    address: "",
    supportHours: "",
  });
  const [social, setSocial] = useState<Record<string, string>>({});
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [logoPreview, setLogoPreview] = useState<string | null>(null);
  const [removeLogo, setRemoveLogo] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["store-settings"],
    queryFn: async () => {
      const { data } = await axios.get("/api/settings");
      return data as PublicStoreSettings;
    },
  });

  useEffect(() => {
    if (!data) return;
    setForm({
      storeName: data.storeName ?? "",
      description: data.description ?? "",
      currencyCode: data.currencyCode ?? "PKR",
      currencySymbol: data.currencySymbol ?? "₨",
      supportEmail: data.supportEmail ?? "",
      storePhone: data.storePhone ?? "",
      whatsapp: data.whatsapp ?? "",
      address: data.address ?? "",
      supportHours: data.supportHours ?? "",
    });
    setSocial(data.social ?? {});
    setLogoPreview(data.logoUrl ?? null);
  }, [data]);

  const onLogoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0] ?? null;
    setLogoFile(f);
    if (f) {
      setLogoPreview(URL.createObjectURL(f));
      setRemoveLogo(false);
    }
  };

  const saveMutation = useMutation({
    mutationFn: async () => {
      // Only non-empty social links are persisted.
      const socialClean: Record<string, string> = {};
      for (const { key } of SOCIAL_PLATFORMS) {
        const v = (social[key] ?? "").trim();
        if (v) socialClean[key] = v;
      }

      const payload = {
        storeName: form.storeName.trim(),
        description: form.description.trim() || null,
        currencyCode: form.currencyCode.trim(),
        currencySymbol: form.currencySymbol.trim(),
        supportEmail: form.supportEmail.trim() || null,
        storePhone: form.storePhone.trim() || null,
        whatsapp: form.whatsapp.trim() || null,
        address: form.address.trim() || null,
        supportHours: form.supportHours.trim() || null,
        social: socialClean,
      };

      const needsMultipart = Boolean(logoFile) || removeLogo;
      if (needsMultipart) {
        const fd = new FormData();
        fd.append("data", JSON.stringify(payload));
        if (logoFile) fd.append("logo", logoFile);
        if (removeLogo) fd.append("removeLogo", "true");
        await axios.put("/api/settings", fd);
      } else {
        await axios.put("/api/settings", payload);
      }
    },
    onSuccess: () => {
      toast.success("Settings saved");
      setLogoFile(null);
      setRemoveLogo(false);
      queryClient.invalidateQueries({ queryKey: ["store-settings"] });
    },
    onError: (err) => {
      const msg =
        axios.isAxiosError(err) && err.response?.data?.error
          ? err.response.data.error
          : "Something went wrong";
      toast.error(msg);
    },
  });

  const onSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    if (form.storeName.trim().length < 1) {
      setActiveTab("Store");
      return setError("Store name is required");
    }
    if (!/^[A-Za-z]{3}$/.test(form.currencyCode.trim())) {
      setActiveTab("Currency");
      return setError("Currency code must be 3 letters (e.g. PKR)");
    }
    if (!form.currencySymbol.trim()) {
      setActiveTab("Currency");
      return setError("Currency symbol is required");
    }
    saveMutation.mutate();
  };

  if (isLoading) return <Spinner />;

  if (isError) {
    return (
      <div className="flex flex-col items-center gap-3 py-10">
        <p>Something went wrong loading settings.</p>
        <button
          onClick={() => refetch()}
          className="rounded-md bg-neutral-800 px-4 py-2 text-white"
        >
          Retry
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="max-w-2xl">
      {/* Tabs */}
      <div className="mb-6 flex flex-wrap gap-2 border-b">
        {TABS.map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setActiveTab(tab)}
            className={`-mb-px border-b-2 px-4 py-2 text-sm font-medium transition-colors ${
              activeTab === tab
                ? "border-green-600 text-green-700"
                : "border-transparent text-neutral-500 hover:text-neutral-800"
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      {/* Store */}
      {activeTab === "Store" && (
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-y-2">
            <label htmlFor="storeName" className="font-semibold">
              Store Name
            </label>
            <Input
              id="storeName"
              value={form.storeName}
              onChange={(e) => setForm({ ...form, storeName: e.target.value })}
            />
          </div>
          <div className="flex flex-col gap-y-2">
            <label htmlFor="description" className="font-semibold">
              Description (optional)
            </label>
            <textarea
              id="description"
              rows={3}
              value={form.description}
              placeholder="A short tagline shown in the footer / about."
              onChange={(e) =>
                setForm({ ...form, description: e.target.value })
              }
              className={textareaClass}
            />
          </div>
          <div className="flex flex-col gap-y-2">
            <label htmlFor="logo" className="font-semibold">
              Store Logo (optional)
            </label>
            {logoPreview && !removeLogo && (
              <div className="flex items-center gap-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={logoPreview}
                  alt="Logo preview"
                  className="h-16 w-16 rounded border object-contain"
                />
                {data?.logoUrl && (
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
            <Input
              id="logo"
              type="file"
              accept="image/*"
              onChange={onLogoChange}
            />
          </div>
        </div>
      )}

      {/* Currency */}
      {activeTab === "Currency" && (
        <div className="flex flex-col gap-4">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="flex flex-col gap-y-2">
              <label htmlFor="currencyCode" className="font-semibold">
                Currency Code
              </label>
              <Input
                id="currencyCode"
                value={form.currencyCode}
                maxLength={3}
                placeholder="PKR"
                onChange={(e) =>
                  setForm({
                    ...form,
                    currencyCode: e.target.value.toUpperCase(),
                  })
                }
                className="w-40 uppercase"
              />
            </div>
            <div className="flex flex-col gap-y-2">
              <label htmlFor="currencySymbol" className="font-semibold">
                Currency Symbol
              </label>
              <Input
                id="currencySymbol"
                value={form.currencySymbol}
                placeholder="₨"
                onChange={(e) =>
                  setForm({ ...form, currencySymbol: e.target.value })
                }
                className="w-40"
              />
            </div>
          </div>
          <p className="text-sm text-neutral-500">
            Prices are stored as plain numbers; the symbol and code control how
            they are displayed across the store. No tax or conversion is applied.
          </p>
        </div>
      )}

      {/* Contact */}
      {activeTab === "Contact" && (
        <div className="flex flex-col gap-4">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="flex flex-col gap-y-2">
              <label htmlFor="supportEmail" className="font-semibold">
                Support Email
              </label>
              <Input
                id="supportEmail"
                type="email"
                value={form.supportEmail}
                onChange={(e) =>
                  setForm({ ...form, supportEmail: e.target.value })
                }
              />
            </div>
            <div className="flex flex-col gap-y-2">
              <label htmlFor="storePhone" className="font-semibold">
                Phone
              </label>
              <Input
                id="storePhone"
                value={form.storePhone}
                onChange={(e) =>
                  setForm({ ...form, storePhone: e.target.value })
                }
              />
            </div>
            <div className="flex flex-col gap-y-2">
              <label htmlFor="whatsapp" className="font-semibold">
                WhatsApp
              </label>
              <Input
                id="whatsapp"
                value={form.whatsapp}
                onChange={(e) => setForm({ ...form, whatsapp: e.target.value })}
              />
            </div>
            <div className="flex flex-col gap-y-2">
              <label htmlFor="supportHours" className="font-semibold">
                Support Hours
              </label>
              <Input
                id="supportHours"
                value={form.supportHours}
                placeholder="Mon–Sat, 9am–6pm"
                onChange={(e) =>
                  setForm({ ...form, supportHours: e.target.value })
                }
              />
            </div>
          </div>
          <div className="flex flex-col gap-y-2">
            <label htmlFor="address" className="font-semibold">
              Address
            </label>
            <textarea
              id="address"
              rows={2}
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              className={textareaClass}
            />
          </div>
        </div>
      )}

      {/* Social */}
      {activeTab === "Social" && (
        <div className="flex flex-col gap-4">
          {SOCIAL_PLATFORMS.map(({ key, label }) => (
            <div key={key} className="flex flex-col gap-y-2">
              <label htmlFor={`social-${key}`} className="font-semibold">
                {label}
              </label>
              <Input
                id={`social-${key}`}
                value={social[key] ?? ""}
                placeholder="https://…"
                onChange={(e) =>
                  setSocial({ ...social, [key]: e.target.value })
                }
              />
            </div>
          ))}
          <p className="text-sm text-neutral-500">
            Leave a field blank to remove that link. These appear in the footer.
          </p>
        </div>
      )}

      {error && <p className="mt-4 text-red-500">{error}</p>}

      <div className="mt-6 border-t pt-4">
        <Button
          type="submit"
          disabled={saveMutation.isPending}
          className="w-fit bg-green-600 px-7"
        >
          {saveMutation.isPending ? "Saving…" : "Save Settings"}
        </Button>
      </div>
    </form>
  );
};

export default SettingsForm;
