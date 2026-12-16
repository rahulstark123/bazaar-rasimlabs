import type { Metadata } from "next";
import { LoginFlow } from "@/components/auth/login-flow";
import { content } from "@/data/content";

export const metadata: Metadata = {
  title: content.auth.logIn,
  description: content.auth.login.lead,
  alternates: { canonical: "/login" },
  robots: { index: false },
};

export default function LoginPage() {
  return <LoginFlow />;
}
