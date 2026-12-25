"use client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CURRENCY } from "@/lib/currency";
import Image from "next/image";
import axios from "axios";
import { useEffect, useState } from "react";
import { X, Loader2 } from "lucide-react";
import toast from "react-hot-toast";
import { normalizeNumericInput } from "@/lib/utils";
import { type ProductEditData } from "./edit-product";
import VariantEditor, {
  type CategorySize,
  type VariantRow,
  rowsFromVariants,
  serializeVariants,
  appendColorImageFiles,
  validateVariants,
} from "./variant-editor";

type EditFormProps = {
  productId: string;
  data: ProductEditData;
  onSubmit: (formData: FormData) => Promise<void>;
};

type Category = { id: string; category: string };

interface ExistingImage {
  url: string;
  publicId: string; // "" for legacy images (cannot be individually removed)
}

const EditForm = ({ productId, data, onSubmit }: EditFormProps) => {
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

  // Track existing images in local state so we can remove them from the UI
  // immediately after a successful server-side delete.
  const [existingImages, setExistingImages] = useState<ExistingImage[]>(
    (data.imageURLs ?? []).map((url, i) => ({
      url,
      publicId: data.imagePublicIds?.[i] ?? "",
    }))
  );

  // Track which images are currently being deleted (to show spinner / disable button)
  const [deletingUrls, setDeletingUrls] = useState<Set<string>>(new Set());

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

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files;
    if (!selected) return;
    const list = Array.from(selected);
    setNewFiles((prev) => [...prev, ...list]);
    setNewPreviews((prev) => [...prev, ...list.map((f) => URL.createObjectURL(f))]);
  };

  const removeNewImage = (indexToRemove: number) => {
    setNewFiles((prev) => prev.filter((_, index) => index !== indexToRemove));
    setNewPreviews((prev) => prev.filter((_, index) => index !== indexToRemove));
  };

  /**
   * Immediately deletes the image from Cloudinary AND the database via the
   * dedicated API endpoint, then removes it from local UI state.
   * This is the fix for the bug where images reappeared on page reload.
   */
  const removeExisting = async (image: ExistingImage) => {
    // Guard: must keep at least 1 image total
    if (existingImages.length + newFiles.length <= 1) {
      setError("Cannot remove the last image. A product must have at least one image.");
      return;
    }

    // Mark as deleting to show spinner and prevent double-click
    setDeletingUrls((prev) => new Set(prev).add(image.url));
    setError(null);

    try {
      await axios.delete(`/api/product/${productId}/image`, {
        data: { publicId: image.publicId || undefined, url: image.url },
      });

      // Success — remove from local state so UI updates immediately
      setExistingImages((prev) => prev.filter((img) => img.url !== image.url));
      toast.success("Image deleted");
    } catch (err) {
      const msg =
        axios.isAxiosError(err) && err.response?.data?.error
          ? err.response.data.error
          : "Failed to delete image";
      toast.error(msg);
    } finally {
      setDeletingUrls((prev) => {
        const next = new Set(prev);
        next.delete(image.url);
        return next;
      });
    }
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
    // Images already removed in real-time — just check total remaining
    if (existingImages.length + newFiles.length === 0)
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
      // No removeImagePublicIds/Urls needed — images were deleted immediately on X click
    };

    const formData = new FormData();
    newFiles.forEach((file) => formData.append("files", file));
    appendColorImageFiles(formData, variants);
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
        onChange={(e) => setForm({ ...form, price: normalizeNumericInput(e.target.value) })}
      />

      <label htmlFor="discount">Discount % (optional)</label>
      <Input
        value={form.discount}
        type="number"
        id="discount"
        min={0}
        max={90}
        placeholder="e.g. 10"
        onChange={(e) => setForm({ ...form, discount: normalizeNumericInput(e.target.value) })}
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
        value={form.categoryId}
        onChange={(e) => {
          const selected = categories.find((c) => c.id === e.target.value);
          setForm({
            ...form,
            category: selected?.category || "",
            categoryId: e.target.value,
          });
        }}
      >
        <option value="">Select a category</option>
        {categories.map((c) => (
          <option key={c.id} value={c.id}>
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
      {existingImages.length === 0 && newFiles.length === 0 && (
        <p className="text-sm text-neutral-500">No images. Add at least one below.</p>
      )}
      <div className="flex flex-wrap gap-2">
        {existingImages.map((img) => {
          const isDeleting = deletingUrls.has(img.url);
          return (
            <div key={img.url} className="relative">
              <Image
                src={img.url}
                alt="Product image"
                width={100}
                height={100}
                className={`rounded-sm object-cover transition-opacity ${
                  isDeleting ? "opacity-40" : ""
                }`}
                priority
              />
              <button
                type="button"
                onClick={() => removeExisting(img)}
                disabled={isDeleting}
                aria-label={isDeleting ? "Deleting image…" : "Remove image"}
                className="absolute -right-2 -top-2 rounded-full bg-red-600 p-0.5 text-white hover:bg-red-700 focus:outline-none focus:ring-2 focus:ring-red-400 disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {isDeleting ? (
                  <Loader2 size={14} className="animate-spin" />
                ) : (
                  <X size={14} />
                )}
              </button>
            </div>
          );
        })}
        {newPreviews.map((preview, index) => (
          <div key={`new-${preview}-${index}`} className="relative">
            <Image
              src={preview}
              alt={`New image ${index + 1}`}
              width={100}
              height={100}
              className="rounded-sm object-cover ring-2 ring-green-500"
            />
            <button
              type="button"
              onClick={() => removeNewImage(index)}
              aria-label={`Remove new image ${index + 1}`}
              className="absolute -right-2 -top-2 rounded-full bg-red-600 p-0.5 text-white hover:bg-red-700 focus:outline-none focus:ring-2 focus:ring-red-400"
            >
              <X size={14} />
            </button>
          </div>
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
