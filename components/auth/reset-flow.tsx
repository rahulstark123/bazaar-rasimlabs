"use client";

import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { changePassword, sendReset } from "@/app/(auth)/actions";
import { AuthFrame, SAMPLE_SHOP } from "@/components/auth/auth-frame";
import { StepHeading, SubmitButton, textLink } from "@/components/auth/auth-ui";
import { Field, FormError, PasswordField } from "@/components/ui/field";
import { content } from "@/data/content";
import { emailSchema, newPasswordSchema } from "@/lib/auth-schema";
import { openApp } from "@/lib/open-app";

const { auth } = content;
const { reset } = auth;
const offline = () => ({ ok: false as const, error: auth.errors.offline });

/** Asks for the email and sends the link. */
export function ForgotPassword({ onBack }: { onBack: () => void }) {
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const { register, handleSubmit, formState } = useForm({ resolver: zodResolver(emailSchema), defaultValues: { email: "" } });
  const submit = handleSubmit(async (values) => {
    setError(null);
    const result = await sendReset(values).catch(offline);
    if (result.ok) setSentTo(values.email);
    else setError(result.error);
  });
  const back = (
    <button type="button" onClick={onBack} className={`${textLink} mt-4 min-h-11 cursor-pointer self-start`}>
      {reset.back}
    </button>
  );
  if (sentTo) {
    return (
      <>
        <StepHeading key="sent" title={auth.checkEmail.title} focus>
          {reset.sent} <span className="wrap-anywhere font-semibold text-foreground">{sentTo}</span>. {auth.checkEmail.spam}
        </StepHeading>
        {back}
      </>
    );
  }
  return (
    <>
      <StepHeading title={reset.title} focus>
        {reset.lead}
      </StepHeading>
      <form noValidate method="post" onSubmit={submit} className="mt-8 grid gap-5">
        <Field id="email" type="email" autoComplete="email" autoCapitalize="none" label={auth.email} error={formState.errors.email?.message} {...register("email")} />
        <FormError message={error} />
        <SubmitButton busy={formState.isSubmitting} busyLabel={reset.sending}>
          {reset.send}
        </SubmitButton>
      </form>
      {back}
    </>
  );
}

/** The page behind the link in the email. */
export function NewPassword() {
  const [error, setError] = useState<string | null>(null);
  const { register, handleSubmit, formState } = useForm({ resolver: zodResolver(newPasswordSchema), defaultValues: { password: "", confirm: "" } });
  const problems = formState.errors;
  const submit = handleSubmit(async (values) => {
    setError(null);
    const result = await changePassword(values).catch(offline);
    if (result.ok) openApp();
    else setError(result.error);
  });
  return (
    <AuthFrame shop={SAMPLE_SHOP}>
      <StepHeading title={reset.newTitle}>{reset.newLead}</StepHeading>
      <form noValidate method="post" onSubmit={submit} className="mt-8 grid gap-5">
        <PasswordField id="password" autoComplete="new-password" label={reset.password} hint={auth.passwordHint} error={problems.password?.message} {...register("password", { deps: formState.isSubmitted ? ["confirm"] : [] })} />
        <PasswordField id="confirm" autoComplete="new-password" label={auth.confirm} error={problems.confirm?.message} {...register("confirm")} />
        <FormError message={error} />
        <SubmitButton busy={formState.isSubmitting} busyLabel={reset.saving}>
          {reset.save}
        </SubmitButton>
      </form>
    </AuthFrame>
  );
}
