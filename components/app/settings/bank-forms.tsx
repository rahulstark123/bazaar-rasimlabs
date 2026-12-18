"use client";

import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { useStore } from "@/components/app/store";
import { Button } from "@/components/ui/button";
import { Dialog, DialogCancel, Field, FormError } from "@/components/ui/field";
import { appText } from "@/data/content";
import { bankSchema, payLinkSchema } from "@/lib/payments-schema";

const { settings } = appText;

const Save = ({ error, label }: { error: string | null; label: string }) => (
  <>
    <FormError message={error} />
    <div className="flex flex-wrap gap-3">
      <Button type="submit" className="h-13 flex-1 text-base">
        {label}
      </Button>
      <DialogCancel />
    </div>
  </>
);

export function BankForm({ onClose }: { onClose: () => void }) {
  const { bank: text } = settings;
  const { state, keep } = useStore();
  const [error, setError] = useState<string | null>(null);
  const { register, handleSubmit, formState } = useForm({ resolver: zodResolver(bankSchema), defaultValues: state.pay.bank ?? { holder: "", account: "", ifsc: "" } });
  const problems = formState.errors;
  const submit = handleSubmit(async (bank) => {
    const saved = await keep("savePay", { bank }, settings.saved);
    if (saved.ok) onClose();
    else setError(saved.message);
  });
  return (
    <Dialog guard title={text.formTitle} lead={text.note} onClose={onClose}>
      <form noValidate onSubmit={submit} className="mt-6 grid gap-5">
        <Field id="bank-holder" autoComplete="off" maxLength={80} label={text.holder} error={problems.holder?.message} {...register("holder")} />
        <Field id="bank-account" inputMode="numeric" autoComplete="off" label={text.account} error={problems.account?.message} className="tabular-nums" {...register("account")} />
        <Field id="bank-ifsc" autoComplete="off" autoCapitalize="characters" spellCheck={false} maxLength={11} label={text.ifsc} error={problems.ifsc?.message} className="uppercase tabular-nums" {...register("ifsc")} />
        <Save error={error} label={text.save} />
      </form>
    </Dialog>
  );
}

export function PayLinkForm({ onClose }: { onClose: () => void }) {
  const { link: text } = settings;
  const { state, keep } = useStore();
  const [error, setError] = useState<string | null>(null);
  const { register, handleSubmit, formState } = useForm({ resolver: zodResolver(payLinkSchema), defaultValues: state.pay.link ?? { company: "", url: "" } });
  const problems = formState.errors;
  const submit = handleSubmit(async (link) => {
    const saved = await keep("savePay", { link }, settings.saved);
    if (saved.ok) onClose();
    else setError(saved.message);
  });
  return (
    <Dialog guard title={text.formTitle} lead={text.lead} onClose={onClose}>
      <form noValidate onSubmit={submit} className="mt-6 grid gap-5">
        <Field id="link-company" autoComplete="off" maxLength={40} label={text.company} hint={text.companyHint} error={problems.company?.message} {...register("company")} />
        <Field id="link-url" type="url" inputMode="url" autoComplete="off" autoCapitalize="none" spellCheck={false} placeholder="https://" label={text.url} hint={text.urlHint} error={problems.url?.message} {...register("url")} />
        <Save error={error} label={text.save} />
      </form>
    </Dialog>
  );
}
