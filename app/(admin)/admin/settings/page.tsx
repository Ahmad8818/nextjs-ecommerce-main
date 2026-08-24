import TitleHeader from "@/app/(admin)/_components/title-header";
import SettingsForm from "./_components/settings-form";

const SettingsPage = () => {
  return (
    <div className="p-4 mt-2 w-3/4 max-md:w-full mx-auto">
      <TitleHeader
        title="Store Settings"
        description="Store identity, currency, contact details and social links. Used across the storefront."
      />
      <SettingsForm />
    </div>
  );
};

export default SettingsPage;
