"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeft, X } from "lucide-react";
import { useForm, useWatch } from "react-hook-form";
import type { z } from "zod";
import { ProductPicture } from "@/components/app/parts";
import { Receipt } from "@/components/shop/order-screen";
import { Quantity } from "@/components/shop/quantity";
import { useShop } from "@/components/shop/shop-frame";
import { Button } from "@/components/ui/button";
import { Field, FormError } from "@/components/ui/field";
import { appText, shopText as text } from "@/data/content";
import type { PublicOrder } from "@/lib/online/page";
import { checkoutSchema } from "@/lib/online/schema";
import { cartTotals } from "@/lib/online/shop";
import type { OrderReply } from "@/lib/server/shop-page";
import { shopPath } from "@/lib/slug";
import { formatPaise } from "@/lib/money";

const SEND_MS = 30_000;
const card =
  "flex min-h-14 cursor-pointer items-center gap-4 rounded-xl border border-foreground/45 bg-card px-4 py-3 font-medium has-checked:border-brand has-checked:ring-1 has-checked:ring-brand has-focus-visible:outline-3 has-focus-visible:outline-offset-3 has-focus-visible:outline-ring";

/** The cart and the customer's details on one page. */
export function CartScreen() {
  const router = useRouter();
  const { shop, payments, lines, remove, clear, markTooMany, preview } = useShop();
  const [problem, setProblem] = useState<string | null>(null);
  const { online } = shop;
  const home = shopPath(online);
  const [placed, setPlaced] = useState<PublicOrder | null>(null);
  /** An order that got no answer. Sent again, it is still one order. */
  const unanswered = useRef<{ text: string; key: string } | null>(null);
  const ways = (["pickup", "delivery"] as const).filter((way) => online[way]);
  const { register, control, handleSubmit, formState } = useForm({
    resolver: zodResolver(checkoutSchema),
    defaultValues: { way: ways[0] as "pickup" | "delivery", name: "", phone: "", address: "", note: "", payment: payments[0] as "cash" | "upi" },
  });
  const chosen = useWatch({ control, name: "way" });
  const way = online[chosen] ? chosen : ways[0];
  const problems = formState.errors;

  if (placed) return <Receipt order={placed} />;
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

  async function send(customer: z.output<typeof checkoutSchema>) {
    if (preview) {
      const order = { number: "", status: "new" as const, reason: "", way, payment: customer.payment, paid: false, fee, total, open: true, upi: null };
      setPlaced({ ...order, lines: lines.map((line) => ({ name: line.name, quantity: line.quantity, total: line.total, unit: line.product.unit })) });
      return clear();
    }
    setProblem(null);
    const order = { ...customer, way, cart: Object.fromEntries(lines.map((line) => [line.variantId, line.quantity])) };
    const typed = JSON.stringify(order);
    const key = unanswered.current?.text === typed ? unanswered.current.key : crypto.randomUUID();
    unanswered.current = { text: typed, key };
    let reply: OrderReply;
    try {
      const response = await fetch(`/api/shop/${online.code}/orders`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ key, ...order }), signal: AbortSignal.timeout(SEND_MS) });
      if (response.status === 429) return setProblem(text.errors.busy);
      if (response.status !== 200 && response.status !== 409) return setProblem(text.errors.failed);
      reply = (await response.json()) as OrderReply;
    } catch {
      return setProblem(text.errors.offline);
    }
    unanswered.current = null;
    if (reply.ok) {
      router.push(`${home}/order/${reply.token}`);
      return clear();
    }
    const { error, variantId } = reply;
    const asked = lines.find((line) => line.variantId === variantId);
    markTooMany(error === "notEnough" && asked ? { variantId: asked.variantId, quantity: asked.quantity } : null);
    setProblem(error === "notEnough" && asked ? `${asked.name}: ${text.isShort}` : appText.errors[error]);
    // The page was old: prices, goods or the shop's rules have changed.
    router.refresh();
  }

  return (
    <>
      <Link href={home} className="inline-flex min-h-11 items-center gap-2 font-medium text-brand underline-offset-4 hover:underline">
        <ArrowLeft className="size-4" aria-hidden="true" />
        {text.back}
      </Link>
      <h1 className="mt-3 font-display text-5xl leading-none tracking-[-0.02em] sm:text-6xl">{text.cart}</h1>
      <form noValidate onSubmit={(event) => handleSubmit(send)(event)} className="mt-7 grid items-start gap-10 lg:grid-cols-[minmax(0,1fr)_22rem]">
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
                  {payments.map((value) => (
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
          <Button type="submit" disabled={online.paused || missing > 0 || short || formState.isSubmitting} className="mt-5 h-14 w-full text-base">
            {formState.isSubmitting ? text.placing : text.place}
          </Button>
        </section>
      </form>
    </>
  );
}
