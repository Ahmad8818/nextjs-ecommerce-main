import TitleHeader from "@/app/(admin)/_components/title-header";
import PaymentMethodForm from "../_components/payment-method-form";

const NewPaymentMethodPage = () => {
  return (
    <div className="p-4 mt-2 w-full max-w-6xl mx-auto">
      <TitleHeader
        title="Add payment method"
        description="Add Cash on Delivery, JazzCash, Easypaisa or Bank Transfer"
        backUrl="/admin/payment-methods"
        backLabel="Back to Payment Methods"
      />
      <PaymentMethodForm />
    </div>
  );
};

export default NewPaymentMethodPage;
