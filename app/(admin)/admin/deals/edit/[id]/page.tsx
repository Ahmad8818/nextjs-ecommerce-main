import TitleHeader from "@/app/(admin)/_components/title-header";
import NewDeal from "../../_components/new-deal";

const EditDealPage = () => {
  return (
    <div className="p-4 mt-2 w-full max-w-6xl mx-auto">
      <TitleHeader title="Edit deal" description="Edit a promotion" backUrl="/admin/deals" backLabel="Back to Deals" />
      <NewDeal />
    </div>
  );
};

export default EditDealPage;
