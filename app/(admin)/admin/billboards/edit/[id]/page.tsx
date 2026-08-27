import TitleHeader from "@/app/(admin)/_components/title-header";
import NewBillboard from "../../_components/new-billboard";

const EditBillboardPage = () => {
  return (
    <div className="p-4 mt-2 w-full max-w-6xl mx-auto">
      <TitleHeader title="Edit billboard" description="Edit a billboard" backUrl="/admin/billboards" backLabel="Back to Billboards" />
      <NewBillboard />
    </div>
  );
};

export default EditBillboardPage;
