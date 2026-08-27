import TitleHeader from "@/app/(admin)/_components/title-header";
import AddProduct from "./_components/add-product";

const NewPage = () => {
  return (
    <div className="p-4 mt-2 w-full max-w-6xl mx-auto">
      <TitleHeader title="Create Product" description="Add a new product" backUrl="/admin/products" backLabel="Back to Products" />
      <AddProduct />
    </div>
  );
};

export default NewPage;
