"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ChevronDown } from "lucide-react";

const SortItems = () => {
  const pathName = usePathname();
  const searchParams = useSearchParams();
  const router = useRouter();

  const selectedSort = searchParams.get("sort") ?? "";

  const handleSortChange = (value: string) => {
    const current = new URLSearchParams(Array.from(searchParams.entries()));
    if (!value) {
      current.delete("sort");
    } else {
      current.set("sort", value);
    }
    const search = current.toString();
    router.replace(`${pathName}${search ? `?${search}` : ""}`);
  };

  return (
    <div className="flex items-center justify-between gap-4 mb-6">
      <div className="flex-grow h-[1.5px] bg-neutral-800/90 ml-1"></div>
      <div className="flex items-center gap-2.5 shrink-0">
        <label htmlFor="sorting" className="font-bold text-sm text-neutral-900 whitespace-nowrap">
          Sort by
        </label>
        <div className="relative inline-flex items-center">
          <select
            className="appearance-none bg-white border border-neutral-800 rounded-md pl-3 pr-8 py-1 text-sm font-medium text-neutral-900 cursor-pointer focus:outline-none focus:ring-1 focus:ring-neutral-900 transition-all shadow-sm"
            name="sorting"
            id="sorting"
            value={selectedSort}
            onChange={(e) => handleSortChange(e.target.value)}
          >
            <option value="">Relevance</option>
            <option value="latest-arrivals">Latest arrivals</option>
            <option value="price-low-to-high">Low to high</option>
            <option value="price-high-to-low">High to low</option>
          </select>
          <ChevronDown className="absolute right-2.5 pointer-events-none w-3.5 h-3.5 text-neutral-700" />
        </div>
      </div>
    </div>
  );
};

export default SortItems;

