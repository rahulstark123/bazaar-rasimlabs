"use client";

import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useWatch } from "react-hook-form";
import type { z } from "zod";
import { LineIdeas } from "@/components/app/ai/ai-parts";
import { useStore } from "@/components/app/store";
import { Button } from "@/components/ui/button";
import { Dialog, DialogCancel, Field, FieldError, FormError } from "@/components/ui/field";
import { appText } from "@/data/content";
import type { Shop } from "@/lib/inventory/model";
import { paiseToInput } from "@/lib/money";
import { onlineSchema } from "@/lib/online/schema";
import { type OnlineShop } from "@/lib/online/shop";
import { SLUG_MAX } from "@/lib/slug";
import { cn } from "@/lib/utils";

const { online: text } = appText;

const startingValues = ({ slug, tagline, hours, address, phone, pickup, delivery, area, fee, freeFrom, minimum }: OnlineShop): z.input<typeof onlineSchema> => ({
  slug, tagline, hours, address, pickup, delivery, area,
  phone: phone.replace("+91", ""),
  fee: fee ? paiseToInput(fee) : "",
  freeFrom: paiseToInput(freeFrom),
  minimum: minimum ? paiseToInput(minimum) : "",
});

/** What customers read and how they get their goods, for one shop. */
export function OnlineDetails({ shop, onClose }: { shop: Shop; onClose: () => void }) {
  const { keep } = useStore();
  const [error, setError] = useState<string | null>(null);
  const { register, control, getValues, setValue, handleSubmit, formState } = useForm({ resolver: zodResolver(onlineSchema), defaultValues: startingValues(shop.online) });
  const delivery = useWatch({ control, name: "delivery" });
  const problems = formState.errors;
  const submit = handleSubmit(async (values) => {
    setError(null);
    const saved = await keep("saveOnline", { shopId: shop.id, change: values }, text.saved);
    if (saved.ok) onClose();
    else setError(saved.message);
  });
  const money = { inputMode: "decimal", autoComplete: "off", prefix: "₹", className: "tabular-nums" } as const;
  const tick = "flex min-h-11 cursor-pointer items-center gap-3.5 font-medium";
  return (
    <Dialog size="medium" guard title={text.settings} lead={shop.name} onClose={onClose}>
      <form noValidate onSubmit={submit} className="mt-6 grid gap-5">
        <Field id="online-slug" autoComplete="off" autoCapitalize="none" spellCheck={false} maxLength={SLUG_MAX} label={text.slug} prefix={`${shop.online.code}/`} hint={text.slugHint} error={problems.slug?.message} {...register("slug")} />
        <Field id="online-tagline" autoComplete="off" maxLength={80} label={text.tagline} hint={text.taglineHint} optional error={problems.tagline?.message} {...register("tagline")} />
        <LineIdeas kind="tagline" shop={shop} idea={() => getValues("tagline")} max={80} onPick={(line) => setValue("tagline", line, { shouldDirty: true, shouldValidate: true })} />
        <Field id="online-hours" autoComplete="off" maxLength={60} label={text.hours} hint={text.hoursHint} optional error={problems.hours?.message} {...register("hours")} />
        <Field id="online-address" autoComplete="off" maxLength={160} label={text.address} optional error={problems.address?.message} {...register("address")} />
        <Field id="online-phone" type="tel" autoComplete="off" prefix="+91" label={text.phone} hint={text.phoneHint} optional error={problems.phone?.message} className="tabular-nums" {...register("phone")} />
        <fieldset>
          <legend className="font-medium">{text.ways}</legend>
          <label className={cn(tick, "mt-1")}>
            <input type="checkbox" className="size-5 accent-brand" {...register("pickup")} />
            {text.pickup}
          </label>
          <label className={tick}>
            <input type="checkbox" className="size-5 accent-brand" {...register("delivery")} />
            {text.delivery}
          </label>
          <FieldError id="online-pickup-error" message={problems.pickup?.message} />
        </fieldset>
        {delivery && (
          <>
            <Field id="online-area" autoComplete="off" maxLength={100} label={text.area} hint={text.areaHint} optional error={problems.area?.message} {...register("area")} />
            <div className="grid grid-cols-2 gap-4">
              <Field id="online-fee" label={text.fee} error={problems.fee?.message} {...money} {...register("fee")} aria-required={false} />
              <Field id="online-minimum" label={text.minimum} error={problems.minimum?.message} {...money} {...register("minimum")} aria-required={false} />
            </div>
            <Field id="online-free" label={text.freeFrom} hint={text.freeHint} optional error={problems.freeFrom?.message} {...money} {...register("freeFrom")} />
          </>
        )}
        <FormError message={error} />
        <div className="flex flex-wrap gap-3">
          <Button type="submit" className="h-13 flex-1 text-base sm:flex-none sm:px-10">
            {text.save}
          </Button>
          <DialogCancel />
        </div>
      </form>
    </Dialog>
  );
}
