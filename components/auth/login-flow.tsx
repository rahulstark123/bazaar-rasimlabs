"use client";

import { Suspense, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { logIn } from "@/app/(auth)/actions";
import { AuthFrame, SAMPLE_SHOP } from "@/components/auth/auth-frame";
import { AuthSwitch, GoogleSection, LinkNote, StepHeading, SubmitButton, textLink } from "@/components/auth/auth-ui";
import { ForgotPassword } from "@/components/auth/reset-flow";
import { Field, FormError, PasswordField } from "@/components/ui/field";
import { content } from "@/data/content";
import { loginSchema } from "@/lib/auth-schema";
import { openApp } from "@/lib/open-app";

const { auth } = content;

export function LoginFlow() {
  const [forgot, setForgot] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { register, handleSubmit, formState } = useForm({ resolver: zodResolver(loginSchema), defaultValues: { account: "", password: "" } });
  const problems = formState.errors;

  const submit = handleSubmit(async (values) => {
    setError(null);
    const result = await logIn(values).catch(() => ({ ok: false as const, error: auth.errors.offline }));
    if (result.ok) openApp();
    else setError(result.error);
  });

  if (forgot) {
    return (
      <AuthFrame shop={SAMPLE_SHOP}>
        <ForgotPassword onBack={() => setForgot(false)} />
      </AuthFrame>
    );
  }
  return (
    <AuthFrame shop={SAMPLE_SHOP}>
      <StepHeading title={auth.login.title}>{auth.login.lead}</StepHeading>
      <Suspense>
        <LinkNote />
      </Suspense>
      {/* "post" keeps the password out of the address bar if the button is pressed before the page is ready. */}
      <form noValidate method="post" onSubmit={submit} className="mt-8 grid gap-5">
        <Field id="account" autoComplete="username" autoCapitalize="none" spellCheck={false} label={auth.login.account} hint={auth.login.accountHint} error={problems.account?.message} {...register("account")} />
        <div>
          <PasswordField id="password" autoComplete="current-password" label={auth.password} error={problems.password?.message} {...register("password")} />
          <button type="button" onClick={() => setForgot(true)} className={`${textLink} mt-1 min-h-11 cursor-pointer`}>
            {auth.login.forgot}
          </button>
        </div>
        <FormError message={error} />
        <SubmitButton busy={formState.isSubmitting || (formState.isSubmitSuccessful && !error)} busyLabel={auth.login.checking}>
          {auth.logIn}
        </SubmitButton>
      </form>
      <GoogleSection />
      <AuthSwitch text={auth.login.switchText} href="/signup" label={auth.signUp} />
    </AuthFrame>
  );
}
