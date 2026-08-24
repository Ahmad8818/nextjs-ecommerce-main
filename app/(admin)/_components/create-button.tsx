"use client";

import { Button } from "@/components/ui/button";
import Link from "next/link";
import { usePathname } from "next/navigation";
import AddIcon from "@mui/icons-material/Add";

/**
 * Context-aware "create" shortcut in the admin navbar. It maps the current
 * admin section to that section's create route + label, and renders nothing on
 * sections that have no direct create action (orders, returns, inventory,
 * users, settings, dashboard). Previously this was hardcoded to "Create
 * Product" on every page, which was misleading.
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
    <Link href={action.href}>
      <Button size="sm" className="bg-green-600 max-sm:hidden">
        <AddIcon className="h-4 w-4 mr-1" />
        {action.label}
      </Button>
    </Link>
  );
};

export default CreateButton;
