import { z } from "zod";
import { content } from "@/data/content";
import { isReservedSlug, isSlug } from "@/lib/slug";

const { errors } = content.auth;

export const SHOP_TYPES = ["kirana", "stationery", "clothing", "electronics", "hardware", "gifts", "other"] as const satisfies (keyof typeof content.auth.signup.types)[];
export type ShopType = (typeof SHOP_TYPES)[number];

const email = z.string().trim().toLowerCase().pipe(z.email(errors.email).max(254, errors.email));

/** Accepts 98765 43210, 098765 43210 and +91 98765 43210. Gives +919876543210. */
export const phoneSchema = z
  .string()
  .transform((value) => value.replace(/[\s()-]/g, "").replace(/^(?:\+?91(?=\d{10}$)|0(?=\d{10}$))/, ""))
  .pipe(z.string().regex(/^[6-9]\d{9}$/, errors.phone))
  .transform((value) => `+91${value}`);

export const emailSchema = z.object({ email });
export const codeSchema = z.object({ code: z.string().regex(/^\d{6}$/, errors.code) });
export const ownerSchema = z.object({ name: z.string().trim().min(1, errors.name).max(80, errors.name), email, phone: phoneSchema });
export const shopSchema = z.object({
  shopName: z.string().trim().min(2, errors.shopName).max(60, errors.shopName),
  type: z.enum(SHOP_TYPES, errors.type),
  city: z.string().trim().min(2, errors.city).max(60, errors.city),
  slug: z
    .string()
    .trim()
    .refine(isSlug, errors.slug)
    .refine((value) => !isReservedSlug(value), errors.slugReserved),
});
