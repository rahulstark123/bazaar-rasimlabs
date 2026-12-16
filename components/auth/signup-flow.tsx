"use client";

import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useWatch } from "react-hook-form";
import { AuthFrame, ShopBoard } from "@/components/auth/auth-frame";
import { AuthSwitch, GoogleSection, PreviewDone, StepHeading, SubmitButton, TermsNote } from "@/components/auth/auth-ui";
import { CodeStep } from "@/components/auth/code-step";
import { ChoicePill, Field, FieldError, FormError } from "@/components/ui/field";
import { content } from "@/data/content";
import { createShop, requestCode } from "@/lib/auth-preview";
import { SHOP_TYPES, ownerSchema, shopSchema, type ShopType } from "@/lib/auth-schema";
import { SITE } from "@/lib/site";
import { SLUG_MAX, slugify } from "@/lib/slug";
import { cn } from "@/lib/utils";

const { auth } = content;
const { signup } = auth;
const STEPS = ["owner", "code", "shop"] as const;
type Step = (typeof STEPS)[number] | "done";

function Progress({ step }: { step: Step }) {
  const current = STEPS.indexOf(step as (typeof STEPS)[number]);
  if (current < 0) return null;
  return (
    <div className="mb-8">
      <p className="text-sm tabular-nums text-muted-foreground">
        {signup.step} {current + 1} {signup.of} {STEPS.length}
      </p>
      <div aria-hidden="true" className="mt-2 flex gap-1.5">
        {STEPS.map((name, index) => (
          <span key={name} className={cn("h-1 flex-1 rounded-full", index <= current ? "bg-brand" : "bg-foreground/15")} />
        ))}
      </div>
    </div>
  );
}

/** Both forms live here, so nothing typed is lost between steps and the shop picture can follow along. */
export function SignupFlow() {
  const [step, setStep] = useState<Step>("owner");
  const [returned, setReturned] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** The address follows the shop name until the owner writes their own. */
  const [ownAddress, setOwnAddress] = useState(false);

  const owner = useForm({ resolver: zodResolver(ownerSchema), defaultValues: { name: "", email: "", phone: "" } });
  const shop = useForm({
    resolver: zodResolver(shopSchema),
    defaultValues: { shopName: "", type: undefined as unknown as ShopType, city: "", slug: "" },
  });
  const [shopName, slug, type] = useWatch({ control: shop.control, name: ["shopName", "slug", "type"] });

  const submitOwner = owner.handleSubmit(async ({ email }) => {
    setError(null);
    const result = await requestCode();
    if (!result.ok) return setError(result.error);
    owner.setValue("email", email);
    setStep("code");
  });

  const submitShop = shop.handleSubmit(async () => {
    setError(null);
    const result = await createShop();
    if (!result.ok) return setError(result.error);
    setStep("done");
  });

  const ownerErrors = owner.formState.errors;
  const shopErrors = shop.formState.errors;

  return (
    <AuthFrame shop={{ name: shopName, slug, type }}>
      {(step === "shop" || step === "done") && <ShopBoard name={shopName} />}
      <Progress step={step} />

      {step === "owner" && (
        <>
          <StepHeading title={signup.title} focus={returned}>
            {signup.lead}
          </StepHeading>
          <GoogleSection />
          <form noValidate onSubmit={submitOwner} className="grid gap-5">
            <Field id="name" autoComplete="name" label={signup.name} error={ownerErrors.name?.message} {...owner.register("name")} />
            <Field
              id="phone"
              type="tel"
              autoComplete="tel-national"
              prefix="+91"
              label={signup.phone}
              hint={signup.phoneHint}
              error={ownerErrors.phone?.message}
              className="tabular-nums"
              {...owner.register("phone")}
            />
            <Field
              id="email"
              type="email"
              autoComplete="email"
              autoCapitalize="none"
              label={auth.email}
              hint={auth.emailHint}
              error={ownerErrors.email?.message}
              {...owner.register("email")}
            />
            <FormError message={error} />
            <SubmitButton busy={owner.formState.isSubmitting} busyLabel={auth.sending}>
              {auth.sendCode}
            </SubmitButton>
          </form>
          <TermsNote />
          <AuthSwitch text={signup.switchText} href="/login" label={auth.logIn} />
        </>
      )}

      {step === "code" && (
        <CodeStep
          email={owner.getValues("email")}
          onBack={() => {
            setReturned(true);
            setStep("owner");
          }}
          onDone={() => setStep("shop")}
        />
      )}

      {step === "shop" && (
        <>
          <StepHeading title={signup.shopTitle} focus>
            {signup.shopLead}
          </StepHeading>
          <form noValidate onSubmit={submitShop} className="mt-8 grid gap-6">
            <Field
              id="shop-name"
              autoComplete="organization"
              maxLength={60}
              label={signup.shopName}
              placeholder={signup.shopNamePlaceholder}
              error={shopErrors.shopName?.message}
              {...shop.register("shopName", {
                onChange: (event) => {
                  if (!ownAddress) shop.setValue("slug", slugify(event.target.value), { shouldValidate: shop.formState.isSubmitted });
                },
              })}
            />
            <fieldset aria-describedby={shopErrors.type ? "type-error" : undefined}>
              <legend className="font-medium">{signup.type}</legend>
              <div className="mt-2.5 flex flex-wrap gap-2">
                {SHOP_TYPES.map((value) => (
                  <ChoicePill key={value} type="radio" value={value} {...shop.register("type")}>
                    {signup.types[value]}
                  </ChoicePill>
                ))}
              </div>
              <FieldError id="type-error" message={shopErrors.type?.message} />
            </fieldset>
            <Field id="city" autoComplete="address-level2" label={signup.city} error={shopErrors.city?.message} {...shop.register("city")} />
            <Field
              id="slug"
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              maxLength={SLUG_MAX}
              label={signup.address}
              hint={
                <>
                  <span className="block break-all text-foreground">
                    {new URL(SITE.url).host}/<span className="font-semibold">{slug || "your-shop"}</span>
                  </span>
                  {signup.addressHint}
                </>
              }
              error={shopErrors.slug?.message}
              {...shop.register("slug", { onChange: (event) => setOwnAddress(event.target.value !== "") })}
            />
            <FormError message={error} />
            <SubmitButton busy={shop.formState.isSubmitting} busyLabel={signup.creating}>
              {signup.create}
            </SubmitButton>
          </form>
        </>
      )}

      {step === "done" && <PreviewDone title={`${shopName.trim()} ${signup.doneTitle}`}>{signup.doneText}</PreviewDone>}
    </AuthFrame>
  );
}
