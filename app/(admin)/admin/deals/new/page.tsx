import TitleHeader from "@/app/(admin)/_components/title-header";
import NewDeal from "../_components/new-deal";

const NewDealPage = () => {
  return (
    <div className="p-4 mt-2 w-3/4 max-md:w-full mx-auto">
      <TitleHeader title="Create deal" description="Add a new promotion" />
      <NewDeal />
    </div>
  );
};

export default NewDealPage;
