"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowRight, Send } from "lucide-react";
import { useOpenForm } from "@/components/app/open-form";
import { Ago } from "@/components/app/orders/order-parts";
import { Empty, PageHeading, amount } from "@/components/app/parts";
import { useStore } from "@/components/app/store";
import { StockTabs, TransferBadge, transferPath } from "@/components/app/transfers/transfer-parts";
import { Button } from "@/components/ui/button";
import { ChoicePill } from "@/components/ui/field";
import { appText } from "@/data/content";
import { findVariant } from "@/lib/inventory/model";
import { touches, type Transfer } from "@/lib/inventory/transfers";

const { transfers: text, stock } = appText;

function TransferRow({ transfer }: { transfer: Transfer }) {
  const openForm = useOpenForm();
  const { state } = useStore();
  const name = (id: string) => state.shops.find((shop) => shop.id === id)?.name;
  return (
    <li className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 py-5">
      <Link href={transferPath(transfer.id)} className="group min-w-0 flex-1 basis-64">
        <span className="flex flex-wrap items-center gap-x-2 text-lg font-medium underline-offset-4 group-hover:underline">
          {name(transfer.fromId)}
          <ArrowRight className="size-4 shrink-0 text-brand" aria-hidden="true" />
          <span className="sr-only">{text.arrow}</span>
          {name(transfer.toId)}
        </span>
        <span className="wrap-anywhere mt-0.5 block">
          {transfer.lines.map((line) => `${line.name} (${amount(line.quantity, findVariant(state.products, line.variantId)?.product.unit ?? "piece")})`).join(", ")}
        </span>
        <span className="mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm tabular-nums text-muted-foreground">
          <TransferBadge transfer={transfer} />
          {transfer.number} · <Ago at={transfer.at} />
        </span>
      </Link>
      {transfer.status === "sent" && (
        <Button onClick={() => openForm({ kind: "receive", transferId: transfer.id })} className="h-12 w-full px-6 text-base sm:w-auto">
          {text.receive}
          <span className="sr-only">: {transfer.number}</span>
        </Button>
      )}
    </li>
  );
}

export function TransferList() {
  const openForm = useOpenForm();
  const { state, scope } = useStore();
  const all = state.transfers.filter((transfer) => touches(transfer, scope));
  const onWay = all.filter((transfer) => transfer.status === "sent");
  const [filter, setFilter] = useState<"sent" | "all">(() => (onWay.length ? "sent" : "all"));
  const shown = filter === "sent" ? onWay : all;
  const oneShop = state.shops.length < 2;
  return (
    <>
      <PageHeading
        title={stock.title}
        lead={text.sendLead}
        action={
          !oneShop && (
            <Button onClick={() => openForm({ kind: "send" })} className="h-13 px-6 text-base">
              <Send aria-hidden="true" />
              {text.send}
            </Button>
          )
        }
      />
      <StockTabs />
      {oneShop && all.length === 0 ? (
        <div className="mt-8">
          <Empty
            title={text.oneShop}
            action={
              <Button asChild variant="outline" className="h-13 px-6 text-base">
                <Link href="/dashboard/shops">{text.addShop}</Link>
              </Button>
            }
          >
            {text.oneShopText}
          </Empty>
        </div>
      ) : (
        <>
          <div role="radiogroup" aria-label={stock.filter} className="mt-6 flex flex-wrap gap-2">
            {(["sent", "all"] as const).map((value) => (
              <ChoicePill key={value} type="radio" name="transfer-filter" checked={filter === value} onChange={() => setFilter(value)}>
                <span className="tabular-nums">
                  {text.filters[value]} {value === "sent" && onWay.length > 0 && `(${onWay.length})`}
                </span>
              </ChoicePill>
            ))}
          </div>
          {shown.length === 0 ? (
            <div className="mt-6">
              <Empty title={text.empty[filter]}>{text.emptyText}</Empty>
            </div>
          ) : (
            <ul className="mt-4 divide-y divide-border border-y border-border">
              {shown.map((transfer) => (
                <TransferRow key={transfer.id} transfer={transfer} />
              ))}
            </ul>
          )}
        </>
      )}
    </>
  );
}
