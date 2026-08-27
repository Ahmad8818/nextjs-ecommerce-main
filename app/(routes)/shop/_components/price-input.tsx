"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { CURRENCY } from "@/lib/currency";
import { normalizeNumericInput } from "@/lib/utils";

/**
 * Price filter for the shop sidebar. URL-driven (minPrice / maxPrice) so the
 * server-side ProductGrid query re-runs with bounded filters — it does NOT load
 * the catalog to derive a range (Performance Rules).
 */
const PriceInput = () => {
  const pathName = usePathname();
  const searchParams = useSearchParams();
  const router = useRouter();

  const [min, setMin] = useState("");
  const [max, setMax] = useState("");

  // Keep inputs in sync with the URL (e.g. back/forward navigation).
  useEffect(() => {
    setMin(searchParams.get("minPrice") ?? "");
    setMax(searchParams.get("maxPrice") ?? "");
  }, [searchParams]);

  const apply = () => {
    const current = new URLSearchParams(Array.from(searchParams.entries()));

    const minNum = parseFloat(min);
    const maxNum = parseFloat(max);

    if (min !== "" && !Number.isNaN(minNum) && minNum >= 0) {
      current.set("minPrice", String(minNum));
    } else {
      current.delete("minPrice");
    }

    if (max !== "" && !Number.isNaN(maxNum) && maxNum >= 0) {
      current.set("maxPrice", String(maxNum));
    } else {
      current.delete("maxPrice");
    }

    const search = current.toString();
    router.replace(`${pathName}${search ? `?${search}` : ""}`);
  };

  const clear = () => {
    const current = new URLSearchParams(Array.from(searchParams.entries()));
    current.delete("minPrice");
    current.delete("maxPrice");
    setMin("");
    setMax("");
    const search = current.toString();
    router.replace(`${pathName}${search ? `?${search}` : ""}`);
  };

  const hasFilter =
    (searchParams.get("minPrice") ?? "") !== "" ||
    (searchParams.get("maxPrice") ?? "") !== "";

  return (
    <div className="mt-2 flex flex-col gap-y-2.5">
      <h3 className="font-bold text-lg text-neutral-900">Price ({CURRENCY.symbol})</h3>
      <div className="flex items-center gap-x-2">
        <input
          type="number"
          inputMode="numeric"
          min={0}
          placeholder="Min"
          value={min}
          onChange={(e) => setMin(normalizeNumericInput(e.target.value))}
          onKeyDown={(e) => e.key === "Enter" && apply()}
          aria-label="Minimum price"
          className="w-full rounded-md border border-neutral-300 px-3 py-1.5 text-sm text-neutral-900 placeholder:text-neutral-400 focus:outline-none focus:ring-1 focus:ring-neutral-900 bg-white shadow-sm transition"
        />
        <span className="text-neutral-400 font-light">–</span>
        <input
          type="number"
          inputMode="numeric"
          min={0}
          placeholder="Max"
          value={max}
          onChange={(e) => setMax(normalizeNumericInput(e.target.value))}
          onKeyDown={(e) => e.key === "Enter" && apply()}
          aria-label="Maximum price"
          className="w-full rounded-md border border-neutral-300 px-3 py-1.5 text-sm text-neutral-900 placeholder:text-neutral-400 focus:outline-none focus:ring-1 focus:ring-neutral-900 bg-white shadow-sm transition"
        />
      </div>
      <div className="flex items-center gap-x-2 pt-1">
        <button
          type="button"
          onClick={apply}
          className="rounded-md bg-neutral-900 px-4 py-1.5 text-xs font-semibold text-white transition hover:bg-neutral-800 shadow-sm"
        >
          Apply
        </button>
        {hasFilter && (
          <button
            type="button"
            onClick={clear}
            className="rounded-md px-3 py-1 text-xs text-neutral-600 underline-offset-2 hover:underline"
          >
            Clear
          </button>
        )}
      </div>
    </div>
  );
};

export default PriceInput;

