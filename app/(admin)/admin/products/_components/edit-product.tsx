"use client";
import { useQuery } from "@tanstack/react-query";
import axios from "axios";
import { useParams, useRouter } from "next/navigation";
import EditForm from "./edit-form";
import Spinner from "@/components/Spinner";
import toast from "react-hot-toast";

export interface EditVariant {
  id: string;
  sizeId?: string | null;
  sizeName?: string | null;
  color?: string | null;
  sku: string;
  price: number;
  weightKg?: number | null;
  stockQuantity: number;
  reservedQuantity: number;
  lowStockThreshold: number;
  active: boolean;
}

export interface ProductEditData {
  id: string;
  title: string;
  description: string;
  price: number;
  discount?: number | null;
  featured: boolean;
  active?: boolean | null;
  category: string;
  categoryId: string;
  imageURLs: string[];
  imagePublicIds?: string[];
  variants: EditVariant[];
}

const EditProduct = () => {
  const params = useParams();
  const router = useRouter();
  const productId = Array.isArray(params.productId)
    ? params.productId[0]
    : (params.productId as string);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["admin-product", productId],
    queryFn: async () => {
      const { data } = await axios.get(`/api/product/edit/${productId}`);
      return data as ProductEditData;
    },
    enabled: !!productId,
  });

  if (isLoading) {
    return (
      <div className="flex justify-center py-10">
        <Spinner />
      </div>
    );
  }

  if (isError || !data) {
    return (
      <div className="flex flex-col items-center gap-3 py-10">
        <p className="text-neutral-600">Could not load this product.</p>
        <button
          onClick={() => refetch()}
          className="rounded-md bg-neutral-800 px-4 py-2 text-white"
        >
          Retry
        </button>
      </div>
    );
  }

  const handleFormSubmit = async (formData: FormData) => {
    try {
      await axios.put(`/api/product/edit/${productId}`, formData);
      toast.success("Product updated successfully");
      router.push("/admin/products");
      router.refresh();
    } catch (error) {
      const msg =
        axios.isAxiosError(error) && error.response?.data?.error
          ? error.response.data.error
          : "Something went wrong";
      toast.error(msg);
    }
  };

  return (
    <div className="flex justify-center max-md:justify-start">
      <EditForm onSubmit={handleFormSubmit} data={data} productId={productId} />
    </div>
  );
};

export default EditProduct;
