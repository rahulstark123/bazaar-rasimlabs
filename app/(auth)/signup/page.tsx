import type { Metadata } from "next";
import { SignupFlow } from "@/components/auth/signup-flow";
import { content } from "@/data/content";

export const metadata: Metadata = {
  title: content.auth.signup.metaTitle,
  description: content.auth.signup.lead,
  alternates: { canonical: "/signup" },
  robots: { index: false },
};

export default function SignupPage() {
  return <SignupFlow />;
}
