"use client";

import { createContext, useContext, type ReactNode } from "react";
import type { CurrentMember } from "@/lib/server/member";

const MemberContext = createContext<CurrentMember | null>(null);

/** Who is logged in, for showing only. The server finds the wid itself and never trusts this copy. */
export const MemberProvider = ({ member, children }: { member: CurrentMember; children: ReactNode }) => <MemberContext value={member}>{children}</MemberContext>;

export function useMember(): CurrentMember {
  const member = useContext(MemberContext);
  if (!member) throw new Error("useMember needs MemberProvider");
  return member;
}
