import type { ReactNode } from "react";
import { ProductPicture } from "@/components/app/parts";
import { FoodMark, Tag } from "@/components/product-info";
import { Quantity } from "@/components/shop/quantity";
import { useShop } from "@/components/shop/shop-frame";
import { appText, shopText as text } from "@/data/content";
import type { Unit } from "@/lib/inventory/quantity";
import { formatPaise } from "@/lib/money";
import type { Design } from "@/lib/online/look";
import { cheapestOf, type PublicOption, type PublicProduct } from "@/lib/online/shop";
import { cn } from "@/lib/utils";

export function Price({ option, unit, from = false, className }: { option: Pick<PublicOption, "price" | "mrp">; unit: Unit; from?: boolean; className?: string }) {
  return (
    <span className={cn("tabular-nums", className)}>
      {from && <span className="font-normal text-muted-foreground">{text.from} </span>}
      <span className="font-semibold">{formatPaise(option.price)}</span>
      {unit !== "piece" && <span className="text-muted-foreground">{` ${text.per} ${appText.units[unit]}`}</span>}
      {option.mrp !== null && option.mrp > option.price && <s className="ml-2 text-sm text-muted-foreground">{formatPaise(option.mrp)}</s>}
    </span>
  );
}

type CardProps = { product: PublicProduct; onOpen: () => void; index: number; count: number };

const labels = (product: PublicProduct) => product.options.map((option) => option.label).filter(Boolean).join(", ");

function LowestPrice({ product, className }: { product: PublicProduct; className?: string }) {
  const cheapest = cheapestOf(product);
  return <Price option={cheapest} unit={product.unit} from={product.options.some((option) => option.price !== cheapest.price)} className={className} />;
}

/** "Choose" when there are sizes or colours, otherwise add and take away right here. */
function Buy({ product, onOpen, className }: Pick<CardProps, "product" | "onOpen"> & { className?: string }) {
  const { shop, lines } = useShop();
  if (product.options.length === 1 || product.soldOut) {
    return <Quantity variantId={product.options[0].id} name={product.name} unit={product.unit} soldOut={product.soldOut} className={className} />;
  }
  if (shop.online.paused) return null;
  const chosen = lines.filter((line) => line.product.id === product.id).length;
  return (
    <button type="button" onClick={onOpen} className={cn("h-11 min-w-20 shrink-0 cursor-pointer rounded-full border border-brand px-4 font-semibold", chosen ? "bg-brand text-brand-foreground" : "bg-card text-brand hover:bg-cobalt-50", className)}>
      {text.choose}
      <span className="sr-only"> {product.name}</span>
      {chosen > 0 && ` (${chosen})`}
    </button>
  );
}

const title = "block font-medium leading-snug underline-offset-4 group-hover:underline";
const opener = "group relative block w-full cursor-pointer text-left";
const onPhoto = "absolute left-2 top-2 z-10";

function DailyRow({ product, onOpen }: CardProps) {
  return (
    <li className="flex items-center gap-3 py-3.5 sm:gap-5">
      <button type="button" onClick={onOpen} className="group flex min-w-0 flex-1 cursor-pointer items-center gap-3 text-left sm:gap-5">
        <ProductPicture product={product} className={cn("size-15 sm:size-20", product.soldOut && "opacity-50")} />
        <span className="min-w-0">
          <Tag tag={product.about.tag} className="mb-1" />
          <span className={cn(title, "sm:text-lg")}>{product.name}</span>
          <LowestPrice product={product} className="mt-0.5 block text-sm sm:text-base" />
          <FoodMark food={product.about.food} className="mt-1 text-muted-foreground" />
        </span>
      </button>
      <Buy product={product} onOpen={onOpen} className="shrink-0" />
    </li>
  );
}

/** Big photos like a lookbook. An odd number starts with one wide photo. */
function FashionTile({ product, onOpen, index, count }: CardProps) {
  const wide = index === 0 && count % 2 === 1;
  return (
    <li className={cn("flex min-w-0 flex-col", wide && "col-span-2")}>
      <button type="button" onClick={onOpen} className={opener}>
        <Tag tag={product.about.tag} className={onPhoto} />
        <ProductPicture product={product} className={cn("size-auto w-full rounded-none text-7xl", wide ? "aspect-[4/3]" : "aspect-[3/4]", product.soldOut && "opacity-50")} />
        <span className={cn(title, "mt-3 font-display text-xl font-normal")}>{product.name}</span>
        <LowestPrice product={product} className="mt-0.5 block text-sm sm:text-base" />
        {labels(product) && <span className="mt-1 block text-sm text-muted-foreground">{labels(product)}</span>}
        <FoodMark food={product.about.food} className="mt-1 text-muted-foreground" />
      </button>
      <div className="mt-auto pt-3">
        <Buy product={product} onOpen={onOpen} className={wide ? "w-40" : "w-full"} />
      </div>
    </li>
  );
}

/** Two products side by side with their details, to compare before buying. */
function ElectronicsCard({ product, onOpen }: CardProps) {
  const { price, mrp } = cheapestOf(product);
  const facts = [
    { label: text.save, value: mrp !== null && mrp > price ? formatPaise(mrp - price) : "" },
    { label: text.brand, value: product.brand },
    { label: text.options, value: labels(product) },
    ...product.about.facts.slice(0, 4),
  ].filter((fact) => fact.value);
  return (
    <li className="flex min-w-0 flex-col border-b border-r border-border bg-card p-3.5 sm:p-5">
      <button type="button" onClick={onOpen} className={opener}>
        <Tag tag={product.about.tag} className="absolute left-0 top-0 z-10" />
        <ProductPicture product={product} className={cn("h-28 w-full rounded-lg bg-transparent text-5xl sm:h-40", product.soldOut && "opacity-50")} />
        <span className={cn(title, "mt-3 font-semibold")}>{product.name}</span>
        <LowestPrice product={product} className="mt-1 block text-lg" />
        <FoodMark food={product.about.food} className="mt-1 text-muted-foreground" />
      </button>
      <dl className="mb-4 mt-3 text-sm">
        {facts.map(({ label, value }, index) => (
          <div key={index} className="border-t border-border py-1.5">
            <dt className="wrap-anywhere text-muted-foreground">{label}</dt>
            <dd className="wrap-anywhere font-medium">{value}</dd>
          </div>
        ))}
      </dl>
      <div className="mt-auto">
        <Buy product={product} onOpen={onOpen} className="w-full" />
      </div>
    </li>
  );
}

const GIFT_COLOURS = ["bg-cobalt-200", "bg-sand-200", "bg-cobalt-50"];

/** A window display: one wide tile, then two small ones. */
function GiftTile({ product, onOpen, index, count }: CardProps) {
  const place = index % 3;
  const wide = place === 0 || (place === 1 && index === count - 1);
  return (
    <li className={cn("flex min-w-0 flex-col rounded-3xl p-4", wide && "col-span-2", GIFT_COLOURS[place])}>
      <button type="button" onClick={onOpen} className={opener}>
        <Tag tag={product.about.tag} className="absolute left-0 top-0 z-10" />
        <ProductPicture product={product} className={cn("h-32 w-full rounded-2xl text-6xl sm:h-44", !product.photos.length && "bg-white/70", product.soldOut && "opacity-50")} />
        <span className={cn(title, "mt-3 text-lg font-semibold leading-tight")}>{product.name}</span>
        <LowestPrice product={product} className="mt-1 block [&_s]:text-foreground [&_span]:text-foreground" />
        <FoodMark food={product.about.food} className="mt-1" />
      </button>
      <div className="mt-auto pt-3">
        <Buy product={product} onOpen={onOpen} className={wide ? "w-40" : "w-full"} />
      </div>
    </li>
  );
}

export const CARDS: Record<Design, { Card: (props: CardProps) => ReactNode; list: string }> = {
  daily: { Card: DailyRow, list: "divide-y divide-border" },
  fashion: { Card: FashionTile, list: "grid grid-cols-2 gap-x-3 gap-y-8 pt-4 sm:gap-x-6" },
  electronics: { Card: ElectronicsCard, list: "mt-4 grid grid-cols-2 border-l border-t border-border" },
  gifts: { Card: GiftTile, list: "grid grid-cols-2 gap-3 pt-4 sm:gap-5" },
};
