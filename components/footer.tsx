"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import Logo from "./Logo";
import FooterAccountLinks from "./footer-account-links";
import { siteConfig } from "@/config/site";
import {
  Facebook,
  Instagram,
  MapPin,
  Mail,
  MessageCircle,
  Phone,
  RotateCcw,
  ShieldCheck,
  Truck,
  Twitter,
  Youtube,
  Music2,
  Clock3,
} from "lucide-react";

type PublicStoreSettings = {
  storeName?: string | null;
  description?: string | null;
  supportEmail?: string | null;
  storePhone?: string | null;
  whatsapp?: string | null;
  address?: string | null;
  supportHours?: string | null;
  social?: Record<string, string> | null;
};

const shopLinks = [
  { label: "All Products", href: "/shop" },
  { label: "Featured Collections", href: "/featured" },
  { label: "Deals & Offers", href: "/deals" },
];

const socialIcons = {
  facebook: Facebook,
  instagram: Instagram,
  twitter: Twitter,
  x: Twitter,
  youtube: Youtube,
  tiktok: Music2,
} as const;

function normalizeUrl(value: string | null | undefined, type: "social" | "phone" | "whatsapp" | "email") {
  if (!value) return null;
  const trimmed = value.trim();
  if (!trimmed) return null;

  if (type === "email") return `mailto:${trimmed}`;
  if (type === "phone") return `tel:${trimmed.replace(/\s+/g, "")}`;
  if (type === "whatsapp") {
    const digits = trimmed.replace(/\D/g, "");
    if (!digits) return null;
    return `https://wa.me/${digits}`;
  }

  return /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
}

const Footer = () => {
  const [settings, setSettings] = useState<PublicStoreSettings>({});
  const year = new Date().getFullYear();

  useEffect(() => {
    let mounted = true;

    fetch("/api/settings")
      .then(async (res) => {
        if (!res.ok) return null;
        const json = await res.json();
        if (mounted) setSettings(json || {});
      })
      .catch(() => undefined);

    return () => {
      mounted = false;
    };
  }, []);

  const storeName = settings.storeName || siteConfig.name;
  const storeDescription = settings.description || siteConfig.description;
  const socialLinks = Object.entries(settings.social ?? {}).filter(
    ([, url]) => typeof url === "string" && url.trim().length > 0
  );
  const supportEmail = settings.supportEmail || null;
  const phoneNumber = settings.storePhone || null;
  const whatsapp = settings.whatsapp || null;
  const address = settings.address || "Faisalabad, Pakistan";
  const supportHours = settings.supportHours || "Mon - Sat: 9:00 AM - 8:00 PM";

  return (
    <footer className="mt-20 border-t border-neutral-200 bg-neutral-900 text-neutral-300">
      <div className="border-b border-neutral-800 bg-neutral-950/50">
        <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-3">
            <div className="flex items-center gap-3 text-left">
              <div className="rounded-xl bg-neutral-800 p-2.5 text-white">
                <Truck size={20} />
              </div>
              <div>
                <p className="text-sm font-semibold text-white">Express Delivery</p>
                <p className="text-xs text-neutral-400">Fast, nationwide shipping across Pakistan</p>
              </div>
            </div>

            <div className="flex items-center gap-3 text-left">
              <div className="rounded-xl bg-neutral-800 p-2.5 text-white">
                <ShieldCheck size={20} />
              </div>
              <div>
                <p className="text-sm font-semibold text-white">Secure Payments</p>
                <p className="text-xs text-neutral-400">Encrypted checkout & verified transactions</p>
              </div>
            </div>

            <div className="flex items-center gap-3 text-left sm:col-span-2 xl:col-span-1">
              <div className="rounded-xl bg-neutral-800 p-2.5 text-white">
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

      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-8 md:grid-cols-2 xl:grid-cols-5">
          <div className="space-y-4 xl:col-span-2">
            <div className="inline-block rounded-xl bg-white p-1.5">
              <Logo />
            </div>

            <p className="max-w-md text-sm leading-relaxed text-neutral-400">
              {storeDescription}
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              {socialLinks.length > 0 ? (
                socialLinks.map(([platform, url]) => {
                  const Icon = socialIcons[platform.toLowerCase() as keyof typeof socialIcons] ?? MessageCircle;
                  const href = normalizeUrl(String(url), "social");

                  if (!href) return null;

                  return (
                    <Link
                      key={platform}
                      href={href}
                      target="_blank"
                      rel="noreferrer"
                      aria-label={platform}
                      className="flex h-10 w-10 items-center justify-center rounded-full border border-neutral-700 bg-neutral-800 text-neutral-200 transition hover:border-neutral-500 hover:bg-neutral-700 hover:text-white"
                    >
                      <Icon size={16} />
                    </Link>
                  );
                })
              ) : (
                <div className="text-xs uppercase tracking-[0.2em] text-neutral-500">Follow us</div>
              )}
            </div>
          </div>

          <div>
            <h3 className="text-xs font-bold uppercase tracking-[0.18em] text-white">Shop</h3>
            <ul className="mt-4 space-y-3">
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

          <div>
            <h3 className="text-xs font-bold uppercase tracking-[0.18em] text-white">Contact</h3>
            <ul className="mt-4 space-y-3 text-sm text-neutral-400">
              {supportEmail && (
                <li>
                  <a href={normalizeUrl(supportEmail, "email") ?? undefined} className="inline-flex items-center gap-2 hover:text-white">
                    <Mail size={14} />
                    {supportEmail}
                  </a>
                </li>
              )}

              {phoneNumber && (
                <li>
                  <a href={normalizeUrl(phoneNumber, "phone") ?? undefined} className="inline-flex items-center gap-2 hover:text-white">
                    <Phone size={14} />
                    {phoneNumber}
                  </a>
                </li>
              )}

              {whatsapp && (
                <li>
                  <a href={normalizeUrl(whatsapp, "whatsapp") ?? undefined} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 hover:text-white">
                    <MessageCircle size={14} />
                    WhatsApp
                  </a>
                </li>
              )}

              {address && (
                <li className="flex items-start gap-2">
                  <MapPin size={14} className="mt-0.5 shrink-0" />
                  <span>{address}</span>
                </li>
              )}

              {supportHours && (
                <li className="flex items-start gap-2">
                  <Clock3 size={14} className="mt-0.5 shrink-0" />
                  <span>{supportHours}</span>
                </li>
              )}
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-bold uppercase tracking-[0.18em] text-white">Account</h3>
            <div className="mt-4 text-sm text-neutral-400">
              <FooterAccountLinks />
            </div>
          </div>
        </div>

        <div className="mt-12 flex flex-col gap-4 border-t border-neutral-800 pt-8 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs text-neutral-500">
            © {year} {storeName}. All rights reserved.
          </p>

          <div className="flex flex-wrap items-center gap-4 text-xs text-neutral-500">
            <Link href="/shop" className="transition-colors hover:text-neutral-300">Shop</Link>
            <Link href="/featured" className="transition-colors hover:text-neutral-300">Featured</Link>
            <Link href="/deals" className="transition-colors hover:text-neutral-300">Deals</Link>
            <Link href="/account" className="transition-colors hover:text-neutral-300">Account</Link>
          </div>
        </div>
      </div>
    </footer>
  );
};

export default Footer;

