"use client";

import Link from "next/link";
import { useAuth } from "@/hooks/use-auth";

/**
 * Session-aware account links for the footer. Renders guest links by default
 * (matching the server HTML, so hydration is stable) and swaps to member links
 * once /api/auth/me resolves — mirroring the navbar's session-driven behaviour,
 * so a logged-in user never sees "Sign in / Create account".
 */
const guestLinks = [
  { label: "Sign in", href: "/login" },
  { label: "Create account", href: "/signup" },
  { label: "Your cart", href: "/cart" },
];

const memberLinks = [
  { label: "My account", href: "/account" },
  { label: "My orders", href: "/account/orders" },
  { label: "Your cart", href: "/cart" },
];

const FooterAccountLinks = () => {
  const { isAuthenticated } = useAuth();
  const links = isAuthenticated ? memberLinks : guestLinks;

  return (
    <ul className="mt-4 space-y-2">
      {links.map((link) => (
        <li key={link.href}>
          <Link
            href={link.href}
            className="text-sm text-neutral-500 transition hover:text-neutral-900"
          >
            {link.label}
          </Link>
        </li>
      ))}
    </ul>
  );
};

export default FooterAccountLinks;
