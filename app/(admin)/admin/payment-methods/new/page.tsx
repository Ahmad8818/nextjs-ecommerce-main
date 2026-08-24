import TitleHeader from "@/app/(admin)/_components/title-header";
import PaymentMethodForm from "../_components/payment-method-form";

const NewPaymentMethodPage = () => {
  return (
    <div className="p-4 mt-2 w-3/4 max-md:w-full mx-auto">
      <TitleHeader
        title="Add payment method"
        description="Add Stripe, JazzCash, Easypaisa or Bank Transfer"
      />
      <PaymentMethodForm />
    </div>
  );
};

export default NewPaymentMethodPage;
