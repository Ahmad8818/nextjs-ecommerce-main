"use client";

import NextImage from "next/image";
import { Tab } from "@headlessui/react";

import GalleryTab from "./gallery-tab";

interface GalleryProps {
  images: string[];
}

const Gallery: React.FC<GalleryProps> = ({ images = [] }) => {
  return (
    <Tab.Group as="div" className="flex flex-col-reverse gap-4">
      {images.length > 1 && (
        <div className="mx-auto w-full">
          <Tab.List className="grid grid-cols-4 gap-3 sm:gap-4">
            {images.map((image, index) => (
              <GalleryTab image={image} key={index} />
            ))}
          </Tab.List>
        </div>
      )}
      <Tab.Panels className="aspect-square w-full">
        {images.map((image, index) => (
          <Tab.Panel key={index} className="h-full w-full">
            <div className="aspect-square relative h-full w-full rounded-2xl overflow-hidden border border-neutral-200/80 bg-neutral-100 shadow-card">
              <NextImage
                fill
                src={image}
                alt="Product preview"
                priority={index === 0}
                className="object-cover object-center opacity-0 duration-300 transition-opacity"
                sizes="(max-width: 1024px) 100vw, 50vw"
                onLoad={(
                  event: React.SyntheticEvent<HTMLImageElement, Event>
                ) => event.currentTarget.classList.remove("opacity-0")}
              />
            </div>
          </Tab.Panel>
        ))}
      </Tab.Panels>
    </Tab.Group>
  );
};

export default Gallery;

