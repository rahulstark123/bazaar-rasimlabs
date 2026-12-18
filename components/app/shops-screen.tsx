"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { PageHeading } from "@/components/app/parts";
import { DeleteShop, ShopForm } from "@/components/app/shop-dialogs";
import { useStore } from "@/components/app/store";
import { Button } from "@/components/ui/button";
import { Dialog, DialogCancel } from "@/components/ui/field";
import { appText } from "@/data/content";
import { lowStock, salesOn, type Shop } from "@/lib/inventory/model";
import { lineTotal } from "@/lib/inventory/quantity";
import { daysAgoKey } from "@/lib/inventory/time";
import { formatPaise } from "@/lib/money";
import { currentPlan } from "@/lib/plans";

const { shops: text, plan } = appText;

export function ShopsScreen() {
  const { state, index, scope, setScope, stock } = useStore();
  const router = useRouter();
  const [editing, setEditing] = useState<Shop | "new" | null>(null);
  const [deleting, setDeleting] = useState<Shop | null>(null);
  const [full, setFull] = useState(false);
  const today = daysAgoKey(0);
  const { plan: current, stores: room } = currentPlan(state);
  const isFull = state.shops.length >= room;

  return (
    <>
      <PageHeading
        title={text.title}
        lead={text.lead}
        action={
          <Button onClick={() => (isFull ? setFull(true) : setEditing("new"))} className="h-13 px-6 text-base">
            <Plus aria-hidden="true" />
            {text.add}
          </Button>
        }
      />
      <p className="mt-4 tabular-nums">
        {plan.full.used.replace("{used}", String(state.shops.length)).replace("{total}", String(room))}.{" "}
        <Link href="/dashboard/settings/plan" className="link inline-flex min-h-11 items-center font-semibold text-brand">
          {plan.full.go}
        </Link>
      </p>
      <ul className="mt-6 divide-y divide-border border-y border-border">
        {state.shops.map((shop) => {
          const value = state.products.reduce((sum, product) => sum + product.variants.reduce((part, variant) => part + lineTotal(variant.cost ?? 0, stock(variant.id, shop.id)), 0), 0);
          const low = lowStock(state, index, shop.id).length;
          const people = state.members.filter((member) => member.role !== "owner" && member.shopIds.includes(shop.id)).map((member) => member.name);
          const facts: [string, string][] = [
            [text.today, formatPaise(salesOn(state, shop.id, today).total)],
            [text.value, formatPaise(value)],
            [text.people, people.join(", ") || text.noOne],
          ];
          return (
            <li key={shop.id} className="py-8">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h2 className="font-display text-3xl sm:text-4xl">{shop.name}</h2>
                  <p className="mt-1 text-muted-foreground">
                    {shop.city}
                    {low > 0 && <span className="font-medium tabular-nums text-notice">, {low} {text.low}</span>}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                <Button
                  variant="outline"
                  onClick={() => {
                    setScope(shop.id);
                    router.push("/dashboard/online");
                  }}
                >
                  {text.page}
                  <span className="sr-only">: {shop.name}</span>
                </Button>
                {scope === shop.id ? (
                  <p className="flex min-h-11 items-center rounded-full bg-cobalt-50 px-5 text-sm font-semibold text-cobalt-900 dark:bg-muted dark:text-foreground">{text.working}</p>
                ) : (
                  <Button variant="outline" onClick={() => setScope(shop.id)}>
                    {text.open}
                    <span className="sr-only">: {shop.name}</span>
                  </Button>
                )}
                </div>
              </div>
              <dl className="mt-5 grid gap-x-10 gap-y-3 sm:grid-cols-[auto_auto_1fr]">
                {facts.map(([label, fact]) => (
                  <div key={label} className="flex justify-between gap-4 sm:block">
                    <dt className="text-sm text-muted-foreground">{label}</dt>
                    <dd className="text-right text-lg font-semibold tabular-nums sm:text-left">{fact}</dd>
                  </div>
                ))}
              </dl>
              <div className="-ml-4 mt-4 flex gap-1">
                <Button variant="ghost" onClick={() => setEditing(shop)} className="px-4">
                  <Pencil aria-hidden="true" />
                  {text.edit}
                  <span className="sr-only">: {shop.name}</span>
                </Button>
                <Button variant="ghost" onClick={() => setDeleting(shop)} className="px-4 text-red-700 hover:text-red-800 dark:text-red-300 dark:hover:text-red-200">
                  <Trash2 aria-hidden="true" />
                  {text.delete}
                  <span className="sr-only">: {shop.name}</span>
                </Button>
              </div>
            </li>
          );
        })}
      </ul>
      {full && (
        <Dialog title={plan.full.title} onClose={() => setFull(false)}>
          <p className="mt-3 text-pretty text-muted-foreground">{current === "free" ? plan.full.free : plan.full.paid.replace("{total}", `${room} ${room === 1 ? plan.store : plan.stores}`)}</p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Button asChild className="h-13 flex-1 text-base">
              <Link href="/dashboard/settings/plan">{current === "free" ? plan.full.go : plan.full.add}</Link>
            </Button>
            <DialogCancel />
          </div>
        </Dialog>
      )}
      {editing && <ShopForm shop={editing === "new" ? undefined : editing} onClose={() => setEditing(null)} />}
      {deleting && <DeleteShop shop={deleting} onClose={() => setDeleting(null)} />}
    </>
  );
}
