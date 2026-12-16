"use client";

import { useState } from "react";
import { Plus, Search } from "lucide-react";
import { matches } from "@/components/app/product-list";
import { ProductPicture, amount } from "@/components/app/parts";
import { useStore } from "@/components/app/store";
import { appText } from "@/data/content";
import { variantName } from "@/lib/inventory/model";

const { purchase: text } = appText.vendors;
const SHOWN = 6;

/** Finds products by typing. `whole` picks a product with all its options, otherwise one option is picked. */
export function ProductPicker({ id, whole = false, chosen, shopId, onPick, onCreate }: { id: string; whole?: boolean; chosen: ReadonlySet<string>; shopId?: string; onPick: (id: string) => void; onCreate?: (name: string) => void }) {
  const { state, stock } = useStore();
  const [search, setSearch] = useState("");
  const typed = search.trim();
  const found = !typed
    ? []
    : state.products
        .filter((product) => matches(product, typed))
        .flatMap((product) =>
          whole
            ? [{ id: product.id, name: product.name, product, left: "" }]
            : product.variants.map((variant) => ({ id: variant.id, name: variantName(product, variant), product, left: `${amount(stock(variant.id, shopId), product.unit)} ${text.have}` })),
        )
        .filter((item) => !chosen.has(item.id))
        .slice(0, SHOWN);

  function pick(itemId: string) {
    onPick(itemId);
    setSearch("");
  }

  return (
    <div>
      <div className="relative">
        <Search aria-hidden="true" className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-muted-foreground" />
        <input
          id={id}
          type="search"
          autoComplete="off"
          aria-label={text.find}
          placeholder={text.find}
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          onKeyDown={(event) => {
            if (event.key !== "Enter") return;
            event.preventDefault();
            if (found[0]) pick(found[0].id);
          }}
          className="h-13 w-full rounded-full border border-foreground/45 bg-card pl-12 pr-5 text-base placeholder:text-muted-foreground"
        />
      </div>
      {typed && (
        <ul className="mt-2 overflow-hidden rounded-2xl border border-border bg-card">
          {found.map((item) => (
            <li key={item.id} className="border-b border-border last:border-0">
              <button type="button" onClick={() => pick(item.id)} className="flex w-full cursor-pointer items-center gap-3.5 px-4 py-2.5 text-left hover:bg-foreground/[0.04]">
                <ProductPicture product={item.product} className="size-10 text-lg" />
                <span className="min-w-0 flex-1 font-medium">{item.name}</span>
                <span className="text-sm tabular-nums text-muted-foreground">{item.left}</span>
              </button>
            </li>
          ))}
          {onCreate && (
            <li>
              <button
                type="button"
                onClick={() => {
                  onCreate(typed);
                  setSearch("");
                }}
                className="flex min-h-13 w-full cursor-pointer items-center gap-3.5 px-4 text-left font-medium text-brand hover:bg-foreground/[0.04]"
              >
                <Plus className="size-5 shrink-0" aria-hidden="true" />
                <span className="wrap-anywhere">
                  {text.createNew} {typed}
                </span>
              </button>
            </li>
          )}
          {!onCreate && found.length === 0 && <li className="px-4 py-3.5 text-muted-foreground">{appText.products.none}.</li>}
        </ul>
      )}
    </div>
  );
}
