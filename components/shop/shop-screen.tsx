"use client";

import Link from "next/link";
import { useState } from "react";
import { Search } from "lucide-react";
import { AboutProduct, Gallery, Tag } from "@/components/product-info";
import { CARDS, Price } from "@/components/shop/product-cards";
import { Quantity } from "@/components/shop/quantity";
import { CartLink, useShop } from "@/components/shop/shop-frame";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/field";
import { shopText as text } from "@/data/content";
import { formatPaise } from "@/lib/money";
import { budgetsFor, orderCategories } from "@/lib/online/look";
import { fullShopName, cheapestOf, type PublicProduct } from "@/lib/online/shop";
import { shopPath } from "@/lib/slug";
import { cn } from "@/lib/utils";

function ProductDialog({ product, onClose }: { product: PublicProduct; onClose: () => void }) {
  const { lines } = useShop();
  const full = product.options.some((option) => lines.find((line) => line.variantId === option.id)?.full);
  return (
    <Dialog title={product.name} onClose={onClose}>
      {product.brand && <p className="text-muted-foreground">{product.brand}</p>}
      <Tag tag={product.about.tag} className="mt-2" />
      <div className="mt-5">
        <Gallery product={product} className="h-64" />
      </div>
      {product.options.length > 1 && <p className="mt-6 font-medium">{text.chooseOption}</p>}
      <ul className={cn("divide-y divide-border", product.options.length > 1 ? "mt-2 border-t border-border" : "mt-4")}>
        {product.options.map((option) => (
          <li key={option.id} className="flex min-h-18 items-center justify-between gap-4 py-3">
            <div>
              {option.label && <p className="text-lg font-medium">{option.label}</p>}
              <Price option={option} unit={product.unit} className={option.label ? undefined : "text-2xl"} />
              {option.mrp !== null && option.mrp > option.price && <p className="text-sm font-medium text-brand">{`${text.save} ${formatPaise(option.mrp - option.price)} ${text.onEach}`}</p>}
            </div>
            <Quantity variantId={option.id} name={[product.name, option.label].filter(Boolean).join(", ")} unit={product.unit} soldOut={option.soldOut} />
          </li>
        ))}
      </ul>
      <p role="status" className="min-h-6 text-sm text-muted-foreground">
        {full && text.isAll}
      </p>
      <AboutProduct about={product.about} className="mt-4" />
      <Button onClick={onClose} variant="outline" className="mt-6 h-13 w-full text-base">
        {text.back}
      </Button>
    </Dialog>
  );
}

/** The search box and, on a phone, the categories stay on top while scrolling. */
const STICKY_HEIGHT = 144;
const countWords = (count: number) => `${count} ${count === 1 ? text.item : text.items}`;

function CartAside({ href }: { href: string }) {
  const { lines, goods } = useShop();
  return (
    <aside aria-labelledby="cart-title" className="sticky top-6 hidden rounded-3xl border border-border bg-card p-6 lg:block">
      <h2 id="cart-title" className="font-display text-3xl">
        {text.cart}
      </h2>
      {lines.length === 0 ? (
        <p className="mt-3 text-pretty text-muted-foreground">{text.cartEmpty}</p>
      ) : (
        <>
          <ul className="mt-3 max-h-[45dvh] divide-y divide-border overflow-y-auto">
            {lines.map((line) => (
              <li key={line.variantId} className="py-3">
                <p className="font-medium leading-snug">{line.name}</p>
                <div className="mt-2 flex items-center justify-between gap-3">
                  <Quantity variantId={line.variantId} name={line.name} unit={line.product.unit} />
                  <span className="font-semibold tabular-nums">{formatPaise(line.total)}</span>
                </div>
              </li>
            ))}
          </ul>
          <p className="mb-4 flex items-baseline justify-between border-t-2 border-foreground pt-4">
            <span className="font-medium">{text.goods}</span>
            <span className="font-display text-4xl leading-none tabular-nums">{formatPaise(goods)}</span>
          </p>
          <CartLink href={href}>{text.checkout}</CartLink>
        </>
      )}
    </aside>
  );
}

/** Search, categories, goods and the cart. The owner's design decides how the goods are laid out. */
export function ShopScreen() {
  const { business, shop, products, lines, goods } = useShop();
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<string | null>(null);
  const [budget, setBudget] = useState<number | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const { look } = shop.online;
  const { Card, list } = CARDS[look.design];
  // Only the daily needs design has room for categories on the side.
  const rail = look.design === "daily";
  const href = `${shopPath(shop.online)}/cart`;

  const groupOf = (product: PublicProduct) => product.category || text.other;
  const categories = orderCategories([...new Set(products.map(groupOf))], look.categories);
  const words = search.toLowerCase().split(/\s+/).filter(Boolean);
  // A search looks everywhere, so nothing seems missing because of the category.
  const shown = products.filter((product) => {
    if (budget !== null && cheapestOf(product).price > budget) return false;
    const target = [product.name, product.brand, product.category, product.about.searchWords, ...product.options.map((option) => option.label)].join(" ").toLowerCase();
    return words.length ? words.every((word) => target.includes(word)) : category === null || groupOf(product) === category;
  });
  const picks = words.length || category !== null || budget !== null ? [] : look.picks.flatMap((id) => products.find((product) => product.id === id) ?? []);
  const byCategory = categories.map((name) => ({ key: `c-${name}`, name, goods: shown.filter((product) => groupOf(product) === name) }));
  // Picture designs show everything together, because a category with one item would leave a gap.
  const together = [{ key: "all", name: (!words.length && category) || text.allGoods, goods: byCategory.flatMap((group) => group.goods) }];
  const groups = [{ key: "picks", name: text.picks, goods: picks }, ...(rail ? byCategory : together)].filter((group) => group.goods.length > 0);
  const budgets = look.design === "gifts" ? budgetsFor(products.map((product) => cheapestOf(product).price)) : [];
  const opened = products.find((product) => product.id === openId);

  if (products.length === 0) {
    return (
      <div className="py-16 text-center">
        <h1 className="font-display text-4xl">{text.empty}</h1>
        <p className="mt-3 text-muted-foreground">{text.emptyText}</p>
      </div>
    );
  }

  return (
    <>
      <h1 className="sr-only">{fullShopName(business, shop.name)}</h1>
      <div className="grid items-start gap-x-10 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="min-w-0">
          <div className="sticky top-0 z-20 -mx-4 bg-background px-4 py-3 sm:mx-0 sm:px-0">
            <div className="relative">
              <Search aria-hidden="true" className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-muted-foreground" />
              <input
                type="search"
                aria-label={`${text.search} ${business}`}
                placeholder={`${text.search} ${business}`}
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                className="h-13 w-full rounded-full border border-foreground/45 bg-card pl-12 pr-5 text-base placeholder:text-muted-foreground"
              />
            </div>
          </div>
          <div className={cn("items-start", rail && "sm:mt-2 sm:grid sm:grid-cols-[10rem_minmax(0,1fr)] sm:gap-8")}>
            <nav aria-label={text.categories} className={cn("sticky top-19 z-10 -mx-4 overflow-x-auto bg-background px-4 pb-3 pt-1 [scrollbar-width:none]", rail && "sm:mx-0 sm:max-h-[calc(100dvh-6rem)] sm:p-0")}>
              <ul className={cn("flex gap-2", rail && "sm:block")}>
                {[null, ...categories].map((name) => {
                  const current = !words.length && category === name;
                  return (
                    <li key={name ?? "all"}>
                      <button
                        type="button"
                        aria-pressed={current}
                        onClick={() => {
                          setCategory(name);
                          setSearch("");
                          window.scrollTo({ top: Math.min(window.scrollY, document.getElementById("goods")!.offsetTop - STICKY_HEIGHT), behavior: "instant" });
                        }}
                        className={cn(
                          "flex min-h-11 w-full cursor-pointer items-center whitespace-nowrap rounded-full border px-4 text-left",
                          rail && "sm:min-h-12 sm:whitespace-normal sm:rounded-none sm:border-0 sm:border-l-4 sm:px-3",
                          current ? "border-brand bg-brand font-medium text-brand-foreground" : "border-foreground/45 bg-card",
                          rail && (current ? "sm:bg-cobalt-50 sm:font-semibold sm:text-brand" : "sm:border-transparent sm:bg-transparent sm:hover:bg-foreground/[0.04]"),
                        )}
                      >
                        {name ?? text.all}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </nav>
            <div id="goods" className="min-w-0">
              {budgets.length > 0 && (
                <fieldset className="py-2">
                  <legend className="font-medium">{text.budget}</legend>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {budgets.map((limit) => (
                      <button
                        key={limit}
                        type="button"
                        aria-pressed={budget === limit}
                        onClick={() => setBudget(budget === limit ? null : limit)}
                        className={cn("min-h-11 cursor-pointer rounded-full px-4 font-medium tabular-nums", budget === limit ? "bg-brand text-brand-foreground" : "bg-cobalt-50 text-brand")}
                      >
                        {text.under} {formatPaise(limit)}
                      </button>
                    ))}
                  </div>
                </fieldset>
              )}
              {groups.length === 0 && (
                <div className="py-10">
                  <p className="font-display text-2xl">{text.none}</p>
                  <p className="mt-1 text-muted-foreground">{text.noneText}</p>
                  <Button
                    variant="outline"
                    className="mt-5"
                    onClick={() => {
                      setSearch("");
                      setCategory(null);
                      setBudget(null);
                    }}
                  >
                    {text.showAll}
                  </Button>
                </div>
              )}
              {groups.map((group) => (
                <section key={group.key} className="mb-8">
                  <h2 className={cn("pt-3 font-display", rail && "border-b-2 border-foreground pb-2", look.design === "fashion" || look.design === "gifts" ? "text-3xl" : "text-2xl")}>{group.name}</h2>
                  <ul className={list}>
                    {group.goods.map((product, index) => (
                      <Card key={product.id} index={index} count={group.goods.length} product={product} onOpen={() => setOpenId(product.id)} />
                    ))}
                  </ul>
                </section>
              ))}
            </div>
          </div>
        </div>
        <CartAside href={href} />
      </div>
      {lines.length > 0 && (
        <Link href={href} className="fixed inset-x-4 bottom-4 z-30 flex min-h-15 items-center justify-between rounded-full bg-cobalt-950 px-6 font-semibold text-white shadow-xl ring-1 ring-white/20 lg:hidden">
          <span className="tabular-nums">
            {countWords(lines.length)}, {formatPaise(goods)}
          </span>
          {text.viewCart}
        </Link>
      )}
      {opened && <ProductDialog product={opened} onClose={() => setOpenId(null)} />}
    </>
  );
}
