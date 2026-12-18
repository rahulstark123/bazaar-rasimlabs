"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { content } from "@/data/content";
import { emailSchema, loginSchema, newPasswordSchema, ownerSchema, shopSchema } from "@/lib/auth-schema";
import { tooManyTries } from "@/lib/server/brake";
import { db, isTaken } from "@/lib/server/db";
import { getMember, makeWorkspace } from "@/lib/server/member";
import { statesOf } from "@/lib/server/places";
import { supabase } from "@/lib/server/supabase";
import { SITE } from "@/lib/site";
import { newShopCode } from "@/lib/slug";

/** `field` is the box the message belongs to. Without it, the message is about the whole form. */
export type Result<Field extends string = never> = { ok: true } | { ok: false; error: string; field?: Field };

const { errors } = content.auth;

/** Where links in emails come back to. Supabase also keeps its own list of allowed addresses. */
async function backTo(next: string) {
  const host = (await headers()).get("host");
  const origin = process.env.NODE_ENV === "production" ? SITE.url : `http://${host}`;
  return `${origin}/auth/callback?next=${next}`;
}

/** Turns Supabase's problem into words. The details stay in the server log, without the person's data. */
function wordsFor(error: { code?: string; status?: number }): string {
  switch (error.code) {
    case "over_email_send_rate_limit":
      return errors.tooManyEmails;
    case "over_request_rate_limit":
      return errors.tooManyTries;
    case "email_address_invalid":
      return errors.email;
    case "email_address_not_authorized":
      return errors.emailNotSent;
    case "weak_password":
      return errors.passwordEasy;
    case "same_password":
      return errors.passwordOld;
    default:
      console.error("Supabase login problem:", error.code ?? "no code", error.status ?? "");
      return errors.server;
  }
}

/** Makes the login and the workspace. The wid is made by the database here. `checkEmail` means a link was sent and must be opened first. */
export async function createAccount(input: unknown): Promise<{ ok: true; checkEmail: boolean } | { ok: false; error: string; field?: "email" | "phone" }> {
  const parsed = ownerSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: errors.server };
  const { name, email, phone, password } = parsed.data;
  try {
    if (await db.member.findUnique({ where: { phone }, select: { id: true } })) return { ok: false, field: "phone", error: errors.phoneTaken };
    const { data, error } = await (await supabase()).auth.signUp({ email, password, options: { data: { name, phone }, emailRedirectTo: await backTo("/signup/shop") } });
    if (error?.code === "user_already_exists" || error?.code === "email_exists") return { ok: false, field: "email", error: errors.emailTaken };
    if (error) return { ok: false, error: wordsFor(error) };
    // With email confirmation on, Supabase hides that the email is used by giving a user without identities.
    if (!data.user || data.user.identities?.length === 0) return { ok: false, field: "email", error: errors.emailTaken };
    await makeWorkspace({ userId: data.user.id, name, email, phone, termsAcceptedAt: new Date() });
    return { ok: true, checkEmail: data.session === null };
  } catch (error) {
    console.error("Signup failed:", error instanceof Error ? error.name : "unknown");
    return { ok: false, error: errors.server };
  }
}

/** Chances that a new code is already used are tiny, so a few tries are plenty. */
const CODE_TRIES = 5;
class ShopThere extends Error {}

/** The first shop, with its own code for the online address. It also names the business. */
export async function createShop(input: unknown): Promise<Result> {
  const parsed = shopSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: errors.server };
  try {
    const member = await getMember();
    if (!member || member.role !== "owner") return { ok: false, error: errors.logInFirst };
    if (member.hasShop) return { ok: true };
    const { wid } = member;
    const { shopName, ...place } = parsed.data;
    if (!statesOf(place.country)?.includes(place.state)) return { ok: false, error: errors.state };
    for (let left = CODE_TRIES; ; left--) {
      try {
        await db.$transaction(async (tx) => {
          // The row stays locked until the end, so pressing the button twice makes one shop.
          const { nextId } = await tx.workspace.update({ where: { wid }, data: { name: shopName, nextId: { increment: 1 }, version: { increment: 1 } }, select: { nextId: true } });
          if (await tx.shop.findFirst({ where: { wid }, select: { id: true } })) throw new ShopThere();
          await tx.shop.create({ data: { ...place, wid, id: `h${nextId - 1}`, name: shopName, code: newShopCode() } });
        });
        return { ok: true };
      } catch (error) {
        if (error instanceof ShopThere) return { ok: true };
        if (!isTaken(error) || left === 1) throw error;
      }
    }
  } catch (error) {
    console.error("Making a shop failed:", error instanceof Error ? error.name : "unknown");
    return { ok: false, error: errors.server };
  }
}

/** Accepts the email or the mobile number. A wrong one and a wrong password give the same message, so nobody can find out who has an account. */
export async function logIn(input: unknown): Promise<Result> {
  const parsed = loginSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: errors.wrongLogin };
  const { account, password } = parsed.data;
  if (tooManyTries(`login:${account}`, 10)) return { ok: false, error: errors.tooManyTries };
  try {
    const email = account.startsWith("+") ? (await db.member.findUnique({ where: { phone: account }, select: { email: true } }))?.email : account;
    if (!email) return { ok: false, error: errors.wrongLogin };
    const { error } = await (await supabase()).auth.signInWithPassword({ email, password });
    if (!error) return { ok: true };
    if (error.code === "invalid_credentials") return { ok: false, error: errors.wrongLogin };
    if (error.code === "email_not_confirmed") return { ok: false, error: errors.confirmFirst };
    return { ok: false, error: wordsFor(error) };
  } catch (error) {
    console.error("Login failed:", error instanceof Error ? error.name : "unknown");
    return { ok: false, error: errors.server };
  }
}

/** Sends the link for a new password. It says the same for an email without an account. */
export async function sendReset(input: unknown): Promise<Result> {
  const parsed = emailSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: errors.email };
  if (tooManyTries(`reset:${parsed.data.email}`, 3)) return { ok: false, error: errors.tooManyEmails };
  const { error } = await (await supabase()).auth.resetPasswordForEmail(parsed.data.email, { redirectTo: await backTo("/new-password") });
  return error ? { ok: false, error: wordsFor(error) } : { ok: true };
}

/** After the link from the email, which logs the person in. Other phones and computers are logged out. */
export async function changePassword(input: unknown): Promise<Result> {
  const parsed = newPasswordSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: errors.server };
  const { auth } = await supabase();
  const { error } = await auth.updateUser({ password: parsed.data.password });
  if (error) return { ok: false, error: error.status === 401 || error.status === 403 || error.name === "AuthSessionMissingError" ? errors.oldLink : wordsFor(error) };
  await auth.signOut({ scope: "others" });
  return { ok: true };
}

export async function logOut() {
  await (await supabase()).auth.signOut({ scope: "local" });
  redirect("/login");
}
