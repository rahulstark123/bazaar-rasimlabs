import "server-only";
import { redirect } from "next/navigation";
import { cache } from "react";
import { db, isTaken } from "@/lib/server/db";
import { supabase } from "@/lib/server/supabase";
import { shopPath } from "@/lib/slug";
import { toPhone } from "@/lib/world-phone";

/** The logged-in person. `wid` is their workspace: put it in the `where` of every query, and in the data of every new row. */
export type CurrentMember = { id: number; wid: number; role: "owner" | "manager" | "staff"; name: string; email: string; phone: string | null; business: string; hasShop: boolean; /** The first shop's online address, such as /k7m2qx/sharma-store. */ address: string | null };

const select = { id: true, wid: true, role: true, name: true, email: true, phone: true, workspace: { select: { name: true, shops: { select: { code: true, slug: true }, orderBy: { createdAt: "asc" }, take: 1 } } } } as const;

/** Makes the workspace of a new owner, with its own wid. Safe to call twice: the second call changes nothing. */
export async function makeWorkspace(person: { userId: string; name: string; email: string; phone: string | null; termsAcceptedAt: Date | null }) {
  if (await db.member.findUnique({ where: { userId: person.userId }, select: { id: true } })) return;
  try {
    await db.workspace.create({ data: { members: { create: person } } });
  } catch (error) {
    // Two requests at the same moment, or a number someone else took in between.
    if (!isTaken(error)) throw error;
    if (await db.member.findUnique({ where: { userId: person.userId }, select: { id: true } })) return;
    // The same email once had a login that was removed. Its business is not given to the new login, because emails are not
    // checked yet: it is kept apart, and the email is freed. Ask Rasim Labs to join them again if it is the same owner.
    await db.$executeRawUnsafe(`update "members" m set "email" = m."email" || '#removed-' || m."id" where m."email" = $1 and not exists (select 1 from auth.users u where u.id = m."userId")`, person.email);
    await db.workspace.create({ data: { members: { create: { ...person, phone: null } } } });
  }
}

/** Null when nobody is logged in. Read once for each request. */
export const getMember = cache(async (): Promise<CurrentMember | null> => {
  const { data } = await (await supabase()).auth.getClaims();
  const claims = data?.claims;
  if (!claims?.sub || !claims.email) return null;
  const find = () => db.member.findUnique({ where: { userId: claims.sub }, select });
  let found = await find();
  if (!found) {
    // The login was made but the workspace was not, for example because the connection broke in the middle of signup.
    const typed = (claims.user_metadata ?? {}) as { name?: unknown; phone?: unknown };
    await makeWorkspace({ userId: claims.sub, email: claims.email, name: String(typed.name || claims.email).slice(0, 80), phone: typeof typed.phone === "string" ? toPhone(typed.phone) : null, termsAcceptedAt: null });
    found = await find();
  }
  if (!found) return null;
  const { workspace, ...member } = found;
  const shop = workspace.shops.at(0);
  return { ...member, business: workspace.name, hasShop: shop !== undefined, address: shop ? shopPath(shop) : null };
});

/** For every page and action of the owner app. Sends others to log in, and new owners to name their shop. */
export async function requireMember(): Promise<CurrentMember> {
  const member = await getMember();
  if (!member) redirect("/login");
  if (!member.hasShop) redirect("/signup/shop");
  return member;
}
