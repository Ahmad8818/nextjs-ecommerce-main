"use client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import axios from "axios";
import Image from "next/image";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { normalizeNumericInput } from "@/lib/utils";
import toast from "react-hot-toast";

/**
 * Category create/edit form (Phase 2 redesign). A category now owns its own
 * image, active flag and sort order and is INDEPENDENT of billboards (the
 * billboard→category link lives on Billboard.categoryId). No billboard field.
 */
const NewCategorie = () => {
  const router = useRouter();
  const params = useParams();
  const categoryId = params.categoryId as string | undefined;

  const [form, setForm] = useState({
    category: "",
    active: true,
    sortOrder: "",
  });
  const [file, setFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!categoryId) return;
    axios
      .get(`/api/categories/edit/${categoryId}`)
      .then((res) => {
        const c = res.data;
        if (!c) return;
        setForm({
          category: c.category ?? "",
          active: c.active !== false,
          sortOrder: c.sortOrder != null ? String(c.sortOrder) : "",
        });
        if (c.image) setImagePreview(c.image);
      })
      .catch(() => toast.error("Could not load category"));
  }, [categoryId]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files?.[0] ?? null;
    setFile(selected);
    setImagePreview(selected ? URL.createObjectURL(selected) : imagePreview);
  };

  const submitHandler = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);

    if (form.category.trim().length < 2)
      return setError("Name must be at least 2 characters");

    const data = {
      category: form.category.trim(),
      active: form.active,
      ...(form.sortOrder !== "" ? { sortOrder: Number(form.sortOrder) } : {}),
    };

    const formData = new FormData();
    if (file) formData.append("file", file);
    formData.append("data", JSON.stringify(data));

    setIsLoading(true);
    try {
      if (categoryId) {
        await axios.put(`/api/categories/edit/${categoryId}`, formData);
        toast.success("Category updated");
      } else {
        await axios.post("/api/categories", formData);
        toast.success("Category created");
      }
      router.push("/admin/categories");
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
    <form onSubmit={submitHandler} className="flex max-w-xl flex-col gap-4">
      <div className="flex flex-col gap-y-2">
        <label htmlFor="category" className="font-semibold">
          Name
        </label>
        <Input
          id="category"
          type="text"
          value={form.category}
          placeholder="e.g. shoes"
          onChange={(e) => setForm({ ...form, category: e.target.value })}
        />
      </div>

      <div className="flex flex-col gap-y-2">
        <label htmlFor="file" className="font-semibold">
          Category Image
        </label>
        {imagePreview && (
          <Image
            src={imagePreview}
            alt="Category preview"
            width={120}
            height={120}
            className="rounded-sm object-cover"
          />
        )}
        <Input
          id="file"
          type="file"
          accept="image/*"
          onChange={handleFileChange}
          className="w-full"
        />
        <p className="text-xs text-neutral-500">
          Shown on the home &ldquo;Top Category&rdquo; carousel.
        </p>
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
          placeholder="0"
          onChange={(e) => setForm({ ...form, sortOrder: normalizeNumericInput(e.target.value) })}
          className="w-32"
        />
        <p className="text-xs text-neutral-500">Lower numbers appear first.</p>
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
            Visible in the store. Uncheck to hide without deleting.
          </p>
        </div>
      </div>

      {error && <p className="text-red-500">{error}</p>}

      <Button
        disabled={isLoading}
        type="submit"
        className="mt-2 w-fit bg-green-600 px-7"
      >
        {isLoading ? "Saving…" : categoryId ? "Save Changes" : "Create"}
      </Button>
    </form>
  );
};

export default NewCategorie;
