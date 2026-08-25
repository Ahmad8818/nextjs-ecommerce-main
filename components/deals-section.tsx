"use client";

import Image from "next/image";
import Link from "next/link";
import { Deal } from "@/types";
import { formatCurrency } from "@/lib/currency";
import { ArrowRight } from "lucide-react";

export function dealLabel(deal: Pick<Deal, "type" | "value" | "buyX" | "getY">): string {
  if (deal.type === "PERCENTAGE") return `-${Math.round(deal.value)}% OFF`;
  if (deal.type === "FIXED") return `${formatCurrency(deal.value)} OFF`;
  if (deal.type === "BUY_X_GET_Y" && deal.buyX && deal.getY)
    return `Buy ${deal.buyX} Get ${deal.getY} Free`;
  return "Special Deal";
}

const DealsSection = ({ data }: { data: Deal[] }) => {
  if (!data || data.length === 0) return null;
  const deals = data.slice(0, 6);

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 px-4">
      {deals.map((deal) => (
        <Link key={deal.id} href="/deals" className="group block">
          <div className="relative overflow-hidden rounded-2xl border border-neutral-800 bg-neutral-950 text-white aspect-[16/9] shadow-card transition-all duration-300 hover:-translate-y-1 hover:border-neutral-700">
            {deal.image ? (
              <Image
                src={deal.image}
                alt={deal.title}
                fill
                className="object-cover opacity-60 transition-transform duration-500 ease-out group-hover:scale-[1.05]"
                sizes="(max-width: 768px) 100vw, 33vw"
              />
            ) : (
              <div className="absolute inset-0 bg-gradient-to-br from-neutral-900 via-neutral-950 to-black" />
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent" />
            
            <div className="absolute inset-0 p-5 flex flex-col justify-between">
              <div>
                <span className="inline-block bg-red-600 text-white text-xs font-extrabold px-3 py-1 rounded-full shadow-sm tracking-wide uppercase">
                  {dealLabel(deal)}
                </span>
              </div>
              <div className="space-y-1">
                <h3 className="text-xl font-extrabold tracking-tight drop-shadow-sm group-hover:text-neutral-100 transition-colors">
                  {deal.title}
                </h3>
                {deal.description && (
                  <p className="text-xs text-neutral-300 line-clamp-1">
                    {deal.description}
                  </p>
                )}
                <div className="pt-2 flex items-center gap-1 text-xs font-semibold text-white/90 group-hover:text-white">
                  <span>Shop deals</span>
                  <ArrowRight size={14} className="transition-transform duration-200 group-hover:translate-x-1" />
                </div>
              </div>
            </div>
          </div>
        </Link>
      ))}
    </div>
  );
};

export default DealsSection;

