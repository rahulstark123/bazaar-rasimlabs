"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { Plus } from "lucide-react";
import { useForm } from "react-hook-form";
import { PageHeading } from "@/components/app/parts";
import { useStore } from "@/components/app/store";
import { Button } from "@/components/ui/button";
import { Dialog, Field } from "@/components/ui/field";
import { appText } from "@/data/content";
import { addShop, lowStock, salesOn } from "@/lib/inventory/model";
import { lineTotal } from "@/lib/inventory/quantity";
import { shopSchema } from "@/lib/inventory/schema";
import { daysAgoKey } from "@/lib/inventory/time";
import { formatPaise } from "@/lib/money";

const { shops: text } = appText;

function AddShop({ onClose }: { onClose: () => void }) {
  const { state, keep } = useStore();
  const { register, handleSubmit, formState } = useForm({ resolver: zodResolver(shopSchema), defaultValues: { name: "", city: "" } });
  const submit = handleSubmit((values) => {
    keep(addShop(state, values), `${values.name} ${text.added}`);
    onClose();
  });
  return (
    <Dialog title={text.add} onClose={onClose}>
      <form noValidate onSubmit={submit} className="mt-6 grid gap-5">
        <Field id="new-shop-name" autoComplete="off" maxLength={60} label={text.name} error={formState.errors.name?.message} {...register("name")} />
        <Field id="new-shop-city" autoComplete="address-level2" maxLength={60} label={text.city} error={formState.errors.city?.message} {...register("city")} />
        <Button type="submit" className="h-13 text-base">
          {text.save}
        </Button>
      </form>
    </Dialog>
  );
}

export function ShopsScreen() {
  const { state, index, scope, setScope, stock } = useStore();
  const router = useRouter();
  const [adding, setAdding] = useState(false);
  const today = daysAgoKey(0);

  return (
    <>
      <PageHeading
        title={text.title}
        lead={text.lead}
        action={
          <Button onClick={() => setAdding(true)} className="h-13 px-6 text-base">
            <Plus aria-hidden="true" />
            {text.add}
          </Button>
        }
      />
      <ul className="mt-10 divide-y divide-border border-y border-border">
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
            </li>
          );
        })}
      </ul>
      {adding && <AddShop onClose={() => setAdding(false)} />}
    </>
  );
}
