import TitleHeader from "@/app/(admin)/_components/title-header";
import PaymentMethodForm from "../../_components/payment-method-form";

const EditPaymentMethodPage = () => {
  return (
    <div className="p-4 mt-2 w-full max-w-6xl mx-auto">
      <TitleHeader
        title="Edit payment method"
        description="Update details, images, or availability"
        backUrl="/admin/payment-methods"
        backLabel="Back to Payment Methods"
      />
      <PaymentMethodForm />
    </div>
  );
};

export default EditPaymentMethodPage;
