import { z } from "zod";
import { ACCOUNT_NUMBER, IFSC, UPI_ID } from "@/lib/payments-schema";
import { appText } from "@/data/content";
import { phoneSchema } from "@/lib/phone-schema";
import { isGstin } from "@/lib/gstin";
import { GST_MODES, PAY_MODES, type BillLineInput } from "@/lib/inventory/purchases";
import { ONE, parseQuantity } from "@/lib/inventory/quantity";
import { dayKey } from "@/lib/inventory/time";
import { parseRupees } from "@/lib/money";

const { errors } = appText;
const text = (max: number) => z.string().trim().max(max, errors.tooLong);
/** Reads typed text with `read`. An empty field counts as nothing. */
const number = (read: (value: string) => number | null, message: string) =>
  z.string().transform((value, ctx) => {
    const parsed = read(value.trim() || "0");
    if (parsed !== null) return parsed;
    ctx.addIssue({ code: "custom", message });
    return z.NEVER;
  });
const money = number(parseRupees, errors.money);
const quantity = number(parseQuantity, errors.quantity);
/** "2.5" percent becomes 250. */
const readPercent = (value: string) => {
  const hundredths = parseRupees(value);
  return hundredths !== null && hundredths <= 10_000 ? hundredths : null;
};
const date = z.iso.date(errors.date);
// The server does not know the owner's zone, so it allows the date in the zone that is furthest ahead (UTC+14).
const today = () => (typeof window === "undefined" ? new Date(Date.now() + 14 * 3_600_000).toISOString().slice(0, 10) : dayKey(Date.now()));
const pastDate = date.refine((value) => value <= today(), errors.futureDate);

export const TERM_DAYS = ["0", "7", "15", "30", "45", "60"] as const;

export const vendorSchema = z
  .object({
    name: text(100).min(1, errors.vendorName),
    contact: text(80),
    phone: z.union([z.literal(""), phoneSchema]),
    gstin: z.string().trim().toUpperCase().refine((value) => !value || isGstin(value), errors.gstin),
    address: text(200),
    city: text(60),
    productIds: z.array(z.string()),
    termDays: z.enum(TERM_DAYS),
    opening: money,
    openingSide: z.enum(["owe", "advance"]),
    upi: z.string().trim().refine((value) => !value || UPI_ID.test(value), errors.upi),
    account: z.string().trim().refine((value) => !value || ACCOUNT_NUMBER.test(value), errors.account),
    ifsc: z.string().trim().toUpperCase().refine((value) => !value || IFSC.test(value), errors.ifsc),
    note: text(300),
  })
  .superRefine(({ account, ifsc }, ctx) => {
    if (Boolean(account) !== Boolean(ifsc)) ctx.addIssue({ code: "custom", message: errors.bankBoth, path: [account ? "ifsc" : "account"] });
  })
  .transform(({ termDays, opening, openingSide, ...vendor }) => ({ ...vendor, termDays: Number(termDays), opening: openingSide === "owe" ? opening : -opening }));

export type PurchaseMode = "order" | "bill" | "return";
export const BILL_GST = ["0", "5", "18", "40"] as const;

/** Orders, bills and returns share one form. `isWhole` says whether an item is sold in whole units only. */
export const purchaseSchema = (mode: PurchaseMode, isWhole: (variantId: string) => boolean) =>
  z
    .object({
      vendorId: z.string().min(1, errors.chooseVendor),
      shopId: z.string().min(1, errors.chooseShop),
      number: text(40),
      date: mode === "order" ? z.string() : pastDate,
      /** When goods are expected, or when the bill must be paid. */
      due: mode === "order" ? z.union([z.literal(""), date]) : date,
      gstMode: z.enum(GST_MODES),
      withItems: z.boolean(),
      amount: money,
      lines: z.array(z.object({ variantId: z.string(), quantity, free: quantity, rate: money, discount: number(readPercent, errors.percent), gst: z.enum(BILL_GST).transform(Number) })),
      charges: money,
      discount: money,
      round: z.boolean(),
      updateCost: z.boolean(),
      paid: money,
      payMode: z.enum(PAY_MODES),
      note: text(300),
    })
    .superRefine((form, ctx) => {
      const issue = (message: string, ...path: (string | number)[]) => ctx.addIssue({ code: "custom", message, path });
      if (mode === "bill" && form.due < form.date) issue(errors.dueBefore, "due");
      if (!form.withItems) {
        if (form.amount === 0) issue(errors.money, "amount");
        return;
      }
      if (form.lines.length === 0) issue(errors.noItems, "lines");
      form.lines.forEach((line, index) => {
        if (line.quantity === 0) issue(errors.badQuantity, "lines", index, "quantity");
        if (isWhole(line.variantId)) {
          if (line.quantity % ONE) issue(errors.wholeOnly, "lines", index, "quantity");
          if (line.free % ONE) issue(errors.wholeOnly, "lines", index, "free");
        }
        if (mode !== "order" && line.rate === 0) issue(errors.money, "lines", index, "rate");
      });
    });

export type PurchaseValues = z.input<ReturnType<typeof purchaseSchema>>;
export type PurchaseLineValues = PurchaseValues["lines"][number];

/** Reads a line while it is still being typed. Anything unreadable counts as zero, so totals can be shown at once. */
export const readLine = (line: PurchaseLineValues): BillLineInput => ({
  variantId: line.variantId,
  quantity: parseQuantity(line.quantity) ?? 0,
  free: parseQuantity(line.free) ?? 0,
  rate: parseRupees(line.rate) ?? 0,
  discount: readPercent(line.discount) ?? 0,
  gst: Number(line.gst),
});

export const paymentSchema = z.object({
  amount: money.refine((value) => value > 0, errors.badAmount),
  mode: z.enum(PAY_MODES),
  date: pastDate,
  reference: text(60),
});

export const reasonSchema = text(120).min(1, errors.cancelReason);
