import type { State } from "@/lib/inventory/model";

/** One plan covers the whole business and is paid for each store. Prices are whole paise for one store and one month. Change them only here. */
export const PLAN_IDS = ["free", "pro", "max"] as const;
export type PlanId = (typeof PLAN_IDS)[number];
/** Null means no limit. `stores` is null when it is the number the owner paid for. `staff` is for each store and does not count the owner. */
export type Limits = { stores: number | null; products: number | null; staff: number | null };
export const PLANS: Record<PlanId, { price: number; limits: Limits; aiPerDay: number }> = {
  free: { price: 0, limits: { stores: 1, products: 100, staff: 0 }, aiPerDay: 0 },
  pro: { price: 29_900, limits: { stores: null, products: null, staff: 5 }, aiPerDay: 20 },
  max: { price: 49_900, limits: { stores: null, products: null, staff: null }, aiPerDay: 100 },
};

const DAY = 86_400_000;
/** One payment is for this many days. Nothing is taken by itself after that. */
export const PERIOD_DAYS = 30;
/** How many days before the end the same plan can be paid again. */
export const RENEW_DAYS = 7;
export const MOST_STORES = 100;
/** Razorpay takes nothing below one rupee. */
const LEAST = 100;

/** Parts of the app that need a paid plan. Data saved before stays, and comes back with the plan. */
export const FEATURES = { staff: "pro", vendors: "pro", reports: "pro", design: "pro", analytics: "max", transfers: "max" } as const satisfies Record<string, PlanId>;
export type Feature = keyof typeof FEATURES;
const RANK: Record<PlanId, number> = { free: 0, pro: 1, max: 2 };
export const canUse = ({ plan }: Pick<CurrentPlan, "plan">, feature: Feature) => RANK[plan] >= RANK[FEATURES[feature]];
/** The first plan with this many AI answers a day, or null when none has more. */
export const planWithMoreAi = (plan: PlanId) => PLAN_IDS.find((id) => PLANS[id].aiPerDay > PLANS[plan].aiPerDay) ?? null;

export const monthlyPrice = (plan: PlanId, stores: number) => PLANS[plan].price * stores;

export type Paid = Pick<State, "plan" | "planStores" | "planUntil">;
export type CurrentPlan = { plan: PlanId; stores: number; until: string | null };

/** The plan that counts today. A paid plan ends by itself, and then it is Free again. */
export function currentPlan({ plan, planStores, planUntil }: Paid, now = Date.now()): CurrentPlan {
  return plan !== "free" && planUntil && Date.parse(planUntil) > now ? { plan, stores: planStores, until: planUntil } : { plan: "free", stores: 1, until: null };
}
export const limitsOf = ({ plan, stores }: CurrentPlan): Limits => ({ ...PLANS[plan].limits, stores });

type Usage = Pick<State, "shops" | "products" | "members">;
const staffIn = ({ members }: Usage, shopId: string) => members.filter((member) => member.role !== "owner" && member.shopIds.includes(shopId)).length;

/** What is used now. `staff` is the store with the most people, because the limit is for each store. */
export const usageOf = (state: Usage) => ({ stores: state.shops.length, products: state.products.length, staff: Math.max(0, ...state.shops.map((shop) => staffIn(state, shop.id))) });

/** What does not fit in a plan for so many stores. */
export function tooMuchFor(plan: PlanId, stores: number, state: Usage): (keyof Limits)[] {
  const used = usageOf(state);
  const limits = limitsOf({ plan, stores, until: null });
  return (Object.keys(limits) as (keyof Limits)[]).filter((key) => limits[key] !== null && used[key] > limits[key]);
}

/** What a change adds above the plan. Things that were already too many can stay and be changed, only not grow. */
export function outgrown(before: Usage & Paid, after: Usage, now = Date.now()): keyof Limits | null {
  const limits = limitsOf(currentPlan(before, now));
  const over = (limit: number | null, had: number, has: number) => limit !== null && has > limit && has > had;
  if (over(limits.stores, before.shops.length, after.shops.length)) return "stores";
  if (over(limits.products, before.products.length, after.products.length)) return "products";
  return after.shops.some(({ id }) => over(limits.staff, staffIn(before, id), staffIn(after, id))) ? "staff" : null;
}

/** What the days that are left are worth, in paise and not rounded. */
function unused({ plan, stores, until }: CurrentPlan, now: number) {
  return until ? (monthlyPrice(plan, stores) * (Date.parse(until) - now)) / (PERIOD_DAYS * DAY) : 0;
}
const isSame = (now: CurrentPlan, plan: PlanId, stores: number) => now.plan === plan && now.stores === stores;

export type Quote = { ok: true; price: number; /** Taken off for days already paid. */ credit: number; amount: number; until: string } | { ok: false; /** `early`: paid, and too soon to renew. `paid`: the days left are worth more than the new plan. */ why: "early" | "paid" };

/** What the owner pays now. Moving to another plan, or to more or fewer stores, starts a new month and takes off the days that are left. */
export function quote(state: Paid, plan: PlanId, stores: number, now = Date.now()): Quote {
  const current = currentPlan(state, now);
  const price = monthlyPrice(plan, stores);
  const renews = isSame(current, plan, stores);
  if (renews && Date.parse(current.until!) - now > RENEW_DAYS * DAY) return { ok: false, why: "early" };
  const credit = renews ? 0 : Math.floor(unused(current, now) / 100) * 100;
  const amount = price - credit;
  if (amount < LEAST) return { ok: false, why: "paid" };
  return { ok: true, price, credit, amount, until: paidUntil(state, plan, stores, amount, now) };
}

/** How long a payment lasts. It is worked out from the money, so nothing is lost when the owner pays twice or late. */
export function paidUntil(state: Paid, plan: PlanId, stores: number, amount: number, now = Date.now()): string {
  const value = amount + unused(currentPlan(state, now), now);
  return new Date(Math.round(now + (value / monthlyPrice(plan, stores)) * PERIOD_DAYS * DAY)).toISOString();
}
