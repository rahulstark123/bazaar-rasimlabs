"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { ArrowLeft } from "lucide-react";
import { AboutProduct, Gallery, Tag } from "@/components/product-info";
import { EntryList } from "@/components/app/entry-list";
import { Empty, amount, sectionTitle } from "@/components/app/parts";
import { StockDialog } from "@/components/app/stock-dialog";
import { useOpenForm } from "@/components/app/open-form";
import { useStore } from "@/components/app/store";
import { Button } from "@/components/ui/button";
import { appText } from "@/data/content";
import { ALL } from "@/lib/inventory/model";
import { formatDate } from "@/lib/inventory/time";
import { formatPaise } from "@/lib/money";
import { onTheWay } from "@/lib/inventory/transfers";
import { isOpenWebOrder } from "@/lib/online/orders";

const { products: text } = appText;

export const BackToProducts = () => (
  <Link href="/dashboard/products" className="mb-6 inline-flex min-h-11 items-center gap-2 font-medium text-brand underline-offset-4 hover:underline">
    <ArrowLeft className="size-4" aria-hidden="true" />
    {text.back}
  </Link>
);

export function ProductDetail() {
  const openForm = useOpenForm();
  const { id } = useParams<{ id: string }>();
  const { state, scope, stock } = useStore();
  const [updating, setUpdating] = useState(false);
  const product = state.products.find((item) => item.id === id);

  if (!product) {
    return (
      <>
        <BackToProducts />
        <Empty title={text.missing}>{text.missingText}</Empty>
      </>
    );
  }

  const edit = () => openForm({ kind: "product", id: product.id });
  const { variants, unit } = product;
  const [first] = variants;
  const single = variants.length === 1;
  const ids = new Set(variants.map((variant) => variant.id));
  const entries = state.entries.filter((entry) => ids.has(entry.variantId) && (scope === ALL || entry.shopId === scope));
  const kept = state.webOrders
    .filter((order) => isOpenWebOrder(order) && (scope === ALL || order.shopId === scope))
    .flatMap((order) => order.lines)
    .reduce((sum, line) => sum + (ids.has(line.variantId) ? line.quantity : 0), 0);
  const coming = onTheWay(state, ids, scope);
  // Sends from the shop that has the most.
  const fullest = [...state.shops].sort((a, b) => variants.reduce((sum, { id }) => sum + stock(id, b.id) - stock(id, a.id), 0))[0];
  const total = variants.reduce((sum, variant) => sum + stock(variant.id), 0);
  const shops = state.shops.filter((shop) => scope === ALL || shop.id === scope);
  const prices: [string, number | null][] = [
    [text.mrp, first.mrp],
    [text.cost, first.cost],
    [text.margin, first.cost === null ? null : first.price - first.cost],
  ];
  const details: [string, string][] = [
    ...(single ? prices.filter(([, value]) => value !== null).map(([label, value]): [string, string] => [label, formatPaise(value!)]) : []),
    [text.gst, `${product.gst}%`],
    [text.hsn, product.hsn],
    [text.category, product.category],
    [text.brand, product.brand],
    [text.sku, single ? first.sku : ""],
    [text.barcode, single ? first.barcode : ""],
    [text.batch, product.batch],
    [text.expiry, product.expiry ? formatDate(product.expiry) : ""],
    [text.lowAt, amount(product.lowAt, unit)],
  ];

  return (
    <>
      <BackToProducts />
      <div className="flex flex-col gap-6 sm:flex-row sm:items-center">
        <div className="w-full max-w-64 shrink-0">
          <Gallery product={product} className="h-48 rounded-3xl" />
        </div>
        <div className="min-w-0 flex-1">
          <Tag tag={product.about.tag} className="mb-3" />
          <h1 className="wrap-anywhere font-display text-4xl leading-[1.05] tracking-[-0.02em] sm:text-5xl">{product.name}</h1>
          <p className="mt-3 flex flex-wrap items-baseline gap-x-5 text-2xl font-semibold tabular-nums">
            {single && formatPaise(first.price)}
            <span className="text-brand">{amount(total, unit)}</span>
          </p>
          {kept > 0 && (
            <Link href="/dashboard/orders" className="inline-flex min-h-11 items-center tabular-nums text-muted-foreground underline underline-offset-4">
              {amount(kept, unit)} {appText.webOrders.kept}
            </Link>
          )}
          {coming > 0 && (
            <Link href="/dashboard/stock/transfers" className="flex min-h-11 items-center tabular-nums text-muted-foreground underline underline-offset-4">
              {amount(coming, unit)} {appText.transfers.onWay}
            </Link>
          )}
        </div>
      </div>
      <div className="mt-7 flex flex-wrap gap-3">
        <Button onClick={() => setUpdating(true)} className="h-13 px-6 text-base">
          {text.updateStock}
        </Button>
        <Button variant="outline" onClick={edit} className="h-13 px-6 text-base">
          {text.edit}
        </Button>
        {state.shops.length > 1 && (
          <Button variant="outline" onClick={() => openForm({ kind: "send", fromId: scope === ALL ? fullest.id : scope, variantId: single ? first.id : undefined, search: product.name })} className="h-13 px-6 text-base">
            {appText.transfers.send}
          </Button>
        )}
      </div>

      <section className="mt-12">
        <h2 className={sectionTitle}>{text.stockByShop}</h2>
        {/* Scrolls sideways by itself when there are many shops. */}
        <div tabIndex={0} role="region" aria-label={text.stockByShop} className="mt-3 overflow-x-auto">
          <table className="w-full text-left tabular-nums">
            <thead>
              <tr className="border-b-2 border-foreground text-sm">
                <th scope="col" className="py-2.5 pr-4 font-semibold">{single ? appText.chooseShop : text.option}</th>
                {single ? (
                  <th scope="col" className="py-2.5 text-right font-semibold">{appText.nav.stock}</th>
                ) : (
                  <>
                    <th scope="col" className="px-3 py-2.5 text-right font-semibold">{text.price}</th>
                    {shops.map((shop) => (
                      <th key={shop.id} scope="col" className="px-3 py-2.5 text-right font-semibold last:pr-0">{shop.name}</th>
                    ))}
                  </>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {single
                ? shops.map((shop) => (
                    <tr key={shop.id}>
                      <th scope="row" className="py-3.5 pr-4 font-medium">{shop.name}</th>
                      <td className="py-3.5 text-right font-semibold">{amount(stock(first.id, shop.id), unit)}</td>
                    </tr>
                  ))
                : variants.map((variant) => (
                    <tr key={variant.id}>
                      <th scope="row" className="py-3.5 pr-4 font-medium">{variant.label}</th>
                      <td className="px-3 py-3.5 text-right">{formatPaise(variant.price)}</td>
                      {shops.map((shop) => (
                        <td key={shop.id} className="px-3 py-3.5 text-right font-semibold last:pr-0">{amount(stock(variant.id, shop.id), unit)}</td>
                      ))}
                    </tr>
                  ))}
            </tbody>
          </table>
        </div>
      </section>

      <div className="mt-14 grid gap-14 lg:grid-cols-[1.4fr_1fr] lg:gap-16">
        <section>
          <h2 className={sectionTitle}>{text.history}</h2>
          <div className="mt-3 border-t border-border">
            <EntryList entries={entries} date />
          </div>
        </section>
        <section>
          <h2 className={sectionTitle}>{appText.form.about}</h2>
          {product.about.description || product.about.facts.length > 0 || product.about.food !== "none" ? (
            <AboutProduct about={product.about} className="mb-12 mt-3" />
          ) : (
            <div className="mb-12 mt-2">
              <p className="text-pretty text-muted-foreground">{text.noAbout}</p>
              <Button variant="outline" className="mt-4" onClick={edit}>
                {text.addAbout}
              </Button>
            </div>
          )}
          <h2 className={sectionTitle}>{text.details}</h2>
          <dl className="mt-3 divide-y divide-border border-t border-border">
            {details.filter(([, value]) => value).map(([label, value]) => (
              <div key={label} className="flex justify-between gap-6 py-3">
                <dt className="text-muted-foreground">{label}</dt>
                <dd className="wrap-anywhere text-right font-medium tabular-nums">{value}</dd>
              </div>
            ))}
          </dl>
        </section>
      </div>
      {updating && <StockDialog variantId={first.id} onClose={() => setUpdating(false)} />}
    </>
  );
}
