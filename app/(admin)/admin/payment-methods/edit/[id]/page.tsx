import TitleHeader from "@/app/(admin)/_components/title-header";
import PaymentMethodForm from "../../_components/payment-method-form";

const EditPaymentMethodPage = () => {
  return (
    <div className="p-4 mt-2 w-3/4 max-md:w-full mx-auto">
      <TitleHeader
        title="Edit payment method"
        description="Update details, images, or availability"
      />
      <PaymentMethodForm />
    </div>
  );
};

export default EditPaymentMethodPage;
