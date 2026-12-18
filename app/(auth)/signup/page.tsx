import type { Metadata } from "next";
import { SignupFlow } from "@/components/auth/signup-flow";
import { content } from "@/data/content";
import { DIAL_COUNTRIES } from "@/lib/server/places";

export const metadata: Metadata = {
  title: content.auth.signup.metaTitle,
  description: content.auth.signup.lead,
  alternates: { canonical: "/signup" },
  robots: { index: false },
};

export default function SignupPage() {
  return <SignupFlow countries={DIAL_COUNTRIES} />;
}
