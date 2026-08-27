"use client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import axios from "axios";
import Image from "next/image";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { normalizeNumericInput } from "@/lib/utils";
import toast from "react-hot-toast";

type Category = { id: string; category: string };

/**
 * Billboard create/edit form (Phase 2 redesign). A billboard is a hero slide:
 * an image that links to a category. NO title. Sends multipart `file` +
 * `data` JSON { categoryId, active, sortOrder }.
 */
const NewBillboard = () => {
  const router = useRouter();
  const params = useParams();
  const id = params.id as string | undefined;

  const [categories, setCategories] = useState<Category[]>([]);
  const [form, setForm] = useState({
    categoryId: "",
    active: true,
    sortOrder: "",
  });
  const [file, setFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    axios
      .get("/api/categories")
      .then((res) => setCategories(Array.isArray(res.data) ? res.data : []))
      .catch(() => setCategories([]));
  }, []);

  useEffect(() => {
    if (!id) return;
    axios
      .get(`/api/billboards/edit/${id}`)
      .then((res) => {
        const b = res.data;
        if (!b) return;
        setForm({
          categoryId: b.categoryId ?? "",
          active: b.active !== false,
          sortOrder: b.sortOrder != null ? String(b.sortOrder) : "",
        });
        if (b.imageURL) setImagePreview(b.imageURL);
      })
      .catch(() => toast.error("Could not load billboard"));
  }, [id]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files?.[0] ?? null;
    setFile(selected);
    if (selected) setImagePreview(URL.createObjectURL(selected));
  };

  const submitHandler = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);

    if (!id && !file) return setError("A billboard image is required");
    if (!form.categoryId) return setError("Choose the category this slide links to");

    const data = {
      categoryId: form.categoryId,
      active: form.active,
      ...(form.sortOrder !== "" ? { sortOrder: Number(form.sortOrder) } : {}),
    };

    const formData = new FormData();
    if (file) formData.append("file", file);
    formData.append("data", JSON.stringify(data));

    setIsLoading(true);
    try {
      if (id) {
        await axios.put(`/api/billboards/edit/${id}`, formData);
        toast.success("Billboard updated");
      } else {
        await axios.post("/api/billboards", formData);
        toast.success("Billboard created");
      }
      router.push("/admin/billboards");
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
        <label htmlFor="file" className="font-semibold">
          Hero Image
        </label>
        {imagePreview && (
          <Image
            src={imagePreview}
            alt="Billboard preview"
            width={320}
            height={140}
            className="h-auto w-80 rounded-sm object-cover"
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
          Shown in the home hero slider. Wide landscape images work best.
        </p>
      </div>

      <div className="flex flex-col gap-y-2">
        <label htmlFor="categoryId" className="font-semibold">
          Links to Category
        </label>
        <select
          id="categoryId"
          value={form.categoryId}
          onChange={(e) => setForm({ ...form, categoryId: e.target.value })}
          className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
        >
          <option value="">Select a category…</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.category}
            </option>
          ))}
        </select>
        <p className="text-xs text-neutral-500">
          Clicking the slide opens this category in the shop.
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
            Show in the hero slider. Uncheck to hide without deleting.
          </p>
        </div>
      </div>

      {error && <p className="text-red-500">{error}</p>}

      <Button
        disabled={isLoading}
        type="submit"
        className="mt-2 w-fit bg-green-600 px-7"
      >
        {isLoading ? "Saving…" : id ? "Save Changes" : "Create"}
      </Button>
    </form>
  );
};

export default NewBillboard;
