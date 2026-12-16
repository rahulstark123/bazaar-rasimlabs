"use client";

import Image from "next/image";
import { useState } from "react";
import { ProductPicture } from "@/components/app/parts";
import { appText } from "@/data/content";
import type { About, Product } from "@/lib/inventory/model";
import { cn } from "@/lib/utils";

const { form: text } = appText;

/** The veg and non-veg marks people know from food packets. */
export function FoodMark({ food, className }: { food: About["food"]; className?: string }) {
  if (food === "none") return null;
  const veg = food === "veg";
  return (
    <span className={cn("inline-flex items-center gap-2 text-sm", className)}>
      <svg viewBox="0 0 16 16" aria-hidden="true" className={cn("size-4 shrink-0 rounded-[2px] bg-white", veg ? "text-[#0a7a2f]" : "text-[#8a2b0b]")}>
        <rect x="1" y="1" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.8" />
        {veg ? <circle cx="8" cy="8" r="3.6" fill="currentColor" /> : <path d="M8 4l4.2 7.6H3.8z" fill="currentColor" />}
      </svg>
      {text.foods[food]}
    </span>
  );
}

export function Tag({ tag, className }: { tag: About["tag"]; className?: string }) {
  if (tag === "none") return null;
  return <span className={cn("inline-block rounded-full bg-cobalt-950 px-2.5 py-1 text-xs font-semibold leading-none text-white", className)}>{text.tags[tag]}</span>;
}

/** The main picture, with small ones under it when there are more. */
export function Gallery({ product, className }: { product: Pick<Product, "name" | "good" | "photos">; className?: string }) {
  const [chosen, setChosen] = useState(0);
  const { photos } = product;
  const main = photos[chosen] ?? photos[0];
  return (
    <div>
      <ProductPicture product={{ ...product, photos: main ? [main] : [] }} className={cn("w-full rounded-2xl text-7xl", className)} />
      {photos.length > 1 && (
        <div className="mt-2 flex gap-2 overflow-x-auto p-1">
          {photos.map((photo, index) => (
            <button
              key={photo}
              type="button"
              aria-label={`${text.photos} ${index + 1}`}
              aria-pressed={photo === main}
              onClick={() => setChosen(index)}
              className={cn("relative size-14 shrink-0 cursor-pointer overflow-hidden rounded-xl border", photo === main ? "border-brand ring-2 ring-brand" : "border-border")}
            >
              <Image src={photo} alt="" fill unoptimized className="object-cover" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/** Description and details, as customers read them. */
export function AboutProduct({ about, className }: { about: Pick<About, "description" | "facts" | "food">; className?: string }) {
  const { description, facts, food } = about;
  if (!description && !facts.length && food === "none") return null;
  return (
    <div className={className}>
      <FoodMark food={food} className="mb-3 font-medium" />
      {description && <p className="wrap-anywhere whitespace-pre-line text-pretty">{description}</p>}
      {facts.length > 0 && (
        <dl className="mt-4 divide-y divide-border border-y border-border">
          {facts.map(({ label, value }, index) => (
            <div key={index} className="grid grid-cols-[2fr_3fr] gap-4 py-2.5">
              <dt className="wrap-anywhere text-muted-foreground">{label}</dt>
              <dd className="wrap-anywhere font-medium">{value}</dd>
            </div>
          ))}
        </dl>
      )}
    </div>
  );
}
