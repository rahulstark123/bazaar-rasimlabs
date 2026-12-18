"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Check } from "lucide-react";
import { PayQr } from "@/components/pay-qr";
import { useShop } from "@/components/shop/shop-frame";
import { Button } from "@/components/ui/button";
import { appText, shopText as text } from "@/data/content";
import { allowsDecimals, formatQuantity } from "@/lib/inventory/quantity";
import { formatPaise } from "@/lib/money";
import type { PublicOrder } from "@/lib/online/page";
import { upiLink } from "@/lib/payments";
import { shopPath } from "@/lib/slug";

const { pay } = appText.settings;
const NEWS_MS = 15_000;

/** What the shop has done with the order. It changes by itself while the page is open. */
function Progress({ order }: { order: PublicOrder }) {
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
      {order.open && <p className="mt-2 text-sm text-muted-foreground">{text.keepOpen}</p>}
    </div>
  );
}

/** How to pay an accepted order by UPI. Not before that, because the shop may still say no. */
function PayNow({ order }: { order: PublicOrder }) {
  if (!order.upi) return null;
  if (order.paid) return <p className="mt-4 font-medium text-brand">{pay.paid}</p>;
  if (order.status === "new") return <p className="mt-4 text-pretty text-muted-foreground">{pay.waiting}</p>;
  const { account, link } = order.upi;
  return (
    <section aria-label={pay.scan} className="mt-4 rounded-2xl border border-border bg-card p-5">
      {account && (
        <PayQr forCustomer accounts={[account]} paise={order.total} note={order.number}>
          {account.upi && (
            <Button asChild className="mt-4 h-13 w-full text-base sm:hidden">
              <a href={upiLink(account, order.total, order.number)}>{pay.open}</a>
            </Button>
          )}
        </PayQr>
      )}
      {link && (
        <Button asChild variant="outline" className="mt-3 h-13 w-full text-base">
          <a href={link} target="_blank" rel="noopener noreferrer">
            {pay.link}
          </a>
        </Button>
      )}
      <p className="mt-3 text-pretty text-sm text-muted-foreground">{pay.after}</p>
    </section>
  );
}

/** An order without a number is only the preview in the owner's design screen. */
export function Receipt({ order }: { order: PublicOrder }) {
  const { shop } = useShop();
  const heading = useRef<HTMLHeadingElement>(null);
  const isReal = order.number !== "";
  const stopped = order.status === "rejected" || order.status === "cancelled";
  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: "instant" });
  }, []);
  return (
    <div className="mx-auto max-w-md text-center">
      {!stopped && (
        <span className="mx-auto flex size-16 items-center justify-center rounded-full bg-brand text-brand-foreground">
          <Check className="size-8" aria-hidden="true" />
        </span>
      )}
      <h1 ref={heading} tabIndex={-1} className="mt-5 text-balance font-display text-5xl leading-none outline-none">
        {stopped ? text.order : text.done}
      </h1>
      {!isReal && <p className="mt-5 rounded-2xl bg-sand-200 p-4 text-pretty font-medium text-cobalt-950">{text.donePreview}</p>}
      {isReal && <Progress order={order} />}
      {isReal && <PayNow order={order} />}
      <ul className="mt-7 divide-y divide-border border-y border-border text-left tabular-nums">
        {order.lines.map((line, index) => (
          <li key={index} className="flex justify-between gap-4 py-3">
            <span>
              {line.name}{" "}
              <span className="text-muted-foreground">
                × {formatQuantity(line.quantity)}
                {allowsDecimals(line.unit) && ` ${appText.units[line.unit]}`}
              </span>
            </span>
            <span className="font-medium">{formatPaise(line.total)}</span>
          </li>
        ))}
        {order.way === "delivery" && (
          <li className="flex justify-between gap-4 py-3">
            <span className="text-muted-foreground">{text.delivery}</span>
            <span className="font-medium">{order.fee ? formatPaise(order.fee) : text.free}</span>
          </li>
        )}
      </ul>
      <p className="flex items-baseline justify-between py-4">
        <span className="font-medium">{text.total}</span>
        <span className="font-display text-4xl tabular-nums">{formatPaise(order.total)}</span>
      </p>
      <Button asChild className="mt-3 h-13 w-full text-base">
        <Link href={shopPath(shop.online)}>{text.again}</Link>
      </Button>
    </div>
  );
}

/** Asks for news while the order is open, and when the customer comes back to the page. */
export function OrderScreen({ token, first }: { token: string; first: PublicOrder }) {
  const [order, setOrder] = useState(first);
  const { open } = order;
  useEffect(() => {
    if (!open) return;
    const ask = async () => {
      if (document.visibilityState !== "visible") return;
      try {
        const response = await fetch(`/api/orders/${token}`, { cache: "no-store" });
        if (response.ok) setOrder((await response.json()) as PublicOrder);
      } catch {
        // No internet. It asks again soon.
      }
    };
    const timer = setInterval(ask, NEWS_MS);
    document.addEventListener("visibilitychange", ask);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", ask);
    };
  }, [token, open]);
  return <Receipt order={order} />;
}
