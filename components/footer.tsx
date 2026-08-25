import Link from "next/link";
import Logo from "./Logo";
import { siteConfig } from "@/config/site";
import FooterAccountLinks from "./footer-account-links";
import { ShieldCheck, Truck, RotateCcw } from "lucide-react";

const shopLinks = [
  { label: "All Products", href: "/shop" },
  { label: "Featured Collections", href: "/featured" },
  { label: "Deals & Offers", href: "/deals" },
];

const Footer = () => {
  const year = new Date().getFullYear();

  return (
    <footer className="mt-20 border-t border-neutral-200 bg-neutral-900 text-neutral-300">
      {/* Service Highlights */}
      <div className="border-b border-neutral-800 bg-neutral-950/50">
        <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-3 text-center sm:text-left">
            <div className="flex items-center justify-center sm:justify-start gap-3">
              <div className="p-2.5 rounded-xl bg-neutral-800 text-white">
                <Truck size={20} />
              </div>
              <div>
                <p className="text-sm font-semibold text-white">Express Delivery</p>
                <p className="text-xs text-neutral-400">Fast, nationwide shipping across Pakistan</p>
              </div>
            </div>
            <div className="flex items-center justify-center sm:justify-start gap-3">
              <div className="p-2.5 rounded-xl bg-neutral-800 text-white">
                <ShieldCheck size={20} />
              </div>
              <div>
                <p className="text-sm font-semibold text-white">Secure Payments</p>
                <p className="text-xs text-neutral-400">Encrypted checkout & verified transactions</p>
              </div>
            </div>
            <div className="flex items-center justify-center sm:justify-start gap-3">
              <div className="p-2.5 rounded-xl bg-neutral-800 text-white">
                <RotateCcw size={20} />
              </div>
              <div>
                <p className="text-sm font-semibold text-white">Customer Guarantee</p>
                <p className="text-xs text-neutral-400">Authentic quality on every product</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-10 sm:grid-cols-2 lg:grid-cols-4">
          {/* Brand */}
          <div className="lg:col-span-2 space-y-4">
            <div className="inline-block p-1.5 rounded-xl bg-white">
              <Logo />
            </div>
            <p className="max-w-sm text-sm text-neutral-400 leading-relaxed">
              {siteConfig.description}. Discover curated products, transparent pricing, and exceptional customer experience.
            </p>
          </div>

          {/* Shop */}
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-white">
              Shop Catalog
            </h3>
            <ul className="mt-4 space-y-2.5">
              {shopLinks.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    className="text-sm text-neutral-400 transition-colors hover:text-white"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Account */}
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-white">
              Customer Account
            </h3>
            <div className="mt-4 text-sm text-neutral-400">
              <FooterAccountLinks />
            </div>
          </div>
        </div>

        <div className="mt-12 border-t border-neutral-800 pt-8 flex flex-col sm:flex-row items-center justify-between gap-4">
          <p className="text-xs text-neutral-500">
            © {year} {siteConfig.name}. All rights reserved. Built with modern Web technology.
          </p>
          <div className="flex items-center gap-6 text-xs text-neutral-500">
            <Link href="/shop" className="hover:text-neutral-300 transition-colors">Shop</Link>
            <Link href="/account" className="hover:text-neutral-300 transition-colors">Account</Link>
          </div>
        </div>
      </div>
    </footer>
  );
};

export default Footer;

