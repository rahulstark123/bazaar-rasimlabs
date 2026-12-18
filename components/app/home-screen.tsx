"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowLeftRight, ChevronRight, Plus, ReceiptText, ShoppingBag, Truck } from "lucide-react";
import { Tips } from "@/components/app/ai/tips";
import { EntryList } from "@/components/app/entry-list";
import { LowBadge, ProductPicture, amount, sectionTitle } from "@/components/app/parts";
import { StockDialog } from "@/components/app/stock-dialog";
import { useOpenForm } from "@/components/app/open-form";
import { transferPath } from "@/components/app/transfers/transfer-parts";
import { useStore } from "@/components/app/store";
import { DueBadge, paths } from "@/components/app/vendors/vendor-parts";
import { Button } from "@/components/ui/button";
import { appText } from "@/data/content";
import { ALL, bestSellers, expiringSoon, lowStock, salesOn, stockIn, variantName, type StockRow } from "@/lib/inventory/model";
import { moneyToCollect } from "@/lib/inventory/customers";
import { onTheWay } from "@/lib/inventory/transfers";
import { allDues } from "@/lib/inventory/purchases";
import { daysAgoKey } from "@/lib/inventory/time";
import { formatPaise } from "@/lib/money";

const { home: text, transfers } = appText;
const RECENT = 5;
const PAY_SOON_DAYS = 3;

function expiryWords(days: number) {
  if (days < 0) return text.expired;
  if (days === 0) return text.expiresToday;
  return `${text.expires} ${days} ${days === 1 ? text.day : text.days}`;
}

export function HomeScreen() {
  const openForm = useOpenForm();
  const { state, index, free, scope } = useStore();
  const [refill, setRefill] = useState<{ variantId: string; shopId: string } | null>(null);
  const today = salesOn(state, scope, daysAgoKey(0));
  const yesterday = salesOn(state, scope, daysAgoKey(1));
  const low = lowStock(state, index, scope);
  const expiring = expiringSoon(state, index, scope);
  const bills = allDues(state)
    .filter(({ bill, days }) => bill && days !== null && days <= PAY_SOON_DAYS && (scope === ALL || bill.shopId === scope))
    .sort((a, b) => a.days! - b.days!);
  const waiting = state.webOrders.filter((order) => order.status === "new" && (scope === ALL || order.shopId === scope));
  const arriving = state.transfers.filter((transfer) => transfer.status === "sent" && (scope === ALL || transfer.toId === scope));
  const shopName = (id: string) => state.shops.find((shop) => shop.id === id)?.name;
  /** Another shop with more than its own alert level, so it can share. */
  const helper = ({ product, variant, shop }: StockRow) =>
    state.shops
      .filter((item) => item.id !== shop.id)
      .map((item) => ({ id: item.id, name: item.name, quantity: stockIn(free, state.shops, variant.id, item.id) }))
      .filter((item) => item.quantity > product.lowAt)
      .sort((a, b) => b.quantity - a.quantity)[0];
  const best = bestSellers(state, scope, daysAgoKey(6));
  const collect = moneyToCollect(state);
  const recent = state.entries.filter((entry) => scope === ALL || entry.shopId === scope).slice(0, RECENT);

  return (
    <>
      <div className="flex flex-col gap-7 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-lg font-medium">{text.today}</h1>
          <p className="mt-1 font-display text-7xl leading-none tracking-[-0.03em] tabular-nums text-brand sm:text-8xl">{formatPaise(today.total)}</p>
          <p className="mt-3 tabular-nums text-muted-foreground">
            {today.count ? `${today.count} ${today.count === 1 ? text.bill : text.bills}.` : text.noSales} {text.yesterday} {formatPaise(yesterday.total)}.
          </p>
          <p className="flex flex-wrap gap-x-6 tabular-nums">
            {[
              ["/dashboard/analytics", appText.analytics.see],
              ["/dashboard/reports", appText.reports.see],
              ...(collect.total > 0 ? [["/dashboard/customers", `${appText.customers.toCollect} ${formatPaise(collect.total)}`]] : []),
            ].map(([href, label]) => (
              <Link key={href} href={href} className="inline-flex min-h-11 items-center font-medium text-brand underline-offset-4 hover:underline">
                {label}
              </Link>
            ))}
          </p>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:flex">
          <Button asChild className="h-13 px-6 text-base">
            <Link href="/dashboard/sale">
              <ReceiptText aria-hidden="true" />
              {text.sell}
            </Link>
          </Button>
          <Button variant="outline" onClick={() => openForm({ kind: "product" })} className="h-13 px-6 text-base">
            <Plus aria-hidden="true" />
            {text.add}
          </Button>
        </div>
      </div>

      <div className="mt-12">
        <Tips key={scope} />
      </div>

      <section className="mt-6 rounded-3xl bg-cobalt-50 p-5 sm:p-8 dark:bg-card">
        <h2 className={sectionTitle}>{text.attention}</h2>
        {waiting.length + arriving.length + low.length + expiring.length + bills.length === 0 ? (
          <p className="mt-3 text-muted-foreground">{text.attentionClear}</p>
        ) : (
          <ul className="mt-3 divide-y divide-foreground/15">
            {waiting.length > 0 && (
              <li>
                <Link href="/dashboard/orders" className="flex items-center gap-4 py-3.5">
                  <span className="flex size-13 shrink-0 items-center justify-center rounded-xl bg-brand text-brand-foreground">
                    <ShoppingBag className="size-6" aria-hidden="true" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-medium tabular-nums">
                      {waiting.length} {waiting.length === 1 ? text.newOrder : text.newOrders}
                    </span>
                    <span className="block text-sm text-muted-foreground">{appText.webOrders.attention}</span>
                  </span>
                  <span className="text-lg font-semibold tabular-nums">{formatPaise(waiting.reduce((sum, order) => sum + order.total, 0))}</span>
                </Link>
              </li>
            )}
            {arriving.map((transfer) => (
              <li key={transfer.id} className="flex items-center gap-4 py-3.5">
                <span className="flex size-13 shrink-0 items-center justify-center rounded-xl bg-white text-cobalt-700">
                  <ArrowLeftRight className="size-6" aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1">
                  <Link href={transferPath(transfer.id)} className="font-medium underline-offset-4 hover:underline">
                    {shopName(transfer.fromId)} {transfers.arrow} {shopName(transfer.toId)}
                  </Link>
                  <p className="text-sm tabular-nums text-muted-foreground">
                    {transfer.number} {transfers.coming}
                  </p>
                </div>
                <Button variant="outline" onClick={() => openForm({ kind: "receive", transferId: transfer.id })}>
                  {text.receive}
                  <span className="sr-only">: {transfer.number}</span>
                </Button>
              </li>
            ))}
            {bills.map(({ vendor, bill, left, days }) => (
              <li key={bill!.id}>
                <Link href={paths.vendor(vendor.id)} className="flex items-center gap-4 py-3.5">
                  <span className="flex size-13 shrink-0 items-center justify-center rounded-xl bg-white text-cobalt-700">
                    <Truck className="size-6" aria-hidden="true" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-medium">
                      {text.pay} {vendor.name}
                    </span>
                    <span className="mt-0.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm text-muted-foreground">
                      <DueBadge days={days} />
                      {bill!.number}
                    </span>
                  </span>
                  <span className="text-lg font-semibold tabular-nums">{formatPaise(left)}</span>
                </Link>
              </li>
            ))}
            {expiring.map(({ product, days }) => (
              <li key={product.id}>
                <Link href={`/dashboard/products/${product.id}`} className="flex items-center gap-4 py-3.5">
                  <ProductPicture product={product} className="bg-white" />
                  <span className="min-w-0 flex-1">
                    <span className="block font-medium">{product.name}</span>
                    <span className="mt-0.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm text-muted-foreground">
                      <span className="rounded-full bg-cobalt-200 px-2.5 py-1 text-xs font-semibold tabular-nums text-cobalt-950">{expiryWords(days)}</span>
                      {product.batch && `${appText.products.batch} ${product.batch}`}
                    </span>
                  </span>
                  <ChevronRight className="size-5 text-muted-foreground" aria-hidden="true" />
                </Link>
              </li>
            ))}
            {low.map((row) => {
              const { product, variant, shop, quantity } = row;
              const other = helper(row);
              const coming = onTheWay(state, new Set([variant.id]), shop.id);
              return (
              <li key={`${variant.id}-${shop.id}`} className="flex items-center gap-4 py-3.5">
                <ProductPicture product={product} className="bg-white" />
                <div className="min-w-0 flex-1">
                  <Link href={`/dashboard/products/${product.id}`} className="font-medium underline-offset-4 hover:underline">
                    {variantName(product, variant)}
                  </Link>
                  <p className="mt-0.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm tabular-nums text-muted-foreground">
                    <LowBadge />
                    {quantity === 0 ? appText.sale.soldOut : amount(quantity, product.unit)}
                    {scope === ALL && `, ${shop.name}`}
                  </p>
                  {coming > 0 ? (
                    <p className="text-sm tabular-nums text-brand">
                      {amount(coming, product.unit)} {transfers.coming}
                    </p>
                  ) : (
                    other && (
                      <button type="button" onClick={() => openForm({ kind: "send", fromId: other.id, toId: shop.id, variantId: variant.id })} className="inline-flex min-h-11 cursor-pointer items-center text-left text-sm font-medium tabular-nums text-brand underline underline-offset-4">
                        {other.name} {transfers.has} {amount(other.quantity, product.unit)}. {transfers.move}
                      </button>
                    )
                  )}
                </div>
                <Button variant="outline" onClick={() => setRefill({ variantId: variant.id, shopId: shop.id })}>
                  {text.refill}
                  <span className="sr-only">: {variantName(product, variant)}</span>
                </Button>
              </li>
              );
            })}
          </ul>
        )}
      </section>

      <div className="mt-14 grid gap-14 lg:grid-cols-2 lg:gap-12">
        <section>
          <h2 className={sectionTitle}>{text.best}</h2>
          {best.length === 0 ? (
            <p className="mt-3 text-muted-foreground">{text.bestEmpty}</p>
          ) : (
            <ol className="mt-3 divide-y divide-border border-t border-border">
              {best.map(({ product, quantity, total }) => (
                <li key={product.id} className="flex items-center gap-4 py-3">
                  <ProductPicture product={product} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{product.name}</p>
                    <p className="text-sm tabular-nums text-muted-foreground">{amount(quantity, product.unit)}</p>
                  </div>
                  <p className="text-lg font-semibold tabular-nums">{formatPaise(total)}</p>
                </li>
              ))}
            </ol>
          )}
        </section>
        <section>
          <h2 className={sectionTitle}>{text.recent}</h2>
          <div className="mt-3 border-t border-border">
            <EntryList entries={recent} product />
          </div>
          <Link href="/dashboard/stock/changes" className="inline-flex min-h-11 items-center font-medium text-brand underline-offset-4 hover:underline">
            {text.allChanges}
          </Link>
        </section>
      </div>
      {refill && <StockDialog {...refill} onClose={() => setRefill(null)} />}
    </>
  );
}
