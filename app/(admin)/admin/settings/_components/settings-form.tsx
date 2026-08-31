"use client";
import { useEffect, useState } from "react";
import axios from "axios";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import {
  Loader2,
  ShieldAlert,
  RefreshCw,
  Store,
  DollarSign,
  Phone,
  Share2,
  Save,
  AlertCircle,
  Image as ImageIcon,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import AdminHeader from "@/components/admin/ui/admin-header";

interface PublicStoreSettings {
  storeName: string;
  description: string | null;
  currencyCode: string;
  currencySymbol: string;
  deliveryRatePerKg: number | null;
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

const TABS = [
  { id: "Store", label: "Store", icon: Store },
  { id: "Currency", label: "Currency", icon: DollarSign },
  { id: "Contact", label: "Contact", icon: Phone },
  { id: "Social", label: "Social", icon: Share2 },
] as const;
type Tab = (typeof TABS)[number]["id"];

const SettingsForm = () => {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<Tab>("Store");

  const [form, setForm] = useState({
    storeName: "",
    description: "",
    currencyCode: "PKR",
    currencySymbol: "₨",
    deliveryRatePerKg: "250",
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
      deliveryRatePerKg: String(data.deliveryRatePerKg ?? 250),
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
        deliveryRatePerKg: Number(form.deliveryRatePerKg) || 250,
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

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-24 bg-white rounded-2xl border border-neutral-200/80 shadow-subtle">
        <Loader2 className="h-7 w-7 animate-spin text-neutral-900" />
      </div>
    );
  }

  if (isError) {
    return (
      <div className="flex flex-col items-center gap-4 py-16 rounded-2xl border border-red-200 bg-red-50/50 text-center shadow-subtle p-6">
        <ShieldAlert size={36} className="text-red-500" />
        <p className="text-sm font-semibold text-red-900">Something went wrong loading settings.</p>
        <Button size="sm" variant="outline" onClick={() => refetch()} className="rounded-full gap-2">
          <RefreshCw size={14} /> Retry
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <AdminHeader
        title="Settings"
        description="Configure your store name, currency, contact details, and social links."
      />

      <form onSubmit={onSubmit} className="max-w-2xl space-y-6">
        {/* Tab navigation */}
        <div className="rounded-2xl border border-neutral-200/80 bg-white p-1.5 shadow-card flex items-center gap-1 flex-wrap">
          {TABS.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTab(id)}
              className={`flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-bold transition-all ${
                activeTab === id
                  ? "bg-neutral-900 text-white shadow-sm"
                  : "text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900"
              }`}
            >
              <Icon size={14} />
              {label}
            </button>
          ))}
        </div>

        {/* Tab Panels */}
        <div className="rounded-2xl border border-neutral-200/80 bg-white shadow-card overflow-hidden">
          <div className="px-6 py-5 border-b border-neutral-100">
            <h3 className="text-sm font-extrabold uppercase tracking-wider text-neutral-700">
              {activeTab} Settings
            </h3>
          </div>

          <div className="p-6 flex flex-col gap-5">
            {/* Store Tab */}
            {activeTab === "Store" && (
              <>
                <div className="flex flex-col gap-y-1.5">
                  <label htmlFor="storeName" className="text-xs font-bold uppercase tracking-wide text-neutral-600">
                    Store Name
                  </label>
                  <Input
                    id="storeName"
                    value={form.storeName}
                    onChange={(e) => setForm({ ...form, storeName: e.target.value })}
                    className="rounded-xl"
                  />
                </div>

                <div className="flex flex-col gap-y-1.5">
                  <label htmlFor="description" className="text-xs font-bold uppercase tracking-wide text-neutral-600">
                    Description <span className="font-normal text-neutral-400 normal-case">(optional)</span>
                  </label>
                  <textarea
                    id="description"
                    rows={3}
                    value={form.description}
                    placeholder="A short tagline shown in the footer / about."
                    onChange={(e) => setForm({ ...form, description: e.target.value })}
                    className="w-full rounded-xl border border-neutral-200/80 bg-neutral-50 px-3.5 py-2.5 text-sm outline-none focus:border-neutral-900 focus:bg-white transition-colors resize-none"
                  />
                </div>

                <div className="flex flex-col gap-y-1.5">
                  <label htmlFor="logo" className="text-xs font-bold uppercase tracking-wide text-neutral-600">
                    Store Logo <span className="font-normal text-neutral-400 normal-case">(optional)</span>
                  </label>
                  {logoPreview && !removeLogo && (
                    <div className="flex items-center gap-4 p-4 rounded-xl border border-neutral-200/80 bg-neutral-50">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={logoPreview}
                        alt="Logo preview"
                        className="h-16 w-16 rounded-xl border border-neutral-200 object-contain bg-white"
                      />
                      {data?.logoUrl && (
                        <button
                          type="button"
                          onClick={() => { setRemoveLogo(true); setLogoPreview(null); }}
                          className="flex items-center gap-1.5 text-sm font-semibold text-red-600 hover:text-red-800 transition-colors"
                        >
                          <X size={14} />
                          Remove logo
                        </button>
                      )}
                    </div>
                  )}
                  {removeLogo && (
                    <div className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
                      <AlertCircle size={14} />
                      Logo will be removed on save.
                      <button type="button" className="ml-auto text-xs underline font-semibold" onClick={() => { setRemoveLogo(false); setLogoPreview(data?.logoUrl ?? null); }}>
                        Undo
                      </button>
                    </div>
                  )}
                  <div className="flex items-center gap-3 rounded-xl border-2 border-dashed border-neutral-200 px-4 py-3 hover:border-neutral-400 transition-colors">
                    <ImageIcon size={18} className="text-neutral-400 flex-shrink-0" />
                    <input
                      id="logo"
                      type="file"
                      accept="image/*"
                      onChange={onLogoChange}
                      className="text-sm text-neutral-600 file:mr-3 file:rounded-xl file:border-0 file:bg-neutral-900 file:px-3 file:py-1.5 file:text-xs file:font-bold file:text-white file:cursor-pointer"
                    />
                  </div>
                </div>
              </>
            )}

            {/* Currency Tab */}
            {activeTab === "Currency" && (
              <>
                <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                  <div className="flex flex-col gap-y-1.5">
                    <label htmlFor="currencyCode" className="text-xs font-bold uppercase tracking-wide text-neutral-600">
                      Currency Code
                    </label>
                    <Input
                      id="currencyCode"
                      value={form.currencyCode}
                      maxLength={3}
                      placeholder="PKR"
                      onChange={(e) =>
                        setForm({ ...form, currencyCode: e.target.value.toUpperCase() })
                      }
                      className="rounded-xl uppercase font-mono w-36"
                    />
                  </div>
                  <div className="flex flex-col gap-y-1.5">
                    <label htmlFor="currencySymbol" className="text-xs font-bold uppercase tracking-wide text-neutral-600">
                      Currency Symbol
                    </label>
                    <Input
                      id="currencySymbol"
                      value={form.currencySymbol}
                      placeholder="₨"
                      onChange={(e) => setForm({ ...form, currencySymbol: e.target.value })}
                      className="rounded-xl w-36"
                    />
                  </div>
                </div>
                <div className="flex flex-col gap-y-1.5">
                  <label htmlFor="deliveryRatePerKg" className="text-xs font-bold uppercase tracking-wide text-neutral-600">
                    Delivery Rate / KG
                  </label>
                  <Input
                    id="deliveryRatePerKg"
                    type="number"
                    min={0}
                    step="0.01"
                    value={form.deliveryRatePerKg}
                    placeholder="250"
                    onChange={(e) => setForm({ ...form, deliveryRatePerKg: e.target.value })}
                    className="rounded-xl w-40"
                  />
                </div>
                <p className="text-sm text-neutral-500 leading-relaxed bg-neutral-50 rounded-xl px-4 py-3 border border-neutral-200/60">
                  Prices are stored as plain numbers; the symbol and code control how they are displayed across the store. Delivery is computed server-side from total cart weight × this per-KG rate. No tax is applied.
                </p>
              </>
            )}

            {/* Contact Tab */}
            {activeTab === "Contact" && (
              <>
                <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                  <div className="flex flex-col gap-y-1.5">
                    <label htmlFor="supportEmail" className="text-xs font-bold uppercase tracking-wide text-neutral-600">
                      Support Email
                    </label>
                    <Input
                      id="supportEmail"
                      type="email"
                      value={form.supportEmail}
                      onChange={(e) => setForm({ ...form, supportEmail: e.target.value })}
                      className="rounded-xl"
                    />
                  </div>
                  <div className="flex flex-col gap-y-1.5">
                    <label htmlFor="storePhone" className="text-xs font-bold uppercase tracking-wide text-neutral-600">
                      Phone
                    </label>
                    <Input
                      id="storePhone"
                      value={form.storePhone}
                      onChange={(e) => setForm({ ...form, storePhone: e.target.value })}
                      className="rounded-xl"
                    />
                  </div>
                  <div className="flex flex-col gap-y-1.5">
                    <label htmlFor="whatsapp" className="text-xs font-bold uppercase tracking-wide text-neutral-600">
                      WhatsApp
                    </label>
                    <Input
                      id="whatsapp"
                      value={form.whatsapp}
                      onChange={(e) => setForm({ ...form, whatsapp: e.target.value })}
                      className="rounded-xl"
                    />
                  </div>
                  <div className="flex flex-col gap-y-1.5">
                    <label htmlFor="supportHours" className="text-xs font-bold uppercase tracking-wide text-neutral-600">
                      Support Hours
                    </label>
                    <Input
                      id="supportHours"
                      value={form.supportHours}
                      placeholder="Mon–Sat, 9am–6pm"
                      onChange={(e) => setForm({ ...form, supportHours: e.target.value })}
                      className="rounded-xl"
                    />
                  </div>
                </div>
                <div className="flex flex-col gap-y-1.5">
                  <label htmlFor="address" className="text-xs font-bold uppercase tracking-wide text-neutral-600">
                    Address
                  </label>
                  <textarea
                    id="address"
                    rows={2}
                    value={form.address}
                    onChange={(e) => setForm({ ...form, address: e.target.value })}
                    className="w-full rounded-xl border border-neutral-200/80 bg-neutral-50 px-3.5 py-2.5 text-sm outline-none focus:border-neutral-900 focus:bg-white transition-colors resize-none"
                  />
                </div>
              </>
            )}

            {/* Social Tab */}
            {activeTab === "Social" && (
              <>
                {SOCIAL_PLATFORMS.map(({ key, label }) => (
                  <div key={key} className="flex flex-col gap-y-1.5">
                    <label htmlFor={`social-${key}`} className="text-xs font-bold uppercase tracking-wide text-neutral-600">
                      {label}
                    </label>
                    <Input
                      id={`social-${key}`}
                      value={social[key] ?? ""}
                      placeholder="https://…"
                      onChange={(e) => setSocial({ ...social, [key]: e.target.value })}
                      className="rounded-xl"
                    />
                  </div>
                ))}
                <p className="text-sm text-neutral-500 bg-neutral-50 rounded-xl px-4 py-3 border border-neutral-200/60">
                  Leave a field blank to remove that link. These appear in the footer.
                </p>
              </>
            )}
          </div>
        </div>

        {error && (
          <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">
            <AlertCircle size={15} />
            {error}
          </div>
        )}

        <div className="flex items-center gap-3 pt-1">
          <Button
            type="submit"
            disabled={saveMutation.isPending}
            className="rounded-xl px-8 font-bold gap-2"
          >
            {saveMutation.isPending ? (
              <><Loader2 size={14} className="animate-spin" /> Saving…</>
            ) : (
              <><Save size={15} /> Save Settings</>
            )}
          </Button>
        </div>
      </form>
    </div>
  );
};

export default SettingsForm;
