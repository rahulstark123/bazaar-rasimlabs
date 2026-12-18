import { z } from "zod";
import { appText } from "@/data/content";
import { FOODS, MAX_FACTS, STOCK_KINDS, TAGS } from "@/lib/inventory/model";
import { allowsDecimals, parseQuantity, UNITS } from "@/lib/inventory/quantity";
import { parseRupees } from "@/lib/money";
import { phoneSchema } from "@/lib/phone-schema";

const { errors } = appText;
export const GST_RATES = ["0", "5", "18", "40"] as const;

const text = (max: number) => z.string().trim().max(max, errors.tooLong);
const rupees = z.string().transform((value, ctx) => {
  const paise = parseRupees(value);
  if (paise !== null) return paise;
  ctx.addIssue({ code: "custom", message: errors.money });
  return z.NEVER;
});
const optionalRupees = z.union([z.literal("").transform(() => null), rupees]);
const quantity = z.string().transform((value, ctx) => {
  const parsed = parseQuantity(value || "0");
  if (parsed !== null) return parsed;
  ctx.addIssue({ code: "custom", message: errors.quantity });
  return z.NEVER;
});

export const productSchema = z
  .object({
    name: text(100).min(1, errors.productName),
    unit: z.enum(UNITS),
    category: text(40),
    brand: text(40),
    gst: z.enum(GST_RATES),
    hsn: z.string().trim().regex(/^(\d{4}|\d{6}|\d{8})?$/, errors.hsn),
    lowAt: quantity,
    batch: text(40),
    expiry: z.string(),
    about: z.object({
      description: text(1000),
      facts: z
        .array(z.object({ label: text(40), value: text(120) }).refine(({ label, value }) => label || !value, { message: errors.factName, path: ["label"] }))
        .max(MAX_FACTS)
        // A suggested line that was left empty is simply not kept.
        .transform((facts) => facts.filter((fact) => fact.value)),
      food: z.enum(FOODS),
      tag: z.enum(TAGS),
      searchWords: text(120),
    }),
    variants: z
      .array(
        z.object({
          id: z.string().optional(),
          label: text(40),
          price: rupees,
          mrp: optionalRupees,
          cost: optionalRupees,
          sku: text(40),
          barcode: text(40),
          opening: quantity,
        }),
      )
      .min(1),
  })
  .superRefine((product, ctx) => {
    const issue = (message: string, ...path: (string | number)[]) => ctx.addIssue({ code: "custom", message, path });
    const whole = !allowsDecimals(product.unit);
    if (whole && product.lowAt % 1000) issue(errors.wholeOnly, "lowAt");
    const labels = new Set<string>();
    product.variants.forEach((variant, index) => {
      if (variant.mrp !== null && variant.price > variant.mrp) issue(errors.aboveMrp, "variants", index, "price");
      if (whole && variant.opening % 1000) issue(errors.wholeOnly, "variants", index, "opening");
      if (product.variants.length === 1) return;
      const label = variant.label.toLowerCase();
      if (!label) issue(errors.variantLabel, "variants", index, "label");
      else if (labels.has(label)) issue(errors.variantTwice, "variants", index, "label");
      labels.add(label);
    });
  });

export const stockSchema = z.object({
  shopId: z.string().min(1, errors.chooseShop),
  variantId: z.string().min(1, errors.chooseProduct),
  kind: z.enum(STOCK_KINDS),
  quantity: z.string().min(1, errors.quantity).pipe(quantity),
  reason: text(120).min(1, errors.reason),
});

export const shopSchema = z.object({ name: text(60).min(2, errors.shopName), city: text(60).min(2, errors.city) });

export const memberSchema = z.object({
  name: text(80).min(1, errors.memberName),
  phone: phoneSchema,
  role: z.enum(["manager", "staff"]),
  shopIds: z.array(z.string()).min(1, errors.memberShops),
  seesCost: z.boolean(),
});
