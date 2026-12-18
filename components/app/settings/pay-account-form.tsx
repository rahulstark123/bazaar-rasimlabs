"use client";

import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { Camera } from "lucide-react";
import { useForm, useWatch } from "react-hook-form";
import type { z } from "zod";
import { useStore } from "@/components/app/store";
import { QrPicture } from "@/components/pay-qr";
import { Button } from "@/components/ui/button";
import { ChoicePill, Dialog, DialogCancel, Field, FieldError, FormError } from "@/components/ui/field";
import { appText } from "@/data/content";
import { type PayAccount } from "@/lib/payments";
import { UPI_ID, payAccountSchema } from "@/lib/payments-schema";
import { usePhotoUpload } from "@/components/app/use-photo-upload";

const { settings } = appText;
const { form: text } = settings;

const startingValues = (account: PayAccount | undefined, business: string): z.input<typeof payAccountSchema> =>
  account
    ? { qr: account.photo ? "photo" : "make", name: account.name, upi: account.upi, photo: account.photo, every: account.shopIds.length === 0, shopIds: account.shopIds }
    : { qr: "make", name: business, upi: "", photo: null, every: true, shopIds: [] };

/** Adds or changes one UPI account. The QR code is shown while typing, so a mistake is seen before saving. */
export function PayAccountForm({ account, onClose }: { account?: PayAccount; onClose: () => void }) {
  const { state, business, keep } = useStore();
  const [error, setError] = useState<string | null>(null);
  const { register, control, handleSubmit, setValue, setError: mark, clearErrors, formState } = useForm({ resolver: zodResolver(payAccountSchema), defaultValues: startingValues(account, business) });
  const { qr, name, upi, photo, every } = useWatch({ control });
  const problems = formState.errors;
  const ready = qr === "photo" ? Boolean(photo) : UPI_ID.test(upi?.trim() ?? "");

  const { busy: savingPhoto, error: photoError, upload } = usePhotoUpload("qr");
  async function choose(file: File | undefined) {
    const [saved] = await upload(file ? [file] : []);
    if (!saved) return;
    clearErrors("photo");
    setValue("photo", saved, { shouldDirty: true });
  }

  const submit = handleSubmit(async (values) => {
    setError(null);
    const saved = await keep("savePayAccount", { accountId: account?.id, account: values }, settings.saved);
    if (saved.ok) onClose();
    else if (saved.error === "upiTwice") mark("upi", { message: saved.message }, { shouldFocus: true });
    else setError(saved.message);
  });

  return (
    <Dialog size="medium" guard title={account ? text.editTitle : text.addTitle} onClose={onClose}>
      <form noValidate onSubmit={submit} className="mt-4 grid items-start gap-8 sm:grid-cols-[minmax(0,1fr)_14rem]">
        <div className="grid min-w-0 gap-5">
          <fieldset>
            <legend className="font-medium">{text.kind}</legend>
            <div className="mt-2.5 flex flex-wrap gap-2">
              {(["make", "photo"] as const).map((value) => (
                <ChoicePill key={value} type="radio" value={value} {...register("qr")}>
                  {text.kinds[value]}
                </ChoicePill>
              ))}
            </div>
            <p className="mt-2.5 text-sm text-muted-foreground">{text.kindHint[qr ?? "make"]}</p>
          </fieldset>
          {qr === "photo" && (
            <div>
              <p className="font-medium">{text.photo}</p>
              <label className="mt-2 flex min-h-13 cursor-pointer items-center justify-center gap-2.5 rounded-xl border border-dashed border-foreground/45 bg-card px-4 font-medium has-focus-visible:outline-3 has-focus-visible:outline-offset-3 has-focus-visible:outline-ring">
                <input
                  type="file"
                  accept="image/*"
                  disabled={savingPhoto}
                  className="sr-only"
                  aria-describedby="pay-photo-error pay-photo-hint"
                  onChange={(event) => {
                    void choose(event.target.files?.[0]);
                    event.target.value = "";
                  }}
                />
                <Camera className="size-5 text-brand" aria-hidden="true" />
                {savingPhoto ? appText.form.savingPhoto : photo ? text.changePhoto : text.addPhoto}
              </label>
              <FieldError id="pay-photo-error" message={photoError ?? problems.photo?.message} />
              <p id="pay-photo-hint" className="mt-2 text-sm text-muted-foreground">
                {text.photoHint}
              </p>
            </div>
          )}
          <Field id="pay-upi" autoComplete="off" autoCapitalize="none" spellCheck={false} inputMode="email" label={text.upi} hint={text.upiHint} optional={qr === "photo"} error={problems.upi?.message} {...register("upi")} />
          <Field id="pay-name" autoComplete="off" maxLength={60} label={text.name} hint={text.nameHint} error={problems.name?.message} {...register("name")} />
          {state.shops.length > 1 && (
            <fieldset>
              <legend className="font-medium">{text.shops}</legend>
              <div className="mt-2.5 flex flex-wrap gap-2">
                <ChoicePill type="checkbox" {...register("every")}>
                  {settings.upi.every}
                </ChoicePill>
                {!every &&
                  state.shops.map((shop) => (
                    <ChoicePill key={shop.id} type="checkbox" value={shop.id} {...register("shopIds")}>
                      {shop.name}
                    </ChoicePill>
                  ))}
              </div>
              <FieldError id="pay-shops-error" message={problems.shopIds?.message} />
            </fieldset>
          )}
        </div>
        {ready && (
          <div className="text-center">
            <p className="mb-2 font-medium">{text.preview}</p>
            <QrPicture account={{ name: name ?? "", upi: upi?.trim() ?? "", photo: qr === "photo" ? (photo ?? null) : null }} className="mx-auto max-w-56" />
            <p className="mt-3 text-pretty text-sm text-muted-foreground">{text.test}</p>
          </div>
        )}
        <div className="grid gap-4 sm:col-span-2">
          <FormError message={error} />
          <div className="flex flex-wrap gap-3">
            <Button type="submit" disabled={savingPhoto} className="h-13 flex-1 text-base sm:flex-none sm:px-10">
              {text.save}
            </Button>
            <DialogCancel />
          </div>
        </div>
      </form>
    </Dialog>
  );
}
