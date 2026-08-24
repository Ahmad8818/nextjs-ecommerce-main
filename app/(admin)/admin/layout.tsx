import Navbar from "../_components/Navbar";
import Sidebar from "../_components/Sidebar";
import { redirect } from "next/navigation";
import { getCurrentUser, isAdmin } from "@/lib/authz";

export const metadata = {
  title: "Admin | Kemal Store",
  description: `Admin for e-ecommerce, selling products, and new productivity`,
};

const AdminLayout = async ({ children }: { children: React.ReactNode }) => {
  // Server-side admin gate against OUR session (MongoDB role = source of truth).
  // Never trust Clerk unsafeMetadata. Non-admins are bounced to login.
  const user = await getCurrentUser();

  if (!user) {
    redirect("/login?redirect=/admin");
  }
  if (!isAdmin(user)) {
    redirect("/");
  }

  return (
    <div className="h-full">
      <Navbar />
      <main className="pt-14 flex h-full gap-x-7">
        <div className="w-64 shrink-0 hidden md:block">
          <Sidebar />
        </div>
        {children}
      </main>
    </div>
  );
};

export default AdminLayout;
