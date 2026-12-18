import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { AuthFrame } from "@/components/auth/auth-frame";
import { StepHeading } from "@/components/auth/auth-ui";
import { ShopStep } from "@/components/auth/signup-flow";
import { content } from "@/data/content";
import { getMember } from "@/lib/server/member";
import { COUNTRIES, statesOf } from "@/lib/server/places";
import { HOME_COUNTRY, countryOfPhone } from "@/lib/world-phone";

const { signup } = content.auth;

export const metadata: Metadata = { title: signup.shopTitle, robots: { index: false } };

async function NewShop() {
  await connection();
  const member = await getMember();
  if (!member) redirect("/login");
  if (member.hasShop) redirect("/dashboard");
  // Most people's shop is in the country of their number.
  const guess = countryOfPhone(member.phone);
  const country = statesOf(guess) ? guess : HOME_COUNTRY;
  return <ShopStep countries={COUNTRIES} startCountry={country} />;
}

const Waiting = () => (
  <AuthFrame shop={{ name: "", slug: "" }}>
    <StepHeading title={signup.shopTitle}>{signup.shopLead}</StepHeading>
  </AuthFrame>
);

export default function Page() {
  return (
    <Suspense fallback={<Waiting />}>
      <NewShop />
    </Suspense>
  );
}
