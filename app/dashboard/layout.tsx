import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense, type ReactNode } from "react";
import { AppFrame, Opening } from "@/components/app/app-frame";
import { MemberProvider } from "@/components/app/member";
import { readBusiness } from "@/lib/server/business";
import { requireMember } from "@/lib/server/member";

export const metadata: Metadata = { robots: { index: false } };

/** Nothing of the owner app is sent before the login is checked. */
async function ForMembers({ children }: { children: ReactNode }) {
  // The check compares the login with the time now, so it waits for a real visit.
  await connection();
  const member = await requireMember();
  return (
    <MemberProvider member={member}>
      <AppFrame business={await readBusiness(member.wid)}>{children}</AppFrame>
    </MemberProvider>
  );
}

export default function DashboardLayout({ children }: LayoutProps<"/dashboard">) {
  return (
    <Suspense fallback={<Opening />}>
      <ForMembers>{children}</ForMembers>
    </Suspense>
  );
}
