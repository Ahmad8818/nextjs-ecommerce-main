import Navbar from "../_components/Navbar";
import Sidebar from "../_components/Sidebar";
import { redirect } from "next/navigation";
import { getCurrentUser, isAdmin } from "@/lib/authz";

export const metadata = {
  title: "Admin Workspace | Dreamora Store",
  description: "Operations, inventory, and order management workspace",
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
    <div className="min-h-screen bg-neutral-50/70 text-neutral-900 font-sans antialiased">
      <Navbar />
      <Sidebar />
      <main className="pt-14 md:pl-64 transition-all duration-200">
        <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
          {children}
        </div>
      </main>
    </div>
  );
};

export default AdminLayout;

