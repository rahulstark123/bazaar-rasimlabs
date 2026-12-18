import { z } from "zod";
import { appText, shopText } from "@/data/content";
import { phoneSchema } from "@/lib/phone-schema";
import { parseRupees } from "@/lib/money";
import { isSlug } from "@/lib/slug";

const { errors } = appText;
const { errors: problems } = shopText;
const text = (max: number) => z.string().trim().max(max, errors.tooLong);
const money = z.string().transform((value, ctx) => {
  const paise = parseRupees(value || "0");
  if (paise !== null) return paise;
  ctx.addIssue({ code: "custom", message: errors.money });
  return z.NEVER;
});

export const onlineSchema = z
  .object({
    slug: z.string().trim().toLowerCase().refine(isSlug, errors.slug),
    tagline: text(80),
    hours: text(60),
    address: text(160),
    phone: z.union([z.literal(""), phoneSchema]),
    pickup: z.boolean(),
    delivery: z.boolean(),
    area: text(100),
    fee: money,
    freeFrom: money,
    minimum: money,
  })
  .refine(({ pickup, delivery }) => pickup || delivery, { message: errors.noWay, path: ["pickup"] })
  .transform((form) => ({ ...form, freeFrom: form.freeFrom || null }));

export const checkoutSchema = z
  .object({
    way: z.enum(["pickup", "delivery"]),
    name: z.string().trim().min(1, problems.name).max(80, errors.tooLong),
    phone: phoneSchema,
    address: text(200),
    note: text(200),
    payment: z.enum(["cash", "upi"]),
  })
  .refine(({ way, address }) => way === "pickup" || address.length >= 8, { message: problems.address, path: ["address"] });
