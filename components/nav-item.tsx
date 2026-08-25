"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import React from "react";
import { useAuth } from "@/hooks/use-auth";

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
    <nav className="flex items-center gap-1 max-md:flex-col max-md:items-stretch max-md:w-full max-md:mt-4 max-md:space-y-1">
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
            className={`px-3.5 py-2 text-sm font-medium transition-all duration-150 rounded-lg max-md:px-4 max-md:py-2.5 max-md:text-base ${
              isActive
                ? "bg-neutral-100 text-neutral-900 font-semibold max-md:bg-white/10 max-md:text-white"
                : "text-neutral-600 hover:text-neutral-900 hover:bg-neutral-50 max-md:text-neutral-300 max-md:hover:bg-white/5 max-md:hover:text-white"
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

