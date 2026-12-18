import { describe, expect, it } from "vitest";
import { addShop } from "@/lib/inventory/model";
import { createSampleState } from "@/lib/inventory/sample";
import { currentPlan, monthlyPrice, outgrown, paidUntil, quote, tooMuchFor, usageOf, type Paid } from "@/lib/plans";

const DAY = 86_400_000;
const now = Date.parse("2026-12-17T06:00:00.000Z");
const after = (days: number) => new Date(now + days * DAY).toISOString();
const free: Paid = { plan: "free", planStores: 1, planUntil: null };
const pro = (planStores: number, days: number): Paid => ({ plan: "pro", planStores, planUntil: after(days) });

describe("plans", () => {
  const state = createSampleState();
  const shop = { name: "Third", city: "Patna" };
  const withShop = (from: typeof state) => {
    const made = addShop(from, shop);
    if (!made.ok) throw new Error(made.error);
    return made.state;
  };

  it("cost the same for each store", () => {
    expect(monthlyPrice("free", 3)).toBe(0);
    expect(monthlyPrice("pro", 2)).toBe(59_800);
    expect(monthlyPrice("max", 2)).toBe(99_800);
  });
  it("count staff in one store, without the owner", () => {
    expect(usageOf({ ...state, members: state.members.filter((member) => member.role === "owner") }).staff).toBe(0);
    const member = { ...state.members.find((item) => item.role !== "owner")!, shopIds: [state.shops[0].id] };
    const team = { ...state, members: Array.from({ length: 6 }, (_, index) => ({ ...member, id: `m${index}` })) };
    expect(tooMuchFor("pro", 2, team)).toEqual(["staff"]);
    expect(tooMuchFor("max", 2, team)).toEqual([]);
    expect(outgrown({ ...team, ...pro(2, 5) }, { ...team, members: [...team.members, { ...member, id: "m9" }] }, now)).toBe("staff");
  });
  it("say what does not fit", () => {
    expect(tooMuchFor("free", 1, state)).toEqual(["stores", "staff"]);
    expect(tooMuchFor("pro", 1, state)).toEqual(["stores"]);
    expect(tooMuchFor("free", 1, { ...state, shops: state.shops.slice(0, 1), members: [] })).toEqual([]);
  });
  it("end by themselves", () => {
    expect(currentPlan(pro(3, 1), now)).toMatchObject({ plan: "pro", stores: 3 });
    expect(currentPlan(pro(3, -1), now)).toEqual({ plan: "free", stores: 1, until: null });
    expect(currentPlan({ plan: "pro", planStores: 3, planUntil: null }, now).plan).toBe("free");
  });
  it("have room for the stores that were paid for, and not more", () => {
    const two = { ...state, ...pro(2, 10) };
    expect(outgrown(two, withShop(two), now)).toBe("stores");
    const three = { ...state, ...pro(3, 10) };
    expect(outgrown(three, withShop(three), now)).toBeNull();
    const ended = { ...state, ...pro(3, -1) };
    expect(outgrown(ended, withShop(ended), now)).toBe("stores");
    // What is already there can still be changed.
    expect(outgrown(ended, ended, now)).toBeNull();
  });
  it("cost the full price at first", () => {
    expect(quote(free, "pro", 3, now)).toEqual({ ok: true, price: 89_700, credit: 0, amount: 89_700, until: after(30) });
  });
  it("take off the days that are left when stores are added", () => {
    const answer = quote(pro(1, 15), "pro", 3, now);
    expect(answer).toMatchObject({ ok: true, price: 89_700, credit: 14_900, amount: 74_800 });
    // The rest of a rupee becomes a little more time, never less.
    expect(answer.ok && Date.parse(answer.until)).toBeGreaterThanOrEqual(now + 30 * DAY);
  });
  it("renew near the end without losing days", () => {
    expect(quote(pro(2, 20), "pro", 2, now)).toEqual({ ok: false, why: "early" });
    expect(quote(pro(2, 5), "pro", 2, now)).toEqual({ ok: true, price: 59_800, credit: 0, amount: 59_800, until: after(35) });
  });
  it("do not take money when more is already paid", () => {
    expect(quote(pro(5, 29), "pro", 1, now)).toEqual({ ok: false, why: "paid" });
  });
  it("keep the worth of a second payment", () => {
    // Two pages were open: 1 store was paid first, then 3 stores at the full price.
    expect(paidUntil(pro(1, 30), "pro", 3, 89_700, now)).toBe(after(40));
  });
});

describe("paid parts of the app", async () => {
  const { canUse, planWithMoreAi } = await import("@/lib/plans");
  it("open from their own plan upwards", () => {
    expect(canUse({ plan: "free" }, "vendors")).toBe(false);
    expect(canUse({ plan: "pro" }, "vendors")).toBe(true);
    expect(canUse({ plan: "pro" }, "transfers")).toBe(false);
    expect(canUse({ plan: "max" }, "analytics")).toBe(true);
    expect([planWithMoreAi("free"), planWithMoreAi("pro"), planWithMoreAi("max")]).toEqual(["pro", "max", null]);
  });
});
