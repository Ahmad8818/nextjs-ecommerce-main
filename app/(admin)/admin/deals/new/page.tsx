import TitleHeader from "@/app/(admin)/_components/title-header";
import NewDeal from "../_components/new-deal";

const NewDealPage = () => {
  return (
    <div className="p-4 mt-2 w-full max-w-6xl mx-auto">
      <TitleHeader title="Create deal" description="Add a new promotion" backUrl="/admin/deals" backLabel="Back to Deals" />
      <NewDeal />
    </div>
  );
};

export default NewDealPage;
