import { z } from "zod";
import { content } from "@/data/content";

/** An Indian mobile number. Accepts 98765 43210, 098765 43210 and +91 98765 43210. Gives +919876543210. */
export const phoneSchema = z
  .string()
  .transform((value) => value.replace(/[\s()-]/g, "").replace(/^(?:\+?91(?=\d{10}$)|0(?=\d{10}$))/, ""))
  .pipe(z.string().regex(/^[6-9]\d{9}$/, content.auth.errors.phone))
  .transform((value) => `+91${value}`);
