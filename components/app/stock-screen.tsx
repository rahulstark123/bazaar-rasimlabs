"use client";

import Link from "next/link";
import { useState } from "react";
import { Search } from "lucide-react";
import { Empty, LowBadge, PageHeading, ProductPicture, amount } from "@/components/app/parts";
import { matches } from "@/components/app/product-list";
import { StockDialog } from "@/components/app/stock-dialog";
import { useStore } from "@/components/app/store";
import { StockTabs } from "@/components/app/transfers/transfer-parts";
import { Badge } from "@/components/app/vendors/vendor-parts";
import { Button } from "@/components/ui/button";
import { ChoicePill } from "@/components/ui/field";
import { appText } from "@/data/content";
import { ALL, lowStock, stockIn, variantName } from "@/lib/inventory/model";
import { cn } from "@/lib/utils";

const { stock: text } = appText;
type Filter = "all" | "low" | "out";

/** What is on the shelf now, for each option and shop. The history is on the Changes tab, prices and photos are under Products. */
export function StockScreen() {
  const { state, index, free, scope } = useStore();
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  /** The dialog's choices, or null when it is closed. */
  const [updating, setUpdating] = useState<{ variantId?: string; shopId?: string } | null>(null);
  const shops = state.shops.filter((shop) => scope === ALL || shop.id === scope);
  const low = lowStock(state, index, scope);
  const rows = state.products
    .flatMap((product) =>
      product.variants.map((variant) => {
        const total = stockIn(index, state.shops, variant.id, scope);
        const lowShops = low.filter((row) => row.variant.id === variant.id).map((row) => row.shop.id);
        return { product, variant, total, promised: total - stockIn(free, state.shops, variant.id, scope), lowShops, level: total <= 0 ? 0 : lowShops.length ? 1 : 2 };
      }),
    )
    // What needs buying comes first.
    .sort((a, b) => a.level - b.level);
  const groups: Record<Filter, typeof rows> = { all: rows, low: rows.filter((row) => row.level === 1), out: rows.filter((row) => row.level === 0) };
  const shown = groups[filter].filter((row) => matches(row.product, search));

  return (
    <>
      <PageHeading
        title={text.title}
        lead={text.lead}
        action={
          <Button onClick={() => setUpdating({})} className="h-13 px-6 text-base">
            {text.update}
          </Button>
        }
      />
      <StockTabs />
      <div className="relative mt-7">
        <Search aria-hidden="true" className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-muted-foreground" />
        <input
          type="search"
          aria-label={appText.products.search}
          placeholder={appText.sale.search}
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          className="h-13 w-full rounded-full border border-foreground/45 bg-card pl-12 pr-5 text-base placeholder:text-muted-foreground"
        />
      </div>
      <div role="radiogroup" aria-label={text.show} className="mt-4 flex flex-wrap gap-2">
        {(Object.keys(groups) as Filter[]).map((value) => (
          <ChoicePill key={value} type="radio" name="stock-level" checked={filter === value} onChange={() => setFilter(value)} className="tabular-nums">
            {text.levels[value]} ({groups[value].length})
          </ChoicePill>
        ))}
      </div>
      {shown.length === 0 ? (
        <div className="mt-8">
          <Empty title={text.noneShown}>{text.noneShownText}</Empty>
        </div>
      ) : (
        <ul className="mt-5 divide-y divide-border border-y border-border">
          {shown.map(({ product, variant, total, promised, lowShops, level }) => {
            const name = variantName(product, variant);
            return (
              <li key={variant.id} className="flex items-start gap-4 py-4 sm:items-center sm:gap-5">
                <ProductPicture product={product} />
                <div className="min-w-0 flex-1">
                  <Link href={`/dashboard/products/${product.id}`} className="wrap-anywhere font-medium underline-offset-4 hover:underline sm:text-lg">
                    {name}
                  </Link>
                  {shops.length > 1 && (
                    <ul className="mt-0.5 flex flex-wrap gap-x-5 text-sm tabular-nums text-muted-foreground">
                      {shops.map((shop) => (
                        <li key={shop.id} className={cn(lowShops.includes(shop.id) && "font-semibold text-notice")}>
                          {shop.name} {amount(stockIn(index, state.shops, variant.id, shop.id), product.unit)}
                        </li>
                      ))}
                    </ul>
                  )}
                  {promised > 0 && (
                    <p className="text-sm tabular-nums text-muted-foreground">
                      {amount(promised, product.unit)} {text.promised}
                    </p>
                  )}
                </div>
                <div className="flex shrink-0 flex-col items-end gap-2 sm:flex-row sm:items-center sm:gap-5">
                  <p className="flex flex-col items-end gap-1 text-right sm:flex-row sm:items-center sm:gap-3">
                    {level === 0 ? <Badge tone="alert">{text.levels.out}</Badge> : level === 1 && <LowBadge />}
                    <span className="text-lg font-semibold tabular-nums">{amount(total, product.unit)}</span>
                  </p>
                  <Button variant="secondary" aria-label={`${text.updateOne}: ${name}`} onClick={() => setUpdating({ variantId: variant.id, shopId: lowShops[0] })} className="px-5">
                    {text.updateOne}
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {updating && <StockDialog {...updating} onClose={() => setUpdating(null)} />}
    </>
  );
}
