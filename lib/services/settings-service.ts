import type { StoreSettings } from "@prisma/client";
import { db } from "@/lib/db";
import { CURRENCY, type CurrencyConfig } from "@/lib/currency";

/**
 * Store settings singleton (Phase 4). A single row keyed "singleton" holds the
 * store identity, contact details, social links and currency. Server code reads
 * it for currency + contact; the admin Settings hub writes it.
 *
 * The row is created lazily on first read so a fresh install always has sane
 * defaults (schema @default values). Never assume it exists — always upsert.
 */

const SINGLETON_KEY = "singleton";

/** Locale per known currency code (PKR default). Symbol comes from the row. */
const LOCALE_BY_CODE: Record<string, string> = {
  PKR: "en-PK",
  USD: "en-US",
  GBP: "en-GB",
  EUR: "en-IE",
  AED: "ar-AE",
  INR: "en-IN",
};

/** Read the settings singleton, creating it with defaults if missing. */
export async function getStoreSettings(): Promise<StoreSettings> {
  return db.storeSettings.upsert({
    where: { key: SINGLETON_KEY },
    update: {},
    create: { key: SINGLETON_KEY },
  });
}

export interface StoreSettingsUpdate {
  storeName?: string;
  description?: string | null;
  currencyCode?: string;
  currencySymbol?: string;
  deliveryRatePerKg?: number | null;
  supportEmail?: string | null;
  storePhone?: string | null;
  whatsapp?: string | null;
  address?: string | null;
  supportHours?: string | null;
  social?: Record<string, string> | null;
  logoUrl?: string | null;
  logoPublicId?: string | null;
}

/** Update (upsert) the settings singleton. Only provided fields change. */
export async function updateStoreSettings(
  data: StoreSettingsUpdate
): Promise<StoreSettings> {
  return db.storeSettings.upsert({
    where: { key: SINGLETON_KEY },
    update: data,
    create: { key: SINGLETON_KEY, ...data },
  });
}

/**
 * The store's active currency, sourced from StoreSettings with the static
 * PKR config as fallback. Server-only (touches the DB) — client components
 * import the static `CURRENCY` from `lib/currency` and `formatCurrency` stays
 * pure. This is the "referenced-but-missing getStoreCurrency()" wired up.
 */
export async function getStoreCurrency(): Promise<CurrencyConfig> {
  try {
    const s = await getStoreSettings();
    const code = s.currencyCode || CURRENCY.code;
    return {
      code,
      symbol: s.currencySymbol || CURRENCY.symbol,
      locale: LOCALE_BY_CODE[code] ?? CURRENCY.locale,
    };
  } catch {
    return { ...CURRENCY };
  }
}

/** Client-safe shape for the storefront (footer/contact) — no internal fields. */
export interface PublicStoreSettings {
  storeName: string;
  description: string | null;
  currencyCode: string;
  currencySymbol: string;
  deliveryRatePerKg: number;
  supportEmail: string | null;
  storePhone: string | null;
  whatsapp: string | null;
  address: string | null;
  supportHours: string | null;
  social: Record<string, string> | null;
  logoUrl: string | null;
}

export async function getPublicStoreSettings(): Promise<PublicStoreSettings> {
  const s = await getStoreSettings();
  return {
    storeName: s.storeName,
    description: s.description,
    currencyCode: s.currencyCode,
    currencySymbol: s.currencySymbol,
    deliveryRatePerKg: Number(s.deliveryRatePerKg ?? 250),
    supportEmail: s.supportEmail,
    storePhone: s.storePhone,
    whatsapp: s.whatsapp,
    address: s.address,
    supportHours: s.supportHours,
    social: (s.social as Record<string, string> | null) ?? null,
    logoUrl: s.logoUrl,
  };
}
