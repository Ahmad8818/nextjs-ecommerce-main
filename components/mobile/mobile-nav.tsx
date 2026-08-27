"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import {
  Menu,
  Home,
  Store,
  Sparkles,
  Tag,
  User as UserIcon,
  Package,
  LogOut,
  LayoutDashboard,
  ChevronRight,
} from "lucide-react";
import toast from "react-hot-toast";

import Logo from "@/components/Logo";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { useCustomerUi } from "@/hooks/use-customer-ui";
import { useAuth, useLogout } from "@/hooks/use-auth";

/**
 * Customer mobile navigation drawer (storefront only).
 *
 * Renders EXCLUSIVELY customer navigation + session-aware account actions.
 * It never imports or renders any admin navigation — admins get a single,
 * clearly separated "Admin Panel" link (gated on `isAdmin`), not the admin
 * tab list. State is owned by `use-customer-ui` (separate from the admin
 * sidebar store). Escape / overlay-click / focus-trap / scroll-lock come from
 * the Radix Sheet primitive.
 */

const NAV_LINKS = [
  { label: "Home", href: "/", icon: Home, exact: true },
  { label: "Shop", href: "/shop", icon: Store, exact: false },
  { label: "Featured", href: "/featured", icon: Sparkles, exact: false },
  { label: "Deals", href: "/deals", icon: Tag, exact: false },
];

const MobileNav = () => {
  const pathname = usePathname();
  const router = useRouter();
  const { user, isLoading, isAdmin } = useAuth();
  const logout = useLogout();

  const isOpen = useCustomerUi((s) => s.isMobileNavOpen);
  const openMobileNav = useCustomerUi((s) => s.openMobileNav);
  const closeMobileNav = useCustomerUi((s) => s.closeMobileNav);

  // Close the drawer whenever navigation occurs.
  useEffect(() => {
    closeMobileNav();
  }, [pathname, closeMobileNav]);

  const onLogout = async () => {
    closeMobileNav();
    try {
      await logout.mutateAsync();
      toast.success("Signed out");
      router.push("/");
      router.refresh();
    } catch {
      toast.error("Could not sign out");
    }
  };

  const initial = (user?.name || user?.email || "?").charAt(0).toUpperCase();

  return (
    <>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        onClick={openMobileNav}
        className="md:hidden text-neutral-700 hover:text-neutral-900 hover:bg-neutral-100"
        aria-label="Open menu"
      >
        <Menu className="h-5 w-5" />
      </Button>

      <Sheet open={isOpen} onOpenChange={(open) => (open ? openMobileNav() : closeMobileNav())}>
        <SheetContent
          side="left"
          className="flex w-[84%] max-w-[320px] flex-col gap-0 bg-white p-0"
        >
          <SheetTitle className="sr-only">Menu</SheetTitle>

          {/* Header */}
          <div className="flex h-16 items-center border-b border-neutral-100 px-5">
            <Logo />
          </div>

          {/* Scrollable body: nav + account */}
          <div className="flex-1 overflow-y-auto">
            <nav className="space-y-1 px-3 py-4">
              {NAV_LINKS.map((link) => {
                const isActive = link.exact
                  ? pathname === link.href
                  : pathname === link.href || pathname.startsWith(`${link.href}/`);
                const Icon = link.icon;
                return (
                  <Link
                    key={link.href}
                    href={link.href}
                    onClick={closeMobileNav}
                    className={`flex items-center gap-3 rounded-xl px-3 py-3 text-[15px] font-medium transition-colors ${
                      isActive
                        ? "bg-neutral-100 text-neutral-900"
                        : "text-neutral-700 hover:bg-neutral-50 hover:text-neutral-900"
                    }`}
                  >
                    <Icon className="h-5 w-5 text-neutral-500" />
                    <span>{link.label}</span>
                  </Link>
                );
              })}
            </nav>

            <div className="mx-5 border-t border-neutral-100" />

            {/* Account section */}
            <div className="px-3 py-4">
              {isLoading ? (
                <div className="space-y-2 px-3">
                  <div className="h-4 w-32 animate-pulse rounded bg-neutral-100" />
                  <div className="h-4 w-24 animate-pulse rounded bg-neutral-100" />
                </div>
              ) : user ? (
                <div className="space-y-1">
                  {/* Identity */}
                  <div className="flex items-center gap-3 px-3 pb-2">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-neutral-900 text-sm font-medium text-white">
                      {user.image ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={user.image}
                          alt={user.name || "Account"}
                          className="h-9 w-9 object-cover"
                          referrerPolicy="no-referrer"
                        />
                      ) : (
                        initial
                      )}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-neutral-900">
                        {user.name || "Account"}
                      </p>
                      <p className="truncate text-xs text-neutral-500">{user.email}</p>
                    </div>
                  </div>

                  <AccountLink href="/account" icon={UserIcon} onClick={closeMobileNav}>
                    My Account
                  </AccountLink>
                  <AccountLink href="/account/orders" icon={Package} onClick={closeMobileNav}>
                    My Orders
                  </AccountLink>

                  <button
                    type="button"
                    onClick={onLogout}
                    disabled={logout.isPending}
                    className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-[15px] font-medium text-red-600 transition-colors hover:bg-red-50 disabled:opacity-50"
                  >
                    <LogOut className="h-5 w-5" />
                    <span>{logout.isPending ? "Signing out…" : "Logout"}</span>
                  </button>
                </div>
              ) : (
                <div className="space-y-2 px-1">
                  <Button className="w-full" asChild>
                    <Link href="/login" onClick={closeMobileNav}>
                      Sign in
                    </Link>
                  </Button>
                  <Button variant="outline" className="w-full" asChild>
                    <Link href="/signup" onClick={closeMobileNav}>
                      Create account
                    </Link>
                  </Button>
                </div>
              )}
            </div>

            {/* Admin entry — confirmed admins only, visually separated from
                customer navigation. Links into the admin app; the admin
                sidebar/tabs live only inside /admin. */}
            {user && isAdmin && (
              <>
                <div className="mx-5 border-t border-neutral-100" />
                <div className="px-3 py-4">
                  <p className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-neutral-400">
                    Admin
                  </p>
                  <Link
                    href="/admin"
                    onClick={closeMobileNav}
                    className="flex items-center justify-between rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-3 text-[15px] font-medium text-neutral-900 transition-colors hover:bg-neutral-100"
                  >
                    <span className="flex items-center gap-3">
                      <LayoutDashboard className="h-5 w-5 text-neutral-600" />
                      Admin Panel
                    </span>
                    <ChevronRight className="h-4 w-4 text-neutral-400" />
                  </Link>
                </div>
              </>
            )}
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
};

function AccountLink({
  href,
  icon: Icon,
  children,
  onClick,
}: {
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  children: React.ReactNode;
  onClick: () => void;
}) {
  return (
    <Link
      href={href}
      onClick={onClick}
      className="flex items-center gap-3 rounded-xl px-3 py-3 text-[15px] font-medium text-neutral-700 transition-colors hover:bg-neutral-50 hover:text-neutral-900"
    >
      <Icon className="h-5 w-5 text-neutral-500" />
      <span>{children}</span>
    </Link>
  );
}

export default MobileNav;
