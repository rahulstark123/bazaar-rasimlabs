import { z } from "zod";
import { content } from "@/data/content";
import { isSlug } from "@/lib/slug";
import { HOME_COUNTRY, toPhone } from "@/lib/world-phone";

const { errors } = content.auth;

export const SHOP_TYPES = ["kirana", "stationery", "clothing", "electronics", "hardware", "gifts", "other"] as const satisfies (keyof typeof content.auth.signup.types)[];
export type ShopType = (typeof SHOP_TYPES)[number];

const email = z.string().trim().toLowerCase().pipe(z.email(errors.email).max(254, errors.email));

/** Length matters most, so there is no rule about signs or capitals. 72 is the most that common password hashing reads. */
const EASY = /^(?:(.)\1+|0?123456789?0?|87654321|password\d*|qwerty\w*|abcd?1234\d*)$/i;
const password = z
  .string()
  .min(8, errors.password)
  .refine((value) => new TextEncoder().encode(value).length <= 72, errors.passwordLong)
  .refine((value) => !EASY.test(value), errors.passwordEasy);
const pair = { password, confirm: z.string().min(1, errors.confirm) };
const typedPair = z.object({ password: z.string(), confirm: z.string().min(1) });
/** Compared even while other fields are wrong, so all problems show at once. */
const isSame = (value: { password: string; confirm: string }) => value.password === value.confirm;
const sameRule = { path: ["confirm"], error: errors.confirmSame, when: ({ value }: { value: unknown }) => typedPair.safeParse(value).success };

export const newPasswordSchema = z.object(pair).refine(isSame, sameRule);
export const emailSchema = z.object({ email });
/** Gives an email in small letters or a phone number like +919876543210. The password is not judged here, only compared. */
const account = z.string().transform((value, ctx) => {
  const phone = toPhone(value);
  if (phone) return phone;
  const read = email.safeParse(value);
  if (read.success) return read.data;
  ctx.addIssue({ code: "custom", message: errors.account });
  return z.NEVER;
});
export const loginSchema = z.object({ account, password: z.string().min(1, errors.passwordMissing).max(200, errors.wrongLogin) });

const typedPhone = z.object({ phone: z.string(), country: z.string() });
export const ownerSchema = z
  .object({
    name: z.string().trim().min(1, errors.name).max(80, errors.name),
    email,
    /** The country of the phone number, such as IN. */
    country: z.string().length(2),
    phone: z.string().max(40, errors.phone),
    ...pair,
    terms: z.boolean().refine(Boolean, errors.terms),
  })
  .refine(isSame, sameRule)
  .refine(({ phone, country }) => toPhone(phone, country) !== null, {
    path: ["phone"],
    error: ({ input }) => ((input as { country: string }).country === HOME_COUNTRY ? errors.phone : errors.phoneAbroad),
    when: ({ value }) => typedPhone.safeParse(value).success,
  })
  .refine((value) => value.password.toLowerCase() !== value.email && value.password.replace(/\D/g, "").slice(-10) !== value.phone.replace(/\D/g, "").slice(-10), { path: ["password"], error: errors.passwordSame })
  .transform(({ country, phone, ...rest }) => ({ ...rest, phone: toPhone(phone, country)! }));

const typedType = z.object({ type: z.string(), otherType: z.string() });
export const shopSchema = z
  .object({
    shopName: z.string().trim().min(2, errors.shopName).max(60, errors.shopName),
    type: z.enum(SHOP_TYPES, errors.type),
    otherType: z.string().trim().max(60, errors.otherType),
    country: z.string().regex(/^[A-Z]{2}$/, errors.country),
    state: z.string().min(1, errors.state).max(100, errors.state),
    city: z.string().trim().min(2, errors.city).max(60, errors.city),
    slug: z.string().trim().refine(isSlug, errors.slug),
  })
  .refine(({ type, otherType }) => type !== "other" || otherType.trim().length >= 2, { path: ["otherType"], error: errors.otherType, when: ({ value }) => typedType.safeParse(value).success })
  .transform((shop) => ({ ...shop, otherType: shop.type === "other" ? shop.otherType : null }));
