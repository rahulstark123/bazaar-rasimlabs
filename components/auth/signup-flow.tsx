"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useWatch } from "react-hook-form";
import { createAccount, createShop } from "@/app/(auth)/actions";
import { AuthFrame, ShopBoard } from "@/components/auth/auth-frame";
import { AuthSwitch, GoogleSection, StepHeading, SubmitButton, TermsCheck } from "@/components/auth/auth-ui";
import { ComboField } from "@/components/ui/combo-field";
import { ChoicePill, Field, FieldError, FormError, PasswordField, PhoneField, SelectField } from "@/components/ui/field";
import { content } from "@/data/content";
import { SHOP_TYPES, ownerSchema, shopSchema, type ShopType } from "@/lib/auth-schema";
import { openApp } from "@/lib/open-app";
import { SITE } from "@/lib/site";
import { SLUG_MAX, slugify } from "@/lib/slug";
import type { Country, DialCountry } from "@/lib/server/places";
import { cn } from "@/lib/utils";
import { HOME_COUNTRY } from "@/lib/world-phone";

const { auth } = content;
const { signup } = auth;
const STEPS = 2;
/** A state with its cities, as in public/places. */
type Place = [state: string, cities: string[]];
const offline = () => ({ ok: false as const, error: auth.errors.offline, field: undefined });

function Progress({ step }: { step: number }) {
  return (
    <div className="mb-8">
      <p className="text-sm tabular-nums text-muted-foreground">
        {signup.step} {step} {signup.of} {STEPS}
      </p>
      <div aria-hidden="true" className="mt-2 flex gap-1.5">
        {Array.from({ length: STEPS }, (_, index) => (
          <span key={index} className={cn("h-1 flex-1 rounded-full", index < step ? "bg-brand" : "bg-foreground/15")} />
        ))}
      </div>
    </div>
  );
}

/** First step: the owner's login. The server makes the workspace with it. */
export function SignupFlow({ countries }: { countries: DialCountry[] }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const owner = useForm({ resolver: zodResolver(ownerSchema), defaultValues: { name: "", country: HOME_COUNTRY, phone: "", email: "", password: "", confirm: "", terms: false } });
  const country = useWatch({ control: owner.control, name: "country" });
  const ownerErrors = owner.formState.errors;

  const submitOwner = owner.handleSubmit(async (values) => {
    setError(null);
    // What was typed, not what the rules made of it: the server applies the same rules again.
    const result = await createAccount(owner.getValues()).catch(offline);
    if (!result.ok) {
      if (result.field) owner.setError(result.field, { message: result.error }, { shouldFocus: true });
      else setError(result.error);
      return;
    }
    // The password is not needed after this, so it does not stay in memory.
    owner.reset();
    if (result.checkEmail) setSentTo(values.email);
    else router.push("/signup/shop");
  });

  if (sentTo) {
    return (
      <AuthFrame shop={{ name: "", slug: "" }}>
        <StepHeading title={auth.checkEmail.title} focus>
          {auth.checkEmail.lead} <span className="wrap-anywhere font-semibold text-foreground">{sentTo}</span>. {auth.checkEmail.spam}
        </StepHeading>
        <AuthSwitch text={auth.checkEmail.opened} href="/login" label={auth.logIn} />
      </AuthFrame>
    );
  }
  return (
    <AuthFrame shop={{ name: "", slug: "" }}>
      <Progress step={1} />
      <StepHeading title={signup.title}>{signup.lead}</StepHeading>
      {/* "post" keeps the password out of the address bar if the button is pressed before the page is ready. */}
      <form noValidate method="post" onSubmit={submitOwner} className="mt-8 grid gap-5">
        <Field id="name" autoComplete="name" label={signup.name} error={ownerErrors.name?.message} {...owner.register("name")} />
        <PhoneField
          id="phone"
          autoComplete="tel-national"
          countries={countries}
          country={country}
          select={owner.register("country", { deps: owner.formState.isSubmitted ? ["phone"] : [] })}
          selectLabel={signup.dial}
          label={signup.phone}
          hint={signup.phoneHint}
          error={ownerErrors.phone?.message}
          {...owner.register("phone")}
        />
        <Field
          id="email"
          type="email"
          autoComplete="email"
          autoCapitalize="none"
          label={auth.email}
          error={ownerErrors.email?.message}
          {...owner.register("email")}
        />
        <PasswordField
          id="password"
          autoComplete="new-password"
          label={auth.password}
          hint={auth.passwordHint}
          error={ownerErrors.password?.message}
          {...owner.register("password", { deps: owner.formState.isSubmitted ? ["confirm"] : [] })}
        />
        <PasswordField id="confirm" autoComplete="new-password" label={auth.confirm} error={ownerErrors.confirm?.message} {...owner.register("confirm")} />
        <TermsCheck error={ownerErrors.terms?.message} {...owner.register("terms", { onChange: () => owner.clearErrors("terms") })} />
        <FormError message={error} />
        <SubmitButton busy={owner.formState.isSubmitting} busyLabel={signup.checking}>
          {signup.next}
        </SubmitButton>
      </form>
      <GoogleSection allowed={() => owner.trigger("terms", { shouldFocus: true })} />
      <AuthSwitch text={signup.switchText} href="/login" label={auth.logIn} />
    </AuthFrame>
  );
}

/** Second step, after logging in: the first shop. */
export function ShopStep({ countries, startCountry }: { countries: Country[]; startCountry: string }) {
  const [error, setError] = useState<string | null>(null);
  /** The address follows the shop name until the owner writes their own. */
  const [ownAddress, setOwnAddress] = useState(false);
  const shop = useForm({
    resolver: zodResolver(shopSchema),
    defaultValues: { shopName: "", type: undefined as unknown as ShopType, otherType: "", country: startCountry, state: "", city: "", slug: "" },
  });
  const [shopName, slug, type, country, state, city] = useWatch({ control: shop.control, name: ["shopName", "slug", "type", "country", "state", "city"] });
  const shopErrors = shop.formState.errors;

  /** The states and cities of one country. They load when it is chosen. */
  const [places, setPlaces] = useState<{ country: string; list: Place[] | null }>();
  useEffect(() => {
    let wanted = true;
    fetch(`/places/${country}.json`)
      .then((response) => (response.ok ? (response.json() as Promise<Place[]>) : null))
      .catch(() => null)
      .then((list) => wanted && setPlaces({ country, list }));
    return () => {
      wanted = false;
    };
  }, [country]);
  const loaded = places?.country === country;
  const list = loaded ? places.list : [];
  const cities = list?.find(([name]) => name === state)?.[1] ?? [];

  function clear(...fields: ("state" | "city")[]) {
    for (const field of fields) shop.setValue(field, "");
    shop.clearErrors(fields);
  }

  const submitShop = shop.handleSubmit(async () => {
    setError(null);
    const result = await createShop(shop.getValues()).catch(offline);
    if (result.ok) openApp();
    else setError(result.error);
  });

  return (
    <AuthFrame shop={{ name: shopName, slug, type }}>
      <ShopBoard name={shopName} />
      <Progress step={2} />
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
        {type === "other" && <Field id="other-type" autoFocus autoComplete="off" maxLength={60} label={signup.otherType} placeholder={signup.otherTypePlaceholder} error={shopErrors.otherType?.message} {...shop.register("otherType")} />}
        <div className="grid gap-5 sm:grid-cols-2">
          <SelectField id="country" autoComplete="country" label={signup.country} error={shopErrors.country?.message} {...shop.register("country", { onChange: () => clear("state", "city") })}>
            {countries.map(({ code, name }) => (
              <option key={code} value={code}>
                {name}
              </option>
            ))}
          </SelectField>
          <SelectField id="state" autoComplete="address-level1" aria-busy={!loaded} label={signup.state} error={list ? shopErrors.state?.message : auth.errors.states} {...shop.register("state", { onChange: () => clear("city") })}>
            <option value="">{loaded ? signup.chooseState : signup.loadingStates}</option>
            {list?.map(([name]) => (
              <option key={name}>{name}</option>
            ))}
          </SelectField>
        </div>
        <ComboField
          id="city"
          name="city"
          label={signup.city}
          hint={signup.cityHint}
          error={shopErrors.city?.message}
          value={city}
          onChange={(value) => shop.setValue("city", value, { shouldDirty: true, shouldValidate: shop.formState.isSubmitted })}
          options={cities}
          none={state ? signup.cityNone : signup.stateFirst}
        />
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
                {new URL(SITE.url).host}/{auth.codePlace}/<span className="font-semibold">{slug || "your-shop"}</span>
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
    </AuthFrame>
  );
}
