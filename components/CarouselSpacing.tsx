"use client";

import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
} from "@/components/ui/carousel";
import { StoreCategory } from "@/types";
import Autoplay from "embla-carousel-autoplay";
import CardItem from "./gallery/card-item";
import Link from "next/link";

type CategoryProps = {
  data: StoreCategory[];
};

export function CarouselSpacing({ data }: CategoryProps) {
  const formatData = (data ?? []).slice(0, 8);

  if (formatData.length === 0) return null;

  return (
    <div className="px-4">
      <Carousel
        opts={{ align: "start", loop: true }}
        plugins={[Autoplay({ delay: 3500 })]}
        className="w-full relative"
      >
        <CarouselContent className="-ml-3">
          {formatData.map((category) => (
            <CarouselItem
              key={category.id}
              className="pl-3 basis-full sm:basis-1/2 lg:basis-1/3 xl:basis-1/4"
            >
              <Link href={`/shop/${category.category}`}>
                <CardItem image={category.image} category={category.category} />
              </Link>
            </CarouselItem>
          ))}
        </CarouselContent>
        {formatData.length > 3 && (
          <div className="hidden sm:block">
            <CarouselPrevious className="-left-4 z-30 h-10 w-10 border border-neutral-200 bg-white/90 text-neutral-900 shadow hover:bg-white" />
            <CarouselNext className="-right-4 z-30 h-10 w-10 border border-neutral-200 bg-white/90 text-neutral-900 shadow hover:bg-white" />
          </div>
        )}
      </Carousel>
    </div>
  );
}

