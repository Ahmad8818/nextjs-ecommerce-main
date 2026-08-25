"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { Loader2, MapPin, Package, ShieldCheck, User as UserIcon } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import Container from "@/components/ui/container";

const NAV = [
  { href: "/account", label: "Profile", icon: UserIcon, exact: true },
  { href: "/account/addresses", label: "Addresses", icon: MapPin, exact: false },
  { href: "/account/orders", label: "Orders", icon: Package, exact: false },
  { href: "/account/security", label: "Security", icon: ShieldCheck, exact: false },
];

/**
 * Account area shell: gates on OUR session (redirects to /login when signed out)
 * and renders the section sidebar. Individual pages render into {children}.
 */
export default function AccountShell({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, isLoading } = useAuth();
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      router.replace(`/login?redirect=${encodeURIComponent(pathname || "/account")}`);
    }
  }, [isLoading, isAuthenticated, pathname, router]);

  if (isLoading || !isAuthenticated) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="h-7 w-7 animate-spin text-neutral-900" />
      </div>
    );
  }

  const isActive = (href: string, exact: boolean) =>
    exact ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);

  return (
    <Container>
      <div className="py-8 px-4 sm:px-6 lg:px-8 min-h-[70vh]">
        <div className="mb-8 border-b border-neutral-200/80 pb-5">
          <h1 className="text-3xl font-extrabold text-neutral-900 tracking-tight sm:text-4xl">
            My Account
          </h1>
          <p className="text-sm text-neutral-500 mt-1">Manage your personal information, addresses, and order history</p>
        </div>

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-[240px_1fr]">
          {/* Sidebar (horizontal scroll on mobile, vertical on desktop) */}
          <nav className="flex gap-1.5 overflow-x-auto rounded-2xl border border-neutral-200/80 bg-white p-2.5 shadow-subtle lg:flex-col lg:overflow-visible h-fit">
            {NAV.map(({ href, label, icon: Icon, exact }) => {
              const active = isActive(href, exact);
              return (
                <Link
                  key={href}
                  href={href}
                  className={`flex flex-shrink-0 items-center gap-2.5 rounded-xl px-4 py-2.5 text-sm font-semibold transition-all duration-150 ${
                    active
                      ? "bg-neutral-900 text-white shadow-sm"
                      : "text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900"
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  {label}
                </Link>
              );
            })}
          </nav>

          <div className="min-w-0">{children}</div>
        </div>
      </div>
    </Container>
  );
}

