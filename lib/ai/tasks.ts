import { z } from "zod";

/**
 * Everything the AI can be asked for. The browser picks a task and sends plain facts; the instructions stay on the server.
 * The AI only writes words or fills a form. It never changes stock, money or the online shop by itself.
 */
const short = (max: number) => z.string().trim().max(max);
export const MAX_QUESTION = 300;
export const MAX_LIST = 600;
export const MAX_GOODS = 250;
export const MAX_FACTS_TEXT = 9000;

export const requestSchema = z.discriminatedUnion("task", [
  z.object({
    task: z.literal("ask"),
    question: short(MAX_QUESTION).min(1),
    facts: z.string().max(MAX_FACTS_TEXT),
    /** The last few questions and answers, so "and last week?" makes sense. */
    before: z.array(z.object({ question: short(MAX_QUESTION), answer: short(1200) })).max(3),
  }),
  z.object({ task: z.literal("tips"), facts: z.string().max(MAX_FACTS_TEXT) }),
  z.object({ task: z.literal("list"), text: short(MAX_LIST).min(1), goods: z.array(z.object({ name: short(140), unit: short(10) })).min(1).max(MAX_GOODS) }),
  z.object({ task: z.literal("product"), name: short(100).min(2), brand: short(60), unit: short(10), categories: z.array(short(60)).max(40) }),
  z.object({ task: z.literal("line"), kind: z.enum(["tagline", "notice"]), shop: short(80), city: short(60), categories: z.array(short(60)).max(20), idea: short(120) }),
]);
export type AiRequest = z.infer<typeof requestSchema>;
export type Task = AiRequest["task"];

export const PLACES = ["stock", "vendors", "online", "orders", "reports", "products", "customers"] as const;
export const answerSchemas = {
  ask: z.object({ answer: z.string() }),
  tips: z.object({ tips: z.array(z.object({ title: z.string(), text: z.string(), place: z.enum(PLACES) })) }),
  /**
   * One entry for each thing asked for. `item` is the number of the product in the list that was sent, or 0 when nothing fits.
   * `product` repeats its name, so a wrong number can be caught.
   */
  list: z.object({ lines: z.array(z.object({ asked: z.string(), product: z.string(), item: z.number(), quantity: z.number() })) }),
  product: z.object({ description: z.string(), category: z.string(), searchWords: z.string() }),
  line: z.object({ options: z.array(z.string()) }),
} satisfies Record<Task, z.ZodType>;
export type Answer<T extends Task> = z.infer<(typeof answerSchemas)[T]>;

export const AI_ERRORS = ["notSet", "busy", "failed", "offline", "tooMuch", "plan", "used"] as const;
export type AiError = (typeof AI_ERRORS)[number];
export type AiResult<T extends Task> = { ok: true; answer: Answer<T> } | { ok: false; error: AiError };
