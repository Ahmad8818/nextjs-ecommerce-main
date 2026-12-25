"use client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CURRENCY } from "@/lib/currency";
import axios from "axios";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { X } from "lucide-react";
import { normalizeNumericInput } from "@/lib/utils";
import VariantEditor, {
  type CategorySize,
  type VariantRow,
  serializeVariants,
  appendColorImageFiles,
  validateVariants,
} from "../../_components/variant-editor";

type Category = { id: string; category: string };

const AddProduct = () => {
  const router = useRouter();

  const [categories, setCategories] = useState<Category[]>([]);
  const [categorySizes, setCategorySizes] = useState<CategorySize[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [imagePreviews, setImagePreviews] = useState<string[]>([]);
  const [variants, setVariants] = useState<VariantRow[]>([]);

  const [form, setForm] = useState({
    title: "",
    description: "",
    price: "",
    discount: "",
    category: "",
    categoryId: "",
    featured: false,
    active: true,
    files: [] as File[],
  });

  const [errors, setErrors] = useState<Record<string, string>>({});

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
    setForm((prev) => ({ ...prev, files: [...prev.files, ...list] }));
    setImagePreviews((prev) => [...prev, ...list.map((f) => URL.createObjectURL(f))]);
  };

  const removeImage = (indexToRemove: number) => {
    setForm((prev) => ({
      ...prev,
      files: prev.files.filter((_, index) => index !== indexToRemove),
    }));
    setImagePreviews((prev) => prev.filter((_, index) => index !== indexToRemove));
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const nextErrors: Record<string, string> = {};
    if (form.title.trim().length < 4)
      nextErrors.title = "Title must be at least 4 characters";
    if (form.description.trim().length < 4)
      nextErrors.description = "Description must be at least 4 characters";
    if (!form.price || Number(form.price) <= 0)
      nextErrors.price = "Enter a base price greater than 0";
    if (!form.categoryId) nextErrors.category = "Please select a category";
    if (form.files.length === 0) nextErrors.files = "Add at least one image";

    const variantError = validateVariants(variants);
    if (variantError) nextErrors.variants = variantError;

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    const requestData = {
      title: form.title.trim(),
      description: form.description.trim(),
      price: Number(form.price),
      ...(form.discount ? { discount: Number(form.discount) } : {}),
      featured: form.featured,
      active: form.active,
      category: form.category,
      categoryId: form.categoryId,
      variants: serializeVariants(variants),
    };

    const formData = new FormData();
    form.files.forEach((file) => formData.append("files", file));
    appendColorImageFiles(formData, variants);
    formData.append("requestData", JSON.stringify(requestData));

    try {
      setIsLoading(true);
      await axios.post("/api/product", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      toast.success("Product created successfully");
      router.push("/admin/products");
      router.refresh();
    } catch (error) {
      const msg =
        axios.isAxiosError(error) && error.response?.data?.error
          ? error.response.data.error
          : "Something went wrong!";
      toast.error(msg);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex justify-center max-md:justify-start">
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
          placeholder="Enter product name"
          onChange={(e) => setForm({ ...form, title: e.target.value })}
        />
        {errors.title && <p className="text-red-500">{errors.title}</p>}

        <label htmlFor="price">Base Price ({CURRENCY.symbol})</label>
        <Input
          value={form.price}
          type="number"
          id="price"
          min={1}
          required
          placeholder="Enter base price"
          onChange={(e) => setForm({ ...form, price: normalizeNumericInput(e.target.value) })}
        />
        <p className="text-xs text-neutral-500">
          Used when the product has no variants. Variant prices below override this.
        </p>
        {errors.price && <p className="text-red-500">{errors.price}</p>}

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
          placeholder="Enter product description"
          onChange={(e) => setForm({ ...form, description: e.target.value })}
        />
        {errors.description && <p className="text-red-500">{errors.description}</p>}

        <label htmlFor="category">Category</label>
        <select
          className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
          id="category"
          required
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
        {errors.category && <p className="text-red-500">{errors.category}</p>}

        <div className="my-2">
          <VariantEditor
            rows={variants}
            onChange={setVariants}
            categorySizes={categorySizes}
          />
          {errors.variants && <p className="text-red-500">{errors.variants}</p>}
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

        <label htmlFor="image">Product Images</label>
        <Input
          type="file"
          id="image"
          accept="image/*"
          required
          onChange={handleFileChange}
          multiple
        />
        {errors.files && <p className="text-red-500">{errors.files}</p>}
        <div className="flex flex-wrap gap-2">
          {imagePreviews.map((preview, index) => (
            <div key={`${preview}-${index}`} className="relative">
              <Image
                src={preview}
                alt={`Preview ${index + 1}`}
                width={100}
                height={100}
                className="rounded-sm object-cover"
              />
              <button
                type="button"
                onClick={() => removeImage(index)}
                aria-label={`Remove image ${index + 1}`}
                className="absolute -right-2 -top-2 rounded-full bg-red-600 p-0.5 text-white hover:bg-red-700 focus:outline-none focus:ring-2 focus:ring-red-400"
              >
                <X size={14} />
              </button>
            </div>
          ))}
        </div>

        <Button disabled={isLoading} className="mt-2 bg-green-600">
          {isLoading ? "Creating…" : "Add Product"}
        </Button>
      </form>
    </div>
  );
};

export default AddProduct;
