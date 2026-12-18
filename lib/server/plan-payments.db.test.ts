import { createHmac } from "node:crypto";
import { config } from "dotenv";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type { Payment } from "@/lib/server/razorpay";

vi.mock("server-only", () => ({}));

/** Real tables, but Razorpay is played by this test, so no order is made and no money moves. */
const on = import.meta.env.MODE === "db";
const DAY = 86_400_000;

describe.skipIf(!on)("paying for a plan", () => {
  let pay: typeof import("@/lib/server/plan-payments");
  let db: (typeof import("@/lib/server/db"))["db"];
  let wid = 0;
  let other = 0;
  const mark = crypto.randomUUID().slice(0, 8);
  const known = new Map<string, Payment>();
  let orders = 0;

  const sign = (orderId: string, paymentId: string) => createHmac("sha256", "test-secret").update(`${orderId}|${paymentId}`).digest("hex");
  const planNow = () => db.workspace.findUniqueOrThrow({ where: { wid }, select: { plan: true, planStores: true, planUntil: true, version: true } });
  async function order(stores: number, plan: "pro" | "max" = "pro") {
    const start = await pay.startPayment(wid, "Test Owner", plan, stores);
    if (!start.ok) throw new Error(start.why);
    return start;
  }
  const arrive = (orderId: string, amount: number, status: Payment["status"] = "captured") => {
    const id = `pay_${mark}${known.size}`;
    known.set(id, { id, order_id: orderId, amount, currency: "INR", status });
    return id;
  };

  beforeAll(async () => {
    config({ path: ".env.local", quiet: true });
    vi.stubEnv("RAZORPAY_KEY_ID", "rzp_test_made_up");
    vi.stubEnv("RAZORPAY_KEY_SECRET", "test-secret");
    vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
      const path = url.replace("https://api.razorpay.com/v1", "").split("/");
      if (init.method === "POST" && path[1] === "orders") return Response.json({ id: `order_${mark}${++orders}` });
      if (path[1] === "orders") return Response.json({ items: [...known.values()].filter((payment) => payment.order_id === path[2]) });
      const payment = known.get(path[2])!;
      if (path[3] === "capture") payment.status = "captured";
      return Response.json(payment);
    });
    pay = await import("@/lib/server/plan-payments");
    ({ db } = await import("@/lib/server/db"));
    ({ wid } = await db.workspace.create({ data: { name: "Test Pay" } }));
    ({ wid: other } = await db.workspace.create({ data: { name: "Test Other" } }));
  });
  afterAll(async () => {
    await db.workspace.deleteMany({ where: { wid: { in: [wid, other] } } });
    await db.$disconnect();
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("starts nothing without a real payment", async () => {
    const { orderId, amount } = await order(2);
    expect(amount).toBe(59_800);
    const paymentId = arrive(orderId, amount);
    expect(await pay.confirmPayment(wid, { orderId, paymentId, signature: "0".repeat(64) })).toBe(false);
    expect(await pay.confirmPayment(other, { orderId, paymentId, signature: sign(orderId, paymentId) })).toBe(false);
    const small = arrive(orderId, 100);
    expect(await pay.confirmPayment(wid, { orderId, paymentId: small, signature: sign(orderId, small) })).toBe(false);
    const failed = arrive(orderId, amount, "failed");
    expect(await pay.confirmPayment(wid, { orderId, paymentId: failed, signature: sign(orderId, failed) })).toBe(false);
    expect((await planNow()).plan).toBe("free");
  });

  it("starts once, also when the answer comes twice at the same time", async () => {
    const { orderId, amount } = await order(2);
    const paymentId = arrive(orderId, amount, "authorized");
    const answer = { orderId, paymentId, signature: sign(orderId, paymentId) };
    expect(await Promise.all([pay.confirmPayment(wid, answer), pay.confirmPayment(wid, answer)])).toEqual([true, true]);
    const now = await planNow();
    expect(now).toMatchObject({ plan: "pro", planStores: 2, version: 1 });
    expect(Math.abs(now.planUntil!.getTime() - Date.now() - 30 * DAY)).toBeLessThan(60_000);
    expect(await pay.startPayment(wid, "Test Owner", "pro", 2)).toEqual({ ok: false, why: "early" });
  });

  it("takes off the days that are left, and finds a payment that came later", async () => {
    await db.planPayment.deleteMany({ where: { wid, paymentId: null } });
    await db.workspace.update({ where: { wid }, data: { planUntil: new Date(Date.now() + 15 * DAY) } });
    const { orderId, amount } = await order(3);
    expect(amount).toBe(89_700 - 29_800);
    expect(await pay.findPayments(wid)).toBe(false);
    arrive(orderId, amount);
    expect(await pay.findPayments(wid)).toBe(true);
    expect(await pay.findPayments(wid)).toBe(false);
    expect(await planNow()).toMatchObject({ plan: "pro", planStores: 3 });
  });
});
