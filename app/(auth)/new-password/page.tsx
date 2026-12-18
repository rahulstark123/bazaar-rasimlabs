import type { Metadata } from "next";
import { NewPassword } from "@/components/auth/reset-flow";
import { content } from "@/data/content";

export const metadata: Metadata = { title: content.auth.reset.newTitle, robots: { index: false } };

export default function Page() {
  return <NewPassword />;
}
