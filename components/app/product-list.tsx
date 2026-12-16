"use client";

import Link from "next/link";
import { useState } from "react";
import { Plus, Search } from "lucide-react";
import { Empty, LowBadge, PageHeading, ProductPicture, amount } from "@/components/app/parts";
import { useOpenForm } from "@/components/app/open-form";
import { useStore } from "@/components/app/store";
import { Button } from "@/components/ui/button";
import { ChoicePill } from "@/components/ui/field";
import { appText } from "@/data/content";
import { lowStock, type Product } from "@/lib/inventory/model";
import { formatPaise } from "@/lib/money";

const { products: text } = appText;
const LOW = "low";

export function matches(product: Product, search: string) {
  const words = search.toLowerCase().split(/\s+/).filter(Boolean);
  const target = [product.name, product.brand, product.category, product.about.searchWords, ...product.variants.flatMap((variant) => [variant.label, variant.sku, variant.barcode])].join(" ").toLowerCase();
  return words.every((word) => target.includes(word));
}

function priceRange({ variants }: Product) {
  const prices = variants.map((variant) => variant.price);
  const [least, most] = [Math.min(...prices), Math.max(...prices)];
  return least === most ? formatPaise(least) : `${formatPaise(least)} – ${formatPaise(most)}`;
}

export function ProductList() {
  const openForm = useOpenForm();
  const { state, index, scope, stock } = useStore();
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("");
  const low = new Set(lowStock(state, index, scope).map((row) => row.product.id));
  const categories = [...new Set(state.products.map((product) => product.category).filter(Boolean))].sort();
  const shown = state.products.filter((product) => matches(product, search) && (filter === "" || (filter === LOW ? low.has(product.id) : product.category === filter)));

  const add = (
    <Button onClick={() => openForm({ kind: "product" })} className="h-13 px-6 text-base">
      <Plus aria-hidden="true" />
      {text.add}
    </Button>
  );

  return (
    <>
      <PageHeading title={text.title} action={add} />
      {state.products.length === 0 ? (
        <div className="mt-10">
          <Empty title={text.empty} action={add}>
            {text.emptyText}
          </Empty>
        </div>
      ) : (
        <>
          <div className="relative mt-8">
            <Search aria-hidden="true" className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-muted-foreground" />
            <input
              type="search"
              aria-label={text.search}
              placeholder={text.search}
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              className="h-13 w-full rounded-full border border-foreground/45 bg-card pl-12 pr-5 text-base placeholder:text-muted-foreground"
            />
          </div>
          <div role="radiogroup" aria-label={text.category} className="-mx-4 mt-4 flex gap-2 overflow-x-auto px-4 [scrollbar-width:none] py-1.5 sm:mx-0 sm:flex-wrap sm:px-0">
            {[["", text.all], [LOW, text.lowOnly], ...categories.map((category) => [category, category])].map(([value, label]) => (
              <ChoicePill key={value} type="radio" name="product-filter" checked={filter === value} onChange={() => setFilter(value)}>
                {label}
              </ChoicePill>
            ))}
          </div>
          {shown.length === 0 ? (
            <div className="mt-8">
              <Empty
                title={text.none}
                action={
                  <Button
                    variant="outline"
                    onClick={() => {
                      setSearch("");
                      setFilter("");
                    }}
                  >
                    {text.clear}
                  </Button>
                }
              >
                {text.noneText}
              </Empty>
            </div>
          ) : (
            <ul className="mt-5 divide-y divide-border border-y border-border">
              {shown.map((product) => {
                const total = product.variants.reduce((sum, variant) => sum + stock(variant.id), 0);
                const notes = [product.category, product.variants.length > 1 && `${product.variants.length} ${text.options}`].filter(Boolean).join(", ");
                return (
                  <li key={product.id}>
                    <Link href={`/dashboard/products/${product.id}`} className="group flex items-center gap-4 py-3.5 sm:gap-5">
                      <ProductPicture product={product} className="sm:size-16" />
                      <span className="min-w-0 flex-1">
                        <span className="block font-medium underline-offset-4 group-hover:underline sm:text-lg">{product.name}</span>
                        <span className="block text-sm text-muted-foreground">{notes}</span>
                      </span>
                      <span className="shrink-0 text-right">
                        <span className="block font-semibold tabular-nums sm:text-lg">{priceRange(product)}</span>
                        <span className="mt-0.5 flex items-center justify-end gap-2 text-sm tabular-nums text-muted-foreground">
                          {low.has(product.id) && <LowBadge />}
                          {amount(total, product.unit)}
                        </span>
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}
    </>
  );
}
