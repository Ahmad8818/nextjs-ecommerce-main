"use client";

import Image from "next/image";
import Link from "next/link";
import { Deal } from "@/types";
import { formatCurrency } from "@/lib/currency";

export function dealLabel(deal: Pick<Deal, "type" | "value" | "buyX" | "getY">): string {
  if (deal.type === "PERCENTAGE") return `-${Math.round(deal.value)}%`;
  if (deal.type === "FIXED") return `${formatCurrency(deal.value)} OFF`;
  if (deal.type === "BUY_X_GET_Y" && deal.buyX && deal.getY)
    return `Buy ${deal.buyX} Get ${deal.getY} Free`;
  return "Deal";
}

const DealsSection = ({ data }: { data: Deal[] }) => {
  if (!data || data.length === 0) return null;
  const deals = data.slice(0, 6);

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 px-4">
      {deals.map((deal) => (
        <Link key={deal.id} href="/deals">
          <div className="group relative overflow-hidden rounded-xl border bg-neutral-900 text-white aspect-[16/9]">
            {deal.image ? (
              <Image
                src={deal.image}
                alt={deal.title}
                fill
                className="object-cover opacity-70 transition-transform duration-300 group-hover:scale-105"
                sizes="(max-width: 768px) 100vw, 33vw"
              />
            ) : (
              <div className="absolute inset-0 bg-gradient-to-br from-neutral-800 to-neutral-600" />
            )}
            <div className="absolute inset-0 p-5 flex flex-col justify-between">
              <span className="w-fit bg-red-600 text-xs font-bold px-2.5 py-1 rounded-full">
                {dealLabel(deal)}
              </span>
              <div>
                <h3 className="text-xl font-bold drop-shadow">{deal.title}</h3>
                {deal.description && (
                  <p className="text-sm text-white/80 line-clamp-1">
                    {deal.description}
                  </p>
                )}
              </div>
            </div>
          </div>
        </Link>
      ))}
    </div>
  );
};

export default DealsSection;
