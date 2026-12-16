"use client";

import Link from "next/link";
import { useState } from "react";
import { MapPin, Store } from "lucide-react";
import { SoundSwitch } from "@/components/app/orders/order-alert";
import { Ago, OrderActions, WebOrderBadge, lineAmount, orderPath } from "@/components/app/orders/order-parts";
import { Empty, PageHeading } from "@/components/app/parts";
import { useStore } from "@/components/app/store";
import { Button } from "@/components/ui/button";
import { ChoicePill } from "@/components/ui/field";
import { Switch } from "@/components/ui/switch";
import { appText } from "@/data/content";
import { ALL } from "@/lib/inventory/model";
import { formatPaise } from "@/lib/money";
import { isOpenWebOrder, type WebOrder } from "@/lib/online/orders";
import { saveOnline } from "@/lib/online/shop";
import { cn } from "@/lib/utils";

const { webOrders: text, online } = appText;
const GROUPS = ["new", "progress", "done"] as const;
type Group = (typeof GROUPS)[number];
const groupOf = (order: WebOrder): Group => (order.status === "new" ? "new" : isOpenWebOrder(order) ? "progress" : "done");

function OrderCard({ order }: { order: WebOrder }) {
  const { state, scope } = useStore();
  const shop = state.shops.find((item) => item.id === order.shopId);
  const Way = order.way === "delivery" ? MapPin : Store;
  return (
    <li className={cn("rounded-3xl border bg-card p-5 sm:p-6", order.status === "new" ? "border-brand ring-1 ring-brand" : "border-border")}>
      <Link href={orderPath(order.id)} className="group block">
        <span className="flex items-start justify-between gap-4">
          <span className="min-w-0">
            <span className="wrap-anywhere block text-xl font-semibold underline-offset-4 group-hover:underline">{order.name}</span>
            <span className="block text-sm tabular-nums text-muted-foreground">
              {order.number} · <Ago at={order.at} />
              {scope === ALL && ` · ${shop?.name}`}
            </span>
          </span>
          <WebOrderBadge order={order} />
        </span>
        <span className="wrap-anywhere mt-4 block">
          {order.lines.map((line) => `${line.name} (${lineAmount(state, line)})`).join(", ")}
        </span>
        <span className="mt-4 flex flex-wrap items-end justify-between gap-x-5 gap-y-2">
          <span className="flex min-w-0 flex-1 items-start gap-2 text-sm text-muted-foreground">
            <Way className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <span className="wrap-anywhere">{order.address || text.ways[order.way]}</span>
          </span>
          <span className="text-right">
            <span className="block text-2xl font-semibold leading-tight tabular-nums">{formatPaise(order.total)}</span>
            <span className={cn("block text-sm", order.paid ? "font-medium text-brand" : "text-muted-foreground")}>
              {order.paid ? `${text.paid}, ${text.pays[order.payment]}` : text.pays[order.payment]}
            </span>
          </span>
        </span>
      </Link>
      {isOpenWebOrder(order) && (
        <div className="mt-5">
          <OrderActions order={order} />
        </div>
      )}
    </li>
  );
}

export function OrdersScreen() {
  const { state, scope, keep } = useStore();
  const orders = state.webOrders.filter((order) => scope === ALL || order.shopId === scope);
  const count = (group: Group) => orders.filter((order) => groupOf(order) === group).length;
  const [group, setGroup] = useState<Group>(() => (count("new") || !count("progress") ? "new" : "progress"));
  const shown = orders.filter((order) => groupOf(order) === group);
  // The order waiting longest is first. Finished ones show the latest first.
  if (group !== "done") shown.reverse();
  const shops = state.shops.filter((shop) => shop.online.live && (scope === ALL || shop.id === scope));

  return (
    <>
      <PageHeading title={text.title} lead={text.lead} />
      {shops.some((shop) => shop.online.paused) && (
        <p className="mt-5 font-medium text-notice">
          {text.pausedNow}: {shops.filter((shop) => shop.online.paused).map((shop) => shop.name).join(", ")}
        </p>
      )}
      <div role="radiogroup" aria-label={text.title} className="-mx-4 mt-7 flex gap-2 overflow-x-auto px-4 py-1 sm:mx-0 sm:px-0">
        {GROUPS.map((value) => (
          <ChoicePill key={value} type="radio" name="order-group" checked={group === value} onChange={() => setGroup(value)} className="px-3.5 sm:px-4">
            <span className="tabular-nums">
              {text.groups[value]} {value !== "done" && count(value) > 0 && `(${count(value)})`}
            </span>
          </ChoicePill>
        ))}
      </div>
      {shown.length === 0 ? (
        <div className="mt-6">
          <Empty
            title={text.empty[group]}
            action={
              <Button asChild variant="outline" className="h-13 px-6 text-base">
                <Link href="/dashboard/online">{text.share}</Link>
              </Button>
            }
          >
            {text.emptyText}
          </Empty>
        </div>
      ) : (
        <ul className="mt-5 grid items-start gap-4 lg:grid-cols-2">
          {shown.map((order) => (
            <OrderCard key={order.id} order={order} />
          ))}
        </ul>
      )}
      <div className="mt-12 max-w-2xl divide-y divide-foreground/15 rounded-3xl bg-cobalt-50 px-5 py-2 sm:px-6 dark:bg-card">
        {shops.map((shop) => {
          const { paused } = shop.online;
          return (
            <div key={shop.id} className="flex items-center justify-between gap-5 py-2.5">
              <div>
                <p className="font-medium">{shops.length > 1 || scope === ALL ? `${text.taking}, ${shop.name}` : text.taking}</p>
                {paused && <p className="text-sm font-medium text-notice">{text.pausedNow}</p>}
              </div>
              <Switch checked={!paused} label={`${text.taking}, ${shop.name}`} onChange={() => keep(saveOnline(state, shop.id, { paused: !paused }), paused ? online.resumed : online.paused)} />
            </div>
          );
        })}
        <SoundSwitch />
      </div>
    </>
  );
}
