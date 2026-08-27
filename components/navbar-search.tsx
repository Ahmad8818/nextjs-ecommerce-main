"use client";

import { SearchIcon, Loader2, Tag, ChevronRight } from "lucide-react";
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
 * Debounced search with a suggestions dropdown. Hits backend-indexed
 * /api/search after ~350ms of idle typing. Enter (or "See all results")
 * navigates to /shop?q=…
 *
 * `autoFocus` is used by the mobile search sheet so the field is ready to type
 * the moment it expands.
 */
const NavbarSearch = ({ autoFocus = false }: { autoFocus?: boolean }) => {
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
    <div ref={containerRef} className="relative w-full">
      <div className="relative flex items-center w-full">
        <Input
          className="pl-10 pr-10 h-10 rounded-xl bg-neutral-100/80 border-transparent text-sm placeholder:text-neutral-500 focus-visible:bg-white focus-visible:border-neutral-300"
          placeholder="Search products, categories..."
          autoFocus={autoFocus}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={handleKeyDown}
          value={query}
          aria-label="Search products"
        />
        <div className="absolute left-3.5 top-1/2 -translate-y-1/2 text-neutral-400 pointer-events-none">
          <SearchIcon size={16} />
        </div>
        <button
          type="button"
          aria-label="Submit search"
          onClick={() => goToResults(query)}
          className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-neutral-400 hover:text-neutral-900 transition-colors"
        >
          {isFetching ? (
            <Loader2 size={16} className="animate-spin text-neutral-500" />
          ) : (
            <ChevronRight size={16} />
          )}
        </button>
      </div>

      {showDropdown && (
        <div className="absolute left-0 right-0 top-full z-50 mt-2 max-h-[75vh] overflow-auto rounded-2xl border border-neutral-200/80 bg-white text-neutral-900 shadow-float animate-fade-in divide-y divide-neutral-100">
          {!hasResults && !isFetching && (
            <div className="px-5 py-4 text-center">
              <p className="text-sm text-neutral-500">
                No products found matching &quot;<span className="font-semibold text-neutral-900">{query.trim()}</span>&quot;.
              </p>
            </div>
          )}

          {categories.length > 0 && (
            <div className="p-2">
              <p className="px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-neutral-400">
                Categories
              </p>
              <div className="space-y-0.5">
                {categories.map((c) => (
                  <button
                    key={c.id}
                    onClick={() => go(`/shop/${encodeURIComponent(c.name)}`)}
                    className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm font-medium hover:bg-neutral-100 transition-colors text-neutral-700 hover:text-neutral-900"
                  >
                    <Tag size={14} className="text-neutral-400" />
                    <span>{c.name[0].toUpperCase() + c.name.slice(1)}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {products.length > 0 && (
            <div className="p-2">
              <p className="px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-neutral-400">
                Products
              </p>
              <div className="space-y-1">
                {products.map((p) => (
                  <button
                    key={p.id}
                    onClick={() => go(`/product/${p.id}`)}
                    className="flex w-full items-center gap-3 rounded-xl p-2 text-left hover:bg-neutral-50 transition-colors"
                  >
                    <div className="relative h-11 w-11 shrink-0 overflow-hidden rounded-lg bg-neutral-100 border border-neutral-200/60">
                      {p.image ? (
                        <Image
                          fill
                          src={p.image}
                          alt={p.title}
                          className="object-cover"
                          sizes="44px"
                        />
                      ) : (
                        <div className="h-full w-full bg-neutral-100" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-neutral-900">{p.title}</p>
                    </div>
                    <span className="text-sm font-semibold text-neutral-900">
                      {formatCurrency(p.effectivePrice)}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {hasResults && (
            <button
              onClick={() => goToResults(query)}
              className="flex w-full items-center justify-between px-5 py-3 text-left text-sm font-semibold text-neutral-900 hover:bg-neutral-50 transition-colors"
            >
              <span>See all matches for &quot;{query.trim()}&quot;</span>
              <ChevronRight size={16} className="text-neutral-400" />
            </button>
          )}
        </div>
      )}
    </div>
  );
};

export default NavbarSearch;

