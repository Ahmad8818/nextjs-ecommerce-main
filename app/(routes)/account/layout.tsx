import type { Metadata } from "next";
import Footer from "@/components/footer";
import AccountShell from "./_components/account-shell";

export const metadata: Metadata = {
  title: "My Account",
};

export default function AccountLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-neutral-50">
      <AccountShell>{children}</AccountShell>
      <Footer />
    </div>
  );
}
