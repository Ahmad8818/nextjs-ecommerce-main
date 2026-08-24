import { Suspense } from "react";
import VerifyForm from "./verify-form";

export const metadata = { title: "Verify email" };

export default function VerifyPage() {
  return (
    <Suspense fallback={null}>
      <VerifyForm />
    </Suspense>
  );
}
