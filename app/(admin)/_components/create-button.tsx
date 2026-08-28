"use client";

import { Button } from "@/components/ui/button";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Plus } from "lucide-react";

/**
 * Context-aware "create" shortcut in the admin navbar. It maps the current
 * admin section to that section's create route + label, and renders nothing on
 * sections that have no direct create action (orders, returns, inventory,
 * users, settings, dashboard).
 */
const CREATE_ACTIONS: { match: string; href: string; label: string }[] = [
  { match: "/admin/products", href: "/admin/products/new", label: "New Product" },
  { match: "/admin/billboards", href: "/admin/billboards/new", label: "New Billboard" },
  { match: "/admin/categories", href: "/admin/categories/new", label: "New Category" },
  { match: "/admin/deals", href: "/admin/deals/new", label: "New Deal" },
  {
    match: "/admin/payment-methods",
    href: "/admin/payment-methods/new",
    label: "New Method",
  },
  { match: "/admin/sizes", href: "/admin/sizes/new", label: "New Size" },
];

const CreateButton = () => {
  const pathname = usePathname();
  const action = CREATE_ACTIONS.find((a) => pathname.startsWith(a.match));

  // No create action for this section, or already on the create form itself.
  if (!action || pathname.startsWith(action.href)) return null;

  return (
    <Button asChild size="sm" className="rounded-full gap-1.5 px-4 font-bold shadow-sm">
      <Link href={action.href}>
        <Plus size={16} />
        <span>{action.label}</span>
      </Link>
    </Button>
  );
};

export default CreateButton;

