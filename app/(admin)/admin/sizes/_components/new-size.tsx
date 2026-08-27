"use client";
import { useState, useEffect, Suspense } from "react";
import axios from "axios";
import { useRouter, useSearchParams } from "next/navigation";
import toast from "react-hot-toast";
import { Button } from "@/components/ui/button";
import { X } from "lucide-react";

type initialState = {
  sizes: string[];
  categoryId: string;
  newSize: string;
};

const NewSizeForm = () => {
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryCategoryId = searchParams.get("categoryId") || "";

  const [formData, setFormData] = useState<initialState>({
    categoryId: queryCategoryId,
    sizes: [],
    newSize: "",
  });

  const [errors, setErrors] = useState({
    sizes: "",
  });
  const [availableCategories, setAvailableCategories] = useState([]);

  useEffect(() => {
    if (queryCategoryId) {
      setFormData((prev) => ({ ...prev, categoryId: queryCategoryId }));
    }
  }, [queryCategoryId]);

  const addSize = () => {
    if (formData.newSize.trim() !== "") {
      setFormData((prevData) => ({
        ...prevData,
        sizes: [...prevData.sizes, formData.newSize],
        newSize: "",
      }));
    }
  };

  const removeSize = (indexToRemove: number) => {
    setFormData((prevData) => ({
      ...prevData,
      sizes: prevData.sizes.filter((_, index) => index !== indexToRemove),
    }));
  };

  const submitHandler = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErrors({
      sizes: "",
    });

    if (formData.sizes.length < 1) {
      setErrors((prevErrors) => ({
        ...prevErrors,
        sizes: formData.sizes.length < 2 ? "Must be at least 1 size" : "",
      }));

      return;
    }

    try {
      const res = await axios.post("/api/sizes", {
        categoryId: formData.categoryId,
        sizes: formData.sizes,
      });
      toast.success("Sizes added for the category.");
      router.push("/admin/sizes");
    } catch (error) {
      console.error(error);
      toast.error("Error occurred.");
    }
  };

  useEffect(() => {
    const fetchCategories = async () => {
      try {
        const response = await axios.get("/api/categories");
        setAvailableCategories(response.data);
      } catch (error) {
        console.error(error);
      }
    };

    fetchCategories();
  }, []);

  return (
    <>
      <form onSubmit={submitHandler} className="max-w-md">
        <div className="mb-4">
          <label htmlFor="category" className="block text-sm font-semibold">
            Choose a Category
          </label>
          <select
            className="w-full h-10 border rounded-md bg-background px-3 py-2 text-sm"
            name="category"
            id="category"
            required
            value={formData.categoryId}
            onChange={(e) =>
              setFormData({ ...formData, categoryId: e.target.value })
            }
          >
            <option value="">Select a category</option>
            {availableCategories?.map((category: any) => (
              <option key={category.id} value={category.id}>
                {category.category}
              </option>
            ))}
          </select>
        </div>
        <div className="mb-4 ">
          <label htmlFor="sizes" className="block text-sm font-semibold">
            Sizes
          </label>
          <div className="flex gap-2">
            <div>
              <input
                type="text"
                placeholder="Enter a size"
                value={formData.newSize}
                onChange={(e) =>
                  setFormData({ ...formData, newSize: e.target.value })
                }
                className="w-full h-10 border rounded-md px-3"
              />
            </div>
            <div>
              <button
                type="button"
                onClick={addSize}
                className="bg-blue-500 text-white h-10 px-4 rounded"
              >
                Add Size
              </button>
            </div>
          </div>
          <div className="flex items-center flex-wrap mt-3 gap-2">
            {formData.sizes.map((size, index) => (
              <span
                key={`${size}-${index}`}
                className="inline-flex items-center gap-1 rounded-md bg-blue-50 px-3 py-1.5 text-sm font-medium text-blue-700"
              >
                <span>{size}</span>
                <button
                  type="button"
                  onClick={() => removeSize(index)}
                  aria-label={`Remove ${size}`}
                  className="rounded-sm p-0.5 text-blue-500 hover:bg-blue-100 hover:text-blue-800 focus:outline-none focus:ring-2 focus:ring-blue-400"
                >
                  <X size={14} />
                </button>
              </span>
            ))}
          </div>
          {errors.sizes && <p className="text-red-500">{errors.sizes}</p>}
        </div>
        <Button type="submit" className="w-full bg-green-600">
          Add Sizes
        </Button>
      </form>
    </>
  );
};

const NewSize = () => (
  <Suspense fallback={<div className="text-sm text-neutral-500">Loading form...</div>}>
    <NewSizeForm />
  </Suspense>
);

export default NewSize;

