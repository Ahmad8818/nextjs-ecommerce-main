import TitleHeader from "@/app/(admin)/_components/title-header";
import NewDeal from "../../_components/new-deal";

const EditDealPage = () => {
  return (
    <div className="p-4 mt-2 w-3/4 max-md:w-full mx-auto">
      <TitleHeader title="Edit deal" description="Edit a promotion" />
      <NewDeal />
    </div>
  );
};

export default EditDealPage;
