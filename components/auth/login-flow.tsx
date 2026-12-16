"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { AuthFrame } from "@/components/auth/auth-frame";
import { AuthSwitch, GoogleSection, StepHeading, SubmitButton } from "@/components/auth/auth-ui";
import { CodeStep } from "@/components/auth/code-step";
import { Field, FormError } from "@/components/ui/field";
import { content } from "@/data/content";
import { requestCode } from "@/lib/auth-preview";
import { emailSchema } from "@/lib/auth-schema";

const { auth } = content;
const SAMPLE_SHOP = { name: content.hero.shopName, slug: "sharma-general-store", type: "kirana" } as const;

export function LoginFlow() {
  const router = useRouter();
  const [step, setStep] = useState<"email" | "code">("email");
  const [returned, setReturned] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const form = useForm({ resolver: zodResolver(emailSchema), defaultValues: { email: "" } });

  const submit = form.handleSubmit(async ({ email }) => {
    setError(null);
    const result = await requestCode();
    if (!result.ok) return setError(result.error);
    form.setValue("email", email);
    setStep("code");
  });

  return (
    <AuthFrame shop={SAMPLE_SHOP}>
      {step === "email" && (
        <>
          <StepHeading title={auth.login.title} focus={returned}>
            {auth.login.lead}
          </StepHeading>
          <GoogleSection />
          <form noValidate onSubmit={submit} className="grid gap-5">
            <Field
              id="email"
              type="email"
              autoComplete="email"
              autoCapitalize="none"
              label={auth.email}
              hint={auth.emailHint}
              error={form.formState.errors.email?.message}
              {...form.register("email")}
            />
            <FormError message={error} />
            <SubmitButton busy={form.formState.isSubmitting} busyLabel={auth.sending}>
              {auth.sendCode}
            </SubmitButton>
          </form>
          <AuthSwitch text={auth.login.switchText} href="/signup" label={auth.signUp} />
        </>
      )}
      {step === "code" && (
        <CodeStep
          email={form.getValues("email")}
          onBack={() => {
            setReturned(true);
            setStep("email");
          }}
          onDone={() => router.push("/dashboard")}
        />
      )}
    </AuthFrame>
  );
}
