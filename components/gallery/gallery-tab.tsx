import NextImage from "next/image";
import { Tab } from "@headlessui/react";

import { cn } from "@/lib/utils";

interface GalleryTabProps {
  image: string;
}

const GalleryTab: React.FC<GalleryTabProps> = ({ image }) => {
  return (
    <Tab className="relative flex aspect-square cursor-pointer items-center justify-center rounded-xl bg-white focus-visible:outline-none">
      {({ selected }) => (
        <div className="h-full w-full relative rounded-xl overflow-hidden border border-neutral-200/80">
          <span className="absolute inset-0 overflow-hidden rounded-xl">
            <NextImage
              fill
              src={image}
              alt="Thumbnail"
              className="object-cover object-center transition-transform duration-300 hover:scale-105"
              sizes="120px"
            />
          </span>
          <span
            className={cn(
              "absolute inset-0 rounded-xl transition-all duration-150 pointer-events-none",
              selected ? "ring-2 ring-neutral-950 ring-offset-2" : "ring-transparent hover:bg-black/5"
            )}
          />
        </div>
      )}
    </Tab>
  );
};

export default GalleryTab;

