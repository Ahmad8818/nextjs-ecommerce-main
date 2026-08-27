"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import React from "react";
import { useAuth } from "@/hooks/use-auth";

/**
 * Desktop primary navigation (md and up). The mobile equivalent lives in
 * `components/mobile/mobile-nav.tsx`; this component is no longer rendered
 * inside any drawer, so it carries only light desktop styling.
 */
const NavItem = () => {
  const pathname = usePathname();
  const { isAdmin } = useAuth();

  const routes = [
    {
      label: "Home",
      href: "/",
      exact: true,
    },
    {
      label: "Shop",
      href: "/shop",
      exact: false,
    },
    {
      label: "Featured",
      href: "/featured",
      exact: false,
    },
    {
      label: "Deals",
      href: "/deals",
      exact: false,
    },
    {
      label: "Admin",
      href: "/admin",
      exact: false,
    },
  ];

  return (
    <nav className="flex items-center gap-1">
      {routes.map((route) => {
        if (route.label === "Admin" && !isAdmin) {
          return null;
        }

        const isActive = route.exact
          ? pathname === route.href
          : pathname === route.href || pathname.startsWith(`${route.href}/`);

        return (
          <Link
            key={route.label}
            href={route.href}
            className={`px-3.5 py-2 text-sm font-medium transition-all duration-150 rounded-lg ${
              isActive
                ? "bg-neutral-100 text-neutral-900 font-semibold"
                : "text-neutral-600 hover:text-neutral-900 hover:bg-neutral-50"
            }`}
          >
            {route.label}
          </Link>
        );
      })}
    </nav>
  );
};

export default NavItem;

