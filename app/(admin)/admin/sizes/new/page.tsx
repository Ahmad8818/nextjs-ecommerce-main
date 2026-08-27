import TitleHeader from "@/app/(admin)/_components/title-header";
import NewSize from "../_components/new-size";

const NewSizePage = () => {
  return (
    <div className="p-4 mt-2 w-full max-w-6xl mx-auto">
      <TitleHeader title="Create size" description="Add a new size" backUrl="/admin/sizes" backLabel="Back to Sizes" />
      <NewSize />
    </div>
  );
};

export default NewSizePage;
