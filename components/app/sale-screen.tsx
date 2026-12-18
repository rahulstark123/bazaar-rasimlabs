"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Check, Minus, Plus, Search, X } from "lucide-react";
import { AiMark } from "@/components/app/ai/ai-parts";
import { ListDialog } from "@/components/app/ai/list-dialog";
import { SaleSums, SaleTabs, billOf, billPath } from "@/components/app/billing/bill-parts";
import { CheckoutPart } from "@/components/app/billing/checkout";
import { matches } from "@/components/app/product-list";
import { PageHeading, ProductPicture, amount } from "@/components/app/parts";
import { BillDialog } from "@/components/app/orders/bill-dialog";
import { useStore } from "@/components/app/store";
import { Button } from "@/components/ui/button";
import { ChoicePill, FormError } from "@/components/ui/field";
import { appText } from "@/data/content";
import type { ListGood, ListResult } from "@/lib/ai/list";
import { newCheckout, settle } from "@/lib/inventory/checkout";
import { customerBalance } from "@/lib/inventory/customers";
import { ALL, creditOf, findVariant, stockIn, variantName, type Sale } from "@/lib/inventory/model";
import { ONE, allowsDecimals, formatQuantity, lineTotal, parseQuantity } from "@/lib/inventory/quantity";
import { formatPaise } from "@/lib/money";
import { cn } from "@/lib/utils";

const { sale: text, errors, billing, ai: { list } } = appText;
/** The quantity stays as typed until the sale is finished, so "2." can become "2.5". */
type CartLine = { variantId: string; typed: string };

const roundButton = "inline-flex size-11 cursor-pointer items-center justify-center rounded-full hover:bg-foreground/[0.07] disabled:cursor-default disabled:opacity-40";

function SaleDone({ sale, onNext }: { sale: Sale; onNext: () => void }) {
  const { state } = useStore();
  const [printing, setPrinting] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), []);
  const customer = state.customers.find((item) => item.id === sale.customerId);
  return (
    <div className="mx-auto max-w-md py-6 text-center">
      <span className="mx-auto flex size-16 items-center justify-center rounded-full bg-brand text-brand-foreground">
        <Check className="size-8" aria-hidden="true" />
      </span>
      <h1 ref={heading} tabIndex={-1} className="mt-5 font-display text-5xl outline-none">
        {text.done}
      </h1>
      <p className="mt-2 text-muted-foreground">
        {billing.bills.one} {sale.number}. {text.doneText}
      </p>
      <div className="mt-8 text-left">
        <SaleSums sale={sale} />
      </div>
      {customer && creditOf(sale) > 0 && (
        <p className="mt-4 rounded-2xl bg-sand-200 p-4 text-left font-medium tabular-nums text-cobalt-950">
          {customer.name}: {billing.checkout.owesAfter.toLowerCase()} {formatPaise(Math.max(customerBalance(state, customer.id), 0))}
        </p>
      )}
      <Button onClick={onNext} className="mt-6 h-13 w-full text-base">
        {text.next}
      </Button>
      <div className="mt-3 grid grid-cols-2 gap-3">
        <Button variant="outline" onClick={() => setPrinting(true)} className="h-13 text-base">
          {text.print}
        </Button>
        <Button asChild variant="outline" className="h-13 text-base">
          <Link href={billPath(sale.id)}>{billing.checkout.seeBill}</Link>
        </Button>
      </div>
      {printing && <BillDialog bill={billOf(state, sale)} onClose={() => setPrinting(false)} />}
    </div>
  );
}

export function SaleScreen() {
  const store = useStore();
  const { state, free, shopId, setScope, scope } = store;
  // Goods kept aside for online orders are not offered at the counter.
  const stock = (variantId: string, shop: string) => stockIn(free, state.shops, variantId, shop);
  const [search, setSearch] = useState("");
  const [cart, setCart] = useState<CartLine[]>([]);
  const [checkout, setCheckout] = useState(newCheckout);
  const [tried, setTried] = useState(false);
  /** Changes with each new bill, so the checkout starts closed again. */
  const [cartKey, setCartKey] = useState(0);
  const [problem, setProblem] = useState<{ message: string; variantId?: string } | null>(null);
  const [listing, setListing] = useState(false);
  const [read, setRead] = useState<ListResult | null>(null);
  const [doneId, setDoneId] = useState<string | null>(null);

  const done = state.sales.find((sale) => sale.id === doneId);
  if (done) return <SaleDone sale={done} onNext={() => setDoneId(null)} />;

  const goods = state.products.filter((product) => matches(product, search)).flatMap((product) => product.variants.map((variant) => ({ product, variant })));
  const lines = cart.flatMap((line) => {
    const found = findVariant(state.products, line.variantId);
    if (!found) return [];
    const quantity = parseQuantity(line.typed) ?? 0;
    return [{ ...line, ...found, quantity, total: lineTotal(found.variant.price, quantity) }];
  });
  const goodsTotal = lines.reduce((sum, line) => sum + line.total, 0);
  const settled = settle(goodsTotal, checkout);
  const total = settled.total;

  function change(variantId: string, typed: string) {
    setProblem(null);
    setCart((current) => (current.some((line) => line.variantId === variantId) ? current.map((line) => (line.variantId === variantId ? { variantId, typed } : line)) : [...current, { variantId, typed }]));
  }
  function remove(variantId: string) {
    setProblem(null);
    setCart((current) => current.filter((line) => line.variantId !== variantId));
  }
  /** Adds or takes one, staying between nothing and what the shop has. */
  function step(variantId: string, by: number) {
    const now = parseQuantity(cart.find((line) => line.variantId === variantId)?.typed ?? "0") ?? 0;
    const next = Math.min(now + by, stock(variantId, shopId));
    if (next <= 0) remove(variantId);
    else change(variantId, formatQuantity(next).replace(/,/g, ""));
  }

  /** What the bill already has is taken off first, so a second list never goes past the stock. */
  const listGoods = (): ListGood[] =>
    state.products.flatMap((product) =>
      product.variants.map((variant) => ({ variantId: variant.id, name: variantName(product, variant), unit: product.unit, left: stock(variant.id, shopId) - (lines.find((line) => line.variantId === variant.id)?.quantity ?? 0) })),
    );
  function addList(result: ListResult) {
    for (const { variantId, quantity } of result.lines) step(variantId, quantity);
    setRead(result);
  }

  async function finish() {
    const wrong = lines.find((line) => line.quantity <= 0 || (!allowsDecimals(line.product.unit) && line.quantity % ONE));
    if (wrong) return setProblem({ message: `${variantName(wrong.product, wrong.variant)}: ${wrong.quantity <= 0 ? errors.badQuantity : errors.wholeOnly}`, variantId: wrong.variantId });
    setTried(true);
    if (settled.problem) return setProblem(settled.problem.field === "customer" ? null : { message: errors[settled.problem.error] });
    const saved = await store.keep("sell", { shopId, discount: settled.discount, paid: settled.paid, customerId: settled.credit > 0 ? settled.customerId : null, lines: lines.map(({ variantId, quantity }) => ({ variantId, quantity })) }, text.done);
    if (!saved.ok) {
      const line = lines.find((item) => item.variantId === saved.variantId);
      return setProblem({ message: line ? `${variantName(line.product, line.variant)}: ${saved.message}` : saved.message, variantId: saved.variantId });
    }
    setCart([]);
    setRead(null);
    setSearch("");
    setCheckout(newCheckout);
    setTried(false);
    setCartKey((key) => key + 1);
    setDoneId(saved.id);
    window.scrollTo(0, 0);
  }

  return (
    <>
      <PageHeading title={text.title} />
      <SaleTabs />
      {scope === ALL && (
        <div role="radiogroup" aria-label={appText.chooseShop} className="mt-5 flex flex-wrap gap-2">
          {state.shops.map((shop) => (
            <ChoicePill key={shop.id} type="radio" name="sale-shop" checked={shop.id === shopId} onChange={() => setScope(shop.id)}>
              {shop.name}
            </ChoicePill>
          ))}
        </div>
      )}
      <div className="mt-7 grid items-start gap-10 lg:grid-cols-[1fr_22rem]">
        <section aria-label={text.search} className="min-w-0">
          <div className="relative">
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
          <Button variant="secondary" onClick={() => setListing(true)} className="mt-3 h-12 w-full text-base sm:w-auto sm:px-6">
            <AiMark />
            {list.open}
          </Button>
          {read && (
            <div role="status" className="mt-4 flex items-start justify-between gap-3 rounded-2xl border border-border bg-card p-4">
              <div className="min-w-0 space-y-1.5 text-pretty">
                {read.lines.length > 0 && <p className="font-medium">{list.added}</p>}
                {read.short.length > 0 && (
                  <p>
                    {list.short} <strong className="font-semibold">{read.short.join(", ")}</strong>
                  </p>
                )}
                {read.missing.length > 0 && (
                  <p className="wrap-anywhere">
                    {list.missing} <strong className="font-semibold">{read.missing.join(", ")}</strong>
                  </p>
                )}
              </div>
              <button type="button" aria-label={list.hide} onClick={() => setRead(null)} className={cn(roundButton, "-mr-2 -mt-2 shrink-0")}>
                <X className="size-4" aria-hidden="true" />
              </button>
            </div>
          )}
          {listing && <ListDialog goods={listGoods()} onRead={addList} onClose={() => setListing(false)} />}
          {goods.length === 0 && <p className="mt-6 text-muted-foreground">{appText.products.none}.</p>}
          <ul className="mt-4 divide-y divide-border border-y border-border">
            {goods.map(({ product, variant }) => {
              const left = stock(variant.id, shopId);
              const line = lines.find((item) => item.variantId === variant.id);
              const full = left <= (line?.quantity ?? 0);
              return (
                <li key={variant.id}>
                  <button type="button" disabled={full} onClick={() => step(variant.id, Math.min(ONE, left))} className="flex w-full cursor-pointer items-center gap-4 py-3 text-left enabled:hover:bg-foreground/[0.03] disabled:cursor-default">
                    <ProductPicture product={product} className={cn(left === 0 && "opacity-40")} />
                    <span className="min-w-0 flex-1">
                      <span className="block font-medium">{variantName(product, variant)}</span>
                      <span className={cn("block text-sm tabular-nums", left === 0 ? "font-medium text-notice" : "text-muted-foreground")}>{left === 0 ? text.soldOut : `${amount(left, product.unit)} ${text.inStock}`}</span>
                    </span>
                    <span className="font-semibold tabular-nums">{formatPaise(variant.price)}</span>
                    <span aria-hidden="true" className={cn("flex size-9 items-center justify-center rounded-full text-sm font-semibold tabular-nums", line ? "bg-brand text-brand-foreground" : "border border-foreground/45", full && !line && "opacity-40")}>
                      {line ? formatQuantity(line.quantity) : <Plus className="size-4" />}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
          {/* Stays in view beside the products only, so it never covers the bill. */}
          {lines.length > 0 && (
            <a href="#bill" className="sticky bottom-20 z-20 mt-4 flex min-h-14 items-center justify-between rounded-full bg-cobalt-950 px-6 font-semibold text-white shadow-xl ring-1 ring-white/20 lg:hidden">
              <span className="tabular-nums">{formatPaise(total)}</span>
              {text.viewBill} ({lines.length})
            </a>
          )}
        </section>

        <section id="bill" aria-labelledby="bill-title" className="scroll-mt-24 rounded-3xl border border-border bg-card p-5 sm:p-6 lg:sticky lg:top-8">
          <h2 id="bill-title" className="font-display text-3xl">
            {text.cart}
          </h2>
          {lines.length === 0 ? (
            <p className="mt-3 text-muted-foreground">{text.empty}</p>
          ) : (
            <ul className="mt-2 divide-y divide-border">
              {lines.map(({ variantId, typed, product, variant, total: price, quantity }) => {
                const name = variantName(product, variant);
                return (
                  <li key={variantId} className="py-3.5">
                    <div className="flex items-start justify-between gap-2">
                      <p className="pt-2.5 font-medium leading-snug">{name}</p>
                      <button type="button" aria-label={`${text.remove} ${name}`} onClick={() => remove(variantId)} className={cn(roundButton, "-mr-2.5 shrink-0")}>
                        <X className="size-4" aria-hidden="true" />
                      </button>
                    </div>
                    <div className="flex items-center justify-between gap-3">
                      <div className="-ml-2.5 flex items-center">
                        <button type="button" aria-label={`${text.less}: ${name}`} onClick={() => step(variantId, -ONE)} className={roundButton}>
                          <Minus className="size-4" aria-hidden="true" />
                        </button>
                        <input
                          inputMode="decimal"
                          autoComplete="off"
                          aria-label={`${text.quantityOf} ${name}`}
                          aria-invalid={problem?.variantId === variantId}
                          value={typed}
                          onChange={(event) => change(variantId, event.target.value)}
                          className="h-11 w-16 rounded-lg border border-foreground/45 bg-background text-center font-semibold tabular-nums aria-invalid:border-red-700 dark:aria-invalid:border-red-300"
                        />
                        <button type="button" aria-label={`${text.more}: ${name}`} disabled={quantity >= stock(variantId, shopId)} onClick={() => step(variantId, ONE)} className={roundButton}>
                          <Plus className="size-4" aria-hidden="true" />
                        </button>
                        <span className="text-sm text-muted-foreground">{appText.units[product.unit]}</span>
                      </div>
                      <p className="font-semibold tabular-nums">{formatPaise(price)}</p>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
          <CheckoutPart key={cartKey} goods={goodsTotal} checkout={checkout} settled={settled} tried={tried} onChange={(part) => setCheckout((current) => ({ ...current, ...part }))} />
          <div className="mt-5 grid gap-4">
            <FormError message={problem?.message ?? null} />
            <Button disabled={lines.length === 0} onClick={finish} className="h-14 text-base">
              {text.finish}
            </Button>
          </div>
        </section>
      </div>
    </>
  );
}
