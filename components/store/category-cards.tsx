"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import type { StoreCategory } from "@/types";

const titleCase = (s: string) => (s ? s[0].toUpperCase() + s.slice(1) : s);

/**
 * Homepage category cards. Data comes from admin Categories
 * (image / active / sortOrder); click opens the shop filtered to it.
 */
export default function CategoryCards({ data }: { data: StoreCategory[] }) {
  const categories = (data ?? []).filter((c) => c.active !== false).slice(0, 8);
  if (categories.length === 0) return null;
  return (
    <div className="grid grid-cols-2 gap-3 px-4 sm:gap-4 lg:grid-cols-4">
      {categories.map((category) => (
        <Link
          key={category.id}
          href={`/shop/${encodeURIComponent(category.category)}`}
          className="group relative block aspect-[3/4] overflow-hidden rounded-2xl border border-neutral-200/80 bg-neutral-900 shadow-subtle transition-all duration-300 hover:shadow-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-950"
        >
          {category.image ? (
            <Image
              src={category.image}
              fill
              alt={category.category}
              className="object-cover transition-transform duration-500 ease-out group-hover:scale-[1.06]"
              sizes="(max-width: 768px) 50vw, 25vw"
            />
          ) : (
            <div className="absolute inset-0 bg-gradient-to-br from-neutral-700 to-neutral-950" />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
          <div className="absolute inset-x-3 bottom-3 rounded-xl bg-white/85 px-3.5 py-3 backdrop-blur">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <h3 className="truncate text-sm font-bold uppercase tracking-wider text-neutral-900 sm:text-base">
                  {titleCase(category.category)}
                </h3>
                {typeof category.productCount === "number" && (
                  <p className="text-[11px] font-medium text-neutral-500">
                    {category.productCount} {category.productCount === 1 ? "style" : "styles"}
                  </p>
                )}
              </div>
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-neutral-900 text-white transition-transform duration-300 group-hover:scale-110">
                <ArrowUpRight size={16} />
              </span>
            </div>
            <span className="mt-2 inline-block rounded-full bg-neutral-900 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-white">
              Shop now
            </span>
          </div>
        </Link>
      ))}
    </div>
  );
}
