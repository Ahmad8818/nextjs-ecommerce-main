"use client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CURRENCY } from "@/lib/currency";
import Image from "next/image";
import axios from "axios";
import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { type ProductEditData } from "./edit-product";
import VariantEditor, {
  type CategorySize,
  type VariantRow,
  rowsFromVariants,
  serializeVariants,
  validateVariants,
} from "./variant-editor";

type EditFormProps = {
  data: ProductEditData;
  onSubmit: (formData: FormData) => Promise<void>;
};

type Category = { id: string; category: string };

interface ExistingImage {
  url: string;
  publicId: string; // "" for legacy images (cannot be individually removed)
}

const EditForm = ({ data, onSubmit }: EditFormProps) => {
  const [isLoading, setIsLoading] = useState(false);
  const [categories, setCategories] = useState<Category[]>([]);
  const [categorySizes, setCategorySizes] = useState<CategorySize[]>([]);

  const [form, setForm] = useState({
    title: data.title,
    description: data.description,
    price: String(data.price ?? ""),
    discount: data.discount != null ? String(data.discount) : "",
    category: data.category,
    categoryId: data.categoryId,
    featured: data.featured,
    active: data.active !== false,
  });

  const [variants, setVariants] = useState<VariantRow[]>(
    rowsFromVariants(data.variants ?? [])
  );

  // Existing images + new uploads, plus the publicIds the admin removed.
  const existingImages: ExistingImage[] = (data.imageURLs ?? []).map((url, i) => ({
    url,
    publicId: data.imagePublicIds?.[i] ?? "",
  }));
  const [removedPublicIds, setRemovedPublicIds] = useState<string[]>([]);
  const [newFiles, setNewFiles] = useState<File[]>([]);
  const [newPreviews, setNewPreviews] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    axios
      .get("/api/categories")
      .then((res) => setCategories(res.data ?? []))
      .catch(() => setCategories([]));
  }, []);

  useEffect(() => {
    if (!form.categoryId) {
      setCategorySizes([]);
      return;
    }
    axios
      .get(`/api/sizes/${form.categoryId}`)
      .then((res) => setCategorySizes(Array.isArray(res.data) ? res.data : []))
      .catch(() => setCategorySizes([]));
  }, [form.categoryId]);

  const remainingExisting = existingImages.filter(
    (img) => !(img.publicId && removedPublicIds.includes(img.publicId))
  );

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files;
    if (!selected) return;
    const list = Array.from(selected);
    setNewFiles((prev) => [...prev, ...list]);
    setNewPreviews((prev) => [...prev, ...list.map((f) => URL.createObjectURL(f))]);
  };

  const removeExisting = (publicId: string) => {
    if (!publicId) return; // legacy image w/o publicId — cannot target it
    setRemovedPublicIds((prev) => [...prev, publicId]);
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);

    if (form.title.trim().length < 4)
      return setError("Title must be at least 4 characters");
    if (form.description.trim().length < 4)
      return setError("Description must be at least 4 characters");
    if (!form.price || Number(form.price) <= 0)
      return setError("Enter a base price greater than 0");
    if (remainingExisting.length + newFiles.length === 0)
      return setError("A product must keep at least one image");

    const variantError = validateVariants(variants);
    if (variantError) return setError(variantError);

    const requestData = {
      title: form.title.trim(),
      description: form.description.trim(),
      price: Number(form.price),
      discount: form.discount ? Number(form.discount) : null,
      featured: form.featured,
      active: form.active,
      category: form.category,
      categoryId: form.categoryId,
      variants: serializeVariants(variants),
      removeImagePublicIds: removedPublicIds,
    };

    const formData = new FormData();
    newFiles.forEach((file) => formData.append("files", file));
    formData.append("requestData", JSON.stringify(requestData));

    try {
      setIsLoading(true);
      await onSubmit(formData);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="flex min-w-[70%] flex-col gap-y-2 border p-4 max-md:min-w-[90%]"
    >
      <label htmlFor="name">Product Name</label>
      <Input
        value={form.title}
        type="text"
        id="name"
        required
        onChange={(e) => setForm({ ...form, title: e.target.value })}
      />

      <label htmlFor="price">Base Price ({CURRENCY.symbol})</label>
      <Input
        value={form.price}
        type="number"
        id="price"
        min={1}
        required
        onChange={(e) => setForm({ ...form, price: e.target.value })}
      />

      <label htmlFor="discount">Discount % (optional)</label>
      <Input
        value={form.discount}
        type="number"
        id="discount"
        min={0}
        max={90}
        placeholder="e.g. 10"
        onChange={(e) => setForm({ ...form, discount: e.target.value })}
      />

      <label htmlFor="description">Description</label>
      <Input
        value={form.description}
        type="text"
        id="description"
        required
        onChange={(e) => setForm({ ...form, description: e.target.value })}
      />

      <label htmlFor="category">Category</label>
      <select
        className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
        id="category"
        value={form.category}
        onChange={(e) => {
          const selected = categories.find((c) => c.category === e.target.value);
          setForm({
            ...form,
            category: e.target.value,
            categoryId: selected?.id || form.categoryId,
          });
        }}
      >
        {categories.map((c) => (
          <option key={c.id} value={c.category}>
            {c.category}
          </option>
        ))}
      </select>

      <div className="my-2">
        <VariantEditor
          rows={variants}
          onChange={setVariants}
          categorySizes={categorySizes}
        />
      </div>

      <div className="flex items-start gap-3 rounded-md border p-4">
        <input
          type="checkbox"
          id="isFeatured"
          checked={form.featured}
          onChange={(e) => setForm({ ...form, featured: e.target.checked })}
        />
        <div className="leading-none">
          <p className="font-semibold">Featured</p>
          <p className="text-sm text-neutral-500">Shown on the home page.</p>
        </div>
      </div>

      <div className="flex items-start gap-3 rounded-md border p-4">
        <input
          type="checkbox"
          id="isActive"
          checked={form.active}
          onChange={(e) => setForm({ ...form, active: e.target.checked })}
        />
        <div className="leading-none">
          <p className="font-semibold">Active</p>
          <p className="text-sm text-neutral-500">
            Visible in the store. Uncheck to hide without deleting.
          </p>
        </div>
      </div>

      <label>Current Images</label>
      <div className="flex flex-wrap gap-2">
        {remainingExisting.map((img) => (
          <div key={img.url} className="relative">
            <Image
              src={img.url}
              alt="Product image"
              width={100}
              height={100}
              className="rounded-sm object-cover"
              priority
            />
            {img.publicId ? (
              <button
                type="button"
                onClick={() => removeExisting(img.publicId)}
                aria-label="Remove image"
                className="absolute -right-2 -top-2 rounded-full bg-red-600 p-0.5 text-white"
              >
                <X size={14} />
              </button>
            ) : null}
          </div>
        ))}
        {newPreviews.map((preview, index) => (
          <Image
            key={`new-${index}`}
            src={preview}
            alt={`New image ${index}`}
            width={100}
            height={100}
            className="rounded-sm object-cover ring-2 ring-green-500"
          />
        ))}
      </div>

      <label htmlFor="image">Add More Images</label>
      <Input
        type="file"
        id="image"
        accept="image/*"
        onChange={handleFileChange}
        multiple
      />

      {error && <p className="text-red-500">{error}</p>}

      <Button disabled={isLoading} type="submit" className="mt-2 bg-green-600">
        {isLoading ? "Saving…" : "Save Changes"}
      </Button>
    </form>
  );
};

export default EditForm;
