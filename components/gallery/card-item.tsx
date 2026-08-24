"use client";
import { Card, CardContent } from "../ui/card";
import Image from "next/image";
import { Button } from "../ui/button";

type CardProps = {
  image?: string | null;
  category: string;
};

const titleCase = (s: string) => (s ? s[0].toUpperCase() + s.slice(1) : s);

const CardItem = ({ image, category }: CardProps) => {
  return (
    <Card>
      <CardContent className="flex aspect-square justify-center relative overflow-hidden rounded-md">
        {image ? (
          <Image
            src={image}
            style={{ borderRadius: "5px" }}
            fill
            alt={category}
            className="object-cover"
            sizes="(max-width: 768px) 100vw, 33vw"
          />
        ) : (
          <div className="absolute inset-0 bg-gradient-to-br from-neutral-100 to-neutral-200" />
        )}
        <div className="absolute left-8 bottom-8 flex gap-2 flex-col w-24">
          <p className="text-black font-bold text-2xl capitalize drop-shadow-sm">
            {titleCase(category)}
          </p>
          <Button>Shop</Button>
        </div>
      </CardContent>
    </Card>
  );
};

export default CardItem;
