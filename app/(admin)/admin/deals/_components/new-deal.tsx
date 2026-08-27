"use client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CURRENCY } from "@/lib/currency";
import axios from "axios";
import Image from "next/image";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import type { DealType, DealTargetType, StoreCategory, ProductPage } from "@/types";
import { normalizeNumericInput } from "@/lib/utils";

type ProductLite = { id: string; title: string };

const DEAL_TYPES: { value: DealType; label: string }[] = [
  { value: "PERCENTAGE", label: "Percentage off" },
  { value: "FIXED", label: "Fixed amount off" },
  { value: "BUY_X_GET_Y", label: "Buy X get Y free" },
];

const TARGET_TYPES: { value: DealTargetType; label: string }[] = [
  { value: "PRODUCT", label: "Specific products" },
  { value: "CATEGORY", label: "Specific categories" },
  { value: "STORE", label: "Whole store" },
];

/** ISO string → value for <input type="datetime-local"> in local time. */
function toLocalInput(iso?: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

const NewDeal = () => {
  const router = useRouter();
  const params = useParams();
  const id = params.id as string | undefined;

  const [categories, setCategories] = useState<StoreCategory[]>([]);
  const [products, setProducts] = useState<ProductLite[]>([]);
  const [productsLoading, setProductsLoading] = useState(true);
  const [productsError, setProductsError] = useState(false);

  const [form, setForm] = useState({
    title: "",
    description: "",
    type: "PERCENTAGE" as DealType,
    value: "",
    targetType: "STORE" as DealTargetType,
    buyX: "",
    getY: "",
    startAt: "",
    endAt: "",
    active: true,
    usageLimit: "",
  });
  const [productIds, setProductIds] = useState<string[]>([]);
  const [categoryIds, setCategoryIds] = useState<string[]>([]);
  const [file, setFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    axios
      .get("/api/categories")
      .then((res) => setCategories(Array.isArray(res.data) ? res.data : []))
      .catch(() => setCategories([]));
    // The product endpoint caps a single page at 48 items.
    axios
      .get("/api/product?scope=admin&limit=48")
      .then((res) => {
        const page = res.data as ProductPage;
        setProducts((page.items ?? []).map((p) => ({ id: p.id, title: p.title })));
      })
      .catch(() => {
        setProducts([]);
        setProductsError(true);
      })
      .finally(() => setProductsLoading(false));
  }, []);

  useEffect(() => {
    if (!id) return;
    axios
      .get(`/api/deals/${id}`)
      .then((res) => {
        const d = res.data;
        if (!d) return;
        setForm({
          title: d.title ?? "",
          description: d.description ?? "",
          type: d.type ?? "PERCENTAGE",
          value: d.value != null ? String(d.value) : "",
          targetType: d.targetType ?? "STORE",
          buyX: d.buyX != null ? String(d.buyX) : "",
          getY: d.getY != null ? String(d.getY) : "",
          startAt: toLocalInput(d.startAt),
          endAt: toLocalInput(d.endAt),
          active: d.active !== false,
          usageLimit: d.usageLimit != null ? String(d.usageLimit) : "",
        });
        setProductIds(Array.isArray(d.productIds) ? d.productIds : []);
        setCategoryIds(Array.isArray(d.categoryIds) ? d.categoryIds : []);
        if (d.image) setImagePreview(d.image);
      })
      .catch(() => toast.error("Could not load deal"));
  }, [id]);

  const isBxgy = form.type === "BUY_X_GET_Y";
  const isPercentage = form.type === "PERCENTAGE";

  const valueLabel = useMemo(() => {
    if (isPercentage) return "Discount %";
    return `Amount off (${CURRENCY.symbol})`;
  }, [isPercentage]);

  const toggleId = (
    list: string[],
    setList: (v: string[]) => void,
    value: string
  ) => {
    setList(
      list.includes(value) ? list.filter((v) => v !== value) : [...list, value]
    );
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files?.[0] ?? null;
    setFile(selected);
    if (selected) setImagePreview(URL.createObjectURL(selected));
  };

  const validate = (): string | null => {
    if (form.title.trim().length < 3) return "Title must be at least 3 characters";
    if (!form.startAt || !form.endAt) return "Start and end dates are required";
    if (new Date(form.endAt) <= new Date(form.startAt))
      return "End date must be after the start date";
    if (isBxgy) {
      if (Number(form.buyX) < 1 || Number(form.getY) < 1)
        return "Buy X get Y needs both quantities (at least 1)";
    } else {
      const v = Number(form.value);
      if (!(v > 0)) return "Enter a discount value greater than 0";
      if (isPercentage && v > 90) return "Percentage cannot exceed 90%";
    }
    if (form.targetType === "PRODUCT" && productIds.length === 0)
      return "Select at least one product";
    if (form.targetType === "CATEGORY" && categoryIds.length === 0)
      return "Select at least one category";
    return null;
  };

  const submitHandler = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    const validationError = validate();
    if (validationError) return setError(validationError);

    const data = {
      title: form.title.trim(),
      description: form.description.trim() || undefined,
      type: form.type,
      value: isBxgy ? 0 : Number(form.value),
      targetType: form.targetType,
      productIds: form.targetType === "PRODUCT" ? productIds : [],
      categoryIds: form.targetType === "CATEGORY" ? categoryIds : [],
      buyX: isBxgy ? Number(form.buyX) : undefined,
      getY: isBxgy ? Number(form.getY) : undefined,
      startAt: form.startAt,
      endAt: form.endAt,
      active: form.active,
      usageLimit: form.usageLimit !== "" ? Number(form.usageLimit) : undefined,
    };

    const formData = new FormData();
    if (file) formData.append("file", file);
    formData.append("data", JSON.stringify(data));

    setIsLoading(true);
    try {
      if (id) {
        await axios.put(`/api/deals/${id}`, formData);
        toast.success("Deal updated");
      } else {
        await axios.post("/api/deals", formData);
        toast.success("Deal created");
      }
      router.push("/admin/deals");
      router.refresh();
    } catch (err) {
      const msg =
        axios.isAxiosError(err) && err.response?.data?.error
          ? err.response.data.error
          : "Something went wrong";
      toast.error(msg);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <form onSubmit={submitHandler} className="flex max-w-2xl flex-col gap-4">
      <div className="flex flex-col gap-y-2">
        <label htmlFor="title" className="font-semibold">
          Title
        </label>
        <Input
          id="title"
          value={form.title}
          placeholder="e.g. Summer Sale"
          onChange={(e) => setForm({ ...form, title: e.target.value })}
        />
      </div>

      <div className="flex flex-col gap-y-2">
        <label htmlFor="description" className="font-semibold">
          Description (optional)
        </label>
        <Input
          id="description"
          value={form.description}
          onChange={(e) => setForm({ ...form, description: e.target.value })}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="flex flex-col gap-y-2">
          <label htmlFor="type" className="font-semibold">
            Deal Type
          </label>
          <select
            id="type"
            value={form.type}
            onChange={(e) =>
              setForm({ ...form, type: e.target.value as DealType })
            }
            className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
          >
            {DEAL_TYPES.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-col gap-y-2">
          <label htmlFor="targetType" className="font-semibold">
            Applies To
          </label>
          <select
            id="targetType"
            value={form.targetType}
            onChange={(e) =>
              setForm({ ...form, targetType: e.target.value as DealTargetType })
            }
            className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
          >
            {TARGET_TYPES.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {isBxgy ? (
        <div className="grid grid-cols-2 gap-4">
          <div className="flex flex-col gap-y-2">
            <label htmlFor="buyX" className="font-semibold">
              Buy quantity (X)
            </label>
            <Input
              id="buyX"
              type="number"
              min={1}
              value={form.buyX}
              onChange={(e) => setForm({ ...form, buyX: normalizeNumericInput(e.target.value) })}
            />
          </div>
          <div className="flex flex-col gap-y-2">
            <label htmlFor="getY" className="font-semibold">
              Get free (Y)
            </label>
            <Input
              id="getY"
              type="number"
              min={1}
              value={form.getY}
              onChange={(e) => setForm({ ...form, getY: normalizeNumericInput(e.target.value) })}
            />
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-y-2">
          <label htmlFor="value" className="font-semibold">
            {valueLabel}
          </label>
          <Input
            id="value"
            type="number"
            min={0}
            max={isPercentage ? 90 : undefined}
            value={form.value}
            onChange={(e) => setForm({ ...form, value: normalizeNumericInput(e.target.value) })}
            className="w-40"
          />
        </div>
      )}

      {form.targetType === "PRODUCT" && (
        <div className="flex flex-col gap-y-2">
          <label className="font-semibold">Products</label>
          <div className="max-h-56 overflow-y-auto rounded-md border p-2">
            {productsLoading ? (
              <p className="p-2 text-sm text-neutral-500">Loading products...</p>
            ) : productsError ? (
              <p className="p-2 text-sm text-red-600">
                Could not load products. Refresh the page and try again.
              </p>
            ) : products.length === 0 ? (
              <p className="p-2 text-sm text-neutral-500">No products found.</p>
            ) : (
              products.map((p) => (
                <label
                  key={p.id}
                  className="flex cursor-pointer items-center gap-2 rounded px-2 py-1 hover:bg-neutral-50"
                >
                  <input
                    type="checkbox"
                    checked={productIds.includes(p.id)}
                    onChange={() => toggleId(productIds, setProductIds, p.id)}
                  />
                  <span className="text-sm">{p.title}</span>
                </label>
              ))
            )}
          </div>
          <p className="text-xs text-neutral-500">
            {productIds.length} selected · showing up to the first 48 products.
          </p>
        </div>
      )}

      {form.targetType === "CATEGORY" && (
        <div className="flex flex-col gap-y-2">
          <label className="font-semibold">Categories</label>
          <div className="max-h-56 overflow-y-auto rounded-md border p-2">
            {categories.length === 0 ? (
              <p className="p-2 text-sm text-neutral-500">No categories found.</p>
            ) : (
              categories.map((c) => (
                <label
                  key={c.id}
                  className="flex cursor-pointer items-center gap-2 rounded px-2 py-1 capitalize hover:bg-neutral-50"
                >
                  <input
                    type="checkbox"
                    checked={categoryIds.includes(c.id)}
                    onChange={() => toggleId(categoryIds, setCategoryIds, c.id)}
                  />
                  <span className="text-sm">{c.category}</span>
                </label>
              ))
            )}
          </div>
          <p className="text-xs text-neutral-500">{categoryIds.length} selected</p>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="flex flex-col gap-y-2">
          <label htmlFor="startAt" className="font-semibold">
            Starts
          </label>
          <Input
            id="startAt"
            type="datetime-local"
            value={form.startAt}
            onChange={(e) => setForm({ ...form, startAt: e.target.value })}
          />
        </div>
        <div className="flex flex-col gap-y-2">
          <label htmlFor="endAt" className="font-semibold">
            Ends
          </label>
          <Input
            id="endAt"
            type="datetime-local"
            value={form.endAt}
            onChange={(e) => setForm({ ...form, endAt: e.target.value })}
          />
        </div>
      </div>

      <div className="flex flex-col gap-y-2">
        <label htmlFor="usageLimit" className="font-semibold">
          Usage Limit (optional)
        </label>
        <Input
          id="usageLimit"
          type="number"
          min={0}
          value={form.usageLimit}
          placeholder="Unlimited"
          onChange={(e) => setForm({ ...form, usageLimit: normalizeNumericInput(e.target.value) })}
          className="w-40"
        />
      </div>

      <div className="flex flex-col gap-y-2">
        <label htmlFor="file" className="font-semibold">
          Banner Image (optional)
        </label>
        {imagePreview && (
          <Image
            src={imagePreview}
            alt="Deal banner preview"
            width={280}
            height={120}
            className="h-auto w-72 rounded-sm object-cover"
          />
        )}
        <Input id="file" type="file" accept="image/*" onChange={handleFileChange} />
      </div>

      <div className="flex items-start gap-3 rounded-md border p-4">
        <input
          type="checkbox"
          id="active"
          checked={form.active}
          onChange={(e) => setForm({ ...form, active: e.target.checked })}
        />
        <div className="leading-none">
          <p className="font-semibold">Active</p>
          <p className="text-sm text-neutral-500">
            A deal applies only while active AND within its date window.
          </p>
        </div>
      </div>

      {error && <p className="text-red-500">{error}</p>}

      <Button
        disabled={isLoading}
        type="submit"
        className="mt-2 w-fit bg-green-600 px-7"
      >
        {isLoading ? "Saving…" : id ? "Save Changes" : "Create Deal"}
      </Button>
    </form>
  );
};

export default NewDeal;
