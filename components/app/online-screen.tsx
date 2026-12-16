"use client";

import { Copy, ExternalLink, MessageCircle, Palette } from "lucide-react";
import { Empty, PageHeading, ProductPicture, sectionTitle } from "@/components/app/parts";
import { DesignThumbnail } from "@/components/app/design-thumbnail";
import { useOpenForm } from "@/components/app/open-form";
import { useStore } from "@/components/app/store";
import { Button } from "@/components/ui/button";
import { ChoicePill } from "@/components/ui/field";
import { Switch } from "@/components/ui/switch";
import { appText, content, shopText } from "@/data/content";
import { ALL, type Shop } from "@/lib/inventory/model";
import { formatPaise } from "@/lib/money";
import { catalogue, saveOnline, type OnlineShop } from "@/lib/online/shop";
import { cn, newTab } from "@/lib/utils";
import { whatsappLink } from "@/lib/whatsapp";

const { online: text } = appText;

function LinkCard({ shop }: { shop: Shop }) {
  const { state, keep, say } = useStore();
  const { slug, live, paused } = shop.online;
  const link = `${window.location.origin}/${slug}`;
  const set = (change: Partial<OnlineShop>, notice: string) => keep(saveOnline(state, shop.id, change), notice);

  async function copy() {
    try {
      await navigator.clipboard.writeText(link);
      say(text.copied);
    } catch {
      say(text.copyFailed);
    }
  }

  if (!live) {
    return (
      <section className="mt-8 rounded-3xl bg-cobalt-50 p-5 sm:p-8 dark:bg-card">
        <p className="wrap-anywhere font-display text-3xl text-brand sm:text-4xl">{link.replace(/^https?:\/\//, "")}</p>
        <p className="mt-3">{text.notLive}</p>
        <Button onClick={() => set({ live: true }, text.opened)} className="mt-6 h-13 px-7 text-base">
          {text.goLive}
        </Button>
      </section>
    );
  }
  return (
    <section className="mt-8 rounded-3xl bg-cobalt-50 p-5 sm:p-8 dark:bg-card">
      <h2 className="font-medium">{text.link}</h2>
      <p className="wrap-anywhere mt-1 select-all font-display text-3xl leading-tight text-brand sm:text-4xl">{link.replace(/^https?:\/\//, "")}</p>
      <div className="mt-6 grid gap-3 sm:flex sm:flex-wrap">
        <Button asChild className="h-13 px-6 text-base">
          <a href={whatsappLink("", `${shop.online.look.message || `${appText.business}, ${shop.name}. ${text.shareText}`} ${link}`)} {...newTab}>
            <MessageCircle aria-hidden="true" />
            {text.share}
          </a>
        </Button>
        <Button variant="outline" onClick={copy} className="h-13 px-6 text-base">
          <Copy aria-hidden="true" />
          {text.copy}
        </Button>
        <Button asChild variant="outline" className="h-13 px-6 text-base">
          <a href={`/${slug}`} {...newTab}>
            <ExternalLink aria-hidden="true" />
            {text.look}
          </a>
        </Button>
      </div>
      <p className="mt-4 text-sm text-muted-foreground">{text.here}</p>
      <div className="mt-6 flex items-center justify-between gap-5 border-t border-foreground/15 pt-5">
        <div>
          <p className="text-lg font-medium">{text.orders}</p>
          <p className={cn("text-sm", paused ? "font-medium text-notice" : "text-muted-foreground")}>{paused ? text.ordersOff : text.ordersOn}</p>
        </div>
        <Switch checked={!paused} onChange={() => set({ paused: !paused }, paused ? text.resumed : text.paused)} label={text.orders} />
      </div>
    </section>
  );
}

function DesignLink({ shop }: { shop: Shop }) {
  const openForm = useOpenForm();
  const { look } = shop.online;
  return (
    <section className="mt-12 flex items-center gap-5 sm:gap-8">
      <DesignThumbnail design={look.design} look={look} />
      <div>
        <h2 className={sectionTitle}>{text.design.title}</h2>
        <p className="mt-1 font-medium">{content.designs.items.find((item) => item.id === look.design)?.name}</p>
        <p className="mt-1 text-pretty text-sm text-muted-foreground sm:text-base">{text.design.nowText}</p>
        <Button onClick={() => openForm({ kind: "design", shopId: shop.id })} className="mt-4 h-13 px-4 text-base sm:px-6">
          <Palette aria-hidden="true" />
          {text.design.open}
        </Button>
      </div>
    </section>
  );
}

function GoodsList({ shop }: { shop: Shop }) {
  const { state, free, keep } = useStore();
  const { hidden } = shop.online;
  const goods = catalogue(state, free, { ...shop, online: { ...shop.online, hidden: [] } });
  return (
    <section>
      <h2 className={sectionTitle}>{text.goods}</h2>
      <p className="mt-1 text-muted-foreground">
        {text.goodsText} {text.never}
      </p>
      {goods.length === 0 ? (
        <p className="mt-5 font-medium">{text.noGoods}</p>
      ) : (
        <>
          <p className="mt-4 font-semibold tabular-nums">
            {goods.filter((product) => !hidden.includes(product.id)).length} / {goods.length} {text.goodsCount}
          </p>
          <ul className="mt-2 divide-y divide-border border-y border-border">
            {goods.map((product) => {
              const shown = !hidden.includes(product.id);
              return (
                <li key={product.id} className="flex items-center gap-4 py-2.5">
                  <ProductPicture product={product} className={cn("size-11 text-xl", !shown && "opacity-50")} />
                  <div className="min-w-0 flex-1">
                    <p className={cn("font-medium", !shown && "text-muted-foreground")}>{product.name}</p>
                    {product.soldOut && <p className="text-sm text-muted-foreground">{text.soldOut}</p>}
                  </div>
                  <Switch
                    checked={shown}
                    label={product.name}
                    onChange={() => keep(saveOnline(state, shop.id, { hidden: shown ? [...hidden, product.id] : hidden.filter((id) => id !== product.id) }), `${product.name} ${shown ? text.hidden : text.shown}`)}
                  />
                </li>
              );
            })}
          </ul>
        </>
      )}
    </section>
  );
}

function Details({ shop }: { shop: Shop }) {
  const openForm = useOpenForm();
  const { slug, tagline, hours, address, phone, pickup, delivery, area, fee, freeFrom, minimum } = shop.online;
  const rows: [string, string][] = [
    [text.slug, slug],
    [text.tagline, tagline],
    [text.hours, hours],
    [text.address, address],
    [text.phone, phone],
    [text.ways, [pickup && shopText.ways.pickup, delivery && shopText.ways.delivery].filter(Boolean).join(", ")],
    ...(delivery
      ? ([
          [text.area, area],
          [text.fee, fee ? formatPaise(fee) : shopText.free],
          [text.freeFrom, freeFrom === null ? "" : formatPaise(freeFrom)],
          [text.minimum, minimum ? formatPaise(minimum) : ""],
        ] as [string, string][])
      : []),
  ];
  return (
    <section>
      <div className="flex items-center justify-between gap-4">
        <h2 className={sectionTitle}>{text.settings}</h2>
        <Button variant="outline" onClick={() => openForm({ kind: "details", shopId: shop.id })}>
          {text.edit}
          <span className="sr-only"> {text.settings}</span>
        </Button>
      </div>
      <dl className="mt-4 divide-y divide-border border-y border-border">
        {rows.map(([label, value]) => (
          <div key={label} className="grid grid-cols-2 gap-5 py-3">
            <dt className="text-muted-foreground">{label}</dt>
            <dd className={cn("wrap-anywhere tabular-nums", value ? "font-medium" : "text-muted-foreground")}>{value || text.notAdded}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

export function OnlineScreen() {
  const { state, scope, shopId, setScope, keep } = useStore();
  const shop = state.shops.find((item) => item.id === shopId);
  if (!shop) return <Empty title={appText.shops.noOne}>{text.lead}</Empty>;
  return (
    <>
      <PageHeading title={text.title} lead={text.lead} />
      {(scope === ALL || state.shops.length > 1) && (
        <div role="radiogroup" aria-label={appText.chooseShop} className="mt-6 flex flex-wrap gap-2">
          {state.shops.map((item) => (
            <ChoicePill key={item.id} type="radio" name="online-shop" checked={item.id === shopId} onChange={() => setScope(item.id)}>
              {item.name}
            </ChoicePill>
          ))}
        </div>
      )}
      <div key={shop.id}>
        <LinkCard shop={shop} />
        <DesignLink shop={shop} />
        <div className="mt-14 grid gap-14 lg:grid-cols-2 lg:gap-16">
          <GoodsList shop={shop} />
          <Details shop={shop} />
        </div>
        {shop.online.live && (
          <Button variant="outline" className="mt-14" onClick={() => keep(saveOnline(state, shop.id, { live: false }), text.closed)}>
            {text.close}
          </Button>
        )}
      </div>
    </>
  );
}
