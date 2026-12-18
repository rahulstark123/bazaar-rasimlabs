import { z } from "zod";
import { appText } from "@/data/content";
import { phoneSchema } from "@/lib/phone-schema";
import { parseRupees } from "@/lib/money";

const { errors } = appText;
const text = (max: number) => z.string().trim().max(max, errors.tooLong);
const money = (empty: string) =>
  z.string().transform((value, ctx) => {
    const paise = parseRupees(value.trim() || empty);
    if (paise !== null) return paise;
    ctx.addIssue({ code: "custom", message: errors.money });
    return z.NEVER;
  });

export const customerSchema = z
  .object({ name: text(80).min(1, errors.customerName), phone: z.union([z.literal(""), phoneSchema]), address: text(160), note: text(200), opening: money("0"), side: z.enum(["owes", "ahead"]) })
  .transform(({ side, opening, ...customer }) => ({ ...customer, opening: side === "ahead" ? -opening : opening }));

export const takeSchema = z.object({ amount: money("").refine((amount) => amount > 0, errors.money), mode: z.enum(["cash", "upi"]), note: text(100) });
