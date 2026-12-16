import { Search } from "lucide-react";
import { Goods, type Good } from "@/components/goods";
import { content } from "@/data/content";
import { formatPaise } from "@/lib/money";
import { cn } from "@/lib/utils";

const { daily, fashion, electronics, gifts } = content.designs.previews;

const DAILY_GOODS: Good[] = ["rice", "oil", "soap", "jar"];
const DAILY_IN_CART = [1, 1, 0, 0];

/** Dense list with a category rail and a cart bar that is always there. */
function Daily() {
  return (
    <div className="flex h-full flex-col">
      <div className="bg-cobalt-700 p-4 text-white">
        <p className="text-lg font-bold">{daily.shop}</p>
        <p className="mt-2.5 flex items-center gap-2 rounded-lg bg-white px-3 py-2.5 text-sm text-muted-foreground">
          <Search className="size-4" />
          {daily.search}
        </p>
      </div>
      <div className="flex min-h-0 flex-1">
        <ul className="w-20 shrink-0 bg-muted text-center text-xs">
          {daily.categories.map((category, index) => (
            <li key={category} className={cn("py-5", index === 0 && "border-l-4 border-cobalt-700 bg-white font-bold text-cobalt-700")}>
              {category}
            </li>
          ))}
        </ul>
        <ul className="flex-1 divide-y divide-border px-3">
          {daily.items.map((item, index) => (
            <li key={item.name} className="flex items-center gap-2.5 py-3">
              <Goods name={DAILY_GOODS[index]} className="h-12 w-10 shrink-0" />
              <div className="min-w-0 flex-1 leading-tight">
                <p className="truncate text-sm font-semibold">{item.name}</p>
                <p className="text-xs text-muted-foreground">{item.unit}</p>
                <p className="mt-0.5 text-sm font-bold tabular-nums">{formatPaise(item.price)}</p>
              </div>
              {DAILY_IN_CART[index] ? (
                <span className="rounded-md bg-cobalt-700 px-2 py-1.5 text-xs font-bold tabular-nums text-white">− {DAILY_IN_CART[index]} +</span>
              ) : (
                <span className="rounded-md border border-cobalt-700 px-2.5 py-1.5 text-xs font-bold text-cobalt-700">+</span>
              )}
            </li>
          ))}
        </ul>
      </div>
      <div className="flex items-center justify-between bg-cobalt-950 px-4 py-4 text-sm font-semibold text-white">
        <span className="tabular-nums">
          {daily.cart}, {formatPaise(daily.cartTotal)}
        </span>
        <span>{daily.view}</span>
      </div>
    </div>
  );
}

/** Lookbook: one full-width photo, quiet type, sizes under it. */
function Fashion() {
  return (
    <div className="flex h-full flex-col bg-sand-50">
      <div className="flex items-center justify-between px-5 py-4 text-xs">
        <span>{fashion.menu}</span>
        <span className="font-display text-3xl leading-none">{fashion.shop}</span>
        <span>{fashion.bag}</span>
      </div>
      <div className="relative flex h-72 items-end justify-center bg-sand-200">
        <p className="absolute left-5 top-5 w-28 font-display text-2xl leading-[1.05]">{fashion.headline}</p>
        <Goods name="shirt" className="absolute -bottom-2 right-3 h-60 w-auto" />
      </div>
      <div className="px-5 pt-4">
        <p className="flex items-baseline justify-between">
          <span className="font-display text-xl">{fashion.item}</span>
          <span className="text-sm tabular-nums">{formatPaise(fashion.price)}</span>
        </p>
        <ul className="mt-3 flex gap-5 text-sm">
          {fashion.sizes.map((size, index) => (
            <li key={size} className={cn("pb-1", index === 1 && "border-b-2 border-foreground font-semibold")}>
              {size}
            </li>
          ))}
        </ul>
      </div>
      <div className="mt-5 flex min-h-0 flex-1 gap-4 overflow-hidden pl-5">
        <div className="flex w-32 justify-center bg-sand-200/60 pt-4">
          <Goods name="kurta" className="h-28 w-auto" />
        </div>
        <div className="pt-3">
          <p className="font-display text-lg">{fashion.next}</p>
          <p className="text-sm tabular-nums">{formatPaise(fashion.nextPrice)}</p>
        </div>
      </div>
    </div>
  );
}

/** Side by side comparison: two products share one table of details. */
function Electronics() {
  const pictures: Good[] = ["headphones", "headphonesWired"];
  return (
    <div className="flex h-full flex-col">
      <p className="border-b border-border px-4 py-3.5 text-sm font-bold">{electronics.shop}</p>
      <div className="flex items-end justify-between px-4 pb-3 pt-5">
        <p className="text-2xl font-bold tracking-tight">{electronics.title}</p>
        <p className="rounded-sm bg-cobalt-50 px-2 py-1 text-xs font-semibold text-cobalt-700">{electronics.compare}</p>
      </div>
      <div className="grid grid-cols-2 divide-x divide-border border-y border-border">
        {electronics.items.map((item, index) => (
          <div key={item.name} className="p-4">
            <Goods name={pictures[index]} className="mx-auto h-20 w-auto" />
            <p className="mt-3 min-h-9 text-sm font-semibold leading-tight">{item.name}</p>
            <p className="mt-1 text-lg font-bold tabular-nums">{formatPaise(item.price)}</p>
          </div>
        ))}
      </div>
      <dl className="flex-1 text-sm">
        {electronics.specs.map((spec) => (
          <div key={spec.label} className="border-b border-border px-4 py-2">
            <dt className="text-xs text-muted-foreground">{spec.label}</dt>
            <div className="grid grid-cols-2 gap-8 font-medium">
              {spec.values.map((value) => (
                <dd key={value}>{value}</dd>
              ))}
            </div>
          </div>
        ))}
      </dl>
      <div className="grid grid-cols-2 gap-2 p-3 text-center text-xs font-bold">
        <span className="rounded-md bg-black py-3 text-white">{electronics.buy}</span>
        <span className="rounded-md border border-black py-3">{electronics.buy}</span>
      </div>
    </div>
  );
}

/** Window display: uneven tiles for occasions, then budgets. */
function Gifts() {
  const tiles = ["row-span-2 bg-cobalt-200", "bg-sand-300", "bg-cobalt-700 text-white", "col-span-2 bg-sand-200"];
  return (
    <div className="flex h-full flex-col bg-cobalt-50 p-4">
      <p className="text-center text-sm font-semibold text-cobalt-700">{gifts.shop}</p>
      <p className="mt-3 text-center font-display text-4xl leading-none">{gifts.headline}</p>
      <ul className="mt-4 grid h-56 grid-cols-2 grid-rows-[1fr_1fr_0.7fr] gap-2.5">
        {gifts.tiles.map((tile, index) => (
          <li key={tile} className={cn("relative overflow-hidden rounded-3xl p-3.5 text-sm font-semibold", tiles[index])}>
            {tile}
            {index === 0 && <Goods name="gift" className="absolute bottom-0 left-1/2 h-24 w-auto -translate-x-1/2" />}
          </li>
        ))}
      </ul>
      <p className="mt-4 text-sm font-semibold">{gifts.budget}</p>
      <ul className="mt-2 flex gap-2 text-xs font-medium">
        {gifts.budgets.map((budget) => (
          <li key={budget} className="rounded-full bg-white px-3.5 py-2 tabular-nums">
            {budget}
          </li>
        ))}
      </ul>
      <div className="mt-auto flex items-center gap-4 rounded-3xl bg-white p-3">
        <Goods name="mug" className="h-14 w-auto" />
        <div className="text-sm">
          <p className="font-semibold">{gifts.item}</p>
          <p className="tabular-nums">{formatPaise(gifts.price)}</p>
        </div>
      </div>
    </div>
  );
}

export const DESIGN_PREVIEWS = { daily: Daily, fashion: Fashion, electronics: Electronics, gifts: Gifts };
