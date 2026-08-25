"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  ShoppingCart,
  RotateCcw,
  Package,
  Boxes,
  FolderTree,
  Ruler,
  Image as ImageIcon,
  Tag,
  CreditCard,
  Truck,
  Users,
  Settings,
  LucideIcon,
} from "lucide-react";

interface NavGroup {
  title: string;
  items: {
    label: string;
    icon: LucideIcon;
    href: string;
  }[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    title: "OVERVIEW",
    items: [
      { label: "Dashboard", icon: LayoutDashboard, href: "/admin" },
    ],
  },
  {
    title: "COMMERCE",
    items: [
      { label: "Orders", icon: ShoppingCart, href: "/admin/orders" },
      { label: "Returns", icon: RotateCcw, href: "/admin/returns" },
    ],
  },
  {
    title: "CATALOG",
    items: [
      { label: "Products", icon: Package, href: "/admin/products" },
      { label: "Inventory", icon: Boxes, href: "/admin/inventory" },
      { label: "Categories", icon: FolderTree, href: "/admin/categories" },
      { label: "Sizes", icon: Ruler, href: "/admin/sizes" },
      { label: "Billboards", icon: ImageIcon, href: "/admin/billboards" },
      { label: "Deals", icon: Tag, href: "/admin/deals" },
    ],
  },
  {
    title: "OPERATIONS",
    items: [
      { label: "Delivery", icon: Truck, href: "/admin/delivery" },
      { label: "Payment Methods", icon: CreditCard, href: "/admin/payment-methods" },
    ],
  },
  {
    title: "CUSTOMERS",
    items: [
      { label: "Manage Users", icon: Users, href: "/admin/users" },
    ],
  },
  {
    title: "SYSTEM",
    items: [
      { label: "Settings", icon: Settings, href: "/admin/settings" },
    ],
  },
];

interface NavItemProps {
  onItemClick?: () => void;
}

const NavItem: React.FC<NavItemProps> = ({ onItemClick }) => {
  const pathname = usePathname();

  const isActive = (href: string) => {
    if (href === "/admin") return pathname === "/admin";
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  return (
    <div className="space-y-6 px-3 py-4">
      {NAV_GROUPS.map((group) => (
        <div key={group.title} className="space-y-1.5">
          <h3 className="px-3 text-[10px] font-bold uppercase tracking-wider text-neutral-400">
            {group.title}
          </h3>
          <div className="space-y-0.5">
            {group.items.map((item) => {
              const active = isActive(item.href);
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={onItemClick}
                  className={`flex items-center gap-3 rounded-xl px-3 py-2 text-xs font-semibold transition-all duration-150 ${
                    active
                      ? "bg-neutral-900 text-white shadow-sm ring-1 ring-neutral-900"
                      : "text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900"
                  }`}
                >
                  <Icon size={16} className={active ? "text-white" : "text-neutral-500"} />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
};

export default NavItem;

