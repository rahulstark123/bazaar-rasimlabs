"use client";

import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { TriangleAlert } from "lucide-react";
import { useForm } from "react-hook-form";
import { useStore } from "@/components/app/store";
import { Button } from "@/components/ui/button";
import { Dialog, DialogCancel, Field, FormError } from "@/components/ui/field";
import { appText } from "@/data/content";
import { type Shop } from "@/lib/inventory/model";
import { shopSchema } from "@/lib/inventory/schema";
import { shopContents } from "@/lib/inventory/shops";
import { formatPaise } from "@/lib/money";

const { shops: text } = appText;

/** Adds a shop, or changes the name and city of one. */
export function ShopForm({ shop, onClose }: { shop?: Shop; onClose: () => void }) {
  const { keep } = useStore();
  const [error, setError] = useState<string | null>(null);
  const { register, handleSubmit, formState } = useForm({ resolver: zodResolver(shopSchema), defaultValues: { name: shop?.name ?? "", city: shop?.city ?? "" } });
  const submit = handleSubmit(async (values) => {
    const saved = shop ? await keep("renameShop", { shopId: shop.id, ...values }, `${values.name} ${text.saved}`) : await keep("addShop", values, `${values.name} ${text.added}`);
    if (saved.ok) onClose();
    else setError(saved.message);
  });
  return (
    <Dialog guard title={shop ? text.editTitle : text.add} lead={shop && text.editLead} onClose={onClose}>
      <form noValidate onSubmit={submit} className="mt-6 grid gap-5">
        <Field id="shop-name" autoComplete="off" maxLength={60} label={text.name} error={formState.errors.name?.message} {...register("name")} />
        <Field id="shop-city" autoComplete="off" maxLength={60} label={text.city} error={formState.errors.city?.message} {...register("city")} />
        <FormError message={error} />
        <div className="flex flex-wrap gap-3">
          <Button type="submit" className="h-13 flex-1 text-base">
            {shop ? text.saveChanges : text.save}
          </Button>
          <DialogCancel />
        </div>
      </form>
    </Dialog>
  );
}

/** Says exactly what will be gone, and needs a tick before the red button works. */
export function DeleteShop({ shop, onClose }: { shop: Shop; onClose: () => void }) {
  const { state, keep } = useStore();
  const [sure, setSure] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (state.shops.length === 1) {
    return (
      <Dialog title={text.onlyTitle} onClose={onClose}>
        <p className="mt-1 text-pretty text-muted-foreground">{text.onlyText}</p>
        <Button onClick={onClose} className="mt-6 h-13 w-full text-base">
          {text.understood}
        </Button>
      </Dialog>
    );
  }

  const has = shopContents(state, shop.id);
  const gone: [string, number][] = [
    [text.gone.orders, has.orders],
    [text.gone.sales, has.sales],
    [text.gone.stock, has.stockChanges],
    [text.gone.purchases, has.purchases],
    [text.gone.transfers, has.transfers],
  ];
  async function remove() {
    const saved = await keep("deleteShop", { shopId: shop.id }, `${shop.name} ${text.deleted}`);
    if (saved.ok) onClose();
    else setError(saved.message);
  }
  return (
    <Dialog title={`${text.deleteTitle} ${shop.name}?`} onClose={onClose}>
      <p className="mt-2 flex gap-3 rounded-2xl bg-red-50 p-4 font-medium text-red-800 dark:bg-red-950 dark:text-red-200">
        <TriangleAlert className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
        <span className="text-pretty">{text.deleteWarning}</span>
      </p>
      <h3 className="mt-6 font-medium">{text.goneTitle}</h3>
      <dl className="mt-2 divide-y divide-border border-y border-border">
        {gone.map(([label, count]) => (
          <div key={label} className="flex justify-between gap-4 py-2.5">
            <dt>{label}</dt>
            <dd className="font-semibold tabular-nums">{count.toLocaleString("en-IN")}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-3 text-pretty">{text.gone.page}</p>
      {has.openOrders > 0 && (
        <p className="mt-3 text-pretty font-semibold text-red-700 dark:text-red-300">
          {has.openOrders} {has.openOrders === 1 ? text.openOrder : text.openOrders}
        </p>
      )}
      <h3 className="mt-6 font-medium">{text.staysTitle}</h3>
      <p className="mt-1 text-pretty text-muted-foreground">
        {text.stays}
        {has.owed > 0 && ` ${text.staysOwed} ${formatPaise(has.owed)}.`}
      </p>
      <label className="mt-6 flex min-h-11 cursor-pointer items-center gap-4 font-medium">
        <input type="checkbox" checked={sure} onChange={(event) => setSure(event.target.checked)} className="size-5 shrink-0 accent-red-700" />
        {text.sure}
      </label>
      {error && (
        <div className="mt-4">
          <FormError message={error} />
        </div>
      )}
      <div className="mt-4 flex flex-wrap gap-3">
        <Button disabled={!sure} onClick={remove} className="h-13 flex-1 bg-red-700 text-base text-white hover:bg-red-800">
          {text.deleteYes}
        </Button>
        <DialogCancel />
      </div>
    </Dialog>
  );
}
