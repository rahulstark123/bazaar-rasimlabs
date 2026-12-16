"use client";

import { useRouter } from "next/navigation";
import type { FormEvent } from "react";
import { AuthFrame } from "@/components/auth/auth-frame";
import { AuthSwitch, GoogleSection, StepHeading, SubmitButton } from "@/components/auth/auth-ui";
import { Field } from "@/components/ui/field";
import { content } from "@/data/content";

const { auth } = content;
const SAMPLE_SHOP = { name: content.hero.shopName, slug: "sharma-general-store", type: "kirana" } as const;

/**
 * For now the button opens the dashboard without checking anything: there are no accounts yet.
 * TODO: with the backend, check the email and ask for the code with CodeStep, as signup does.
 */
export function LoginFlow() {
  const router = useRouter();

  function submit(event: FormEvent) {
    event.preventDefault();
    router.push("/dashboard");
  }

  return (
    <AuthFrame shop={SAMPLE_SHOP}>
      <StepHeading title={auth.login.title}>{auth.login.lead}</StepHeading>
      <GoogleSection />
      <form noValidate onSubmit={submit} className="grid gap-5">
        <Field id="email" name="email" type="email" autoComplete="email" autoCapitalize="none" label={auth.email} hint={auth.login.preview} />
        <SubmitButton busy={false} busyLabel={auth.logIn}>
          {auth.logIn}
        </SubmitButton>
      </form>
      <AuthSwitch text={auth.login.switchText} href="/signup" label={auth.signUp} />
    </AuthFrame>
  );
}
