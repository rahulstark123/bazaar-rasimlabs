"use client";

import Link from "next/link";
import { useState } from "react";
import { Plus } from "lucide-react";
import { Empty, PageHeading } from "@/components/app/parts";
import { useOpenForm } from "@/components/app/open-form";
import { useStore } from "@/components/app/store";
import { Badge, VendorTabs, paths } from "@/components/app/vendors/vendor-parts";
import { Button } from "@/components/ui/button";
import { ChoicePill } from "@/components/ui/field";
import { appText } from "@/data/content";
import { ALL } from "@/lib/inventory/model";
import { isOpenOrder, orderStatus, type Order, type OrderStatus } from "@/lib/inventory/purchases";
import { formatDate } from "@/lib/inventory/time";

const { orders: text, title } = appText.vendors;
const TONE = { draft: "wait", ordered: "active", partly: "active", received: "quiet", closed: "quiet", cancelled: "quiet" } as const;

export const OrderBadge = ({ status }: { status: OrderStatus }) => <Badge tone={TONE[status]}>{text.status[status]}</Badge>;

export function OrderRow({ order }: { order: Order }) {
  const { state, scope } = useStore();
  const vendor = state.vendors.find((item) => item.id === order.vendorId);
  const shop = state.shops.find((item) => item.id === order.shopId);
  const count = order.lines.length;
  return (
    <li>
      <Link href={paths.order(order.id)} className="group flex items-start justify-between gap-5 py-4">
        <span className="min-w-0">
          <span className="block font-medium underline-offset-4 group-hover:underline">{vendor?.name}</span>
          <span className="block text-sm tabular-nums text-muted-foreground">
            {[order.number, formatDate(order.at), `${count} ${count === 1 ? text.item : text.items}`, scope === ALL && shop?.name].filter(Boolean).join(" · ")}
          </span>
          {order.expected && (
            <span className="block text-sm text-muted-foreground">
              {text.needed} {formatDate(order.expected)}
            </span>
          )}
        </span>
        <OrderBadge status={orderStatus(state, order)} />
      </Link>
    </li>
  );
}

export function OrderList() {
  const openForm = useOpenForm();
  const { state, scope } = useStore();
  const [filter, setFilter] = useState<keyof typeof text.filters>("open");
  const orders = state.orders.filter((order) => (scope === ALL || order.shopId === scope) && (filter === "all" || isOpenOrder(orderStatus(state, order))));
  const add = (
    <Button onClick={() => openForm({ kind: "purchase", mode: "order" })} className="h-13 px-6 text-base">
      <Plus aria-hidden="true" />
      {text.add}
    </Button>
  );
  return (
    <>
      <PageHeading title={title} action={add} />
      <VendorTabs />
      <div role="radiogroup" aria-label={appText.stock.filter} className="mt-6 flex flex-wrap gap-2">
        {(["open", "all"] as const).map((value) => (
          <ChoicePill key={value} type="radio" name="order-filter" checked={filter === value} onChange={() => setFilter(value)}>
            {text.filters[value]}
          </ChoicePill>
        ))}
      </div>
      {orders.length === 0 ? (
        <div className="mt-8">
          <Empty title={text.empty}>{text.emptyText}</Empty>
        </div>
      ) : (
        <ul className="mt-5 divide-y divide-border border-y border-border">
          {orders.map((order) => (
            <OrderRow key={order.id} order={order} />
          ))}
        </ul>
      )}
    </>
  );
}
