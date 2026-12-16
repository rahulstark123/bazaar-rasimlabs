"use client";

import { useEffect, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { StepHeading, SubmitButton, textLink } from "@/components/auth/auth-ui";
import { Button } from "@/components/ui/button";
import { Field, FormError } from "@/components/ui/field";
import { content } from "@/data/content";
import { requestCode, verifyCode } from "@/lib/auth-preview";
import { codeSchema } from "@/lib/auth-schema";

const { auth } = content;
const RESEND_AFTER_SECONDS = 30;

/** Second step of login and signup: the code from the email. */
export function CodeStep({ email, onBack, onDone }: { email: string; onBack: () => void; onDone: () => void }) {
  const [error, setError] = useState<string | null>(null);
  const [resent, setResent] = useState(false);
  const [wait, setWait] = useState(RESEND_AFTER_SECONDS);
  const { register, handleSubmit, formState } = useForm({ resolver: zodResolver(codeSchema), defaultValues: { code: "" } });

  useEffect(() => {
    if (wait === 0) return;
    const timer = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);

  const submit = handleSubmit(async ({ code }) => {
    setError(null);
    setResent(false);
    const result = await verifyCode(code);
    if (result.ok) onDone();
    else setError(result.error);
  });

  async function resend() {
    setError(null);
    setWait(RESEND_AFTER_SECONDS);
    const result = await requestCode();
    if (result.ok) {
      setResent(true);
    } else {
      setWait(0);
      setError(result.error);
    }
  }

  return (
    <>
      <StepHeading title={auth.code.title} focus>
        {auth.code.lead} <span className="wrap-anywhere font-semibold text-foreground">{email}</span>
      </StepHeading>
      <form noValidate onSubmit={submit} className="mt-8 grid gap-5">
        <Field
          id="code"
          label={auth.code.label}
          hint={auth.preview}
          error={formState.errors.code?.message}
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={6}
          className="h-16 text-center text-3xl font-semibold tabular-nums tracking-[0.35em]"
          {...register("code", { setValueAs: (value: string) => value.replace(/\D/g, "") })}
        />
        <FormError message={error} />
        <SubmitButton busy={formState.isSubmitting} busyLabel={auth.code.checking}>
          {auth.code.submit}
        </SubmitButton>
      </form>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-x-4">
        <button type="button" onClick={onBack} className={`${textLink} min-h-11 cursor-pointer`}>
          {auth.code.change}
        </button>
        {wait > 0 ? (
          <p className="text-sm tabular-nums text-muted-foreground">
            {auth.code.resendIn} {wait} {auth.code.seconds}
          </p>
        ) : (
          <Button type="button" variant="ghost" onClick={resend} className="-mr-5 text-base text-brand">
            {auth.code.resend}
          </Button>
        )}
      </div>
      <p role="status" className="text-sm text-muted-foreground">
        {resent && auth.code.resent}
      </p>
    </>
  );
}
