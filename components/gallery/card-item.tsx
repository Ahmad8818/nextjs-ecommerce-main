"use client";

import Image from "next/image";
import { ArrowUpRight } from "lucide-react";

type CardProps = {
  image?: string | null;
  category: string;
};

const titleCase = (s: string) => (s ? s[0].toUpperCase() + s.slice(1) : s);

const CardItem = ({ image, category }: CardProps) => {
  return (
    <div className="group relative aspect-[4/3] sm:aspect-[1/1] overflow-hidden rounded-2xl border border-neutral-200/80 bg-neutral-900 shadow-subtle hover:shadow-card transition-all duration-300 cursor-pointer">
      {image ? (
        <Image
          src={image}
          fill
          alt={category}
          className="object-cover transition-transform duration-500 ease-out group-hover:scale-[1.05]"
          sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
        />
      ) : (
        <div className="absolute inset-0 bg-gradient-to-br from-neutral-800 to-neutral-950" />
      )}
      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent" />
      
      <div className="absolute inset-0 p-5 flex flex-col justify-end">
        <div className="flex items-center justify-between">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-neutral-300">Category</span>
            <h3 className="text-xl font-bold text-white tracking-tight capitalize drop-shadow-sm">
              {titleCase(category)}
            </h3>
          </div>
          <div className="h-9 w-9 rounded-full bg-white/20 backdrop-blur-md text-white flex items-center justify-center transition-all duration-300 group-hover:bg-white group-hover:text-neutral-900 group-hover:scale-110">
            <ArrowUpRight size={18} />
          </div>
        </div>
      </div>
    </div>
  );
};

export default CardItem;

