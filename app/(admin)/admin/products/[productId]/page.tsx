import TitleHeader from "@/app/(admin)/_components/title-header";
import EditProduct from "../_components/edit-product";

const EditPage = () => {
  return (
    <div className="p-4 mt-2 w-full max-w-6xl mx-auto">
      <TitleHeader title="Edit product" description="Edit a product" backUrl="/admin/products" backLabel="Back to Products" />
      <EditProduct />
    </div>
  );
};

export default EditPage;
