"use client";

import { SearchIcon, Loader2 } from "lucide-react";
import Image from "next/image";
import { Input } from "./ui/input";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { getSearchSuggestions } from "@/lib/apiCalls";
import { formatCurrency } from "@/lib/currency";

const DEBOUNCE_MS = 350;
const MIN_CHARS = 2;

/**
 * Debounced search with a suggestions dropdown. Hits the backend-indexed
 * /api/search after ~350ms of idle typing (never per keystroke — Performance
 * Rules). Enter (or "See all results") navigates to /shop?q=…
 */
const NavbarSearch = () => {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [debounced, setDebounced] = useState("");
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  // Debounce the query that drives the request.
  useEffect(() => {
    const t = setTimeout(() => setDebounced(query.trim()), DEBOUNCE_MS);
    return () => clearTimeout(t);
  }, [query]);

  const { data, isFetching } = useQuery({
    queryKey: ["search-suggestions", debounced],
    queryFn: () => getSearchSuggestions(debounced, 6),
    enabled: debounced.length >= MIN_CHARS,
    staleTime: 30_000,
  });

  // Close on outside click.
  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, []);

  const goToResults = (q: string) => {
    const term = q.trim();
    if (!term) return;
    setOpen(false);
    router.push(`/shop?q=${encodeURIComponent(term)}`);
  };

  const go = (href: string) => {
    setOpen(false);
    router.push(href);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") goToResults(query);
    if (e.key === "Escape") setOpen(false);
  };

  const products = data?.products ?? [];
  const categories = data?.categories ?? [];
  const hasResults = products.length > 0 || categories.length > 0;
  const showDropdown = open && query.trim().length >= MIN_CHARS;

  return (
    <div ref={containerRef} className="relative mx-auto flex w-full">
      <Input
        size={35}
        className="pr-12 outline-none rounded-xl max-md:text-white bg-transparent"
        placeholder="Search for products..."
        onChange={(e) => {
          setQuery(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={handleKeyDown}
        value={query}
        aria-label="Search products"
      />
      <button
        type="button"
        aria-label="Search"
        onClick={() => goToResults(query)}
        className="absolute right-0 top-1/2 mr-4 -translate-y-1/2"
      >
        {isFetching ? (
          <Loader2 size={20} className="animate-spin" />
        ) : (
          <SearchIcon size={20} />
        )}
      </button>

      {showDropdown && (
        <div className="absolute left-0 right-0 top-full z-50 mt-2 max-h-[70vh] overflow-auto rounded-xl border bg-white text-black shadow-lg">
          {!hasResults && !isFetching && (
            <p className="px-4 py-3 text-sm text-neutral-500">
              No matches for &quot;{query.trim()}&quot;.
            </p>
          )}

          {categories.length > 0 && (
            <div className="border-b py-2">
              <p className="px-4 pb-1 text-xs font-semibold uppercase tracking-wide text-neutral-400">
                Categories
              </p>
              {categories.map((c) => (
                <button
                  key={c.id}
                  onClick={() => go(`/shop/${encodeURIComponent(c.name)}`)}
                  className="block w-full px-4 py-2 text-left text-sm hover:bg-neutral-100"
                >
                  {c.name[0].toUpperCase() + c.name.slice(1)}
                </button>
              ))}
            </div>
          )}

          {products.length > 0 && (
            <div className="py-2">
              <p className="px-4 pb-1 text-xs font-semibold uppercase tracking-wide text-neutral-400">
                Products
              </p>
              {products.map((p) => (
                <button
                  key={p.id}
                  onClick={() => go(`/product/${p.id}`)}
                  className="flex w-full items-center gap-3 px-4 py-2 text-left hover:bg-neutral-100"
                >
                  <div className="relative h-10 w-10 shrink-0 overflow-hidden rounded bg-neutral-100">
                    {p.image && (
                      <Image
                        fill
                        src={p.image}
                        alt={p.title}
                        className="object-cover"
                        sizes="40px"
                      />
                    )}
                  </div>
                  <span className="flex-1 truncate text-sm">{p.title}</span>
                  <span className="text-sm font-medium">
                    {formatCurrency(p.effectivePrice)}
                  </span>
                </button>
              ))}
            </div>
          )}

          {hasResults && (
            <button
              onClick={() => goToResults(query)}
              className="block w-full border-t px-4 py-2 text-left text-sm font-medium text-neutral-700 hover:bg-neutral-100"
            >
              See all results for &quot;{query.trim()}&quot;
            </button>
          )}
        </div>
      )}
    </div>
  );
};

export default NavbarSearch;
