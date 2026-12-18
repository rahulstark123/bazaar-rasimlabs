import { z } from "zod";
import { appText } from "@/data/content";

const { errors } = appText;
export const UPI_ID = /^[\w.-]{2,}@[a-z][a-z0-9]+$/i;
export const ACCOUNT_NUMBER = /^\d{9,18}$/;
export const IFSC = /^[A-Z]{4}0[A-Z0-9]{6}$/;

export const payAccountSchema = z
  .object({
    /** Make a QR code from the UPI ID, or use the owner's photo of one. */
    qr: z.enum(["make", "photo"]),
    name: z.string().trim().min(1, errors.payName).max(60, errors.tooLong),
    upi: z.string().trim(),
    photo: z.string().nullable(),
    every: z.boolean(),
    shopIds: z.array(z.string()),
  })
  .superRefine(({ qr, upi, photo, every, shopIds }, ctx) => {
    const problem = (path: string, message: string) => ctx.addIssue({ code: "custom", path: [path], message });
    if ((qr === "make" || upi) && !UPI_ID.test(upi)) problem("upi", errors.upi);
    if (qr === "photo" && !photo) problem("photo", errors.qrPhoto);
    if (!every && shopIds.length === 0) problem("shopIds", errors.memberShops);
  })
  .transform(({ qr, every, photo, shopIds, ...account }) => ({ ...account, photo: qr === "photo" ? photo : null, shopIds: every ? [] : shopIds }));

export const bankSchema = z.object({
  holder: z.string().trim().min(1, errors.holder).max(80, errors.tooLong),
  account: z.string().trim().regex(ACCOUNT_NUMBER, errors.account),
  ifsc: z.string().trim().toUpperCase().regex(IFSC, errors.ifsc),
});

/** Only https, because customers open it. */
const isSafeLink = (value: string) => {
  const url = URL.canParse(value) ? new URL(value) : null;
  return url?.protocol === "https:" && url.hostname.includes(".") && !url.username;
};
export const payLinkSchema = z.object({
  company: z.string().trim().min(1, errors.payCompany).max(40, errors.tooLong),
  url: z.string().trim().max(300, errors.tooLong).refine(isSafeLink, errors.link),
});
