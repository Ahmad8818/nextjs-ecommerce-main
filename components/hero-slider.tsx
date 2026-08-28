"use client";

import Image from "next/image";
import Link from "next/link";
import Autoplay from "embla-carousel-autoplay";
import { ArrowRight } from "lucide-react";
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
      <div className="py-6 sm:py-8">
        <div className="rounded-3xl relative aspect-[4/3] sm:aspect-[16/9] lg:aspect-[2.5/1] overflow-hidden bg-gradient-to-br from-neutral-900 via-neutral-800 to-neutral-950 grid place-items-center shadow-card">
          <div className="text-center px-6 max-w-xl space-y-4">
            <span className="text-xs font-bold uppercase tracking-widest text-neutral-400">
              New Collection
            </span>
            <h2 className="font-extrabold text-3xl sm:text-5xl lg:text-6xl text-white tracking-tight">
              Discover Quality Products
            </h2>
            <p className="text-sm sm:text-base text-neutral-300">
              Explore our handpicked catalog of high quality items.
            </p>
            <div className="pt-2">
              <Button asChild size="lg" className="rounded-full gap-2">
                <Link href="/shop">
                  Shop Collection <ArrowRight size={18} />
                </Link>
              </Button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="py-6 sm:py-8">
      <Carousel
        opts={{ align: "start", loop: slides.length > 1 }}
        plugins={slides.length > 1 ? [Autoplay({ delay: 5000 })] : []}
        className="w-full relative rounded-3xl overflow-hidden shadow-card border border-neutral-200/60"
      >
        <CarouselContent>
          {slides.map((slide, index) => (
            <CarouselItem key={slide.id} className="basis-full">
              <Link href={slide.href} className="group block relative aspect-[4/3] sm:aspect-[16/9] lg:aspect-[2.5/1] overflow-hidden bg-neutral-900">
                <Image
                  src={slide.imageURL}
                  alt={slide.label || "Shop feature"}
                  fill
                  priority={index === 0}
                  className="object-cover transition-transform duration-700 ease-out group-hover:scale-[1.03]"
                  sizes="100vw"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent" />
                {slide.label && (
                  <div className="absolute left-6 sm:left-12 bottom-8 sm:bottom-12 max-w-lg space-y-3">
                    <span className="inline-block px-3 py-1 rounded-full bg-white/20 backdrop-blur-md text-xs font-semibold text-white tracking-wide uppercase border border-white/30">
                      Featured Category
                    </span>
                    <h2 className="font-extrabold text-3xl sm:text-5xl lg:text-6xl text-white tracking-tight capitalize drop-shadow-md">
                      {slide.label}
                    </h2>
                    <div className="pt-1">
                      <span className="inline-flex h-12 items-center gap-2 rounded-xl bg-white px-7 text-base font-semibold text-neutral-900 shadow-md">
                        Shop Now <ArrowRight size={18} />
                      </span>
                    </div>
                  </div>
                )}
              </Link>
            </CarouselItem>
          ))}
        </CarouselContent>
        {slides.length > 1 && (
          <div className="hidden sm:block">
            <CarouselPrevious className="left-6 z-30 h-11 w-11 rounded-full border-0 bg-white/80 backdrop-blur-md text-neutral-900 shadow-md hover:bg-white" />
            <CarouselNext className="right-6 z-30 h-11 w-11 rounded-full border-0 bg-white/80 backdrop-blur-md text-neutral-900 shadow-md hover:bg-white" />
          </div>
        )}
      </Carousel>
    </div>
  );
};

export default HeroSlider;

