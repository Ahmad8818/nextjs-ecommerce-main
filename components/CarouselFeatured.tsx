"use client";

import { type StoreProduct } from "@/types";
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
} from "@/components/ui/carousel";
import Autoplay from "embla-carousel-autoplay";
import ProductCard from "./ui/product-card";

type CarouselFeaturedProps = {
  data: StoreProduct[];
};

const CarouselFeatured = ({ data }: CarouselFeaturedProps) => {
  return (
    <div className="px-4">
      <Carousel
        opts={{
          align: "start",
          loop: true,
        }}
        plugins={[
          Autoplay({
            delay: 4000,
          }),
        ]}
        className="w-full relative"
      >
        <CarouselContent className="-ml-4">
          {data.map((product, index) => (
            <CarouselItem
              key={product.id}
              className="pl-4 basis-full sm:basis-1/2 md:basis-1/3 lg:basis-1/4"
            >
              <ProductCard data={product} priority={index < 4} />
            </CarouselItem>
          ))}
        </CarouselContent>
        {data.length > 4 && (
          <div className="hidden sm:block">
            <CarouselPrevious className="-left-4 z-30 h-10 w-10 border border-neutral-200 bg-white/90 text-neutral-900 shadow hover:bg-white" />
            <CarouselNext className="-right-4 z-30 h-10 w-10 border border-neutral-200 bg-white/90 text-neutral-900 shadow hover:bg-white" />
          </div>
        )}
      </Carousel>
    </div>
  );
};

export default CarouselFeatured;

