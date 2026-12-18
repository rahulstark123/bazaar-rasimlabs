"use client";

import Image from "next/image";
import Link from "next/link";
import { useSelectedLayoutSegment } from "next/navigation";
import { createContext, useContext, useEffect, useMemo, useState, useSyncExternalStore, type ReactNode } from "react";
import { Clock, MapPin, MessageCircle, Phone } from "lucide-react";
import { Awning } from "@/components/awning";
import { Button } from "@/components/ui/button";
import { shopText as text } from "@/data/content";
import { PREVIEW_LOOK, PREVIEW_READY, lookStyle, type Look } from "@/lib/online/look";
import { readPublicCart, stepPublicCart, type PublicLine, type PublicShop, type TooMany } from "@/lib/online/page";
import { cartTotals, type Cart } from "@/lib/online/shop";
import { shopPath } from "@/lib/slug";
import { PARENT, SITE } from "@/lib/site";
import { cn, newTab } from "@/lib/utils";
import { whatsappLink } from "@/lib/whatsapp";

type ShopPage = Omit<PublicShop, "closed"> & {
  lines: PublicLine[];
  /** Money for the goods in the cart. */
  goods: number;
  step: (variantId: string, direction: 1 | -1) => void;
  remove: (variantId: string) => void;
  clear: () => void;
  /** Remembers what the shop does not have enough of, so the customer sees which line to change. */
  markTooMany: (tooMany: TooMany) => void;
  /** Shown inside the design screen, where nothing is ordered. */
  preview: boolean;
};
const ShopContext = createContext<ShopPage | null>(null);

export function useShop(): ShopPage {
  const page = useContext(ShopContext);
  if (!page) throw new Error("useShop needs ShopFrame");
  return page;
}

function loadCart(key: string): Cart {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(key) ?? "{}");
    return Object.fromEntries(Object.entries(saved ?? {}).filter(([, quantity]) => Number.isSafeInteger(quantity) && quantity > 0));
  } catch {
    return {};
  }
}

/** The whole page when there is no shop to show. */
export function ShopMessage({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main id="main" className="paper grid bg-background text-foreground min-h-dvh content-center justify-items-center px-6 text-center">
      <div className="w-64" aria-hidden="true">
        <div className="mx-auto h-9 w-40 rounded-t-xl bg-cobalt-950" />
        <Awning size="short" />
      </div>
      <h1 className="mt-12 text-balance font-display text-4xl">{title}</h1>
      <p className="mt-3 text-muted-foreground">{children}</p>
      <Link href="/" className="mt-4 inline-flex min-h-11 items-center font-medium text-brand underline underline-offset-4">
        {text.home}
      </Link>
    </main>
  );
}

const Logo = ({ src, className }: { src: string; className: string }) => (
  <span className={cn("relative block shrink-0 overflow-hidden bg-white", className)}>
    <Image src={src} alt="" fill unoptimized className="object-contain" />
  </span>
);

/** Full on the shop page. On the cart only the name stays, so the goods are in view at once. */
function SignBoard({ business, shop }: Pick<PublicShop, "business" | "shop">) {
  const { look } = shop.online;
  const small = useSelectedLayoutSegment() !== null;
  if (small) {
    return (
      <header className="relative z-30 bg-cobalt-950 text-sand-200">
        <p className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-4 font-display text-2xl leading-tight sm:px-8">
          {look.logo && <Logo src={look.logo} className="size-9 rounded-lg" />}
          <Link href={shopPath(shop.online)}>{business}</Link>
        </p>
        {look.awning && <Awning size="trim" className="absolute inset-x-0 top-full" />}
      </header>
    );
  }
  const { tagline, hours, address, phone } = shop.online;
  return (
    <header className="relative z-30 bg-cobalt-950 text-white">
      {look.notice && <p className="wrap-anywhere bg-sand-200 px-4 py-2.5 text-center font-medium text-cobalt-950">{look.notice}</p>}
      <div className="relative">
      {/* The photo sits beside the name, never under it, so the words stay easy to read. */}
      {look.cover && (
        <div className="relative h-44 sm:absolute sm:inset-y-0 sm:right-0 sm:h-auto sm:w-2/5">
          <Image src={look.cover} alt="" fill unoptimized className="object-cover" />
        </div>
      )}
      <div className={cn("mx-auto flex max-w-6xl flex-wrap items-end justify-between gap-x-10 gap-y-5 px-4 pb-6 pt-7 sm:px-8 sm:pb-8 sm:pt-10", look.cover && "sm:min-h-64")}>
        <div className={cn("min-w-0", look.cover && "sm:w-[55%]")}>
          {look.logo && <Logo src={look.logo} className="mb-4 size-18 rounded-2xl sm:size-22" />}
          <p className="wrap-anywhere font-display text-[2.5rem] leading-none tracking-[-0.02em] text-sand-200 sm:text-6xl">
            <Link href={shopPath(shop.online)}>{business}</Link>
          </p>
          {tagline && <p className="mt-3 text-lg text-white/90">{tagline}</p>}
          <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5 text-sm text-white/80">
            {address && (
              <p className="flex items-center gap-2">
                <MapPin className="size-4 shrink-0" aria-hidden="true" />
                {address}
              </p>
            )}
            {hours && (
              <p className="flex items-center gap-2">
                <Clock className="size-4 shrink-0" aria-hidden="true" />
                {hours}
              </p>
            )}
          </div>
        </div>
        {phone && (
          <div className={cn("flex gap-2", look.cover && "sm:w-full")}>
            <a href={`tel:${phone}`} className="inline-flex min-h-11 items-center gap-2 rounded-full border border-white/40 px-5 text-sm font-medium hover:bg-white/10">
              <Phone className="size-4" aria-hidden="true" />
              {text.call}
            </a>
            <a href={whatsappLink(phone)} {...newTab} className="inline-flex min-h-11 items-center gap-2 rounded-full border border-white/40 px-5 text-sm font-medium hover:bg-white/10">
              <MessageCircle className="size-4" aria-hidden="true" />
              {text.whatsapp}
            </a>
          </div>
        )}
      </div>
      </div>
      {look.awning && <Awning size="edge" className="absolute inset-x-0 top-full" />}
    </header>
  );
}

/** The unsaved design, when the owner's design screen shows this page in a frame. Only our own pages are listened to. */
function usePreviewLook(): Look | null {
  const [look, setLook] = useState<Look | null>(null);
  useEffect(() => {
    if (window.parent === window) return;
    const listen = (event: MessageEvent) => {
      if (event.origin === window.location.origin && event.source === window.parent && event.data?.type === PREVIEW_LOOK) setLook(event.data.look);
    };
    window.addEventListener("message", listen);
    window.parent.postMessage({ type: PREVIEW_READY }, window.location.origin);
    return () => window.removeEventListener("message", listen);
  }, []);
  return look;
}

/** Holds the cart of one shop. Only goods and quantities are kept in the browser, never who the customer is. */
function ShopRoom({ page: given, inBrowser, preview, children }: { page: PublicShop; inBrowser: boolean; preview: boolean; children: ReactNode }) {
  const { business, shop, products, payments } = given;
  const key = `bazaar-cart-${shop.online.code}`;
  const keepCart = inBrowser && !preview;
  const [cart, setCart] = useState(() => (keepCart ? loadCart(key) : {}));
  const [tooMany, setTooMany] = useState<TooMany>(null);
  useEffect(() => {
    if (!keepCart) return;
    try {
      localStorage.setItem(key, JSON.stringify(cart));
    } catch {
      // The cart still works, it is only lost on refresh.
    }
  }, [key, cart, keepCart]);

  const page = useMemo<ShopPage>(() => {
    const lines = readPublicCart(products, cart, tooMany);
    return {
      business,
      shop,
      products,
      payments,
      lines,
      goods: cartTotals(lines, shop.online, "pickup").goods,
      step: (variantId, direction) => setCart((current) => stepPublicCart(products, current, variantId, direction)),
      remove: (variantId) => setCart((current) => Object.fromEntries(Object.entries(current).filter(([id]) => id !== variantId))),
      clear: () => setCart({}),
      markTooMany: setTooMany,
      preview,
    };
  }, [business, shop, products, payments, cart, tooMany, preview]);

  return (
    <ShopContext value={page}>
      <div style={lookStyle(shop.online.look)}>
      <SignBoard business={business} shop={shop} />
      <main id="main" className="mx-auto min-h-[60dvh] max-w-6xl px-4 pb-16 pt-12 sm:px-8 sm:pt-14">
        {shop.online.paused && (
          <p role="status" className="mb-6 rounded-2xl bg-sand-200 px-5 py-4 font-medium text-cobalt-950">
            {text.paused}
          </p>
        )}
        {children}
      </main>
      <footer className="border-t border-border px-4 pb-32 pt-8 text-center text-sm text-muted-foreground lg:pb-8">
        {text.madeWith}{" "}
        <a href={PARENT.url} {...newTab} className="inline-flex min-h-11 items-center font-medium text-foreground underline underline-offset-4">
          {SITE.fullName}
        </a>
      </footer>
      </div>
    </ShopContext>
  );
}

const subscribe = () => () => {};

/** A shop's public page. The server sends the goods, and the cart is added in the browser. */
export function ShopFrame({ page, children }: { page: PublicShop; children: ReactNode }) {
  const inBrowser = useSyncExternalStore(subscribe, () => true, () => false);
  const look = usePreviewLook();
  if (page.closed && !look) return <ShopMessage title={text.closed}>{text.closedText}</ShopMessage>;
  const { shop } = page;
  return (
    <div className="paper min-h-dvh bg-background text-foreground">
      <ShopRoom key={look ? "preview" : inBrowser ? "browser" : "server"} inBrowser={inBrowser} preview={look !== null} page={look ? { ...page, shop: { ...shop, online: { ...shop.online, look } } } : page}>
        {children}
      </ShopRoom>
    </div>
  );
}

export const CartLink = ({ href, children }: { href: string; children: ReactNode }) => (
  <Button asChild className="h-14 w-full text-base">
    <Link href={href}>{children}</Link>
  </Button>
);
