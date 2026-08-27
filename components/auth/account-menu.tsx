"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { LayoutDashboard, LogOut, Package, User as UserIcon } from "lucide-react";
import toast from "react-hot-toast";
import { Button } from "@/components/ui/button";
import { useAuth, useLogout } from "@/hooks/use-auth";
import GoogleSessionBridge from "@/components/auth/google-session-bridge";

/**
 * Account control for the navbar, driven by OUR session (not Clerk).
 * Logged out → Sign in / Sign up. Logged in → avatar menu with Account,
 * Orders, Admin (role-gated), and Logout. Also mounts the Clerk→app bridge.
 */
export default function AccountMenu() {
  const { user, isLoading, isAdmin } = useAuth();
  const logout = useLogout();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, []);

  const onLogout = async () => {
    setOpen(false);
    try {
      await logout.mutateAsync();
      toast.success("Signed out");
      router.push("/");
      router.refresh();
    } catch {
      toast.error("Could not sign out");
    }
  };

  if (isLoading) {
    return (
      <>
        <GoogleSessionBridge />
        <div className="ml-2 h-9 w-9 rounded-full bg-neutral-200 animate-pulse" />
      </>
    );
  }

  if (!user) {
    return (
      <>
        <GoogleSessionBridge />
        {/* Mobile (<sm): a single compact icon so the header never crowds. */}
        <Button
          variant="ghost"
          size="icon"
          asChild
          className="sm:hidden text-neutral-700 hover:text-neutral-900 hover:bg-neutral-100"
        >
          <Link href="/login" aria-label="Sign in">
            <UserIcon className="h-5 w-5" />
          </Link>
        </Button>
        {/* sm and up: the full sign in / sign up pair (unchanged). */}
        <div className="hidden items-center gap-2 ml-2 sm:flex">
          <Button className="rounded-sm" variant="outline" asChild>
            <Link href="/login">Sign in</Link>
          </Button>
          <Button className="rounded-sm" asChild>
            <Link href="/signup">Sign up</Link>
          </Button>
        </div>
      </>
    );
  }

  const initial = (user.name || user.email || "?").charAt(0).toUpperCase();

  return (
    <>
      <GoogleSessionBridge />
      <div className="relative ml-2" ref={ref}>
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="flex h-9 w-9 items-center justify-center rounded-full bg-neutral-900 text-sm font-medium text-white overflow-hidden focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-neutral-400"
          aria-haspopup="menu"
          aria-expanded={open}
          aria-label="Account menu"
        >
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
        </button>

        {open && (
          <div
            role="menu"
            className="absolute right-0 mt-2 w-56 rounded-md border bg-white shadow-lg z-50 py-1"
          >
            <div className="px-3 py-2 border-b">
              <p className="text-sm font-medium text-neutral-900 truncate">
                {user.name || "Account"}
              </p>
              <p className="text-xs text-neutral-500 truncate">{user.email}</p>
            </div>

            <MenuLink href="/account" icon={<UserIcon size={16} />} onClick={() => setOpen(false)}>
              My Account
            </MenuLink>
            <MenuLink
              href="/account/orders"
              icon={<Package size={16} />}
              onClick={() => setOpen(false)}
            >
              My Orders
            </MenuLink>
            {isAdmin && (
              <MenuLink
                href="/admin"
                icon={<LayoutDashboard size={16} />}
                onClick={() => setOpen(false)}
              >
                Admin Dashboard
              </MenuLink>
            )}

            <button
              type="button"
              role="menuitem"
              onClick={onLogout}
              disabled={logout.isPending}
              className="w-full flex items-center gap-2 px-3 py-2 text-sm text-red-600 hover:bg-neutral-50 disabled:opacity-50"
            >
              <LogOut size={16} />
              {logout.isPending ? "Signing out…" : "Logout"}
            </button>
          </div>
        )}
      </div>
    </>
  );
}

function MenuLink({
  href,
  icon,
  children,
  onClick,
}: {
  href: string;
  icon: React.ReactNode;
  children: React.ReactNode;
  onClick: () => void;
}) {
  return (
    <Link
      href={href}
      role="menuitem"
      onClick={onClick}
      className="flex items-center gap-2 px-3 py-2 text-sm text-neutral-700 hover:bg-neutral-50"
    >
      {icon}
      {children}
    </Link>
  );
}
