"use client";

import Image from "next/image";
import Link from "next/link";
import Autoplay from "embla-carousel-autoplay";
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
} from "@/components/ui/carousel";
import { Button } from "@/components/ui/button";

export interface HeroSlide {
  id: string;
  imageURL: string;
  href: string;
  label?: string | null;
}

const HeroSlider = ({ slides }: { slides: HeroSlide[] }) => {
  if (!slides || slides.length === 0) {
    return (
      <div className="p-4 sm:p-6 lg:p-8">
        <div className="rounded-xl relative aspect-square md:aspect-[2.4/1] overflow-hidden bg-gradient-to-br from-neutral-100 to-neutral-200 grid place-items-center">
          <div className="text-center px-6">
            <h2 className="font-bold text-3xl sm:text-5xl">New arrivals</h2>
            <Link href="/shop">
              <Button className="mt-5">Shop the collection</Button>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="p-4 sm:p-6 lg:p-8">
      <Carousel
        opts={{ align: "start", loop: slides.length > 1 }}
        plugins={slides.length > 1 ? [Autoplay({ delay: 4500 })] : []}
        className="w-full relative"
      >
        <CarouselContent>
          {slides.map((slide, index) => (
            <CarouselItem key={slide.id} className="basis-full">
              <Link href={slide.href}>
                <div className="rounded-xl relative aspect-square md:aspect-[2.4/1] overflow-hidden bg-gray-100">
                  <Image
                    src={slide.imageURL}
                    alt={slide.label || "Shop"}
                    fill
                    priority={index === 0}
                    className="object-cover"
                    sizes="100vw"
                  />
                  {slide.label && (
                    <div className="absolute left-6 sm:left-10 bottom-6 sm:bottom-10 flex flex-col gap-3">
                      <h2 className="font-bold text-2xl sm:text-4xl lg:text-5xl text-white drop-shadow-md capitalize">
                        {slide.label}
                      </h2>
                      <Button className="w-fit">Shop now</Button>
                    </div>
                  )}
                </div>
              </Link>
            </CarouselItem>
          ))}
        </CarouselContent>
        {slides.length > 1 && (
          <>
            <CarouselPrevious className="left-4 z-40" />
            <CarouselNext className="right-4 z-40" />
          </>
        )}
      </Carousel>
    </div>
  );
};

export default HeroSlider;
