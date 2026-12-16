"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeft, Check, X } from "lucide-react";
import { useForm, useWatch } from "react-hook-form";
import { useStore } from "@/components/app/store";
import { ProductPicture } from "@/components/app/parts";
import { Quantity } from "@/components/shop/quantity";
import { useShop } from "@/components/shop/shop-frame";
import { Button } from "@/components/ui/button";
import { Field, FormError } from "@/components/ui/field";
import { appText, shopText as text } from "@/data/content";
import { isOpenWebOrder, placeWebOrder, type WebOrder } from "@/lib/online/orders";
import { checkoutSchema } from "@/lib/online/schema";
import { cartTotals, type CartLine } from "@/lib/online/shop";
import { allowsDecimals, formatQuantity } from "@/lib/inventory/quantity";
import { formatPaise } from "@/lib/money";

type Placed = { id: string | null; lines: CartLine[]; way: "pickup" | "delivery"; fee: number; total: number };

/** What the shop has done with the order. It changes by itself while the page is open. */
function Progress({ order }: { order: WebOrder }) {
  const status = order.status === "ready" ? text.statuses.ready[order.way] : text.statuses[order.status];
  return (
    <div className="mt-6 rounded-2xl border border-border bg-card p-5">
      <p className="text-sm text-muted-foreground">
        {text.number} <strong className="font-semibold text-foreground">{order.number}</strong>
      </p>
      <p role="status" className="mt-1 text-balance text-xl font-semibold text-brand">
        {status}
      </p>
      {order.reason && <p className="mt-1">{order.reason}</p>}
      {isOpenWebOrder(order) && <p className="mt-2 text-sm text-muted-foreground">{text.keepOpen}</p>}
    </div>
  );
}

const card =
  "flex min-h-14 cursor-pointer items-center gap-4 rounded-xl border border-foreground/45 bg-card px-4 py-3 font-medium has-checked:border-brand has-checked:ring-1 has-checked:ring-brand has-focus-visible:outline-3 has-focus-visible:outline-offset-3 has-focus-visible:outline-ring";

function Done({ placed, home }: { placed: Placed; home: string }) {
  const { state } = useStore();
  const order = state.webOrders.find((item) => item.id === placed.id);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: "instant" });
  }, []);
  return (
    <div className="mx-auto max-w-md text-center">
      <span className="mx-auto flex size-16 items-center justify-center rounded-full bg-brand text-brand-foreground">
        <Check className="size-8" aria-hidden="true" />
      </span>
      <h1 ref={heading} tabIndex={-1} className="mt-5 text-balance font-display text-5xl leading-none outline-none">
        {text.done}
      </h1>
      <p className="mt-5 rounded-2xl bg-sand-200 p-4 text-pretty font-medium text-cobalt-950">{order ? text.doneTest : text.donePreview}</p>
      {order && <Progress order={order} />}
      <ul className="mt-7 divide-y divide-border border-y border-border text-left tabular-nums">
        {placed.lines.map((line) => (
          <li key={line.variantId} className="flex justify-between gap-4 py-3">
            <span>
              {line.name} <span className="text-muted-foreground">× {formatQuantity(line.quantity)}{allowsDecimals(line.product.unit) && ` ${appText.units[line.product.unit]}`}</span>
            </span>
            <span className="font-medium">{formatPaise(line.total)}</span>
          </li>
        ))}
        {placed.way === "delivery" && (
          <li className="flex justify-between gap-4 py-3">
            <span className="text-muted-foreground">{text.delivery}</span>
            <span className="font-medium">{placed.fee ? formatPaise(placed.fee) : text.free}</span>
          </li>
        )}
      </ul>
      <p className="flex items-baseline justify-between py-4">
        <span className="font-medium">{text.total}</span>
        <span className="font-display text-4xl tabular-nums">{formatPaise(placed.total)}</span>
      </p>
      <Button asChild className="mt-3 h-13 w-full text-base">
        <Link href={home}>{text.again}</Link>
      </Button>
    </div>
  );
}

/** The cart and the customer's details on one page. */
export function CartScreen() {
  const { shop, lines, remove, clear, preview } = useShop();
  const { state, keep } = useStore();
  const [problem, setProblem] = useState<string | null>(null);
  const { online } = shop;
  const home = `/${online.slug}`;
  const [placed, setPlaced] = useState<Placed | null>(null);
  const ways = (["pickup", "delivery"] as const).filter((way) => online[way]);
  const { register, control, handleSubmit, formState } = useForm({
    resolver: zodResolver(checkoutSchema),
    defaultValues: { way: ways[0] as "pickup" | "delivery", name: "", phone: "", address: "", note: "", payment: "cash" as const as "cash" | "upi" },
  });
  const chosen = useWatch({ control, name: "way" });
  const way = online[chosen] ? chosen : ways[0];
  const problems = formState.errors;

  if (placed) return <Done placed={placed} home={home} />;
  if (lines.length === 0) {
    return (
      <div className="py-12 text-center">
        <h1 className="font-display text-5xl">{text.cart}</h1>
        <p className="mt-3 text-muted-foreground">{text.cartEmpty}</p>
        <Button asChild className="mt-6 h-13 px-8 text-base">
          <Link href={home}>{text.again}</Link>
        </Button>
      </div>
    );
  }

  const { goods, fee, total, missing } = cartTotals(lines, online, way);
  const short = lines.some((line) => line.short);
  const toFree = way === "delivery" && fee > 0 && online.freeFrom !== null ? online.freeFrom - goods : 0;

  // TODO: send the order to the server, which runs the same checks and keeps the goods aside.
  const submit = handleSubmit((customer) => {
    let id: string | null = null;
    if (!preview) {
      const cart = Object.fromEntries(lines.map((line) => [line.variantId, line.quantity]));
      const outcome = placeWebOrder(state, { ...customer, shopId: shop.id, cart }, new Date().toISOString());
      const failed = keep(outcome, text.done);
      setProblem(failed);
      if (!outcome.ok) return;
      ({ id } = outcome);
    }
    setPlaced({ id, lines, way, fee, total });
    clear();
  });

  return (
    <>
      <Link href={home} className="inline-flex min-h-11 items-center gap-2 font-medium text-brand underline-offset-4 hover:underline">
        <ArrowLeft className="size-4" aria-hidden="true" />
        {text.back}
      </Link>
      <h1 className="mt-3 font-display text-5xl leading-none tracking-[-0.02em] sm:text-6xl">{text.cart}</h1>
      <form noValidate onSubmit={submit} className="mt-7 grid items-start gap-10 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="grid min-w-0 gap-10">
          <ul className="divide-y divide-border border-y border-border">
            {lines.map((line) => (
              <li key={line.variantId} className="flex gap-4 py-4">
                <ProductPicture product={line.product} className="size-15" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-3">
                    <p className="font-medium leading-snug">{line.name}</p>
                    <button type="button" aria-label={`${text.remove} ${line.name}`} onClick={() => remove(line.variantId)} className="-mr-2.5 -mt-2.5 inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full hover:bg-foreground/[0.07]">
                      <X className="size-4" aria-hidden="true" />
                    </button>
                  </div>
                  <div className="mt-1.5 flex items-center justify-between gap-3">
                    <Quantity variantId={line.variantId} name={line.name} unit={line.product.unit} />
                    <span className="font-semibold tabular-nums">{formatPaise(line.total)}</span>
                  </div>
                  {line.short ? (
                    <p role="alert" className="mt-2 text-sm font-medium text-red-700">
                      {text.isShort}
                    </p>
                  ) : (
                    line.full && <p className="mt-2 text-sm text-muted-foreground">{text.isAll}</p>
                  )}
                </div>
              </li>
            ))}
          </ul>

          {!online.paused && (
            <>
              <fieldset>
                <legend className="font-display text-2xl">{text.how}</legend>
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  {ways.map((value) => (
                    <label key={value} className={card}>
                      <input type="radio" value={value} className="size-5 shrink-0 accent-brand" {...register("way")} />
                      <span>
                        {text.ways[value]}
                        <span className="block text-sm font-normal text-muted-foreground">{value === "pickup" ? online.address : online.area && `${text.deliversTo} ${online.area}`}</span>
                      </span>
                    </label>
                  ))}
                </div>
              </fieldset>
              <div className="grid gap-5 sm:grid-cols-2">
                <Field id="customer-name" autoComplete="name" maxLength={80} label={text.name} error={problems.name?.message} {...register("name")} />
                <Field id="customer-phone" type="tel" autoComplete="tel-national" prefix="+91" label={text.phone} hint={text.phoneHint} error={problems.phone?.message} className="tabular-nums" {...register("phone")} />
                {way === "delivery" && (
                  <div className="sm:col-span-2">
                    <Field id="customer-address" autoComplete="street-address" maxLength={200} label={text.address} hint={text.addressHint} error={problems.address?.message} {...register("address")} />
                  </div>
                )}
                <div className="sm:col-span-2">
                  <Field id="customer-note" autoComplete="off" maxLength={200} label={text.note} optional {...register("note")} />
                </div>
              </div>
              <fieldset>
                <legend className="font-display text-2xl">{text.pay}</legend>
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  {(["cash", "upi"] as const).map((value) => (
                    <label key={value} className={card}>
                      <input type="radio" value={value} className="size-5 shrink-0 accent-brand" {...register("payment")} />
                      {text.payment[value][way]}
                    </label>
                  ))}
                </div>
              </fieldset>
            </>
          )}
        </div>

        <section aria-label={text.total} className="rounded-3xl border border-border bg-card p-5 sm:p-6 lg:sticky lg:top-6">
          <dl className="grid gap-2 tabular-nums">
            <div className="flex justify-between gap-4">
              <dt className="text-muted-foreground">{text.goods}</dt>
              <dd>{formatPaise(goods)}</dd>
            </div>
            {way === "delivery" && (
              <div className="flex justify-between gap-4">
                <dt className="text-muted-foreground">{text.delivery}</dt>
                <dd>{fee ? formatPaise(fee) : text.free}</dd>
              </div>
            )}
            <div className="mt-2 flex items-baseline justify-between gap-4 border-t-2 border-foreground pt-4">
              <dt className="font-medium">{text.total}</dt>
              <dd aria-live="polite" className="font-display text-5xl leading-none">
                {formatPaise(total)}
              </dd>
            </div>
          </dl>
          <p className="mt-2 text-right text-sm text-muted-foreground">{text.includes}</p>
          {missing > 0 ? (
            <p role="status" className="mt-4 rounded-xl bg-sand-200 p-3.5 text-sm font-medium text-cobalt-950">
              {text.addForDelivery} {formatPaise(missing)}
            </p>
          ) : (
            toFree > 0 && (
              <p className="mt-4 text-sm">
                {text.addForFree} <strong className="tabular-nums">{formatPaise(toFree)}</strong>
              </p>
            )
          )}
          {problem && (
            <div className="mt-4">
              <FormError message={problem} />
            </div>
          )}
          <Button type="submit" disabled={online.paused || missing > 0 || short} className="mt-5 h-14 w-full text-base">
            {text.place}
          </Button>
        </section>
      </form>
    </>
  );
}
