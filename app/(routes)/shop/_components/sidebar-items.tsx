"use client";

import Link from "next/link";
import { useRouter, usePathname } from "next/navigation";
import { ChangeEvent } from "react";
import { ChevronDown } from "lucide-react";

const SidebarItems = ({ category }: any) => {
  const pathName = usePathname();
  const router = useRouter();

  const handleSelectChange = (event: ChangeEvent<HTMLSelectElement>) => {
    const selectedCategory = event.target.value;
    router.push(`${selectedCategory}`);
  };

  return (
    <>
      {/* Mobile filter dropdown */}
      <div className="relative sm:hidden my-2">
        <select
          onChange={handleSelectChange}
          className="appearance-none w-full bg-white border border-neutral-300 rounded-lg px-3 py-2 pr-8 text-sm font-serif text-neutral-800 focus:outline-none focus:border-neutral-900 shadow-sm"
          value={pathName}
        >
          <option value="/shop">All</option>
          {category?.map((c: any) => (
            <option key={c.id} value={`/shop/${c.category}`}>
              {c.category[0].toUpperCase() + c.category.slice(1)}
            </option>
          ))}
        </select>
        <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none w-4 h-4 text-neutral-500" />
      </div>

      {/* Desktop sidebar category list matching screenshot typography */}
      <div className="hidden sm:flex sm:flex-col gap-y-2 py-1">
        <Link href="/shop">
          <p
            className={`font-serif text-base tracking-wide transition-colors ${
              pathName === "/shop"
                ? "underline underline-offset-4 decoration-2 font-semibold text-neutral-900"
                : "text-neutral-700 hover:text-neutral-900 hover:underline underline-offset-4"
            }`}
          >
            All
          </p>
        </Link>
        {category?.map((cat: any) => {
          const catHref = `/shop/${cat.category}`;
          const isActive = pathName === catHref || pathName === `${catHref}/`;
          return (
            <Link key={cat.id} href={catHref}>
              <p
                className={`font-serif text-base tracking-wide transition-colors ${
                  isActive
                    ? "underline underline-offset-4 decoration-2 font-semibold text-neutral-900"
                    : "text-neutral-700 hover:text-neutral-900 hover:underline underline-offset-4"
                }`}
              >
                {cat.category[0].toUpperCase() + cat.category.slice(1)}
              </p>
            </Link>
          );
        })}
      </div>
    </>
  );
};

export default SidebarItems;

