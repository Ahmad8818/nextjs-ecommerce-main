/**
 * Centralized currency configuration. The store uses a single currency (PKR).
 * Never hardcode "$"/"USD" or currency symbols anywhere else — import from here.
 * Values can be overridden at runtime from StoreSettings (see getStoreCurrency()).
 */
export const CURRENCY = {
  code: "PKR",
  symbol: "₨",
  locale: "en-PK",
} as const;

export type CurrencyConfig = {
  code: string;
  symbol: string;
  locale: string;
};

/**
 * Format a numeric amount as a currency string, e.g. 4500 -> "₨ 4,500".
 * Defaults to whole rupees (no decimals) which is conventional for PKR.
 */
export function formatCurrency(
  amount: number,
  config: CurrencyConfig = CURRENCY,
  opts: { withSymbol?: boolean; decimals?: number } = {}
): string {
  const { withSymbol = true, decimals = 0 } = opts;
  const safe = Number.isFinite(amount) ? amount : 0;
  const formatted = new Intl.NumberFormat(config.locale, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(safe);
  return withSymbol ? `${config.symbol} ${formatted}` : formatted;
}
