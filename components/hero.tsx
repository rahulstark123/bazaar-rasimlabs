import { ArrowRight, Plus } from "lucide-react";
import { Awning } from "@/components/awning";
import { Goods, type Good } from "@/components/goods";
import { Button } from "@/components/ui/button";
import { content } from "@/data/content";
import { formatPaise } from "@/lib/money";
import { EARLY_ACCESS_HREF } from "@/lib/site";
import { cn } from "@/lib/utils";

const { hero } = content;

/** Sample goods. The shelf, the inventory screen and the phone all read from here, so they always agree. */
type Item = { good: Good; name: string; price: number; left: number };
const RICE: Item = { good: "rice", name: "Basmati rice", price: 11000, left: 48 };
const OIL: Item = { good: "oil", name: "Mustard oil", price: 18500, left: 4 };
const NOTEBOOK: Item = { good: "notebook", name: "Notebook", price: 6000, left: 60 };
const BOTTLE: Item = { good: "bottle", name: "Water bottle", price: 34900, left: 12 };
const BULB: Item = { good: "bulb", name: "LED bulb", price: 9900, left: 3 };
const SOAP: Item = { good: "soap", name: "Bath soap", price: 14000, left: 36 };

/** A phone shows the first three, a tablet four, a wide screen all. */
const SHELF = [RICE, OIL, NOTEBOOK, BOTTLE, BULB, SOAP];
const FROM_WIDTH = ["", "", "", "hidden sm:block", "hidden lg:block", "hidden lg:block"];
const INVENTORY = [
  { ...RICE, change: hero.inventory.changes.rice },
  { ...OIL, change: hero.inventory.changes.oil },
  { ...NOTEBOOK, change: hero.inventory.changes.notebook },
  { ...BOTTLE, change: hero.inventory.changes.bottle },
  { ...BULB, change: hero.inventory.changes.bulb },
];
const ONLINE = [RICE, BOTTLE, NOTEBOOK];
const LOW_BELOW = 5;

/** A full shelf looks full: well stocked goods stand three deep, low ones stand alone. */
const unitsShown = (left: number) => (left < LOW_BELOW ? 1 : left < 20 ? 2 : 3);

const caption = "mb-3 text-center text-sm font-medium text-white sm:text-left";

/** What the owner works in: every product, its stock, and what changed last. */
function InventoryScreen() {
  const { inventory } = hero;
  return (
    <div className="overflow-hidden rounded-2xl bg-white shadow-2xl shadow-black/40 ring-1 ring-white/25">
      <div className="flex items-center justify-between gap-3 px-4 pb-3 pt-4 sm:px-6 sm:pt-5">
        <p className="font-display text-2xl leading-none sm:text-3xl">{inventory.title}</p>
        <span className="flex items-center gap-1.5 whitespace-nowrap rounded-full bg-cobalt-700 px-4 py-2.5 text-xs font-semibold text-white sm:text-sm">
          <Plus className="size-4" />
          {inventory.addProduct}
        </span>
      </div>
      <ul className="flex gap-5 border-b border-border px-4 text-xs sm:px-6 sm:text-sm">
        {inventory.shops.map((shop, index) => (
          <li key={shop} className={cn("whitespace-nowrap py-2.5", index === 0 ? "border-b-2 border-cobalt-700 font-semibold text-cobalt-700" : "text-muted-foreground")}>
            {shop}
          </li>
        ))}
      </ul>
      <table className="w-full text-left text-sm">
        <thead className="text-xs text-muted-foreground">
          <tr>
            <th className="px-4 pb-1 pt-3 font-medium sm:px-6">{inventory.columns.product}</th>
            <th className="hidden pb-1 pt-3 font-medium lg:table-cell">{inventory.columns.change}</th>
            <th className="hidden pb-1 pt-3 text-right font-medium lg:table-cell">{inventory.columns.price}</th>
            <th className="px-4 pb-1 pt-3 text-right font-medium sm:px-6">{inventory.columns.stock}</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {INVENTORY.map((item) => {
            const low = item.left < LOW_BELOW;
            return (
              <tr key={item.name}>
                <td className="px-4 py-2.5 sm:px-6">
                  <span className="flex items-center gap-3">
                    <Goods name={item.good} className="h-9 w-8 shrink-0" />
                    <span className="leading-tight">
                      <span className="block font-medium">{item.name}</span>
                      <span className="mt-0.5 block text-xs tabular-nums text-muted-foreground lg:hidden">{item.change}</span>
                    </span>
                  </span>
                </td>
                <td className="hidden tabular-nums text-muted-foreground lg:table-cell">{item.change}</td>
                <td className="hidden text-right tabular-nums lg:table-cell">{formatPaise(item.price)}</td>
                <td className="whitespace-nowrap px-4 text-right text-base font-semibold tabular-nums sm:px-6">
                  {low && <span className="mr-2.5 rounded-full bg-sand-200 px-2.5 py-1 text-xs text-cobalt-950">{inventory.lowBadge}</span>}
                  {item.left}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function Phone() {
  return (
    <div className="mx-auto w-64 rounded-[2.25rem] bg-cobalt-950 p-2 shadow-2xl shadow-black/50 ring-1 ring-white/25 lg:w-72">
      <div className="overflow-hidden rounded-[1.75rem] bg-white">
        <div className="bg-cobalt-50 px-4 pb-4 pt-5">
          <p className="font-display text-xl leading-tight">{hero.shopName}</p>
          <p className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
            <span className="size-2 rounded-full bg-cobalt-700" />
            {hero.phoneStatus}
          </p>
        </div>
        <ul className="divide-y divide-border px-4">
          {ONLINE.map((item) => (
            <li key={item.name} className="flex items-center gap-3 py-3">
              <Goods name={item.good} className="h-11 w-9 shrink-0" />
              <div className="min-w-0 flex-1 leading-tight">
                <p className="truncate text-sm font-medium">{item.name}</p>
                <p className="mt-0.5 text-xs tabular-nums text-muted-foreground">
                  {formatPaise(item.price)}, {hero.inStock.toLowerCase()}
                </p>
              </div>
              <span className="rounded-full border border-cobalt-700 px-3 py-1 text-xs font-semibold text-cobalt-700">{hero.add}</span>
            </li>
          ))}
        </ul>
        <div className="p-4 pt-2">
          <span className="block rounded-full bg-cobalt-700 py-2.5 text-center text-sm font-semibold text-white">{hero.phoneTitle}</span>
        </div>
      </div>
    </div>
  );
}

/** Goods standing on a plank, with a price and stock label on its edge. */
function Shelf() {
  return (
    <>
      <ul className="flex items-end gap-2 px-3 sm:px-8">
        {SHELF.map((item, index) => (
          <li key={item.name} className={cn("min-w-0 flex-1", FROM_WIDTH[index])}>
            <div className="flex justify-center">
              {Array.from({ length: unitsShown(item.left) }, (_, unit) => (
                <Goods
                  key={unit}
                  name={item.good}
                  className={cn("relative h-22 w-auto shrink-0 sm:h-32", unit > 0 && "-ml-13 sm:-ml-20")}
                  style={{ zIndex: 3 - unit, filter: unit ? `brightness(${1 - unit * 0.22})` : undefined }}
                />
              ))}
            </div>
          </li>
        ))}
      </ul>
      <div className="relative z-10 border-t-4 border-sand-200 bg-sand-300 shadow-[0_16px_20px_-8px_rgb(0_0_0/0.55)]">
        <ul className="flex gap-2 px-3 py-2 sm:px-8">
          {SHELF.map((item, index) => {
            const low = item.left < LOW_BELOW;
            return (
              <li key={item.name} className={cn("min-w-0 flex-1", FROM_WIDTH[index])}>
                <div className={cn("mx-auto max-w-36 rounded-sm px-2 py-1.5 text-center leading-tight sm:px-3", low ? "bg-cobalt-950 text-white" : "bg-white")}>
                  <p className={cn("truncate text-xs", low ? "text-white/85" : "text-muted-foreground")}>{item.name}</p>
                  <p className="text-base font-semibold tabular-nums sm:text-lg">{formatPaise(item.price)}</p>
                  <p className={cn("text-xs tabular-nums", low ? "font-semibold text-sand-300" : "text-muted-foreground")}>
                    {low && `${hero.low} `}
                    {item.left} {hero.left}
                  </p>
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </>
  );
}

function ShopFront() {
  return (
    <div role="img" aria-label={hero.alt} className="paper mx-auto max-w-7xl px-4 sm:px-8">
      <p className="mx-auto w-fit rounded-t-2xl bg-cobalt-950 px-7 pb-2 pt-3 font-display text-2xl text-sand-200 sm:px-12 sm:pb-3 sm:pt-4 sm:text-4xl">{hero.shopName}</p>
      <Awning className="-mx-2 sm:-mx-5" />
      <div className="shop-wall -mt-8 rounded-b-3xl pt-16 sm:-mt-12 sm:pt-24">
        <Shelf />
        <div className="grid gap-10 px-3 pb-10 pt-10 sm:grid-cols-[1fr_auto] sm:items-start sm:gap-6 sm:px-8 sm:pb-14 sm:pt-12 lg:gap-12">
          <div className="min-w-0">
            <p className={caption}>{hero.ownerLabel}</p>
            <InventoryScreen />
          </div>
          <div>
            <p className={cn(caption, "sm:text-center")}>{hero.customerLabel}</p>
            <Phone />
          </div>
        </div>
      </div>
    </div>
  );
}

export function Hero() {
  return (
    <section className="pb-16 pt-32 sm:pb-20 sm:pt-36">
      <div className="mx-auto grid max-w-7xl gap-x-16 gap-y-7 px-4 sm:px-8 lg:grid-cols-[1.6fr_1fr] lg:items-end">
        <h1 className="font-display text-[2.6rem] leading-[1.02] tracking-[-0.03em] sm:text-7xl lg:text-6xl xl:text-[5.5rem]">
          <span className="block">{hero.titleStart}</span>
          <span className="block text-brand">{hero.titleEnd}</span>
        </h1>
        <div>
          <p className="max-w-xl text-pretty text-lg leading-relaxed text-muted-foreground">{hero.lead}</p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Button asChild size="lg" className="group">
              <a href={EARLY_ACCESS_HREF}>
                {content.cta}
                <ArrowRight aria-hidden="true" className="transition-transform group-hover:translate-x-1 motion-reduce:transition-none" />
              </a>
            </Button>
            <Button asChild size="lg" variant="outline">
              <a href="#live-stock">{hero.secondary}</a>
            </Button>
          </div>
        </div>
      </div>
      <div className="mt-14 sm:mt-16">
        <ShopFront />
      </div>
    </section>
  );
}
